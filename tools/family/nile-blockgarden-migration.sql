-- Independent block Garden ledger; no old save, coin or item row is changed.
CREATE TABLE IF NOT EXISTS family_nile_blockgarden_entitlements(
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 level INTEGER NOT NULL CHECK(level BETWEEN 1 AND 3),
 mutation_id TEXT NOT NULL CHECK(length(mutation_id) BETWEEN 8 AND 96),
 base_revision INTEGER NOT NULL CHECK(base_revision>0),
 purchase_revision INTEGER NOT NULL CHECK(purchase_revision=base_revision+1),
 purchased_at INTEGER NOT NULL,
 PRIMARY KEY(profile_id,level), UNIQUE(profile_id,mutation_id)
);
CREATE TRIGGER IF NOT EXISTS family_nile_blockgarden_purchase_guard
BEFORE INSERT ON family_nile_blockgarden_entitlements
WHEN NEW.level<>(SELECT COUNT(*)+1 FROM family_nile_blockgarden_entitlements WHERE profile_id=NEW.profile_id)
 OR NOT EXISTS(
 SELECT 1 FROM family_nile_saves s JOIN family_profiles p ON p.id=s.profile_id
 WHERE s.profile_id=NEW.profile_id AND p.grade IN (5,6) AND p.role IN ('child','friend')
 AND s.revision=NEW.base_revision AND s.mutation_id<>NEW.mutation_id
 AND (json_type(s.data,'$.all.house.blockGardenLevel') IS NULL OR json_type(s.data,'$.all.house.blockGardenLevel')='integer')
 AND COALESCE(json_extract(s.data,'$.all.house.blockGardenLevel'),0)=NEW.level-1
 AND json_type(s.data,'$.all.house.coins')='integer'
 AND json_extract(s.data,'$.all.house.coins') BETWEEN (CASE NEW.level WHEN 1 THEN 5000 WHEN 2 THEN 8000 WHEN 3 THEN 12000 END) AND 9007199254740991
 AND length(CAST(json_set(s.data,'$.all.house.coins',json_extract(s.data,'$.all.house.coins')-(CASE NEW.level WHEN 1 THEN 5000 WHEN 2 THEN 8000 WHEN 3 THEN 12000 END),'$.all.house.blockGardenLevel',NEW.level) AS BLOB))<=524288)
BEGIN SELECT RAISE(ABORT,'block garden purchase precondition changed'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_blockgarden_purchase_debit
AFTER INSERT ON family_nile_blockgarden_entitlements
BEGIN
 UPDATE family_nile_saves SET revision=NEW.purchase_revision,
 data=json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')-(CASE NEW.level WHEN 1 THEN 5000 WHEN 2 THEN 8000 WHEN 3 THEN 12000 END),'$.all.house.blockGardenLevel',NEW.level),
 mutation_id=NEW.mutation_id,updated_at=NEW.purchased_at
 WHERE profile_id=NEW.profile_id AND revision=NEW.base_revision;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM family_nile_saves WHERE profile_id=NEW.profile_id AND revision=NEW.purchase_revision AND mutation_id=NEW.mutation_id AND json_extract(data,'$.all.house.blockGardenLevel')=NEW.level)
 THEN RAISE(ABORT,'block garden debit failed') END;
END;
CREATE TRIGGER IF NOT EXISTS family_nile_blockgarden_entitlement_immutable
BEFORE UPDATE ON family_nile_blockgarden_entitlements
BEGIN SELECT RAISE(ABORT,'block garden entitlement is immutable'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_blockgarden_entitlement_no_delete
BEFORE DELETE ON family_nile_blockgarden_entitlements
WHEN EXISTS(SELECT 1 FROM family_profiles WHERE id=OLD.profile_id)
BEGIN SELECT RAISE(ABORT,'block garden entitlement cannot be removed'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_blockgarden_save_insert_guard
BEFORE INSERT ON family_nile_saves
WHEN (json_type(NEW.data,'$.all.house.blockGardenLevel') IS NOT NULL AND json_type(NEW.data,'$.all.house.blockGardenLevel')<>'integer')
 OR COALESCE(json_extract(NEW.data,'$.all.house.blockGardenLevel'),0)<>(SELECT COUNT(*) FROM family_nile_blockgarden_entitlements WHERE profile_id=NEW.profile_id)
 OR EXISTS(SELECT 1 FROM family_nile_blockgarden_entitlements WHERE profile_id=NEW.profile_id AND mutation_id=NEW.mutation_id)
BEGIN SELECT RAISE(ABORT,'block garden entitlement conflicts with save'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_blockgarden_save_update_guard
BEFORE UPDATE ON family_nile_saves
WHEN (json_type(NEW.data,'$.all.house.blockGardenLevel') IS NOT NULL AND json_type(NEW.data,'$.all.house.blockGardenLevel')<>'integer')
 OR COALESCE(json_extract(NEW.data,'$.all.house.blockGardenLevel'),0)<>(SELECT COUNT(*) FROM family_nile_blockgarden_entitlements WHERE profile_id=NEW.profile_id)
 OR (NEW.profile_id<>OLD.profile_id AND EXISTS(SELECT 1 FROM family_nile_blockgarden_entitlements WHERE profile_id=OLD.profile_id))
 OR EXISTS(SELECT 1 FROM family_nile_blockgarden_entitlements WHERE profile_id=NEW.profile_id AND mutation_id=NEW.mutation_id AND purchase_revision<>NEW.revision)
BEGIN SELECT RAISE(ABORT,'block garden entitlement conflicts with save'); END;
