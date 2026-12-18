// How an exercise's name turns into numbers. The same file sits in WorkoutTracker
// (src/rules) and workoutbuilder (src/utils): change both together, and
// `node scripts/test-metrics.mjs` fails if they differ.

// Library exercises done with dumbbells whose names don't say so.
const ALSO_DUMBBELLS = new Set(['Chest Fly + Press Combo', '10 Degree Chest Press', 'Chest Hex Press', '10 Degree Incline Chest Fly', 'Stability Ball Chest Fly',
  'Band Bench Press', 'Stability Ball Chest Press', '10 Degree Row', 'Squat Position Neutral Grip Row', '10 Deg 1 and a Half Row', 'Front, Lateral, Bent Over Raise',
  'Seated Z Press', 'Scarecrows', 'Cuban Press', '3 Way Rotator Raise', 'Rear Delt W Raise', '10 Deg Scarecrows', 'Front to Lateral to Front Raise', '10 Deg Cuban Press',
  '10 Deg Reverse Fly Thumbs Up', 'Stability Ball Modified Cuban Press', 'Standing Hammer Curl', 'Seated Zottman Curl', 'Incline Hammer Curl', 'Broken Wrist Curls',
  'Spider Hammer Curls', 'Incline Preacher Hammer Curl', 'Double Arm Incline Curl', 'Broken Wrist Spider Curls', 'Spider Curls', 'Incline Preacher Broken Wrist Curl',
  'Incline Hammer Reverse Curl', 'Stability Ball Broken Wrist Curl', 'Stability Ball Hammer Curls', 'Stability Ball Preacher Curls', 'Stability Ball Preacher Hammer Curls',
  'Stability Ball Preacher Broken Wrist Curl', 'Stability Ball Curls', 'Tate Press', 'Bent Over Double Arm Kickback', 'Lying Triceps Skull Crushers Roll',
  '1 1/2 Split Squats', 'Bulgarian Split Squat Drop Set', 'Lateral Step Ups', 'Crossover Step Up', 'Step Back Lunge', 'Walking RDL', 'Man Makers', 'Farmer Carry + Box Step-Up'].map((n) => n.toLowerCase()));

// One dumbbell moves on each rep: it's held in both hands, or the arms take turns.
const ONE = /single.?(arm|dumbbell|db)|one.?arm|alternat|\balt\b|goblet|pullover|concentration|cross ?body|meadows|kroc|renegade|windmill|side bend|side plank|swing|snatch|chop|twist|pallof|offset|overhead (tri|hold|ext)|tri(cep)?s? ext|sit.?up|crunch|v-?sit|plate|cossack|sumo|sit-to-stand|suitcase carry|toe touch|drag/i;

/** 0 = not dumbbells, otherwise how many move on each rep. The coach's own number wins. */
export function dumbbells(ex) {
  const name = String(ex?.name || '');
  if (!/dumbbell|\bdbs?\b/i.test(name) && !ALSO_DUMBBELLS.has(name.toLowerCase())) return 0;
  const set = parseInt(ex.dumbbells, 10);
  if (set === 1 || set === 2) return set;
  if (/\b2 (db|dumbbell)/i.test(name)) return /alternat/i.test(name) ? 1 : 2;
  return ONE.test(name) ? 1 : 2;
}

const EACH = ['each', 'each arm', 'each leg', 'each side', 'all one arm first', 'all one leg first'];
const LEGS = /lunge|squat|step.?(up|back|down)|rdl|deadlift|calf/i;

/** Reps written "each side" happen twice. "x2 combo" is two moves per rep. */
export function repFactor(ex) {
  const q = String(ex?.qualifier || '').toLowerCase().trim();
  return EACH.includes(q) ? 2 : Number(q.match(/^x([234]) combo$/)?.[1]) || 1;
}

/** Typed weight x reps x this = pounds moved. Two 50s are 100 lb. */
export function weightFactor(ex) {
  const reps = repFactor(ex);
  if (dumbbells(ex) !== 2) return reps;
  // "10 each arm" with a dumbbell in each hand already says both arms. Legs really do take turns.
  const bothArms = EACH.includes(String(ex.qualifier || '').toLowerCase().trim()) && !LEGS.test(ex.name);
  return bothArms ? 2 : reps * 2;
}

/** What a written weight means, said next to it (Glen, 2026-12-09: "25 pounds each arm").
 * Mirrors weightFactor: '' when the weight is the whole load. Two dumbbells with legs taking
 * turns: the weight is in each hand and the reps stay "each leg". */
export function weightSide(ex) {
  const q = String(ex?.qualifier || '').toLowerCase().trim();
  const side = { each: 'each', 'each arm': 'each arm', 'each leg': 'each leg', 'each side': 'each side',
    'all one arm first': 'each arm', 'all one leg first': 'each leg' }[q] || '';
  if (dumbbells(ex) === 2 && (!side || LEGS.test(String(ex?.name || '')))) return 'in each hand';
  // A farmers carry is a handle in each hand (Glen, 2026-12-18: "85 in each hand off of your bench").
  if (!side && /farmer/i.test(String(ex?.name || '')) && !/suitcase/i.test(String(ex?.name || ''))) return 'in each hand';
  return side;
}

/** Held for time, so "3 sets of 10 reps" makes no sense. */
export function isHold(name) {
  const n = String(name || '');
  return (/\bplank\b|\bholds?\b|\bwall sits?\b|\bdead hang\b|\bstretch(es)?\b|\bpose\b/i.test(n)
    && !/tap|touch|drag|rollout|march|raise|dips|jack|reach|row|crunch|alternating|\+/i.test(n));
}
