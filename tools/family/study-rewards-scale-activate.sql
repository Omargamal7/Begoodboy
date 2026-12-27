-- Separate activation, NOT part of schema creation or migration.
-- Apply only after all three exact weighted-ledger backend deployments and
-- authenticated old-rate receipt checks have been verified. Idempotent once on.
UPDATE family_study_reward_policy SET multiplier=20
 WHERE singleton=1 AND multiplier=1
 AND (SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN (
  'family_study_reward_rate_guard',
  'family_study_reward_policy_no_downgrade',
  'family_study_reward_policy_no_delete',
  'family_study_reward_policy_no_replace_downgrade'
 ))=4
 AND NOT EXISTS(SELECT 1 FROM family_study_rewards WHERE multiplier<>1);
