-- V2 additive one-time migration. Requires existing V1 family_study_rewards.
-- Preflight PRAGMA table_info('family_study_rewards'); apply only if multiplier is absent.
-- D1 ALTER ADD COLUMN does not support IF NOT EXISTS. Migration records/guard prevent repeats.
-- Old rows receive the default 1, preserving all historical coins and signed totals.
ALTER TABLE family_study_rewards ADD COLUMN multiplier INTEGER NOT NULL DEFAULT 1 CHECK(multiplier IN (1,20));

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
