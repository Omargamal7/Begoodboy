#!/usr/bin/env python3
"""GitHub Actions Toddle -> Omargamal7/Begoodboy sync.

Fetches ONLY Course Plans and per-subject Class Announcements (createdIn=CLASS)
for active synced subjects in Grade 5 & Grade 6 (skipping school-wide GLOBAL
announcements). Scrubs student names, sorts PDFs into week/folder subfolders
under grade-{5,6}/<subject>/toddle/<bucket>/ (deduplicated by SHA-256),
and updates grade-{5,6}/updates.json + latest-summary.md.
"""

import base64
from concurrent.futures import ThreadPoolExecutor
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENDPOINT = "https://eu-central-1-production-apis.toddleapp.com/graphql"
ORG_ID = "281777506153955703"
PROGRAM_ID = "289164276797572330"
ACADEMIC_YEAR_ID = "281777506791490995"
FAMILY_MEMBER_ID = "429186883294102215"

STUDENTS = {
    "grade-5": "429851207918454644",
    "grade-6": "426892605947685845",
}

EXCLUDED_COURSES = {
    "grade-5": [r"\bmusic\b", r"\bp\.?e\.?\b", r"\bart\b", r"\bfrench\b", r"زراع"],
    "grade-6": [r"\bmusic\b", r"\bp\.?e\.?\b", r"\bart\b", r"\bfrench\b", r"زراع", r"\bgerman\b"],
}

# GitHub blocks files over 100 MiB; stay below it with headroom (see test_sync_limits.py).
GITHUB_FILE_LIMIT_BYTES = 100 * 1024 * 1024
MAX_PDF_BYTES = 90 * 1024 * 1024
# Records skipped before maxBytes was stored were skipped under the old 15 MiB cap.
LEGACY_SKIP_LIMIT_BYTES = 15 * 1024 * 1024
# Records with these statuses are never downloaded again. "removed" marks files
# deleted from the repo on purpose (for example the old schedules folders).
SKIP_STATUSES = (
    "skipped_large",
    "not_pdf",
    "invalid_office",
    "invalid_doc",
    "invalid_png",
    "invalid_webp",
    "invalid_jpeg",
    "removed",
)
MAX_RECENT_COURSE_PDFS = 15
# Bound term-history pagination; if the API goes beyond this, fail before publishing.
MAX_ANNOUNCEMENT_PAGES = 40


def is_final_record(rec):
    """True when a manifest record should never be downloaded again.

    A size skip is only final for the cap it was measured against: when
    MAX_PDF_BYTES is raised, older skipped_large records are retried.
    """
    if not isinstance(rec, dict):
        return False
    status = rec.get("status")
    if status not in SKIP_STATUSES:
        return False
    if status == "skipped_large":
        measured = rec.get("maxBytes")
        if not isinstance(measured, int):
            measured = LEGACY_SKIP_LIMIT_BYTES
        return measured >= MAX_PDF_BYTES
    return True


def _skipped_large(subject_slug, title):
    return {
        "status": "skipped_large",
        "sourcePath": None,
        "subject": subject_slug,
        "title": scrub_text(title),
        "maxBytes": MAX_PDF_BYTES,
    }
try:
    FETCH_WORKERS = max(1, min(6, int(os.environ.get("TODDLE_FETCH_WORKERS", "3") or "3")))
except ValueError:
    FETCH_WORKERS = 3
ALLOWED_EXTS = {".pdf", ".docx", ".doc", ".pptx", ".png", ".webp", ".jpg", ".jpeg"}
MIME_TO_EXT = {
    "application/pdf": ".pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/jpeg": ".jpg",
}


def detect_ext(mime, name, url):
    m = (mime or "").lower().split(";")[0].strip()
    if m in MIME_TO_EXT:
        return MIME_TO_EXT[m]
    for candidate in (name or "", (url or "").split("?")[0]):
        ext = Path(candidate).suffix.lower()
        if ext in ALLOWED_EXTS:
            return ext
    return None

def _build_pii_patterns():
    patterns = [
        re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"),
        re.compile(r"eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+"),
    ]
    raw_terms = os.environ.get("TODDLE_REDACT_TERMS") or os.environ.get("OUTPUT_PRIVACY_TERMS") or ""
    for term in (t.strip() for t in raw_terms.split(",") if t.strip()):
        escaped = re.sub(r"\\ ", r"\\s+", re.escape(term))
        suffix = "" if "." in term else "s?"
        patterns.append(re.compile(rf"\b{escaped}{suffix}\b", re.I))
    return patterns


PII_PATTERNS = _build_pii_patterns()

ARABIC_WEEK_MAP = [
    ("الحادي عشر", 11), ("الحادى عشر", 11), ("الثاني عشر", 12), ("الثانى عشر", 12),
    ("الثالث عشر", 13), ("الرابع عشر", 14), ("الخامس عشر", 15),
    ("الأول", 1), ("الاول", 1), ("الثاني", 2), ("الثانى", 2),
    ("الثالث", 3), ("الرابع", 4), ("الخامس", 5), ("السادس", 6),
    ("السابع", 7), ("الثامن", 8), ("التاسع", 9), ("العاشر", 10),
]

# Dynamic month bucketing for academic year 2026-2027 (Sep-Dec -> 2026, Jan-Aug -> 2027)
ACADEMIC_START_YEAR = 2026
MONTH_PATTERNS = [
    (1, ("january", "januar", "يناير")),
    (2, ("february", "februar", "فبراير")),
    (3, ("march", "märz", "مارس")),
    (4, ("april", "أبريل", "ابريل")),
    (5, ("may", "mai", "مايو")),
    (6, ("june", "juni", "يونيو", "يونيه")),
    (7, ("july", "juli", "يوليو")),
    (8, ("august", "أغسطس", "اغسطس")),
    (9, ("september", "سبتمبر")),
    (10, ("october", "oktober", "أكتوبر", "اكتوبر")),
    (11, ("november", "نوفمبر")),
    (12, ("december", "dezember", "ديسمبر")),
]

RELIGION_TITLE_RE = re.compile(
    r"("
    r"(?<![\u0621-\u064A])(?:و)?(?:ال)?تربية[\s_-]+(?:ال)?(?:دينية|[إا]سلامية)(?![\u0621-\u064A])"
    r"|(?<![\u0621-\u064A])(?:ال)?دينية(?![\u0621-\u064A])"
    r"|(?<![\u0621-\u064A])(?:و)?دين(?![\u0621-\u064A])"
    r"|(?<![\u0621-\u064A])الدين(?![\u0621-\u064A])"
    r"|(?<![a-z])(?:religion|islamic)(?![a-z])"
    r")",
    re.I,
)
ARABIC_TITLE_RE = re.compile(
    r"(اللغة\s+العربية|لغة\s+عربية|(?<![\u0621-\u064A])(?:و)?(?:ال)?عرب(?:ي|ية)(?![\u0621-\u064A])|(?<![a-z])arabic(?![a-z]))",
    re.I,
)

