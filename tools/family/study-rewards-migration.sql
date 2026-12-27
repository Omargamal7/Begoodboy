-- Additive, idempotent migration; do not delete or backfill existing scores/saves.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS family_study_rewards (
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 path TEXT NOT NULL,
 question TEXT NOT NULL,
 choice INTEGER NOT NULL CHECK(choice BETWEEN 0 AND 99),
 coins INTEGER NOT NULL CHECK(coins IN (3,5)),
 earned_at INTEGER NOT NULL,
 PRIMARY KEY(profile_id,path,question)
);
