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
