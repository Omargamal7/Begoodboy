// The Grade 5 narrative requirement is deliberately parent-observed. No writing
// text, image, personal name or model AI score is transmitted or stored.
export const G5_WRITING_EXAM='en-2026-12-30-g5-p2';
export const G5_WRITING_TASK='parent:final-paper';
export const G5_WRITING_RUBRIC=Object.freeze([
 'independentFourParagraphs','tense','punctuationCapitals','sentenceVariety',
 'pacingDetail','dialogueChecked','proofreadRevised','correctionPractice8Stages'
]);
export const validWritingRubric=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&
 Object.keys(value).length===G5_WRITING_RUBRIC.length&&G5_WRITING_RUBRIC.every(k=>Object.hasOwn(value,k)&&value[k]===true);
export const writingGateReady=async db=>(await db.first("SELECT COUNT(*) AS n FROM sqlite_master WHERE (type='table' AND name='family_exam_writing_attestations') OR (type='view' AND name='family_exam_completed_writing') OR (type='trigger' AND name IN ('family_exam_writing_bonus_guard','family_exam_writing_observation_guard','family_exam_writing_attestation_guard','family_exam_writing_attestation_immutable'))"))?.n===6;
