// A swap says how much: reps, a time or a distance, and never carries the old weight (Glen, 2026-12-11:
// "it was the same weights as the last exercise ... If I could choose time distance reps sets").
// Run: npx esbuild scripts/test-swap-amount.mjs --bundle --platform=node --format=esm --outfile=/tmp/s.mjs && node /tmp/s.mjs
import { prepare, log, cardioName } from '../src/rules/app.js';
let bad = 0; const check = (l, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (ok ? '' : ` (${JSON.stringify(got)})`)); bad += ok ? 0 : 1; };

const day = (type, ex, swap, extra = {}) => {
  const input = { program: { allWorkouts: { '1-1': [{ type, exercises: [ex] }] } }, week: 1, day: 1, maxes: { squat: 300 },
    swaps: swap ? { [ex.name.toLowerCase()]: { fromW: 1, fromD: 1, ...swap } } : {}, ...extra };
  return { input, ex: JSON.parse(prepare(JSON.stringify(input)))[0].exercises[0] };
};
const boxes = (e) => e.rows.map((r) => `${r.label}:${r.fields.map((f) => `${f.name}=${f.hint}`).join('+')}`);
const bench = { name: 'Bench Press', setsCount: '3', reps: '10', weight: '135' };

let { ex } = day('straight-set', bench, { name: 'Dumbbell Bench Press' });
check('an old swap with no amount: 3 x 10, the 135 gone', JSON.stringify(boxes(ex)) === JSON.stringify(['Set 1:weight=+reps=10', 'Set 2:weight=+reps=10', 'Set 3:weight=+reps=10']), boxes(ex));
check('...and the target says no weight', ex.target === '3 sets of 10', ex.target);
check('...named for what is done, the coach\'s exercise kept', ex.name === 'Dumbbell Bench Press' && ex.from === 'Bench Press', [ex.name, ex.from]);

({ ex } = day('straight-set', bench, { name: 'Dumbbell Bench Press', sets: '4', reps: '12' }));
check('reps chosen: 4 x 12', boxes(ex).length === 4 && boxes(ex)[0] === 'Set 1:weight=+reps=12', boxes(ex));

({ ex } = day('straight-set', bench, { name: 'Dumbbell Bench Press', sets: '3', reps: '12' }, { last: { 'dumbbell bench press': { weights: ['50', '55', '55'] } } }));
check('last week\'s weight for the NEW exercise is the hint', boxes(ex)[1] === 'Set 2:weight=55+reps=12', boxes(ex));
({ ex } = day('straight-set', bench, { name: 'Dumbbell Bench Press' }, { last: { 'bench press': { weights: ['135', '135', '135'] } } }));
check('...and never the old exercise\'s', boxes(ex)[0] === 'Set 1:weight=+reps=10', boxes(ex));

({ ex } = day('straight-set', bench, { name: 'Ski Erg', sets: '3', duration: '2', durationUnit: 'min' }));
check('ski erg for time in a strength block: calories each set, 2 min as the goal',
  JSON.stringify(boxes(ex)) === JSON.stringify(['Set 1:calories=Calories+duration=2 min', 'Set 2:calories=Calories+duration=2 min', 'Set 3:calories=Calories+duration=2 min']), boxes(ex));
check('...target: 3 sets of 2 min', ex.target === '3 sets of 2 min', ex.target);

({ ex } = day('conditioning', { name: 'Treadmill Run', duration: '20', durationUnit: 'min' }, { name: 'Rowing Machine', sets: '1', distance: '2000', distanceUnit: 'm' }));
check('row for distance: a time box, 2000 m as the goal', JSON.stringify(boxes(ex)) === JSON.stringify(['Result:duration=Time+distance=2000 m']), boxes(ex));

({ ex } = day('straight-set', bench, { name: 'Plank', sets: '3', duration: '45', durationUnit: 'sec' }));
check('plank for time: a time box per set, no weight', JSON.stringify(boxes(ex)) === JSON.stringify(['Set 1:duration=45 sec', 'Set 2:duration=45 sec', 'Set 3:duration=45 sec']), boxes(ex));

const squat = { name: 'Back Squat', isPercentageBased: true, baseMax: 'squat', sets: [{ reps: 5, percentage: 75 }, { reps: 5, percentage: 80 }, { reps: 5, percentage: 85 }] };
({ ex } = day('straight-set', squat, { name: 'Leg Press', reps: '12' }));
check('a % lift swapped: no weights from the squat max', boxes(ex).every((b) => b.includes('weight=+')) && boxes(ex)[0].includes('reps=12'), boxes(ex));
check('...and no max asked for', !ex.needsMax, ex.needsMax);

({ ex } = day('conditioning', { name: 'Ski Erg' }, { name: 'Bench Press', sets: '3', reps: '8' }));
check('the ski erg\'s 1000 m default doesn\'t follow a swap to a lift', !boxes(ex).some((b) => b.includes('1000')), boxes(ex));

check('the starting amount is the exercise as it stands', JSON.stringify(day('straight-set', bench).ex.amount) ===
  JSON.stringify({ sets: '3', reps: '10', duration: '', durationUnit: '', distance: '', distanceUnit: '' }), day('straight-set', bench).ex.amount);

// The log: what was done, not the coach's numbers.
const logged = (type, exercise, swap, tracking = {}) => {
  const { input } = day(type, exercise, swap);
  const out = JSON.parse(log(JSON.stringify({ ...input, tracking: { 'complete-0-0': true, ...tracking }, profile: {}, minutes: 30, trainer: true })));
  return out.workout_data.blocks[0].exercises[0];
};
let e = logged('straight-set', bench, { name: 'Dumbbell Bench Press', sets: '3', reps: '12' });
check('trainer, untouched boxes: no 135 logged', e.weights.every((w) => !w) && e.prescribedWeights.every((w) => !w), [e.weights, e.prescribedWeights]);
check('...the swap\'s reps logged as done', JSON.stringify(e.actualReps) === '["12","12","12"]' && e.targetReps === '12', [e.actualReps, e.targetReps]);
check('...under the new name, the coach\'s kept', e.name === 'Dumbbell Bench Press' && e.prescribedName === 'Bench Press', [e.name, e.prescribedName]);
e = logged('straight-set', bench, { name: 'Ski Erg', sets: '3', duration: '2', durationUnit: 'min' }, { '0-0-0-calories': '30' });
check('ski erg: target 2 min, calories logged', e.targetDuration === '2' && e.durationUnit === 'min' && e.calorieSets[0] === '30', [e.targetDuration, e.durationUnit, e.calorieSets]);

check('ski erg and a run are cardio', cardioName(JSON.stringify({ name: 'Ski Erg' })) === 'true' && cardioName(JSON.stringify({ name: 'Treadmill Run' })) === 'true');
check('a DB row and a crunch are not', cardioName(JSON.stringify({ name: 'DB Row' })) === 'false' && cardioName(JSON.stringify({ name: 'Crunch' })) === 'false');

console.log(bad + ' failed');