QUERIES = {
  "getAnnouncementsFeed": "query getAnnouncementsFeed($organizationId: ID!, $first: Int, $after: String, $orderBy: ORDERBY_FIELD_ENUM, $orderByDirection: ORDER_BY_DIRECTION, $searchText: String, $createdAfter: String, $createdBefore: String, $studentIds: [ID!], $states: [CIRCULAR_STATE_ENUM!], $sharedWith: [CIRCULAR_SHARED_WITH_ENUM!], $createdBy: CIRCULAR_CREATED_BY_FILTER_ENUM, $createdByIds: [ID!], $curriculumProgramIds: [ID!], $academicYearId: ID!, $getFilteredAnnouncementsCount: Boolean = false, $isRead: Boolean, $courseIds: [ID!], $isRecipientsVisible: Boolean = false, $createdIn: CIRCULAR_ANNOUNCEMENT_TYPE_ENUM) {\n  node(id: $organizationId, type: ORGANIZATION) {\n    id\n    ... on Organization {\n      id\n      circularFeedV3(input: {first: $first, after: $after, orderBy: $orderBy, orderByDirection: $orderByDirection, searchText: $searchText, createdAfter: $createdAfter, createdBefore: $createdBefore, states: $states, createdBy: $createdBy, createdByIds: $createdByIds, curriculumProgramIds: $curriculumProgramIds, academicYearId: $academicYearId, studentIds: $studentIds, sharedWith: $sharedWith, isRead: $isRead, courseIds: $courseIds, createdIn: $createdIn}) {\n        pageInfo {\n          hasNextPage\n          endCursor\n          __typename\n        }\n        edges {\n          node {\n            ...announcementItem\n            coursesV2(input: {academicYearId: $academicYearId}) @include(if: $isRecipientsVisible) {\n              totalCount\n              __typename\n            }\n            recipients(input: {academicYearId: $academicYearId}) @include(if: $isRecipientsVisible) {\n              totalCount\n              __typename\n            }\n            entityMap {\n              entityType\n              schoolGroups {\n                id\n                __typename\n              }\n              __typename\n            }\n            __typename\n          }\n          __typename\n        }\n        countForFilters: totalCount(input: {searchText: $searchText, createdAfter: $createdAfter, createdBefore: $createdBefore, states: $states, createdBy: $createdBy, createdByIds: $createdByIds, curriculumProgramIds: $curriculumProgramIds, academicYearId: $academicYearId, studentIds: $studentIds, createdIn: $createdIn, courseIds: $courseIds, isRead: $isRead, sharedWith: $sharedWith}) @include(if: $getFilteredAnnouncementsCount)\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n\nfragment announcementItem on Circular {\n  id\n  title\n  attachments {\n    id\n    name\n    url\n    signedUrl\n    mimeType\n  }\n  bannerV2 {\n    id\n    url\n    name\n    type\n    mimeType\n    metadata\n    __typename\n  }\n  description\n  isPublished\n  isArchived\n  publishedAt\n  isRead\n  isNew\n  updatedAt\n  archivedAt\n  createdBy {\n    id\n    firstName\n    middleName\n    lastName\n    type\n    email\n    profileImage\n    preferredName\n    pronouns\n    prefix\n    suffix\n    __typename\n  }\n  publishedBy {\n    id\n    firstName\n    middleName\n    lastName\n    type\n    email\n    profileImage\n    preferredName\n    pronouns\n    prefix\n    suffix\n    __typename\n  }\n  updatedBy {\n    id\n    firstName\n    middleName\n    lastName\n    type\n    email\n    profileImage\n    preferredName\n    pronouns\n    prefix\n    suffix\n    __typename\n  }\n  archivedBy {\n    id\n    firstName\n    middleName\n    lastName\n    type\n    email\n    profileImage\n    preferredName\n    pronouns\n    prefix\n    suffix\n    __typename\n  }\n  state\n  isV2\n  __typename\n}\n",
  "getUserCourses": "query getUserCourses($id: ID!, $type: ENTITY_TYPE_ENUM!, $filters: CourseFilter, $isCurriculumProgramFree: Boolean! = false, $courseGradeFilters: CourseGradeFilters, $enabledModulesFilters: EnabledModulesFiltersInput) {\n  node(id: $id, type: $type) {\n    id\n    ... on Staff {\n      ...staffItem\n      __typename\n    }\n    ... on Student {\n      ...studentCourseItem\n      __typename\n    }\n    __typename\n  }\n}\n\nfragment studentCourseItem on Student {\n  id\n  courses(orderBy: TITLE, orderByDirection: ASC, filters: $filters) {\n    ...courseFeedItem\n    isExcludedFromAttendanceCalculation\n    __typename\n  }\n  __typename\n}\n\nfragment courseFeedItem on Course {\n  id\n  title\n  primaryGrade(filters: $courseGradeFilters) {\n    id\n    name\n    __typename\n  }\n  profileImageData {\n    url\n    icon\n    color\n    acronym\n    __typename\n  }\n  grades(filters: $courseGradeFilters) {\n    id\n    name\n    globalGrade {\n      id\n      uid\n      name\n      constants\n      __typename\n    }\n    displaySequence\n    __typename\n  }\n  calendar {\n    id\n    __typename\n  }\n  curriculumProgram {\n    ...curriculumProgramBasicDetailsItem\n    __typename\n  }\n  academicYears {\n    ...academicYearItem\n    __typename\n  }\n  subjects {\n    id\n    name\n    type\n    __typename\n  }\n  subjectGroups {\n    id\n    name\n    __typename\n  }\n  projectGroups {\n    ...basicProjectGroupDetails\n    __typename\n  }\n  isDemo\n  isRemovedCourseForLoggedInUser\n  isArchived\n  genericTags {\n    id\n    label\n    type\n    __typename\n  }\n  enabledModules(filters: $enabledModulesFilters)\n  learningCourse {\n    id\n    title\n    academicCourse {\n      id\n      label\n      __typename\n    }\n    gradingPeriods {\n      edges {\n        node {\n          id\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    displayMetadata\n    isClassFlowEnabled\n    __typename\n  }\n  __typename\n}\n\nfragment academicYearItem on AcademicYear {\n  id\n  startDate\n  endDate\n  isCurrentAcademicYear\n  isUpcomingAcademicYear\n  transitionReviewStatus\n  label\n  __typename\n}\n\nfragment curriculumProgramBasicDetailsItem on CurriculumProgram {\n  id\n  type\n  nodeInterfaceType\n  label\n  acronym\n  academicSetupType\n  programType\n  ... on IbDpCurriculumProgram {\n    examSessionMonth\n    __typename\n  }\n  __typename\n}\n\nfragment basicProjectGroupDetails on ProjectGroup {\n  id\n  name\n  type\n  subType\n  curriculumProgram {\n    id\n    type\n    __typename\n  }\n  __typename\n}\n\nfragment staffItem on Staff {\n  id\n  courses(orderBy: TITLE, orderByDirection: ASC, filters: $filters) {\n    ...courseItem\n    __typename\n  }\n  __typename\n}\n\nfragment courseItem on Course {\n  id\n  title\n  isArchived\n  enabledModules(filters: $enabledModulesFilters)\n  grades(filters: $courseGradeFilters) {\n    ...gradeItem\n    __typename\n  }\n  curriculumProgram {\n    ...curriculumProgramBasicDetailsItem\n    __typename\n  }\n  calendar {\n    id\n    __typename\n  }\n  isDemo\n  academicYears {\n    ...academicYearItem\n    __typename\n  }\n  subjectGroups {\n    id\n    name\n    __typename\n  }\n  projectGroups {\n    ...basicProjectGroupDetails\n    __typename\n  }\n  profileImage\n  isRemovedCourseForLoggedInUser\n  tags {\n    id\n    key\n    value\n    __typename\n  }\n  subjects {\n    id\n    name\n    __typename\n  }\n  __typename\n}\n\nfragment gradeItem on Grade {\n  id\n  name\n  unitPlanCount(innerUserIdFilter: $id) @include(if: $isCurriculumProgramFree)\n  globalGrade {\n    id\n    constants\n    displaySequence\n    __typename\n  }\n  displaySequence\n  __typename\n}\n",
  "getNotificationsV2": "query getNotificationsV2($id: ID!, $after: String, $type: ENTITY_TYPE_ENUM!, $filters: NotificationFilters, $notificationCategoryFilter: [NOTIFICATION_CATEGORY_ENUM!]) {\n  node(id: $id, type: $type) {\n    id\n    ... on Staff {\n      ...staffItem\n      __typename\n    }\n    ... on Student {\n      ...studentItem\n      __typename\n    }\n    ... on FamilyMember {\n      ...parentItem\n      __typename\n    }\n    __typename\n  }\n}\n\nfragment staffItem on Staff {\n  id\n  notification(appType: WEB, filters: $filters, notificationCategoryFilter: $notificationCategoryFilter) {\n    ...notificationConnectionItem\n    edge(first: 30, after: $after) {\n      cursor\n      node {\n        ...notificationItem\n        __typename\n      }\n      __typename\n    }\n    pageInfo(first: 30, after: $after) {\n      ...pageInfoItem\n      __typename\n    }\n    __typename\n  }\n  __typename\n}\n\nfragment pageInfoItem on PageInfo {\n  hasNextPage\n  hasPreviousPage\n  startCursor\n  endCursor\n  __typename\n}\n\nfragment notificationConnectionItem on NotificationConnection {\n  totalCount\n  newCount\n  earlierCount\n  categorisedNewCount {\n    category\n    count\n    __typename\n  }\n  categorisedTotalCount {\n    category\n    count\n    __typename\n  }\n  __typename\n}\n\nfragment notificationItem on Notification {\n  id\n  type\n  primaryEntity\n  isNew\n  isRead\n  metadata\n  category\n  createdBy {\n    id\n    firstName\n    lastName\n    middleName\n    profileImage\n    type\n    profileImage\n    ... on Student {\n      preferredName\n      pronouns\n      suffix\n      __typename\n    }\n    __typename\n  }\n  createdAt\n  updatedBy {\n    id\n    firstName\n    lastName\n    middleName\n    profileImage\n    ... on Student {\n      preferredName\n      pronouns\n      suffix\n      __typename\n    }\n    __typename\n  }\n  course {\n    ...courseItem\n    grades {\n      id\n      name\n      __typename\n    }\n    curriculumProgram {\n      id\n      type\n      __typename\n    }\n    __typename\n  }\n  courses {\n    id\n    title\n    curriculumProgram {\n      id\n      type\n      __typename\n    }\n    __typename\n  }\n  updatedAt\n  contextData {\n    ... on Grade {\n      id\n      name\n      __typename\n    }\n    ... on Course {\n      id\n      title\n      learningCourse {\n        id\n        title\n        academicCourse {\n          id\n          label\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    ... on YearGroup {\n      id\n      name\n      __typename\n    }\n    ... on Student {\n      id\n      firstName\n      lastName\n      middleName\n      type\n      preferredName\n      pronouns\n      suffix\n      __typename\n    }\n    ... on BehaviourIncident {\n      id\n      uid\n      category {\n        id\n        rootCategory {\n          id\n          name\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n  messageData\n  extensionType\n  extensionData\n  __typename\n}\n\nfragment courseItem on Course {\n  id\n  title\n  isArchived\n  __typename\n}\n\nfragment studentItem on Student {\n  id\n  notification(appType: WEB, filters: $filters, notificationCategoryFilter: $notificationCategoryFilter) {\n    ...notificationConnectionItem\n    edge(first: 30, after: $after) {\n      cursor\n      node {\n        ...notificationItem\n        __typename\n      }\n      __typename\n    }\n    pageInfo(first: 30, after: $after) {\n      ...pageInfoItem\n      __typename\n    }\n    __typename\n  }\n  __typename\n}\n\nfragment parentItem on FamilyMember {\n  id\n  notification(appType: WEB, filters: $filters, notificationCategoryFilter: $notificationCategoryFilter) {\n    ...notificationConnectionItem\n    edge(first: 30, after: $after) {\n      cursor\n      node {\n        ...notificationItem\n        __typename\n      }\n      __typename\n    }\n    pageInfo(first: 30, after: $after) {\n      ...pageInfoItem\n      __typename\n    }\n    __typename\n  }\n  __typename\n}\n",
  "getCourseFlowMultiNode": "query getCourseFlowMultiNode($ids: [ID!], $assessmentAssignmentsFilters: AssessmentAssignmentsFilters, $studentIds: [ID!], $skipAssignedStudents: Boolean! = true, $stateFilters: LearningCourseFlowStateFilter, $filters: LearningCourseFlowFilter, $syncedBluePrintItemFilters: SyncedBluePrintItemFilter, $assessmentFieldUids: [String!], $includeCourseSyncStatus: Boolean = false) {\n  multiNode(ids: $ids, type: LEARNING_COURSE_FLOW) {\n    id\n    ... on LearningCourseFlow {\n      ...courseFlowResource\n      __typename\n    }\n    __typename\n  }\n}\n\nfragment courseFlowResource on LearningCourseFlow {\n  id\n  label\n  depth\n  resourceType: itemType\n  isRepeated\n  repeatedResources\n  parent {\n    id\n    __typename\n  }\n  item {\n    id\n    ... on Assessment {\n      ...assessmentItem\n      fields(uids: $assessmentFieldUids) {\n        id\n        uid\n        value\n        resolvedMinimalTree {\n          id\n          ... on ResolvedFieldPlannerElementSet {\n            id\n            nodes {\n              id\n              dataSetNodeWrapper {\n                plannerElementNodeSet {\n                  id\n                  __typename\n                }\n                __typename\n              }\n              __typename\n            }\n            __typename\n          }\n          ... on ResolvedFieldSubjectSet {\n            id\n            subjects {\n              id\n              name\n              __typename\n            }\n            __typename\n          }\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    ... on Attachment {\n      ...attachmentItem\n      __typename\n    }\n    ... on UnitPlan {\n      ...unitPlanItem\n      __typename\n    }\n    __typename\n  }\n  importState\n  sourceItem {\n    __typename\n    ... on Assessment {\n      ...assessmentItem\n      __typename\n    }\n    ... on UnitPlan {\n      ...unitPlanItem\n      __typename\n    }\n  }\n  state(filters: $stateFilters)\n  sharedDetails {\n    class {\n      id\n      title\n      __typename\n    }\n    students {\n      id\n      __typename\n    }\n    __typename\n  }\n  lockingInfo {\n    isLocked\n    __typename\n  }\n  hasPublishedAssessments\n  linkedResources {\n    id\n    __typename\n  }\n  isSyncedFromBluePrintCourse(filters: $syncedBluePrintItemFilters)\n  isSyncedWithAllTeacherCourseV2(filters: $syncedBluePrintItemFilters) {\n    isConflictExists\n    status\n    courseSyncStatus @include(if: $includeCourseSyncStatus) {\n      course {\n        id\n        title\n        __typename\n      }\n      status\n      __typename\n    }\n    __typename\n  }\n  childrenV2: children(filters: $filters) {\n    id\n    __typename\n  }\n  childrenHierarchyInfo(filters: $filters) {\n    maxDepth\n    totalCount\n    totalCountWithFolder\n    __typename\n  }\n  __typename\n}\n\nfragment assessmentItem on Assessment {\n  id\n  type\n  title {\n    id\n    value\n    __typename\n  }\n  academicTerm {\n    id\n    label\n    lockingStatus\n    __typename\n  }\n  assessmentType {\n    id\n    value\n    __typename\n  }\n  taskType {\n    id\n    type\n    label\n    color\n    displaySequence\n    metaData\n    __typename\n  }\n  image {\n    id\n    value\n    __typename\n  }\n  category {\n    id\n    label\n    __typename\n  }\n  globalCategories {\n    id\n    name\n    __typename\n  }\n  lockingInfo {\n    isLocked\n    __typename\n  }\n  isSyncedFromBluePrintCourse(filters: $syncedBluePrintItemFilters)\n  isSyncedWithAllTeacherCourseV2(filters: $syncedBluePrintItemFilters) {\n    isConflictExists\n    status\n    __typename\n  }\n  assignments(filters: $assessmentAssignmentsFilters) {\n    edges {\n      id\n      state {\n        state\n        __typename\n      }\n      course {\n        id\n        __typename\n      }\n      assignedStudents(studentIds: $studentIds) @skip(if: $skipAssignedStudents) {\n        id\n        status\n        submission {\n          id\n          statusV2\n          __typename\n        }\n        isEvaluationApplicable\n        isEvaluated\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n  __typename\n}\n\nfragment attachmentItem on Attachment {\n  id\n  attachmentType: type\n  attachmentTitle: title\n  name\n  mimeType\n  url\n  signedUrl\n  thumbUrl\n  __typename\n}\n\nfragment unitPlanItem on UnitPlan {\n  id\n  templateId\n  title {\n    id\n    value\n    __typename\n  }\n  unitType {\n    id\n    value\n    __typename\n  }\n  startDate\n  endDate\n  owner {\n    id\n    __typename\n  }\n  isSharedWithStudents\n  isSharedWithFamilies\n  enabledSections {\n    userType\n    sections\n    __typename\n  }\n  lockingInfo {\n    isLocked\n    __typename\n  }\n  subjects {\n    id\n    value\n    lockingInfo {\n      isLocked\n      __typename\n    }\n    __typename\n  }\n  learningCourses {\n    id\n    title\n    __typename\n  }\n  unshareRestrictedLearningCourseIds\n  standardLockingInfo {\n    uid\n    value\n    lockingInfo {\n      isLocked\n      __typename\n    }\n    __typename\n  }\n  fields(uids: [\"pace\"]) {\n    id\n    uid\n    value\n    __typename\n  }\n  isSyncedFromBluePrintCourse(filters: $syncedBluePrintItemFilters)\n  isSyncedWithAllTeacherCourseV2(filters: $syncedBluePrintItemFilters) {\n    isConflictExists\n    status\n    __typename\n  }\n  defaultStaffAccess\n  state\n  hasResourcesImportInProgress\n  image {\n    id\n    value\n    resolvedMinimalTree {\n      ... on ResolvedFieldVideoAttachment {\n        id\n        type\n        attachment {\n          id\n          url\n          thumbUrl\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n  taggedPractices {\n    evaluationCycle {\n      id\n      __typename\n    }\n    taggedPractice {\n      taggedBy {\n        id\n        __typename\n      }\n      practice {\n        id\n        __typename\n      }\n      evidenceStatus\n      __typename\n    }\n    __typename\n  }\n  __typename\n}\n",
  "getEntireCourseFlowFeed": "query getEntireCourseFlowFeed($id: ID!, $filters: LearningCourseFlowFilter, $type: ENTITY_TYPE_ENUM!, $stateFilters: LearningCourseFlowStateFilter, $syncedBluePrintItemFilters: SyncedBluePrintItemFilter, $assessmentFieldUids: [String!], $skipAssessmentFields: Boolean! = true, $includeCourseSyncStatus: Boolean = false, $skipSyncStatus: Boolean! = true) {\n  node(id: $id, type: $type) {\n    id\n    ... on Course {\n      classFlowFeedWrapper {\n        learningCourseFlowFeed(first: 10000, filters: $filters) {\n          edges {\n            node {\n              ...courseFlowResource\n              __typename\n            }\n            __typename\n          }\n          resourceBasedCount {\n            totalCount\n            __typename\n          }\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    ... on LearningCourse {\n      id\n      learningCourseFlowFeedWrapper {\n        learningCourseFlowFeed(first: 10000, filters: $filters) {\n          edges {\n            node {\n              ...courseFlowResource\n              __typename\n            }\n            __typename\n          }\n          resourceBasedCount {\n            totalCount\n            __typename\n          }\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n\nfragment courseFlowResource on LearningCourseFlow {\n  id\n  label\n  depth\n  resourceType: itemType\n  state(filters: $stateFilters)\n  parent {\n    id\n    __typename\n  }\n  item {\n    id\n    ... on Assessment {\n      type\n      academicTerm {\n        id\n        lockingStatus\n        __typename\n      }\n      assessmentType {\n        id\n        value\n        __typename\n      }\n      taskType {\n        id\n        type\n        __typename\n      }\n      lockingInfo {\n        isLocked\n        __typename\n      }\n      fields(uids: $assessmentFieldUids) @skip(if: $skipAssessmentFields) {\n        id\n        uid\n        value\n        resolvedMinimalTree {\n          id\n          ... on ResolvedFieldPlannerElementSet {\n            id\n            nodes {\n              id\n              dataSetNodeWrapper {\n                plannerElementNodeSet {\n                  id\n                  __typename\n                }\n                __typename\n              }\n              __typename\n            }\n            __typename\n          }\n          ... on ResolvedFieldSubjectSet {\n            id\n            subjects {\n              id\n              name\n              __typename\n            }\n            __typename\n          }\n          __typename\n        }\n        __typename\n      }\n      __typename\n    }\n    ... on Attachment {\n      attachmentType: type\n      __typename\n    }\n    ... on UnitPlan {\n      lockingInfo {\n        isLocked\n        __typename\n      }\n      unitType {\n        id\n        value\n        __typename\n      }\n      subjects {\n        id\n        value\n        lockingInfo {\n          isLocked\n          __typename\n        }\n        __typename\n      }\n      standardLockingInfo {\n        uid\n        value\n        lockingInfo {\n          isLocked\n          __typename\n        }\n        __typename\n      }\n      fields(uids: [\"pace\"]) {\n        id\n        uid\n        value\n        __typename\n      }\n      unshareRestrictedLearningCourseIds\n      hasResourcesImportInProgress\n      __typename\n    }\n    __typename\n  }\n  importState\n  lockingInfo {\n    isLocked\n    __typename\n  }\n  hasPublishedAssessments\n  linkedResources {\n    id\n    __typename\n  }\n  isSyncedFromBluePrintCourse(filters: $syncedBluePrintItemFilters)\n  isSyncedWithAllTeacherCourseV2(filters: $syncedBluePrintItemFilters) @skip(if: $skipSyncStatus) {\n    isConflictExists\n    status\n    courseSyncStatus @include(if: $includeCourseSyncStatus) {\n      course {\n        id\n        __typename\n      }\n      status\n      __typename\n    }\n    __typename\n  }\n  childrenV2: children(filters: $filters) {\n    id\n    __typename\n  }\n  childrenHierarchyInfo(filters: $filters) {\n    maxDepth\n    totalCount\n    totalCountWithFolder\n    __typename\n  }\n  __typename\n}\n"
}


