// Operator-only local/test helper; no HTTP route. A single SQLite UPDATE
// executes the trigger's full historical freeze atomically.
export async function freezeExamHistory(db,exam,version,now){
 const m=await db.first('SELECT * FROM family_exam_manifests WHERE exam=?',exam);
 if(!m||m.version!==version||m.sealed!==1||m.enabled!==0||m.history_frozen!==0||!Number.isSafeInteger(m.history_cutoff)||m.history_cutoff<=0||m.history_cutoff>now)throw Error('Invalid/unfinished historical freeze policy');
 const result=await db.batch([db.stmt('UPDATE family_exam_manifests SET history_frozen=1 WHERE exam=? AND version=? AND sealed=1 AND enabled=0 AND history_frozen=0',exam,version)]);
 if(result[0]?.meta?.changes!==1)throw Error('History freeze changed; leave disabled');
 const rows=await db.all('SELECT evidence,COUNT(*) n FROM family_exam_history_candidates WHERE exam=? GROUP BY evidence',exam),counts=Object.fromEntries(rows.map(r=>[r.evidence,r.n]));
 return {verified:counts['study-verified']||0,priorStudyCandidates:counts['study-attempt']||0,priorLessonCandidates:counts['nile-lesson']||0,priorGameCandidates:counts['nile-game']||0};
}
