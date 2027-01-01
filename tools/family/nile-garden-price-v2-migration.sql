-- Upgrade only the two fixed-price triggers; preserve all historical entitlements and saves.
DROP TRIGGER IF EXISTS family_nile_garden_purchase_guard;
DROP TRIGGER IF EXISTS family_nile_garden_purchase_debit;
CREATE TRIGGER IF NOT EXISTS family_nile_garden_purchase_guard
BEFORE INSERT ON family_nile_garden_entitlements
WHEN NOT EXISTS(
 SELECT 1 FROM family_nile_saves s JOIN family_profiles p ON p.id=s.profile_id
 WHERE s.profile_id=NEW.profile_id AND p.grade IN (5,6) AND p.role IN ('child','friend')
 AND s.revision=NEW.base_revision AND s.mutation_id<>NEW.mutation_id
 AND json_type(s.data,'$.all.house.coins')='integer'
 AND json_extract(s.data,'$.all.house.coins') BETWEEN 120000 AND 9007199254740991
 AND COALESCE(json_type(s.data,'$.all.house.homeGardenExpansion'),'missing') IN ('missing','false')
 AND length(CAST(json_set(s.data,'$.all.house.coins',json_extract(s.data,'$.all.house.coins')-120000,'$.all.house.homeGardenExpansion',json('true')) AS BLOB))<=524288
)
BEGIN SELECT RAISE(ABORT,'garden purchase precondition changed'); END;
CREATE TRIGGER IF NOT EXISTS family_nile_garden_purchase_debit
AFTER INSERT ON family_nile_garden_entitlements
BEGIN
 UPDATE family_nile_saves
 SET revision=NEW.purchase_revision,
 data=json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')-120000,'$.all.house.homeGardenExpansion',json('true')),
 mutation_id=NEW.mutation_id,updated_at=NEW.purchased_at
 WHERE profile_id=NEW.profile_id AND revision=NEW.base_revision;
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM family_nile_saves WHERE profile_id=NEW.profile_id AND revision=NEW.purchase_revision
 AND mutation_id=NEW.mutation_id AND json_type(data,'$.all.house.homeGardenExpansion')='true'
 ) THEN RAISE(ABORT,'garden debit failed') END;
END;
