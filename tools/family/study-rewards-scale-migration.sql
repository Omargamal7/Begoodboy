-- V2 additive one-time migration. Requires existing V1 family_study_rewards.
-- Preflight PRAGMA table_info('family_study_rewards'); apply only if multiplier is absent.
-- D1 ALTER ADD COLUMN does not support IF NOT EXISTS. Migration records/guard prevent repeats.
-- Old rows receive the default 1, preserving all historical coins and signed totals.
ALTER TABLE family_study_rewards ADD COLUMN multiplier INTEGER NOT NULL DEFAULT 1 CHECK(multiplier IN (1,20));
