-- Prototype only; do not apply to production. Exact reviewed manifests must be
-- seeded and sealed before enabling. No rows in existing ledgers are changed.
CREATE TABLE IF NOT EXISTS family_exam_manifests(
 exam TEXT PRIMARY KEY, grade INTEGER NOT NULL CHECK(grade IN (5,6)),
 version TEXT NOT NULL, expected_study INTEGER NOT NULL CHECK(expected_study>0),
 expected_lesson INTEGER NOT NULL CHECK(expected_lesson>0),
 expected_game INTEGER NOT NULL CHECK(expected_game>0),
 expected_parent INTEGER NOT NULL CHECK(expected_parent>0),
 history_cutoff INTEGER NOT NULL DEFAULT 0 CHECK(history_cutoff>=0),
 capture_until INTEGER NOT NULL CHECK(capture_until>0),
 accept_until INTEGER NOT NULL CHECK(accept_until>=capture_until),
 history_frozen INTEGER NOT NULL DEFAULT 0 CHECK(history_frozen IN(0,1)),
 sealed INTEGER NOT NULL DEFAULT 0 CHECK(sealed IN(0,1)),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1) AND enabled<=sealed)
);
CREATE TABLE IF NOT EXISTS family_exam_tasks(
 exam TEXT NOT NULL REFERENCES family_exam_manifests(exam), task TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN('study','lesson','game','parent')),
 choices INTEGER, answer INTEGER,
 label TEXT NOT NULL DEFAULT '' CHECK(length(label)<=500),
 history_path TEXT, history_question TEXT, history_since INTEGER, history_ref TEXT,
 CHECK((kind='parent' AND choices IS NULL AND answer IS NULL) OR
       (kind<>'parent' AND choices BETWEEN 2 AND 100 AND answer>=0 AND answer<choices)),
 PRIMARY KEY(exam,task)
);
-- Server-confirmed enrollment during the capture window. On reauth in the
-- replay grace, only the same previously enrolled profile can resume its
-- immutable queued choices. Never enroll a new profile after the deadline.
CREATE TABLE IF NOT EXISTS family_exam_enrollments(
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 exam TEXT NOT NULL REFERENCES family_exam_manifests(exam),
 version TEXT NOT NULL, enrolled_at INTEGER NOT NULL, PRIMARY KEY(profile_id,exam)
);
CREATE TRIGGER IF NOT EXISTS family_exam_enrollment_guard BEFORE INSERT ON family_exam_enrollments
WHEN NOT EXISTS(SELECT 1 FROM family_exam_manifests m JOIN family_profiles p ON p.grade=m.grade
 WHERE m.exam=NEW.exam AND m.version=NEW.version AND m.enabled=1 AND m.sealed=1
 AND (m.history_cutoff=0 OR m.history_frozen=1) AND NEW.enrolled_at<=m.capture_until
 AND p.id=NEW.profile_id AND p.id='child-'||m.grade AND p.role='child')
