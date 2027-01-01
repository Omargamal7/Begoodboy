-- Additive monotonic purchase entitlement. No old save or reward row changed.
-- Existing coin balance remains a client-managed reported balance; this only
-- makes the rear purchase an atomic, server-executed debit of accepted save.
CREATE TABLE IF NOT EXISTS family_nile_rear_entitlements(
 profile_id TEXT PRIMARY KEY REFERENCES family_profiles(id) ON DELETE CASCADE,
 mutation_id TEXT NOT NULL CHECK(length(mutation_id) BETWEEN 8 AND 96),
 base_revision INTEGER NOT NULL CHECK(base_revision>0),
 purchase_revision INTEGER NOT NULL CHECK(purchase_revision=base_revision+1),
 purchased_at INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS family_nile_rear_purchase_guard
BEFORE INSERT ON family_nile_rear_entitlements
WHEN NOT EXISTS(
 SELECT 1 FROM family_nile_saves s JOIN family_profiles p ON p.id=s.profile_id
 WHERE s.profile_id=NEW.profile_id AND p.grade IN (5,6) AND p.role IN ('child','friend')
 AND s.revision=NEW.base_revision AND s.mutation_id<>NEW.mutation_id
 AND json_type(s.data,'$.all.house.coins')='integer'
 AND json_extract(s.data,'$.all.house.coins') BETWEEN 150000 AND 9007199254740991
 AND COALESCE(json_type(s.data,'$.all.house.homeRearExpansion'),'missing') IN ('missing','false')
 AND length(CAST(json_set(s.data,'$.all.house.coins',json_extract(s.data,'$.all.house.coins')-150000,'$.all.house.homeRearExpansion',json('true')) AS BLOB))<=524288
)
BEGIN SELECT RAISE(ABORT,'rear purchase precondition changed'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_rear_purchase_debit
AFTER INSERT ON family_nile_rear_entitlements
BEGIN
 UPDATE family_nile_saves
 SET revision=NEW.purchase_revision,
 data=json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')-150000,'$.all.house.homeRearExpansion',json('true')),
 mutation_id=NEW.mutation_id,updated_at=NEW.purchased_at
 WHERE profile_id=NEW.profile_id AND revision=NEW.base_revision;
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM family_nile_saves WHERE profile_id=NEW.profile_id AND revision=NEW.purchase_revision
 AND mutation_id=NEW.mutation_id AND json_type(data,'$.all.house.homeRearExpansion')='true'
 ) THEN RAISE(ABORT,'rear debit failed') END;
END;
CREATE TRIGGER IF NOT EXISTS family_nile_rear_entitlement_immutable
BEFORE UPDATE ON family_nile_rear_entitlements
BEGIN SELECT RAISE(ABORT,'rear entitlement is immutable'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_rear_entitlement_no_delete
BEFORE DELETE ON family_nile_rear_entitlements
WHEN EXISTS(SELECT 1 FROM family_profiles WHERE id=OLD.profile_id)
BEGIN SELECT RAISE(ABORT,'rear entitlement cannot be removed'); END;
-- Even an older compatible deployment cannot introduce/remove the marker
-- through an ordinary save/restore after migration.
CREATE TRIGGER IF NOT EXISTS family_nile_rear_save_insert_guard
BEFORE INSERT ON family_nile_saves
WHEN (EXISTS(SELECT 1 FROM family_nile_rear_entitlements WHERE profile_id=NEW.profile_id))
 <> COALESCE(json_type(NEW.data,'$.all.house.homeRearExpansion')='true',0)
BEGIN SELECT RAISE(ABORT,'rear entitlement conflicts with save'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_rear_save_update_guard
BEFORE UPDATE ON family_nile_saves
WHEN (EXISTS(SELECT 1 FROM family_nile_rear_entitlements WHERE profile_id=NEW.profile_id))
 <> COALESCE(json_type(NEW.data,'$.all.house.homeRearExpansion')='true',0)
 OR (EXISTS(SELECT 1 FROM family_nile_rear_entitlements WHERE profile_id=OLD.profile_id) AND NEW.profile_id<>OLD.profile_id)
BEGIN SELECT RAISE(ABORT,'rear entitlement conflicts with save'); END;
