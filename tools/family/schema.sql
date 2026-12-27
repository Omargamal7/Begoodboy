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

-- Additive migration on the SAME FAMILY_DB, before deploying Nile integration.
-- Existing Study Hub profiles, sessions, scores, progress, assignments are untouched.
CREATE TABLE IF NOT EXISTS family_nile_sessions (
  digest TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  site INTEGER NOT NULL CHECK(site IN (5,6)),
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS family_nile_session_profile_idx ON family_nile_sessions(profile_id);
CREATE INDEX IF NOT EXISTS family_nile_session_expires_idx ON family_nile_sessions(expires);
CREATE TABLE IF NOT EXISTS family_nile_saves (
  profile_id TEXT PRIMARY KEY REFERENCES family_profiles(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL CHECK(revision>=1),
  data TEXT NOT NULL,
  mutation_id TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS family_nile_events (
  profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('lesson','game','clubhouse')),
  action TEXT NOT NULL,
  code TEXT NOT NULL,
  label TEXT NOT NULL,
  correct INTEGER,
  total INTEGER,
  recorded_at INTEGER NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY(profile_id,event_id),
  CHECK((correct IS NULL AND total IS NULL) OR (correct>=0 AND total>=correct AND total<=10000))
);
CREATE INDEX IF NOT EXISTS family_nile_event_profile_day_idx ON family_nile_events(profile_id,day,kind);
CREATE INDEX IF NOT EXISTS family_nile_event_profile_time_idx ON family_nile_events(profile_id,recorded_at DESC,event_id);
-- Additive, idempotent migration; do not delete or backfill existing scores/saves.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS family_study_rewards (
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 path TEXT NOT NULL,
 question TEXT NOT NULL,
 choice INTEGER NOT NULL CHECK(choice BETWEEN 0 AND 99),
 coins INTEGER NOT NULL CHECK(coins IN (3,5)),
 multiplier INTEGER NOT NULL DEFAULT 1 CHECK(multiplier IN (1,20)),
 earned_at INTEGER NOT NULL,
 PRIMARY KEY(profile_id,path,question)
);

-- Shared, irreversible two-phase activation. Initially use the old rate until
-- all three Pages origins are confirmed to read the weighted receipt ledger.
CREATE TABLE IF NOT EXISTS family_study_reward_policy (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 multiplier INTEGER NOT NULL CHECK(multiplier IN (1,20))
);
INSERT INTO family_study_reward_policy(singleton,multiplier) SELECT 1,1
 WHERE NOT EXISTS(SELECT 1 FROM family_study_reward_policy WHERE singleton=1);
-- SQLite aborts the D1 batch if a stale worker tries the prior rate. The same
-- transaction then cannot insert a first score without its eligible grant.
CREATE TRIGGER IF NOT EXISTS family_study_reward_rate_guard
BEFORE INSERT ON family_study_rewards
WHEN NEW.multiplier <> COALESCE((SELECT multiplier FROM family_study_reward_policy WHERE singleton=1),0)
BEGIN
 SELECT RAISE(ABORT,'study reward policy changed; retry');
END;
CREATE TRIGGER IF NOT EXISTS family_study_reward_policy_no_downgrade
BEFORE UPDATE OF multiplier ON family_study_reward_policy
WHEN NEW.multiplier < OLD.multiplier
BEGIN
 SELECT RAISE(ABORT,'study reward policy cannot be downgraded');
END;
CREATE TRIGGER IF NOT EXISTS family_study_reward_policy_no_delete
BEFORE DELETE ON family_study_reward_policy
BEGIN
 SELECT RAISE(ABORT,'study reward policy cannot be deleted');
END;
CREATE TRIGGER IF NOT EXISTS family_study_reward_policy_no_replace_downgrade
BEFORE INSERT ON family_study_reward_policy
WHEN NEW.multiplier < COALESCE((SELECT multiplier FROM family_study_reward_policy WHERE singleton=1),1)
BEGIN
 SELECT RAISE(ABORT,'study reward policy cannot be downgraded');
END;