BEGIN SELECT RAISE(ABORT,'exam enrollment closed or unavailable'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_enrollment_immutable BEFORE UPDATE ON family_exam_enrollments
BEGIN SELECT RAISE(ABORT,'exam enrollment is immutable'); END;
CREATE TABLE IF NOT EXISTS family_exam_attempts(
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 exam TEXT NOT NULL, task TEXT NOT NULL, attempt_id TEXT NOT NULL,
 choice INTEGER NOT NULL, solved INTEGER NOT NULL CHECK(solved IN (0,1)),
 recorded_at INTEGER NOT NULL, PRIMARY KEY(profile_id,exam,attempt_id),
 FOREIGN KEY(exam,task) REFERENCES family_exam_tasks(exam,task)
);
CREATE INDEX IF NOT EXISTS family_exam_attempt_proof ON family_exam_attempts(profile_id,exam,task,solved);
CREATE TABLE IF NOT EXISTS family_exam_observed(
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 exam TEXT NOT NULL, task TEXT NOT NULL, recorded_at INTEGER NOT NULL,
 PRIMARY KEY(profile_id,exam,task), FOREIGN KEY(exam,task) REFERENCES family_exam_tasks(exam,task)
);
CREATE TABLE IF NOT EXISTS family_exam_bonuses(
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 exam TEXT NOT NULL REFERENCES family_exam_manifests(exam),
 coins INTEGER NOT NULL DEFAULT 2000 CHECK(coins=2000),
 earned_at INTEGER NOT NULL, PRIMARY KEY(profile_id,exam)
);
-- Seal rejects missing or extra tasks and exact task kinds.
CREATE TRIGGER IF NOT EXISTS family_exam_seal_guard BEFORE UPDATE OF sealed ON family_exam_manifests
WHEN NEW.sealed=1 AND (OLD.sealed<>1 AND (
 NEW.expected_study<>(SELECT COUNT(*) FROM family_exam_tasks WHERE exam=NEW.exam AND kind='study') OR
 NEW.expected_lesson<>(SELECT COUNT(*) FROM family_exam_tasks WHERE exam=NEW.exam AND kind='lesson') OR
 NEW.expected_game<>(SELECT COUNT(*) FROM family_exam_tasks WHERE exam=NEW.exam AND kind='game') OR
 NEW.expected_parent<>(SELECT COUNT(*) FROM family_exam_tasks WHERE exam=NEW.exam AND kind='parent')))
BEGIN SELECT RAISE(ABORT,'incomplete exam manifest'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_manifest_frozen BEFORE UPDATE ON family_exam_manifests
WHEN OLD.sealed=1 AND (NEW.sealed<>1 OR NEW.exam<>OLD.exam OR NEW.grade<>OLD.grade OR NEW.version<>OLD.version OR NEW.expected_study<>OLD.expected_study OR NEW.expected_lesson<>OLD.expected_lesson OR NEW.expected_game<>OLD.expected_game OR NEW.expected_parent<>OLD.expected_parent OR NEW.history_cutoff<>OLD.history_cutoff OR NEW.capture_until<>OLD.capture_until OR NEW.accept_until<>OLD.accept_until OR NEW.history_frozen<OLD.history_frozen)
BEGIN SELECT RAISE(ABORT,'sealed exam manifest'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_task_frozen_i BEFORE INSERT ON family_exam_tasks
WHEN (SELECT sealed FROM family_exam_manifests WHERE exam=NEW.exam)=1
BEGIN SELECT RAISE(ABORT,'sealed exam manifest'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_task_frozen_u BEFORE UPDATE ON family_exam_tasks
WHEN (SELECT sealed FROM family_exam_manifests WHERE exam=OLD.exam)=1 OR (SELECT sealed FROM family_exam_manifests WHERE exam=NEW.exam)=1
BEGIN SELECT RAISE(ABORT,'sealed exam manifest'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_task_frozen_d BEFORE DELETE ON family_exam_tasks
WHEN (SELECT sealed FROM family_exam_manifests WHERE exam=OLD.exam)=1
BEGIN SELECT RAISE(ABORT,'sealed exam manifest'); END;
-- Frozen historical recognition is distinct from new selected-choice proof.
-- Existing client-reported evidence is only a candidate for explicit parent
-- attestation. Never treat old snapshots, scores, or lesson events as proof.
CREATE TABLE IF NOT EXISTS family_exam_history_candidates(
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 exam TEXT NOT NULL, task TEXT NOT NULL,
 evidence TEXT NOT NULL CHECK(evidence IN('study-verified','study-attempt','nile-lesson','nile-game')),
 recorded_at INTEGER NOT NULL, PRIMARY KEY(profile_id,exam,task),
 FOREIGN KEY(exam,task) REFERENCES family_exam_tasks(exam,task)
);
CREATE TABLE IF NOT EXISTS family_exam_history_attestations(
 profile_id TEXT NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
 exam TEXT NOT NULL, task TEXT NOT NULL, recorded_at INTEGER NOT NULL,
 PRIMARY KEY(profile_id,exam,task),
 FOREIGN KEY(profile_id,exam,task) REFERENCES family_exam_history_candidates(profile_id,exam,task)
);
CREATE TRIGGER IF NOT EXISTS family_exam_history_candidate_guard BEFORE INSERT ON family_exam_history_candidates
WHEN NOT EXISTS(SELECT 1 FROM family_exam_manifests m JOIN family_exam_tasks q ON q.exam=m.exam
 JOIN family_profiles p ON p.grade=m.grade WHERE m.exam=NEW.exam AND m.sealed=1 AND m.enabled=0
 AND m.history_cutoff>0 AND m.history_frozen=0 AND NEW.recorded_at<=m.history_cutoff
 AND q.task=NEW.task AND p.id=NEW.profile_id AND p.role='child'
 AND ((q.kind='study' AND NEW.evidence IN('study-verified','study-attempt')) OR
 (q.kind='lesson' AND NEW.evidence='nile-lesson') OR (q.kind='game' AND NEW.evidence='nile-game')))
BEGIN SELECT RAISE(ABORT,'historical candidates frozen or out of scope'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_history_attest_guard BEFORE INSERT ON family_exam_history_attestations
WHEN NOT EXISTS(SELECT 1 FROM family_exam_history_candidates c JOIN family_exam_manifests m ON m.exam=c.exam
 WHERE c.profile_id=NEW.profile_id AND c.exam=NEW.exam AND c.task=NEW.task
 AND c.evidence<>'study-verified' AND m.history_frozen=1 AND m.enabled=1)
BEGIN SELECT RAISE(ABORT,'historical task not eligible for attestation'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_history_activation BEFORE UPDATE OF enabled ON family_exam_manifests
WHEN NEW.enabled=1 AND NEW.history_cutoff>0 AND NEW.history_frozen<>1
BEGIN SELECT RAISE(ABORT,'freeze historical evidence before enabling'); END;
CREATE VIEW IF NOT EXISTS family_exam_completed AS
 SELECT profile_id,exam,task,'new-verified' AS proof FROM family_exam_attempts WHERE solved=1
 UNION SELECT profile_id,exam,task,'observed' FROM family_exam_observed
 UNION SELECT c.profile_id,c.exam,c.task,'prior-verified' FROM family_exam_history_candidates c
 JOIN family_exam_manifests m ON m.exam=c.exam WHERE c.evidence='study-verified' AND m.history_frozen=1
 UNION SELECT profile_id,exam,task,'prior-attested' FROM family_exam_history_attestations;
-- Defense in depth: grant cannot bypass the exact digital/observed task set.
CREATE TRIGGER IF NOT EXISTS family_exam_bonus_guard BEFORE INSERT ON family_exam_bonuses
WHEN NOT EXISTS(SELECT 1 FROM family_exam_manifests m JOIN family_profiles p ON p.grade=m.grade
 WHERE m.exam=NEW.exam AND m.enabled=1 AND m.sealed=1 AND p.id=NEW.profile_id AND p.role='child' AND EXISTS(SELECT 1 FROM family_exam_enrollments e WHERE e.profile_id=p.id AND e.exam=m.exam AND e.version=m.version) AND NEW.earned_at<=m.accept_until)
 OR EXISTS(SELECT 1 FROM family_exam_tasks q WHERE q.exam=NEW.exam AND
 NOT EXISTS(SELECT 1 FROM family_exam_completed c WHERE c.exam=q.exam AND c.task=q.task AND c.profile_id=NEW.profile_id))
BEGIN SELECT RAISE(ABORT,'exam proof incomplete'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_manifest_initial BEFORE INSERT ON family_exam_manifests
WHEN NEW.sealed<>0 OR NEW.enabled<>0 OR NEW.history_frozen<>0
BEGIN SELECT RAISE(ABORT,'manifest must start disabled and unsealed'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_attempt_validate BEFORE INSERT ON family_exam_attempts
WHEN NOT EXISTS(SELECT 1 FROM family_exam_tasks q JOIN family_exam_manifests m ON m.exam=q.exam
 JOIN family_profiles p ON p.grade=m.grade WHERE q.exam=NEW.exam AND q.task=NEW.task
 AND p.id=NEW.profile_id AND p.role='child' AND m.sealed=1 AND m.enabled=1
 AND EXISTS(SELECT 1 FROM family_exam_enrollments e WHERE e.profile_id=p.id AND e.exam=m.exam AND e.version=m.version) AND NEW.recorded_at<=m.accept_until
 AND q.kind<>'parent' AND NEW.choice>=0 AND NEW.choice<q.choices AND NEW.solved=(NEW.choice=q.answer))
BEGIN SELECT RAISE(ABORT,'invalid exam answer'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_observed_validate BEFORE INSERT ON family_exam_observed
WHEN NOT EXISTS(SELECT 1 FROM family_exam_tasks q JOIN family_exam_manifests m ON m.exam=q.exam
 JOIN family_profiles p ON p.grade=m.grade WHERE q.exam=NEW.exam AND q.task=NEW.task
 AND p.id=NEW.profile_id AND p.role='child' AND m.sealed=1 AND m.enabled=1 AND q.kind='parent')
BEGIN SELECT RAISE(ABORT,'invalid exam observation'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_freeze_atomic
BEFORE UPDATE OF history_frozen ON family_exam_manifests
WHEN OLD.history_frozen=0 AND NEW.history_frozen=1
BEGIN
 SELECT CASE WHEN OLD.sealed<>1 OR OLD.enabled<>0 OR OLD.history_cutoff<=0 OR OLD.history_cutoff>CAST(strftime('%s','now') AS INTEGER)
 THEN RAISE(ABORT,'invalid historical cutoff or freeze policy') END;
 INSERT OR IGNORE INTO family_exam_history_candidates(profile_id,exam,task,evidence,recorded_at)
 SELECT r.profile_id,q.exam,q.task,'study-verified',r.earned_at
 FROM family_exam_tasks q JOIN family_exam_manifests m ON m.exam=q.exam
 JOIN family_study_rewards r ON r.path=q.history_path AND r.question=q.history_question
 JOIN family_profiles f ON f.id=r.profile_id AND f.grade=m.grade AND f.role='child'
 WHERE m.exam=NEW.exam AND m.version=NEW.version AND m.sealed=1 AND m.enabled=0 AND m.history_frozen=0 AND m.history_cutoff>0 AND q.kind='study' AND q.history_since IS NOT NULL AND r.earned_at>=q.history_since
 AND r.earned_at<=m.history_cutoff AND r.coins=5 AND r.choice=q.answer;
 INSERT OR IGNORE INTO family_exam_history_candidates(profile_id,exam,task,evidence,recorded_at)
 SELECT r.profile_id,q.exam,q.task,'study-attempt',r.recorded_at
 FROM family_exam_tasks q JOIN family_exam_manifests m ON m.exam=q.exam
 JOIN family_scores r ON r.path=q.history_path AND r.question=q.history_question
 JOIN family_profiles f ON f.id=r.profile_id AND f.grade=m.grade AND f.role='child'
 WHERE m.exam=NEW.exam AND m.version=NEW.version AND m.sealed=1 AND m.enabled=0 AND m.history_frozen=0 AND m.history_cutoff>0 AND q.kind='study' AND r.recorded_at<=m.history_cutoff;
 INSERT OR IGNORE INTO family_exam_history_candidates(profile_id,exam,task,evidence,recorded_at)
 SELECT e.profile_id,q.exam,q.task,'nile-lesson',MIN(e.recorded_at)
 FROM family_exam_tasks q JOIN family_exam_manifests m ON m.exam=q.exam
 JOIN family_nile_events e ON e.code=q.history_ref AND e.kind='lesson' AND e.action='completed'
 JOIN family_profiles f ON f.id=e.profile_id AND f.grade=m.grade AND f.role='child'
 WHERE m.exam=NEW.exam AND m.version=NEW.version AND m.sealed=1 AND m.enabled=0 AND m.history_frozen=0 AND m.history_cutoff>0 AND q.kind='lesson' AND e.recorded_at<=m.history_cutoff GROUP BY e.profile_id,q.exam,q.task;
 INSERT OR IGNORE INTO family_exam_history_candidates(profile_id,exam,task,evidence,recorded_at)
 SELECT s.profile_id,q.exam,q.task,'nile-game',s.updated_at
 FROM family_exam_tasks q JOIN family_exam_manifests m ON m.exam=q.exam
 JOIN family_profiles f ON f.grade=m.grade AND f.role='child'
 JOIN family_nile_saves s ON s.profile_id=f.id
 JOIN json_each(s.data,'$.all.house.q') j ON j.key=q.history_ref
 WHERE m.exam=NEW.exam AND m.version=NEW.version AND m.sealed=1 AND m.enabled=0 AND m.history_frozen=0 AND m.history_cutoff>0 AND q.kind='game' AND s.updated_at<=m.history_cutoff
 AND CASE WHEN j.type='object' THEN CASE WHEN json_type(j.value,'$.right')='text'
 THEN date(json_extract(j.value,'$.right'))<=date(m.history_cutoff,'unixepoch','+2 hours') ELSE 0 END ELSE 0 END;
END;
-- All proof/grant records are insert-only through normal routes. Prevent
-- accidental rewrites even by later migration code; profile deletion can
-- still cascade under the existing owner-authorized removal procedure.
CREATE TRIGGER IF NOT EXISTS family_exam_attempt_immutable BEFORE UPDATE ON family_exam_attempts
BEGIN SELECT RAISE(ABORT,'exam attempt is immutable'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_observed_immutable BEFORE UPDATE ON family_exam_observed
BEGIN SELECT RAISE(ABORT,'exam observation is immutable'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_history_candidate_immutable BEFORE UPDATE ON family_exam_history_candidates
BEGIN SELECT RAISE(ABORT,'historical candidate is immutable'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_history_attestation_immutable BEFORE UPDATE ON family_exam_history_attestations
BEGIN SELECT RAISE(ABORT,'historical attestation is immutable'); END;
CREATE TRIGGER IF NOT EXISTS family_exam_bonus_immutable BEFORE UPDATE ON family_exam_bonuses
BEGIN SELECT RAISE(ABORT,'exam bonus is immutable'); END;