def is_excluded_course(grade, title):
    t = (title or "").lower()
    return any(re.search(pat, t) for pat in EXCLUDED_COURSES.get(grade, []))


def course_to_subject_slug(title):
    t = (title or "").lower()
    if "math" in t or "ماث" in t or "رياض" in t:
        return "mathematics"
    if "science" in t or "ساينس" in t or "علوم" in t:
        return "science"
    if "religion" in t or "دين" in t:
        return "religion"
    if "social" in t or "دراسات" in t:
        return "social-studies"
    if "arabic" in t or "عرب" in t:
        return "arabic"
    if "english" in t:
        return "english"
    if "computer" in t or "ict" in t:
        return "computer"
    if "german" in t or "deutsch" in t:
        return "german"
    return "schedules"


def resolve_attachment_subject(course_slug, title, file_name=""):
    """Route Religion-titled attachments posted inside Arabic courses to religion/.

    When an attachment's own file name identifies Religion or Arabic, trust the
    file name over the shared post title so a combined Arabic + Religion post
    routes each file to its own subject folder.
    """
    if course_slug == "arabic":
        if file_name:
            has_religion = bool(RELIGION_TITLE_RE.search(file_name))
            has_arabic = bool(ARABIC_TITLE_RE.search(file_name))
            if has_religion and not has_arabic:
                return "religion"
            if has_arabic:
                return course_slug
        if title and RELIGION_TITLE_RE.search(title) and not ARABIC_TITLE_RE.search(title):
            return "religion"
    return course_slug


