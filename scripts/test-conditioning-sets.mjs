// Conditioning blocks: a lift or a timed move gets set-by-set boxes, like a superset; cardio keeps
// its boxes (Glen, 2026-12-27). A missing max is asked once: after a logged weight, no ask.
import { prepare } from '../src/rules/app.js';
let bad = 0; const check = (l, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (ok ? '' : ` (${JSON.stringify(got)})`)); bad += ok ? 0 : 1; };
const run = (type, exercises, extra = {}) => JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type, exercises }] } }, week: 1, day: 1, maxes: {}, ...extra })))[0].exercises;
const boxes = (x) => x.rows.map((r) => r.fields.map((f) => `${f.name}:${f.hint ?? ''}`).join(' '));
const c = run('conditioning', [
  { name: 'Box Jumps', setsCount: '3', reps: '20', weight: 'BWT' },
  { name: 'Dumbbell Overhead Tricep Extension', setsCount: '3', reps: '25', weight: '40' },
  { name: 'Battle Rope Slams Double Arm', setsCount: '3', duration: '60', durationUnit: 'sec' },
  { name: 'Assault Bike', setsCount: '10', calories: '10' },
  { name: 'Rowing Machine', distance: '500', distanceUnit: 'm' },
  { name: 'Prowler', setsCount: '3', distance: '40', distanceUnit: 'yd', weight: '225' },
  { name: 'Fartlek Runs' },
  { name: 'Heavy Bag - Toughman Rounds', setsCount: '1', duration: '3', durationUnit: 'min' }]);
check('box jumps: 3 sets of 20, a reps box each', c[0].target === '3 sets of 20, body weight' && boxes(c[0]).join('|') === 'reps:20|reps:20|reps:20', [c[0].target, boxes(c[0])]);
check('tricep extension: weight and reps each set', boxes(c[1]).join('|') === 'weight:40 reps:25|weight:40 reps:25|weight:40 reps:25', boxes(c[1]));
check('battle rope: 60 sec each set, not one 180 box', boxes(c[2]).join('|') === 'duration:60 sec|duration:60 sec|duration:60 sec', boxes(c[2]));
check('bike calories keep the machine boxes', c[3].rows.length === 10 && boxes(c[3])[0] === 'duration:Time calories:10 cal', boxes(c[3]));
check('rower keeps one result', boxes(c[4]).join('|') === 'duration:Time distance:500 m', boxes(c[4]));
check('prowler (a distance) keeps time + distance boxes', boxes(c[5])[0] === 'duration:Time distance:40 yd', boxes(c[5]));
check('nothing written keeps both cardio boxes', c[6].rows.map((r) => r.fields[0].name).join() === 'duration,distance', boxes(c[6]));
check('one timed round stays as it was', c[7].rows.map((r) => r.label).join() === 'Minutes,Meters', c[7].rows);
const pct = [{ name: 'Barbell Bench Press', setsCount: '3', reps: '5', isPercentageBased: true, baseMax: 'bench', sets: [1, 2, 3].map(() => ({ reps: 5, percentage: 75 })) }];
check('no max, nothing logged: asks for the max', run('superset', pct)[0].needsMax === 'bench', run('superset', pct)[0]);
const after = run('superset', pct, { last: { 'barbell bench press': { weights: ['135', '135', ''] } } })[0];
check('no max, a weight logged last time: no ask, last weight in the box', after.needsMax === '' && boxes(after)[0].startsWith('weight:135'), [after.needsMax, boxes(after)]);
const typed = run('conditioning', [{ name: 'Front Kick Burnout', setsCount: '3', reps: '30 sec each side' }, { name: 'High Knees', setsCount: '3', duration: '30', durationUnit: 'sec' }]);
check('"30 sec each side" in the reps box: a time box per set', boxes(typed[0]).join('|') === 'duration:30 sec each side|duration:30 sec each side|duration:30 sec each side' && typed[0].target === '3 sets of 30 sec each side', [typed[0].target, boxes(typed[0])]);
check('the library\'s "each leg" isn\'t added to a timed set', !/each/.test(typed[1].target), typed[1].target);
console.log(bad + ' failed'); process.exit(bad ? 1 : 0);
