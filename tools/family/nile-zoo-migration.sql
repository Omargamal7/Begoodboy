-- Two free runs per profile per Cairo day. No entry cost, stakes or wallet debit.
-- Ledger keeps immutable banked/grand claims and opaque collectibles.
CREATE TABLE IF NOT EXISTS family_nile_zoo_runs(
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 day TEXT NOT NULL CHECK(length(day)=10),
 run INTEGER NOT NULL CHECK(run BETWEEN 1 AND 2),
 seed TEXT NOT NULL CHECK(length(seed)=64),
 level INTEGER NOT NULL DEFAULT 0 CHECK(level BETWEEN 0 AND 10),
 version INTEGER NOT NULL DEFAULT 0 CHECK(version BETWEEN 0 AND 11),
 state TEXT NOT NULL DEFAULT 'active' CHECK(state IN ('active','keeper','banked','grand')),
 pending INTEGER NOT NULL DEFAULT 0 CHECK(pending BETWEEN 0 AND 900),
 pending_items TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(pending_items) AND json_type(pending_items)='array' AND json_array_length(pending_items)<=4),
 history TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(history) AND json_type(history)='array' AND json_array_length(history)<=10),
 awarded INTEGER NOT NULL DEFAULT 0 CHECK(awarded BETWEEN 0 AND 1900),
 awarded_items TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(awarded_items) AND json_type(awarded_items)='array' AND json_array_length(awarded_items)<=5),
 credit_version INTEGER NOT NULL DEFAULT 0 CHECK(credit_version BETWEEN 0 AND 11),
 base_revision INTEGER,
 claimed_at INTEGER,
 PRIMARY KEY(profile_id,day,run)
);
CREATE TRIGGER IF NOT EXISTS family_nile_zoo_insert_guard
BEFORE INSERT ON family_nile_zoo_runs
WHEN NEW.level<>0 OR NEW.version<>0 OR NEW.state<>'active' OR NEW.pending<>0 OR NEW.pending_items<>'[]' OR NEW.history<>'[]' OR NEW.awarded<>0 OR NEW.awarded_items<>'[]' OR NEW.credit_version<>0 OR NEW.base_revision IS NOT NULL OR NEW.claimed_at IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM family_profiles WHERE id=NEW.profile_id AND grade IN (5,6) AND role IN ('child','friend'))
 OR (NEW.run=2 AND NOT EXISTS(SELECT 1 FROM family_nile_zoo_runs WHERE profile_id=NEW.profile_id AND day=NEW.day AND run=1 AND state<>'active'))