def scrub_text(val):
    if not val:
        return ""
    text = html.unescape(str(val))
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    for pat in PII_PATTERNS:
        text = pat.sub("[redacted]", text)
    return text


# English and German words that are also month names. They count as a month only
# when capitalised and next to a number or a date-like word ("May 2027", "5 May",
# "March test", "in March", "im Mai"), so "Students may bring..." is not May.
AMBIGUOUS_MONTH_TOKENS = {"may", "march", "mai"}
_MONTH_CUE = (r"(?:revision|review|tests?|exams?|quiz|assessments?|homework|sheet|worksheet"
              r"|monthly|month|plan|outline|schedule)")


def _ambiguous_month_matches(label, tok):
    cap = re.escape(tok.capitalize())
    after = rf"\b{cap}\b\s*(?:\d|(?i:{_MONTH_CUE})\b)"
    before = rf"(?:\d(?:st|nd|rd|th)?|\b(?i:{_MONTH_CUE}|in|im|for|of))\s+{cap}\b"
    whole = rf"^\s*{cap}\s*$"
    return any(re.search(pat, label or "") for pat in (after, before, whole))


def detect_temporal_bucket(label):
    """Detect explicit week or month bucket (YYYY-MM across Jan-Dec of the academic year)."""
    s = (label or "").strip()
    low = s.lower()
    m = re.search(r"\bweek\s*\(?(\d{1,2})\)?\b", low)
    if m:
        return f"week-{int(m.group(1)):02d}"
    for ar, num in ARABIC_WEEK_MAP:
        if ar in s and ("اسبوع" in s or "أسبوع" in s):
            return f"week-{num:02d}"
    for month_num, tokens in MONTH_PATTERNS:
        for tok in tokens:
            if tok.isascii():
                if tok in AMBIGUOUS_MONTH_TOKENS:
                    hit = _ambiguous_month_matches(s, tok)
                else:
                    hit = re.search(rf"\b{re.escape(tok)}\b", low)
                if hit:
                    yr = ACADEMIC_START_YEAR if month_num >= 9 else ACADEMIC_START_YEAR + 1
                    return f"revision-{yr}-{month_num:02d}"
            elif tok in s:
                yr = ACADEMIC_START_YEAR if month_num >= 9 else ACADEMIC_START_YEAR + 1
                return f"revision-{yr}-{month_num:02d}"
    return ""


def detect_bucket(label, fallback="general"):
    s = (label or "").strip()
    low = s.lower()
    temporal = detect_temporal_bucket(s)
    if temporal:
        return temporal
    if "model answer" in low or "إجابات" in s or "اجابات" in s or "اجابة" in s or "إجابة" in s:
        return "model-answers"
    if "booklet" in low or "binder" in low or "books" in low:
        return "booklets"
    if re.search(r"\bh\.?w\.?\b|homework", low):
        return "homework"
    if "grammar" in low or "نحو" in s:
        return "grammar"
    if "extra" in low or "sheet" in low or "worksheet" in low:
        return "worksheets"
    return fallback


