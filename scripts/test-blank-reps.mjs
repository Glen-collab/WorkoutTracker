// Empty reps boxes on a trainer-run log (Glen, 2026-12-08). Run: npx esbuild scripts/test-blank-reps.mjs --bundle --platform=node --format=esm --outfile=/tmp/t.mjs && node /tmp/t.mjs
import { buildWorkoutData } from '../src/rules/workoutRules.js';
const program = { allWorkouts: {}, blocks: [{ type: 'superset', exercises: [
  { name: 'Barbell Bench Press', reps: '15', sets: [{ reps: 10 }, { reps: 10 }, { reps: 8 }, { reps: 8 }], scheme: '10-10-8-8' },
  { name: 'Row', reps: '10', sets: 3 } ] }] };
const tracking = { 'complete-0-0': true, 'complete-0-1': true, '0-0-0-weight': '185', '0-0-1-weight': '185', '0-0-2-weight': '185', '0-0-2-reps': '12',
  '0-1-0-weight': '55', '0-1-1-weight': '55', '0-1-2-weight': '55' };
const run = (one) => buildWorkoutData({ program, week: 1, day: 1, trackingData: tracking, recommendations: {}, maxes: {}, sprintPBs: {}, isOneOnOne: one }).blocks[0].exercises;
let bad = 0; const check = (l, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + l); bad += ok ? 0 : 1; };
const t = run(true);
check('trainer: empty boxes log the shown 15, a typed 12 stays', JSON.stringify(t[0].actualReps.slice(0, 3)) === '["15","15","12"]');
check('trainer: plain exercise logs its reps', JSON.stringify(t[1].actualReps) === '["10","10","10"]');
const c = run(false);
check('client on their own: unchanged (typed only, else the old preset)', c[0].actualReps[2] === '12' && c[1].actualReps.join('') === '');
console.log(bad + ' failed');
