-- One database shared by the three production Pages projects. Idempotent bootstrap.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS family_profiles (
  id TEXT PRIMARY KEY,
  grade INTEGER NOT NULL CHECK (grade IN (0,5,6)),
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('parent','child','friend')),
  verifier TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(grade,username),
  CHECK ((role='parent' AND grade=0 AND id='parent') OR (role='child' AND ((grade=5 AND id='child-5') OR (grade=6 AND id='child-6'))) OR (role='friend' AND grade IN (5,6)))
);
CREATE TABLE IF NOT EXISTS family_sessions (
  digest TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  site INTEGER NOT NULL CHECK(site IN (0,5,6)),
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS family_session_profile_idx ON family_sessions(profile_id);
CREATE INDEX IF NOT EXISTS family_session_expires_idx ON family_sessions(expires);
CREATE TABLE IF NOT EXISTS family_rate (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS family_rate_expires_idx ON family_rate(expires);
CREATE TABLE IF NOT EXISTS family_scores (
  profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  question TEXT NOT NULL,
  choice INTEGER NOT NULL,
  correct INTEGER NOT NULL CHECK(correct IN (0,1)),
  topic TEXT NOT NULL,
  recorded_at INTEGER NOT NULL,
  PRIMARY KEY(profile_id,path,question)
);
CREATE INDEX IF NOT EXISTS family_score_profile_date_idx ON family_scores(profile_id,recorded_at);
CREATE TABLE IF NOT EXISTS family_activity (
  profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  bucket INTEGER NOT NULL,
  path TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY(profile_id,bucket)
);
CREATE INDEX IF NOT EXISTS family_activity_day_idx ON family_activity(profile_id,day);
CREATE TABLE IF NOT EXISTS family_assignments (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  path TEXT NOT NULL,
  due TEXT NOT NULL,
  priority INTEGER NOT NULL CHECK(priority IN (0,1)),
  created_at INTEGER NOT NULL,
  done_at INTEGER
);
CREATE INDEX IF NOT EXISTS family_assignment_profile_idx ON family_assignments(profile_id,done_at);
CREATE TABLE IF NOT EXISTS family_targets (
  profile_id TEXT PRIMARY KEY REFERENCES family_profiles(id) ON DELETE CASCADE,
  minutes INTEGER NOT NULL CHECK(minutes BETWEEN 0 AND 240)
);

-- Only structured bookmarks, last route and verified reading/engine completion.
CREATE TABLE IF NOT EXISTS family_progress (
  profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(profile_id,key)
);