def resolve_item_bucket(item, items_by_id):
    # Explicit week/month on the item title takes precedence over parent folders
    # (prevents e.g. a February review sheet inside a November folder from mis-bucketing).
    own_label = item.get("title") or item.get("fileName") or ""
    own_temporal = detect_temporal_bucket(own_label)
    if own_temporal:
        return own_temporal
    cur = item.get("parentId")
    seen = set()
    labels = []
    while cur and cur not in seen and cur in items_by_id:
        seen.add(cur)
        parent = items_by_id[cur]
        if parent.get("title"):
            labels.append(parent["title"])
        cur = parent.get("parentId")
    labels.append(own_label)
    for lbl in labels:
        b = detect_bucket(lbl, fallback="")
        if b:
            return b
    return "general"


def safe_filename(title, att_id, ext=".pdf"):
    clean = scrub_text(title or "document")
    clean = re.sub(r"\.(pdf|docx|doc|pptx|png|jpe?g|webp)$", "", clean, flags=re.I)
    clean = re.sub(r'[\\/:*?"<>|\r\n\t]+', " ", clean)
    clean = re.sub(r"\s+", " ", clean).strip(" ._-")
    if not clean:
        clean = "document"
    clean = clean[:80].strip(" ._-")
    suffix = str(att_id)[-6:] if att_id else "toddle"
    return f"{clean}_{suffix}{ext}"


def credential_shape_and_expiry(token):
    """Diagnostic only: inspect shape and expiry without logging claims or verifying a signature."""
    if token.lower().startswith("bearer "):
        return "duplicate-bearer-prefix"
    parts = token.split(".")
    if len(parts) != 3 or any(not re.fullmatch(r"[A-Za-z0-9_-]+", part) for part in parts):
        return "invalid-jwt-shape"
    try:
        payload = base64.urlsafe_b64decode(parts[1] + "=" * (-len(parts[1]) % 4))
        claims = json.loads(payload)
        exp = claims.get("exp") if isinstance(claims, dict) else None
    except (ValueError, UnicodeDecodeError):
        return "invalid-jwt-payload"
    if type(exp) not in (int, float) or not (float("-inf") < exp < float("inf")):
        return "expiry-unavailable"
    return "expired" if exp <= time.time() else "expiry-in-future"


def access_error_details(error, token):
    headers = error.headers or {}
    media_type = headers.get("Content-Type", "").split(";", 1)[0].strip().lower()
    if media_type == "application/json" or media_type.endswith("+json"):
        response_kind = "json"
    elif media_type == "text/html":
        response_kind = "html"
    else:
        response_kind = "other" if media_type else "unknown"
    challenge = headers.get("CF-Mitigated", "").strip().lower() == "challenge"
    request_id = any(headers.get(key) for key in ("X-Request-ID", "X-Correlation-ID", "X-Amzn-RequestId", "CF-Ray"))
    return (
        f"status={error.code} response={response_kind} "
        f"edge_challenge={'yes' if challenge else 'no'} "
        f"request_id_present={'yes' if request_id else 'no'} "
        f"credential={credential_shape_and_expiry(token)}"
    )


def response_list(data, op_name, *path, allow_null_parent=False):
    """Return a verified list from a successful GraphQL response.

    An absent field is not an empty feed. Some courses have no flow wrapper
    (explicit null), which is valid only for that nullable parent.
    """
    val = data
    for pos, key in enumerate(path):
        if not isinstance(val, dict) or key not in val:
            raise RuntimeError(f"TODDLE_RESPONSE_ERROR op={op_name} missing {'.'.join(path[:pos+1])}")
        val = val[key]
        if (allow_null_parent and pos == 1 and len(path) > 2 and val is None):
            return []
    if not isinstance(val, list):
        raise RuntimeError(f"TODDLE_RESPONSE_ERROR op={op_name} invalid {'.'.join(path)} list")
    return val


def response_ids(records, op_name, *, edge_nodes=False):
    """Reject malformed/duplicate records, not merely an incomplete-looking count."""
    out = []
    for rec in records:
        if edge_nodes:
            rec = rec.get("node") if isinstance(rec, dict) else None
        if not isinstance(rec, dict) or not rec.get("id"):
            raise RuntimeError(f"TODDLE_RESPONSE_ERROR op={op_name} missing record id")
        out.append(str(rec["id"]))
    if len(set(out)) != len(out):
        raise RuntimeError(f"TODDLE_RESPONSE_ERROR op={op_name} duplicate record ids")
    return out


class ToddleClient:
    def __init__(self, jwt):
        if not jwt:
            raise RuntimeError("TODDLE_JWT environment variable is missing")
        self.jwt = jwt.strip()

    def gql(self, op_name, variables):
        payload = json.dumps({
            "operationName": op_name,
            "variables": variables,
            "query": QUERIES[op_name],
        }).encode("utf-8")
        req = urllib.request.Request(
            ENDPOINT,
            data=payload,
            headers={
                "authorization": f"Bearer {self.jwt}",
                "content-type": "application/json",
                "x-tod-lang": "en",
                "x-tod-source": "MOBILE",
                "user-agent": "okhttp/4.12.0",
            },
            method="POST",
        )
        for attempt in range(2):
            try:
                with urllib.request.urlopen(req, timeout=25) as resp:
                    body = json.loads(resp.read().decode("utf-8"))
                    # GraphQL can return HTTP 200 with partial data and errors.
                    # Do not publish that partial snapshot as a successful sync,
                    # or include potentially private provider error messages in logs.
                    if not isinstance(body, dict) or not isinstance(body.get("data"), dict):
                        raise RuntimeError(f"TODDLE_RESPONSE_ERROR op={op_name} invalid data")
                    if body.get("errors"):
                        raise RuntimeError(f"TODDLE_RESPONSE_ERROR op={op_name} GraphQL errors")
                    return body["data"]
            except urllib.error.HTTPError as e:
                if e.code in (401, 403):
                    print(f"TODDLE_AUTH_ERROR={e.code}", file=sys.stderr)
                    print(f"TODDLE_ACCESS op={op_name} {access_error_details(e, self.jwt)}", file=sys.stderr)
                    raise
                if e.code in (429, 500, 502, 503, 504) and attempt == 0:
                    time.sleep(1.5)
                    continue
                print(f"TODDLE_HTTP_ERROR op={op_name} code={e.code}", file=sys.stderr)
                raise


