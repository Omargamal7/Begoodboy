-- Additive, idempotent G5 special narrative verification. Apply AFTER
-- exam-bonus-migration.sql. Does not modify the original completion view,
-- existing observations, G6, first scores, ordinary rewards, or balances.
CREATE TABLE IF NOT EXISTS family_exam_writing_attestations(
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 exam TEXT NOT NULL CHECK(exam='en-2026-12-30-g5-p2'),
 task TEXT NOT NULL CHECK(task='parent:final-paper'),
 rubric TEXT NOT NULL CHECK(json_valid(rubric) AND json_type(rubric)='object'),
 recorded_at INTEGER NOT NULL,
 PRIMARY KEY(profile_id,exam,task),
 FOREIGN KEY(exam,task) REFERENCES family_exam_tasks(exam,task)
);
CREATE TRIGGER IF NOT EXISTS family_exam_writing_attestation_guard
BEFORE INSERT ON family_exam_writing_attestations
WHEN NOT EXISTS(
 SELECT 1 FROM family_exam_manifests m JOIN family_exam_tasks q ON q.exam=m.exam
 JOIN family_profiles p ON p.grade=m.grade
 WHERE m.exam=NEW.exam AND q.task=NEW.task AND q.kind='parent'
 AND m.grade=5 AND m.sealed=1 AND m.enabled=1
 AND (m.history_cutoff=0 OR m.history_frozen=1)
 AND NEW.recorded_at<=m.accept_until AND p.id=NEW.profile_id
 AND p.id='child-5' AND p.role='child'
) OR (SELECT COUNT(*) FROM json_each(NEW.rubric))<>8
 OR COALESCE(json_type(NEW.rubric,'$.independentFourParagraphs'),'')<>'true'
 OR COALESCE(json_type(NEW.rubric,'$.tense'),'')<>'true'
 OR COALESCE(json_type(NEW.rubric,'$.punctuationCapitals'),'')<>'true'
 OR COALESCE(json_type(NEW.rubric,'$.sentenceVariety'),'')<>'true'
 OR COALESCE(json_type(NEW.rubric,'$.pacingDetail'),'')<>'true'
 OR COALESCE(json_type(NEW.rubric,'$.dialogueChecked'),'')<>'true'
 OR COALESCE(json_type(NEW.rubric,'$.proofreadRevised'),'')<>'true'
 OR COALESCE(json_type(NEW.rubric,'$.correctionPractice8Stages'),'')<>'true'
BEGIN SELECT RAISE(ABORT,'observed writing correction rubric required'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_writing_attestation_immutable
BEFORE UPDATE ON family_exam_writing_attestations
BEGIN SELECT RAISE(ABORT,'writing attestation is immutable'); END;
-- Old observation path cannot mark this one task unless the separate full
-- writing attestation has been accepted. Other G5/G6 tasks stay unchanged.
CREATE TRIGGER IF NOT EXISTS family_exam_writing_observation_guard
BEFORE INSERT ON family_exam_observed
WHEN NEW.exam='en-2026-12-30-g5-p2' AND NEW.task='parent:final-paper'
 AND NOT EXISTS(SELECT 1 FROM family_exam_writing_attestations w
 WHERE w.profile_id=NEW.profile_id AND w.exam=NEW.exam AND w.task=NEW.task)
BEGIN SELECT RAISE(ABORT,'observed writing correction rubric required'); END;
-- Separate view excludes any old simplistic observation from G5 status/claim.
-- Original view remains untouched so G6 may operate independently.
CREATE VIEW IF NOT EXISTS family_exam_completed_writing AS
 SELECT profile_id,exam,task,proof FROM family_exam_completed
 WHERE NOT (exam='en-2026-12-30-g5-p2' AND task='parent:final-paper')
 UNION SELECT profile_id,exam,task,'observed' FROM family_exam_writing_attestations;
CREATE TRIGGER IF NOT EXISTS family_exam_writing_bonus_guard
BEFORE INSERT ON family_exam_bonuses
WHEN NEW.exam='en-2026-12-30-g5-p2'
 AND NOT EXISTS(SELECT 1 FROM family_exam_writing_attestations w
 WHERE w.profile_id=NEW.profile_id AND w.exam=NEW.exam AND w.task='parent:final-paper')
BEGIN SELECT RAISE(ABORT,'observed writing correction rubric required'); END;