BEGIN SELECT RAISE(ABORT,'invalid new Zoo run'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_zoo_transition_guard
BEFORE UPDATE ON family_nile_zoo_runs
WHEN OLD.state<>'active' OR NEW.profile_id<>OLD.profile_id OR NEW.day<>OLD.day OR NEW.run<>OLD.run OR NEW.seed<>OLD.seed OR NEW.version<>OLD.version+1
 OR (NEW.state='active' AND (NEW.level<>OLD.level+1 OR NEW.level>=10 OR json_array_length(NEW.history)<>json_array_length(OLD.history)+1))
 OR (NEW.state='keeper' AND (NEW.level<>OLD.level OR NEW.pending<>0 OR NEW.pending_items<>'[]' OR json_array_length(NEW.history)<>json_array_length(OLD.history)+1))
 OR (NEW.state='banked' AND (NEW.level<>OLD.level OR NEW.level<1 OR NEW.history<>OLD.history OR NEW.awarded<>OLD.awarded+OLD.pending))
 OR (NEW.state='grand' AND (OLD.level<>9 OR NEW.level<>10 OR NEW.awarded<>OLD.awarded+OLD.pending+1000 OR json_array_length(NEW.history)<>10 OR NOT EXISTS(SELECT 1 FROM json_each(NEW.awarded_items) WHERE value='golden-star')))
 OR (NEW.state='active' AND NEW.level IN (3,6,9) AND NEW.awarded-OLD.awarded-OLD.pending NOT IN (0,50,100))
 OR NOT (
  -- Credit events are exactly checkpoints, early banking, and grand.
  ((NEW.state IN ('banked','grand') OR (NEW.state='active' AND NEW.level IN (3,6,9))) AND NEW.credit_version=NEW.version AND NEW.credit_version>OLD.credit_version)
  OR ((NEW.state='keeper' OR (NEW.state='active' AND NEW.level NOT IN (3,6,9))) AND NEW.credit_version=OLD.credit_version AND NEW.base_revision IS OLD.base_revision AND NEW.claimed_at IS OLD.claimed_at AND NEW.awarded=OLD.awarded AND NEW.awarded_items=OLD.awarded_items)
 )
 OR (NEW.state='active' AND NEW.level NOT IN (3,6,9) AND NEW.pending-OLD.pending NOT IN (0,50,100))
 OR (NEW.credit_version>OLD.credit_version AND (
 NEW.pending<>0 OR NEW.pending_items<>'[]' OR NEW.base_revision IS NULL OR NEW.claimed_at IS NULL OR NEW.awarded<OLD.awarded
 OR EXISTS(SELECT 1 FROM json_each(OLD.awarded_items) old WHERE NOT EXISTS(SELECT 1 FROM json_each(NEW.awarded_items) new WHERE new.value=old.value))
 OR EXISTS(SELECT 1 FROM json_each(OLD.pending_items) old WHERE NOT EXISTS(SELECT 1 FROM json_each(NEW.awarded_items) new WHERE new.value=old.value))
 OR NOT EXISTS(SELECT 1 FROM family_nile_saves s WHERE s.profile_id=NEW.profile_id AND s.revision=NEW.base_revision AND s.revision<9007199254740991
 AND json_type(s.data,'$.all.house.coins')='integer' AND json_extract(s.data,'$.all.house.coins') BETWEEN 0 AND 9007199254740991-(NEW.awarded-OLD.awarded)
 AND (json_type(s.data,'$.all.house.zooRewardTotal') IS NULL OR json_type(s.data,'$.all.house.zooRewardTotal')='integer')
 AND COALESCE(json_extract(s.data,'$.all.house.zooRewardTotal'),0)=(SELECT COALESCE(SUM(awarded),0) FROM family_nile_zoo_runs WHERE profile_id=NEW.profile_id)
 AND length(CAST(json_set(s.data,'$.all.house.coins',json_extract(s.data,'$.all.house.coins')+(NEW.awarded-OLD.awarded),'$.all.house.zooRewardTotal',COALESCE(json_extract(s.data,'$.all.house.zooRewardTotal'),0)+(NEW.awarded-OLD.awarded)) AS BLOB))<=524288
 )))
BEGIN SELECT RAISE(ABORT,'invalid Zoo run transition'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_zoo_claim_credit
AFTER UPDATE ON family_nile_zoo_runs
WHEN OLD.state='active' AND NEW.credit_version>OLD.credit_version
BEGIN
 UPDATE family_nile_saves SET revision=NEW.base_revision+1,
 data=json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')+(NEW.awarded-OLD.awarded),'$.all.house.zooRewardTotal',COALESCE(json_extract(data,'$.all.house.zooRewardTotal'),0)+(NEW.awarded-OLD.awarded)),
 mutation_id='zooReward_'||NEW.day||'_'||NEW.run||'_'||NEW.credit_version,updated_at=NEW.claimed_at
 WHERE profile_id=NEW.profile_id AND revision=NEW.base_revision;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM family_nile_saves WHERE profile_id=NEW.profile_id AND revision=NEW.base_revision+1 AND mutation_id='zooReward_'||NEW.day||'_'||NEW.run||'_'||NEW.credit_version) THEN RAISE(ABORT,'Zoo bonus credit failed') END;
END;
CREATE TRIGGER IF NOT EXISTS family_nile_zoo_run_no_delete
BEFORE DELETE ON family_nile_zoo_runs
WHEN EXISTS(SELECT 1 FROM family_profiles WHERE id=OLD.profile_id)
BEGIN SELECT RAISE(ABORT,'Zoo run history cannot be removed'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_zoo_save_insert_guard
BEFORE INSERT ON family_nile_saves
WHEN (json_type(NEW.data,'$.all.house.zooRewardTotal') IS NOT NULL AND json_type(NEW.data,'$.all.house.zooRewardTotal')<>'integer')
 OR COALESCE(json_extract(NEW.data,'$.all.house.zooRewardTotal'),0)<>(SELECT COALESCE(SUM(awarded),0) FROM family_nile_zoo_runs WHERE profile_id=NEW.profile_id)
 OR substr(NEW.mutation_id,1,10)='zooReward_'
BEGIN SELECT RAISE(ABORT,'Zoo bonus conflicts with save'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_zoo_save_update_guard
BEFORE UPDATE ON family_nile_saves
WHEN (json_type(NEW.data,'$.all.house.zooRewardTotal') IS NOT NULL AND json_type(NEW.data,'$.all.house.zooRewardTotal')<>'integer')
 OR COALESCE(json_extract(NEW.data,'$.all.house.zooRewardTotal'),0)<>(SELECT COALESCE(SUM(awarded),0) FROM family_nile_zoo_runs WHERE profile_id=NEW.profile_id)
 OR (NEW.profile_id<>OLD.profile_id AND EXISTS(SELECT 1 FROM family_nile_zoo_runs WHERE profile_id=OLD.profile_id AND awarded>0))
 OR (substr(NEW.mutation_id,1,10)='zooReward_' AND NOT EXISTS(SELECT 1 FROM family_nile_zoo_runs WHERE profile_id=NEW.profile_id AND credit_version>0 AND 'zooReward_'||day||'_'||run||'_'||credit_version=NEW.mutation_id AND base_revision+1=NEW.revision))
BEGIN SELECT RAISE(ABORT,'Zoo bonus conflicts with save'); END;