def is_sparse_checkout():
    try:
        res = subprocess.run(
            ["git", "-C", str(ROOT), "config", "--bool", "core.sparseCheckout"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        return res.returncode == 0 and res.stdout.strip().lower() == "true"
    except (OSError, subprocess.SubprocessError):
        return False


def load_tracked_paths():
    if not is_sparse_checkout():
        return set()
    try:
        res = subprocess.run(
            ["git", "-C", str(ROOT), "ls-tree", "-r", "-z", "--name-only", "HEAD"],
            capture_output=True,
            timeout=15,
            check=False,
        )
        if res.returncode != 0:
            return set()
        return {p.decode("utf-8", errors="surrogateescape") for p in res.stdout.split(b"\0") if p}
    except (OSError, subprocess.SubprocessError):
        return set()


def materialize_sparse_checkout():
    if not is_sparse_checkout():
        return False
    res = subprocess.run(
        ["git", "-C", str(ROOT), "sparse-checkout", "disable"],
        capture_output=True,
        text=True,
        timeout=180,
        check=False,
    )
    if res.returncode != 0:
        raise RuntimeError(f"git sparse-checkout disable failed: {res.stderr.strip()[:300]}")
    return True


def source_exists(rel_path, tracked_paths=None):
    if not rel_path:
        return False
    if (ROOT / rel_path).exists():
        return True
    return bool(tracked_paths and rel_path in tracked_paths)


def _sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(262144)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


# Hand-added school files live flat in the subject folder as B/M/A/W/R + two digits.
FLAT_SCHOOL_FILE_RE = re.compile(r"^grade-[0-9]+/[^/]+/[BMAWR][0-9]{2}-[^/]+$")
# Toddle downloads live in grade-N/<subject>/toddle/<bucket>/ (older ones in sources/toddle/).
TODDLE_DIR_RE = re.compile(r"^grade-[0-9]+/[^/]+/toddle/")


def is_school_source(rel):
    return "/sources/" in f"/{rel}" or bool(TODDLE_DIR_RE.match(rel)) or bool(FLAT_SCHOOL_FILE_RE.match(rel))


def index_existing_pdfs(grade):
    hashes = {}
    grade_dir = ROOT / grade
    if not grade_dir.exists():
        return hashes
    for p in grade_dir.rglob("*"):
        if not p.is_file() or p.suffix.lower() not in ALLOWED_EXTS:
            continue
        rel = p.relative_to(ROOT).as_posix()
        if not is_school_source(rel):
            continue
        hashes[_sha256_file(p)] = rel
    return hashes


def index_verified_source_hashes(grade):
    """Use the extraction manifest only when every source matches the Git index.

    In a sparse checkout the index knows which files exist without fetching their
    blobs. Local edits, untracked files, and incomplete caches use the old scan.
    """
    try:
        manifest = json.loads((ROOT / "docs/text/manifest.json").read_text(encoding="utf-8"))
        if not isinstance(manifest, dict):
            return None
        pathspecs = [f":(glob){grade}/**/sources/**", f":(glob){grade}/*/[BMAWR][0-9][0-9]-*", f":(glob){grade}/*/toddle/**"]

        def git(*args):
            return subprocess.check_output(
                ["git", "-C", str(ROOT), *args, "--", *pathspecs], timeout=15,
            )

        if git("status", "--porcelain", "-z", "--untracked-files=all"):
            return None
        hashes = {}
        for record in git("ls-files", "--stage", "-z").split(b"\0"):
            if not record:
                continue
            metadata, raw_path = record.split(b"\t", 1)
            mode, blob, stage = metadata.decode("ascii").split()
            rel = os.fsdecode(raw_path)
            if Path(rel).suffix.lower() not in ALLOWED_EXTS:
                continue
            entry = manifest.get(rel)
            if (mode not in {"100644", "100755"} or stage != "0"
                    or not isinstance(entry, dict) or entry.get("sourceBlob") != blob):
                return None
            digest = entry.get("sha256")
            if not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest):
                return None
            hashes[digest] = rel
        return hashes
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


class LazyHashIndex:
    """Defers scanning and hashing existing grade source files until a new attachment needs dedup."""

    def __init__(self, grade):
        self.grade = grade
        self._hashes = None

    @property
    def loaded(self):
        return self._hashes is not None

    def _ensure_loaded(self):
        if self._hashes is None:
            if is_sparse_checkout():
                self._hashes = index_verified_source_hashes(self.grade)
            if self._hashes is None:
                materialize_sparse_checkout()
                self._hashes = index_existing_pdfs(self.grade)
        return self._hashes

    def __contains__(self, digest):
        return digest in self._ensure_loaded()

    def __getitem__(self, digest):
        return self._ensure_loaded()[digest]

    def __setitem__(self, digest, rel_path):
        self._ensure_loaded()[digest] = rel_path

    def get(self, digest, default=None):
        return self._ensure_loaded().get(digest, default)


def load_manifest(grade):
    p = ROOT / grade / "toddle-pdfs.json"
    if not p.exists():
        return {}
    data = json.loads(p.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"{p} must contain a JSON object")
    return data


def save_manifest(grade, manifest):
    p = ROOT / grade / "toddle-pdfs.json"
    new_text = json.dumps(manifest, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    if p.exists() and p.read_text(encoding="utf-8") == new_text:
        return False
    p.write_text(new_text, encoding="utf-8")
    return True


def _find_manifest_hash(manifest, digest, tracked_paths=None):
    for rec in manifest.values():
        if isinstance(rec, dict) and rec.get("sha256") == digest:
            sp = rec.get("sourcePath")
            if sp and source_exists(sp, tracked_paths):
                return sp
    return None


def archive_pdf(grade, subject_slug, bucket, att_id, url, title, manifest, existing_hashes, ext=".pdf", tracked_paths=None):
    if not att_id or not url:
        return None, False
    att_id = str(att_id)
    if att_id in manifest:
        rec = manifest[att_id]
        sp = rec.get("sourcePath")
        if sp and source_exists(sp, tracked_paths):
            return rec, False
        if is_final_record(rec):
            return rec, False

    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            try:
                advertised_size = int(r.headers.get("Content-Length", ""))
            except ValueError:
                advertised_size = None  # Fall back to the bounded body read below.
            if advertised_size is not None and advertised_size > MAX_PDF_BYTES:
                rec = _skipped_large(subject_slug, title)
                manifest[att_id] = rec
                return rec, False
            data = r.read(MAX_PDF_BYTES + 1)
            if len(data) > MAX_PDF_BYTES:
                rec = _skipped_large(subject_slug, title)
                manifest[att_id] = rec
                return rec, False
        if ext == ".pdf" and not data.startswith(b"%PDF"):
            rec = {"status": "not_pdf", "sourcePath": None}
            manifest[att_id] = rec
            return rec, False
        if ext in (".docx", ".pptx") and not data.startswith(b"PK\x03\x04"):
            rec = {"status": "invalid_office", "sourcePath": None}
            manifest[att_id] = rec
            return rec, False
        if ext == ".doc" and not data.startswith(b"\xd0\xcf\x11\xe0"):
            rec = {"status": "invalid_doc", "sourcePath": None}
            manifest[att_id] = rec
            return rec, False
        if ext == ".png" and not data.startswith(b"\x89PNG"):
            rec = {"status": "invalid_png", "sourcePath": None}
            manifest[att_id] = rec
            return rec, False
        if ext in (".jpg", ".jpeg") and not data.startswith(b"\xff\xd8\xff"):
            rec = {"status": "invalid_jpeg", "sourcePath": None}
            manifest[att_id] = rec
            return rec, False
        if ext == ".webp" and not (len(data) >= 12 and data.startswith(b"RIFF") and data[8:12] == b"WEBP"):
            rec = {"status": "invalid_webp", "sourcePath": None}
            manifest[att_id] = rec
            return rec, False

        digest = hashlib.sha256(data).hexdigest()
        manifest_hit = _find_manifest_hash(manifest, digest, tracked_paths)
        if manifest_hit:
            rec = {"status": "existing", "sha256": digest, "sourcePath": manifest_hit}
            manifest[att_id] = rec
            return rec, False
        if digest in existing_hashes:
            rec = {"status": "existing", "sha256": digest, "sourcePath": existing_hashes[digest]}
            manifest[att_id] = rec
            return rec, False

        dest_dir = ROOT / grade / subject_slug / "toddle" / bucket
        dest_dir.mkdir(parents=True, exist_ok=True)
        fname = safe_filename(title, att_id, ext)
        dest_path = dest_dir / fname
        dest_path.write_bytes(data)
        rel = dest_path.relative_to(ROOT).as_posix()
        existing_hashes[digest] = rel
        rec = {"status": "archived", "sha256": digest, "sourcePath": rel, "bucket": bucket}
        manifest[att_id] = rec
        return rec, True
    except Exception as e:
        return {"status": f"error:{type(e).__name__}", "sourcePath": None}, False


def fetch_class_announcements(client, student_id, course_id, course_title, limit=15):
    variables = {
        "getFilteredAnnouncementsCount": False,
        "isRecipientsVisible": False,
        "organizationId": ORG_ID,
        "first": limit,
        "createdBy": "OTHERS",
        "states": ["PUBLISHED"],
        "orderBy": "PUBLISHED_AT",
        "orderByDirection": "DESC",
        "academicYearId": ACADEMIC_YEAR_ID,
        "studentIds": [student_id],
        "courseIds": [course_id],
        "createdIn": "CLASS",
        "curriculumProgramIds": [PROGRAM_ID],
        "createdAfter": "2026-08-08T21:00:00.000Z",
        "createdBefore": "2027-08-10T20:59:59.999Z",
    }
    # Follow the actual Toddle cursor, not the stale 15-post window.
    # Keep the first (newest) copy when a new post shifts page boundaries.
    out = []
    seen_ids = set()
    seen_cursors = set()
    for _page in range(MAX_ANNOUNCEMENT_PAGES):
        data = client.gql("getAnnouncementsFeed", dict(variables))
        edges = response_list(data, "getAnnouncementsFeed", "node", "circularFeedV3", "edges")
        response_ids(edges, "getAnnouncementsFeed", edge_nodes=True)
        if len(edges) > limit:
            raise RuntimeError("TODDLE_RESPONSE_ERROR op=getAnnouncementsFeed page exceeded limit")
        page_info = data["node"]["circularFeedV3"].get("pageInfo")
        if not isinstance(page_info, dict) or type(page_info.get("hasNextPage")) is not bool:
            raise RuntimeError("TODDLE_RESPONSE_ERROR op=getAnnouncementsFeed invalid pageInfo")
        added = 0
        for e in edges:
            n = e["node"]
            key = str(n["id"])
            if key in seen_ids:
                continue
            seen_ids.add(key)
            added += 1
            atts = []
            for a in n.get("attachments") or []:
                att_id = a.get("id")
                att_name = scrub_text(a.get("name"))
                mime = a.get("mimeType") or ""
                surl = a.get("signedUrl") or a.get("url") or ""
                att_entry = {"id": att_id, "name": att_name, "mimeType": mime}
                ext = detect_ext(mime, att_name, surl)
                if att_id and surl and ext:
                    att_entry["_signedUrl"] = surl
                    att_entry["_ext"] = ext
                elif att_id and surl and mime:
                    att_entry["_unsupported"] = True
                atts.append(att_entry)
            out.append({
                "id": n.get("id"),
                "course": course_title,
                "subject": course_to_subject_slug(course_title),
                "title": scrub_text(n.get("title")),
                "description": scrub_text(n.get("description"))[:1500],
                "publishedAt": n.get("publishedAt"),
                "updatedAt": n.get("updatedAt"),
                "attachments": atts,
            })
        if not page_info["hasNextPage"]:
            return out
        cursor = page_info.get("endCursor")
        if not isinstance(cursor, str) or not cursor or cursor in seen_cursors:
            raise RuntimeError("TODDLE_RESPONSE_ERROR op=getAnnouncementsFeed cursor did not advance")
        if not added:
            raise RuntimeError("TODDLE_RESPONSE_ERROR op=getAnnouncementsFeed page made no progress")
        seen_cursors.add(cursor)
        variables["after"] = cursor
    raise RuntimeError("TODDLE_RESPONSE_ERROR op=getAnnouncementsFeed page safety bound reached")

def fetch_courses(client, student_id):
    data = client.gql("getUserCourses", {
        "isCurriculumProgramFree": False,
        "id": student_id,
        "type": "STUDENT",
        "filters": {
            "curriculumProgramIds": [PROGRAM_ID],
            "archivalState": "ALL",
            "includeRemovedCoursesForStudent": False,
        },
        "courseGradeFilters": {"academicYearId": ACADEMIC_YEAR_ID},
    })
    courses = response_list(data, "getUserCourses", "node", "courses")
    response_ids(courses, "getUserCourses")
    return [{"id": c.get("id"), "title": scrub_text(c.get("title"))} for c in courses]


def fetch_course_plan(client, course_id, student_id):
    data = client.gql("getEntireCourseFlowFeed", {
        "skipAssessmentFields": True,
        "includeCourseSyncStatus": False,
        "skipSyncStatus": True,
        "id": course_id,
        "type": "COURSE",
        "filters": {
            "searchText": "",
            "unitTypes": [],
            "sharedWith": [],
            "itemTypes": ["FOLDER", "ASSESSMENT", "UNIT_PLAN", "FILE"],
            "classIds": [course_id],
            "subjects": [],
            "assessmentFilters": {"assessmentType": [], "groupTypes": [], "studentAssignmentStatus": []},
            "attachmentTypes": [],
            "createdBy": [],
            "shouldShowSharedItemsOnly": False,
            "studentIds": [student_id],
        },
        "syncedBluePrintItemFilters": {"learningCourseId": course_id},
        "stateFilters": {"classIds": []},
        "assessmentFieldUids": ["subjects", "learningStandardUBD", "pace"],
    })
    edges = response_list(data, "getEntireCourseFlowFeed", "node", "classFlowFeedWrapper",
                          "learningCourseFlowFeed", "edges", allow_null_parent=True)
    response_ids(edges, "getEntireCourseFlowFeed", edge_nodes=True)
    node_ids = [e["node"]["id"] for e in edges]

    hydrated = []
    for i in range(0, len(node_ids), 40):
        chunk = node_ids[i : i + 40]
        mdata = client.gql("getCourseFlowMultiNode", {
            "skipAssignedStudents": True,
            "includeCourseSyncStatus": False,
            "ids": chunk,
            "syncedBluePrintItemFilters": {"learningCourseId": course_id},
        })
        nodes = response_list(mdata, "getCourseFlowMultiNode", "multiNode")
        ids = response_ids(nodes, "getCourseFlowMultiNode")
        if set(ids) != set(map(str, chunk)):
            raise RuntimeError("TODDLE_RESPONSE_ERROR op=getCourseFlowMultiNode incomplete hydration")
        for n in nodes:
            item = n.get("item") or {}
            title = n.get("label") or ""
            if isinstance(item.get("title"), dict):
                title = item["title"].get("text") or title
            elif isinstance(item.get("title"), str):
                title = item["title"] or title
            elif item.get("attachmentTitle"):
                title = item["attachmentTitle"]
            elif item.get("name"):
                title = item["name"]

            entry = {
                "id": n.get("id"),
                "type": n.get("resourceType"),
                "depth": n.get("depth"),
                "parentId": (n.get("parent") or {}).get("id"),
                "title": scrub_text(title),
            }
            if item.get("mimeType"):
                entry["mimeType"] = item.get("mimeType")
            if item.get("name"):
                entry["fileName"] = scrub_text(item.get("name"))
            mime = item.get("mimeType") or ""
            surl = item.get("signedUrl") or item.get("url") or ""
            att_id = item.get("id")
            ext = detect_ext(mime, item.get("name"), surl)
            if att_id and surl and ext:
                entry["attachmentId"] = att_id
                entry["_signedUrl"] = surl
                entry["_ext"] = ext
            elif att_id and surl and mime:
                # A real file of a type the sync does not save (audio, video, ...).
                # Text notes carry no file type; their text is already in the title.
                entry["_unsupported"] = True
            hydrated.append(entry)
    return hydrated


def load_previous_updates(grade):
    """Read the last recorded updates.json; fail loudly rather than overwrite a corrupt record."""
    p = ROOT / grade / "updates.json"
    if not p.exists():
        return {}
    data = json.loads(p.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"{p} must contain a JSON object")
    return data


def merge_announcements(fresh, previous):
    """Union announcements by id so posts that fall out of the capped feed stay recorded.

    The fresh copy wins for any id seen in both. Newest first by publishedAt.
    """
    merged = {}
    for a in previous or []:
        if isinstance(a, dict) and a.get("id"):
            merged[a["id"]] = a
    no_id = []
    for a in fresh:
        if a.get("id"):
            merged[a["id"]] = a
        else:
            no_id.append(a)
    out = list(merged.values()) + no_id
    out.sort(key=lambda x: x.get("publishedAt") or "", reverse=True)
    return out


def write_if_changed(path, content):
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists() and p.read_text(encoding="utf-8") == content:
        return False
    p.write_text(content, encoding="utf-8")
    return True


def write_updates_if_changed(path, base_payload):
    p = Path(path)
    if p.exists():
        try:
            existing = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            existing = None
        if isinstance(existing, dict) and isinstance(existing.get("syncedAt"), str) and existing["syncedAt"].strip():
            existing_cmp = {k: v for k, v in existing.items() if k != "syncedAt"}
            if json.dumps(existing_cmp, sort_keys=True, ensure_ascii=False) == json.dumps(
                base_payload, sort_keys=True, ensure_ascii=False
            ):
                return False
    full_payload = {
        **base_payload,
        "syncedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    return write_if_changed(p, json.dumps(full_payload, indent=2, ensure_ascii=False) + "\n")


def build_summary_md(grade_data, report=None):
    lines = [
        "# Latest School Updates (Sanitized)",
        "",
        "Auto-synced from Toddle (Class Announcements and Course Plans only; school-wide circulars excluded).",
        "",
    ]
    for grade in ["grade-6", "grade-5"]:
        g = grade_data[grade]
        lines.append(f"## {grade.upper()}")
        lines.append("### Recent Class Announcements")
        for a in g["announcements"][:12]:
            pub = (a.get("publishedAt") or "")[:10]
            subj = a.get("subject", "")
            att_links = [
                f"[{(os.path.splitext(att['sourcePath'])[1].lstrip('.') or 'pdf').upper()}]({att['sourcePath']})"
                for att in (a.get("attachments") or [])
                if att.get("sourcePath")
            ]
            suffix = f" ({', '.join(att_links)})" if att_links else ""
            lines.append(f"- **{pub} · {subj}** — {a['title']}{suffix}")
        lines.append("")
        skipped = []
        for a in g["announcements"]:
            for att in a.get("attachments") or []:
                if att.get("pdfStatus") == "skipped_large":
                    att_subj = resolve_attachment_subject(a.get("subject", ""), a.get("title") or "", att.get("name") or "")
                    skipped.append((att_subj, att.get("name") or a.get("title") or att.get("id")))
        for c in g["courses"]:
            c_subj = course_to_subject_slug(c.get("title"))
            for it in c.get("items") or []:
                if it.get("pdfStatus") == "skipped_large":
                    it_subj = resolve_attachment_subject(c_subj, it.get("title") or "", it.get("fileName") or "")
                    skipped.append((it_subj, it.get("title") or it.get("fileName") or it.get("attachmentId")))
        if skipped:
            lines.append(f"### Large Attachments Skipped (>{MAX_PDF_BYTES // (1024 * 1024)} MB — Manual Upload Needed)")
            for subj, label in skipped:
                lines.append(f"- **{subj}** — {label}")
            lines.append("")
        invalid = []
        for a in g["announcements"]:
            for att in a.get("attachments") or []:
                status = att.get("pdfStatus") or ""
                if status == "not_pdf" or status.startswith("invalid_"):
                    subject = resolve_attachment_subject(a.get("subject", ""), a.get("title") or "", att.get("name") or "")
                    invalid.append((subject, att.get("name") or a.get("title") or "unnamed attachment", status))
        for c in g["courses"]:
            subject = course_to_subject_slug(c.get("title"))
            for it in c.get("items") or []:
                status = it.get("pdfStatus") or ""
                if status == "not_pdf" or status.startswith("invalid_"):
                    it_subj = resolve_attachment_subject(subject, it.get("title") or "", it.get("fileName") or "")
                    invalid.append((it_subj, it.get("title") or it.get("fileName") or "unnamed attachment", status))
        if invalid:
            lines.append("### Invalid Attachments (not archived; investigate before retrying)")
            for subject, label, status in sorted(set(invalid)):
                lines.append(f"- **{subject}** — {label} ({status})")
            lines.append("")
        for key, heading in (
            ("errors", "### Download Errors (retried next run)"),
            ("unsupported", "### Attachments Not Saved (file type not archived)"),
        ):
            rows = [r for r in (report or {}).get(key, []) if r["grade"] == grade]
            if rows:
                lines.append(heading)
                for r in rows:
                    detail = r["status"] if key == "errors" else (r["mimeType"] or "unknown type")
                    lines.append(f"- **{r['subject']}** — {r['title']} ({detail})")
                lines.append("")
        lines.append("### Course Plan Item Counts")
        for c in g["courses"]:
            lines.append(f"- **{c['title']}**: {len(c.get('items', []))} items")
        lines.append("")
    return "\n".join(lines)


def main():
    client = ToddleClient(os.environ.get("TODDLE_JWT", ""))
    tracked_paths = load_tracked_paths()
    grade_data = {}
    new_pdfs = []
    report = {"unsupported": [], "errors": [], "invalid": []}

    def note_outcome(grade, subject, label, mime, status):
        entry = {"grade": grade, "subject": subject, "title": label or "", "mimeType": mime or "", "status": status}
        if status == "unsupported_type":
            report["unsupported"].append(entry)
        elif status.startswith("error:"):
            report["errors"].append(entry)
        elif status == "not_pdf" or status.startswith("invalid_"):
            report["invalid"].append(entry)

    for grade, sid in STUDENTS.items():
        previous = load_previous_updates(grade)
        prev_courses = {
            pc.get("id"): pc for pc in previous.get("courses") or []
            if isinstance(pc, dict) and pc.get("id")
        }
        # Only subject courses are synced; posts from courses that map to no subject are skipped.
        courses = [
            c for c in fetch_courses(client, sid)
            if not is_excluded_course(grade, c.get("title")) and course_to_subject_slug(c.get("title")) != "schedules"
        ]
        if not courses and prev_courses:
            raise RuntimeError(f"TODDLE_RESPONSE_ERROR grade={grade} all known courses disappeared")
        manifest = load_manifest(grade)
        existing_hashes = LazyHashIndex(grade)
        all_class_announcements = []

        def fetch_course_data(course):
            return (
                fetch_class_announcements(client, sid, course["id"], course["title"]),
                fetch_course_plan(client, course["id"], sid),
            )

        if len(courses) > 1 and FETCH_WORKERS > 1:
            with ThreadPoolExecutor(max_workers=min(FETCH_WORKERS, len(courses))) as pool:
                course_data = list(pool.map(fetch_course_data, courses))
        else:
            course_data = [fetch_course_data(c) for c in courses]

        for c, (c_anns, items) in zip(courses, course_data):
            subj = course_to_subject_slug(c.get("title"))
            if not items and (prev_courses.get(c.get("id")) or {}).get("items"):
                raise RuntimeError(f"TODDLE_RESPONSE_ERROR grade={grade} subject={subj} populated plan disappeared")
            # 1. Per-subject Class Announcements (createdIn=CLASS)
            for a in c_anns:
                ym = (a.get("publishedAt") or "")[:7] or "general"
                bucket = detect_bucket(a.get("title"), fallback=f"announcements/{ym}")
                for att in a.get("attachments") or []:
                    surl = att.pop("_signedUrl", None)
                    ext = att.pop("_ext", ".pdf")
                    if att.pop("_unsupported", False):
                        att["pdfStatus"] = "unsupported_type"
                        note_outcome(grade, subj, att.get("name") or a.get("title"), att.get("mimeType"), "unsupported_type")
                        continue
                    if surl and att.get("id"):
                        att_subj = resolve_attachment_subject(subj, a.get("title") or "", att.get("name") or "")
                        rec, added = archive_pdf(
                            grade, att_subj, bucket, att["id"], surl,
                            att.get("name") or a.get("title"), manifest, existing_hashes,
                            ext=ext, tracked_paths=tracked_paths,
                        )
                        if rec:
                            att["pdfStatus"] = rec["status"]
                            note_outcome(grade, att_subj, att.get("name") or a.get("title"), att.get("mimeType"), rec["status"])
                            if rec.get("sourcePath"):
                                att["sourcePath"] = rec["sourcePath"]
                            if added:
                                new_pdfs.append(rec["sourcePath"])
            c["classAnnouncements"] = c_anns
            all_class_announcements.extend(c_anns)

            # 2. Course Plan items (sorted into week/folder buckets via parentId)
            items_by_id = {it["id"]: it for it in items if it.get("id")}
            pdf_items = [it for it in items if it.get("_signedUrl")]
            pending_items = []
            for it in pdf_items:
                att_id = str(it.get("attachmentId") or "")
                rec = manifest.get(att_id) if att_id else None
                sp = rec.get("sourcePath") if rec else None
                if rec and ((sp and source_exists(sp, tracked_paths)) or is_final_record(rec)):
                    it.pop("_signedUrl", None)
                    it.pop("_ext", None)
                    it["pdfStatus"] = rec["status"]
                    it_subj = resolve_attachment_subject(subj, it.get("title") or "", it.get("fileName") or "")
                    note_outcome(grade, it_subj, it.get("title") or it.get("fileName"), it.get("mimeType"), rec["status"])
                    if sp:
                        it["sourcePath"] = sp
                else:
                    pending_items.append(it)
            for it in pending_items[-MAX_RECENT_COURSE_PDFS:]:
                surl = it.pop("_signedUrl", None)
                ext = it.pop("_ext", ".pdf")
                bucket = resolve_item_bucket(it, items_by_id)
                it_subj = resolve_attachment_subject(subj, it.get("title") or "", it.get("fileName") or "")
                rec, added = archive_pdf(
                    grade, it_subj, bucket, it.get("attachmentId"), surl,
                    it.get("title") or it.get("fileName"), manifest, existing_hashes,
                    ext=ext, tracked_paths=tracked_paths,
                )
                if rec:
                    it["pdfStatus"] = rec["status"]
                    note_outcome(grade, it_subj, it.get("title") or it.get("fileName"), it.get("mimeType"), rec["status"])
                    if rec.get("sourcePath"):
                        it["sourcePath"] = rec["sourcePath"]
                    if added:
                        new_pdfs.append(rec["sourcePath"])
            for it in items:
                it.pop("_signedUrl", None)
                it.pop("_ext", None)
                if it.pop("_unsupported", False):
                    it["pdfStatus"] = "unsupported_type"
                    note_outcome(grade, subj, it.get("title") or it.get("fileName"), it.get("mimeType"), "unsupported_type")
            c["items"] = items

        for c in courses:
            prev_c = prev_courses.get(c.get("id")) or {}
            c["classAnnouncements"] = merge_announcements(
                c.get("classAnnouncements") or [], prev_c.get("classAnnouncements"),
            )
        all_class_announcements = merge_announcements(
            all_class_announcements, previous.get("announcements"),
        )
        save_manifest(grade, manifest)

        payload = {
            "grade": grade,
            "academicYear": "2026-2027",
            "announcements": all_class_announcements,
            "courses": courses,
        }
        grade_data[grade] = payload
        write_updates_if_changed(ROOT / grade / "updates.json", payload)

    write_if_changed(ROOT / "latest-summary.md", build_summary_md(grade_data, report))

    print(json.dumps({
        "new_pdfs_count": len(new_pdfs),
        "new_pdfs": new_pdfs,
        "unsupported_count": len(report["unsupported"]),
        "invalid_count": len(report["invalid"]),
        "invalid": report["invalid"],
        "errors": report["errors"],
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
