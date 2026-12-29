-- Private, bounded Grade 5 narrative writing submissions only. No rewards touched.
-- Keep only small replay identifiers, never old photos or old feedback.
CREATE TABLE IF NOT EXISTS family_writing_requests(
 id TEXT PRIMARY KEY CHECK(length(id)=32),
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE CHECK(profile_id='child-5'),
 submitted_at INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS family_writing_request_cap BEFORE INSERT ON family_writing_requests
WHEN (SELECT COUNT(*) FROM family_writing_requests WHERE profile_id=NEW.profile_id)>=256
BEGIN SELECT RAISE(ABORT,'writing submission limit reached'); END;
CREATE TABLE IF NOT EXISTS family_writing_submissions(
 id TEXT PRIMARY KEY CHECK(length(id)=32),
 profile_id TEXT NOT NULL UNIQUE REFERENCES family_profiles(id) ON DELETE CASCADE CHECK(profile_id='child-5'),
 status TEXT NOT NULL CHECK(status IN ('pending','reviewed')),
 submitted_at INTEGER NOT NULL,
 reviewed_at INTEGER,
 feedback TEXT,
 page_count INTEGER NOT NULL CHECK(page_count BETWEEN 1 AND 3),
 CHECK((status='pending' AND reviewed_at IS NULL AND feedback IS NULL) OR
       (status='reviewed' AND reviewed_at IS NOT NULL AND feedback IS NOT NULL AND reviewed_at>=submitted_at AND length(feedback) BETWEEN 1 AND 4000))
);
CREATE TABLE IF NOT EXISTS family_writing_photos(
 submission_id TEXT NOT NULL REFERENCES family_writing_submissions(id) ON DELETE CASCADE,
 page INTEGER NOT NULL CHECK(page BETWEEN 1 AND 3),
 jpeg_base64 TEXT NOT NULL CHECK(length(jpeg_base64) BETWEEN 16 AND 614400),
 PRIMARY KEY(submission_id,page)
);
CREATE TRIGGER IF NOT EXISTS family_writing_submit_guard BEFORE INSERT ON family_writing_submissions
WHEN NEW.status<>'pending' OR NOT EXISTS(SELECT 1 FROM family_writing_requests r WHERE r.id=NEW.id AND r.profile_id=NEW.profile_id AND r.submitted_at=NEW.submitted_at) OR NOT EXISTS(SELECT 1 FROM family_profiles p WHERE p.id=NEW.profile_id AND p.role='child' AND p.grade=5)
BEGIN SELECT RAISE(ABORT,'invalid writing submission'); END;
CREATE TRIGGER IF NOT EXISTS family_writing_review_guard BEFORE UPDATE ON family_writing_submissions
WHEN OLD.status<>'pending' OR NEW.status<>'reviewed' OR NEW.id<>OLD.id OR NEW.profile_id<>OLD.profile_id OR NEW.submitted_at<>OLD.submitted_at OR NEW.page_count<>OLD.page_count
BEGIN SELECT RAISE(ABORT,'invalid writing review'); END;
CREATE TRIGGER IF NOT EXISTS family_writing_photo_guard BEFORE INSERT ON family_writing_photos
WHEN NOT EXISTS(SELECT 1 FROM family_writing_submissions w WHERE w.id=NEW.submission_id AND w.status='pending' AND NEW.page<=w.page_count)
BEGIN SELECT RAISE(ABORT,'invalid writing photo'); END;
