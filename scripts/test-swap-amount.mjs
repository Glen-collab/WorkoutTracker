// A swap says how much: reps, a time or a distance, and never carries the old weight (Glen, 2026-12-11:
// "it was the same weights as the last exercise ... If I could choose time distance reps sets").
// Run: npx esbuild scripts/test-swap-amount.mjs --bundle --platform=node --format=esm --outfile=/tmp/s.mjs && node /tmp/s.mjs
import { prepare, log, cardioName, swapStart } from '../src/rules/app.js';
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
  JSON.stringify({ sets: '3', reps: '10', duration: '', durationUnit: '', distance: '', distanceUnit: '', calories: '' }), day('straight-set', bench).ex.amount);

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

// Lunge Matrix -> Prowler in a circuit (Glen, 2026-12-12: nothing to fill in after the swap).
const lunge = { name: 'Dumbbell Lunge Matrix', reps: '10', weight: '20' };
({ ex } = day('circuit', lunge, { name: 'Prowler', sets: '1', distance: '40', distanceUnit: 'yd' }));
check('circuit, prowler for distance: a distance box, 40 yd as the hint', JSON.stringify(boxes(ex)) === '["Distance:distance=40 yd"]', boxes(ex));
check('...and not the lunge\'s 20 lb weight box', !boxes(ex).some((b) => b.includes('weight')), boxes(ex));
({ ex } = day('circuit', lunge, { name: 'Prowler', sets: '1', reps: '10' }));
check('circuit, prowler for reps: a reps box', JSON.stringify(boxes(ex)) === '["Reps:reps=10"]', boxes(ex));
({ ex } = day('circuit', lunge, { name: 'Prowler', sets: '1', duration: '30', durationUnit: 'sec' }));
check('circuit, prowler for time: a time box', JSON.stringify(boxes(ex)) === '["Time:duration=30 sec"]', boxes(ex));
({ ex } = day('amrap', lunge, { name: 'Prowler', sets: '1', distance: '20', distanceUnit: 'yd' }));
check('amrap too', JSON.stringify(boxes(ex)) === '["Distance:distance=20 yd"]', boxes(ex));
({ ex } = day('conditioning', lunge, { name: 'Prowler', sets: '4', reps: '10' }));
// A box per set in Conditioning (Glen, 2026-12-30: "only one block for the sets instead of three").
check('conditioning, prowler for reps: a reps box each set, not minutes and meters', JSON.stringify(boxes(ex)) === '["Set 1:reps=10","Set 2:reps=10","Set 3:reps=10","Set 4:reps=10"]', boxes(ex));
({ ex } = day('conditioning', lunge, { name: 'Prowler', sets: '4', distance: '40', distanceUnit: 'yd' }));
check('conditioning, prowler for distance: unchanged, a time box per set with 40 yd as the goal', boxes(ex).length === 4 && boxes(ex)[0] === 'Set 1:duration=Time+distance=40 yd', boxes(ex));
({ ex } = day('circuit', lunge));
check('the circuit without a swap: still only the weight box', JSON.stringify(boxes(ex)) === '["Weight:weight=20"]', boxes(ex));
e = logged('circuit', lunge, { name: 'Prowler', sets: '1', distance: '40', distanceUnit: 'yd' }, { '0-0-0-distance': '50' });
check('circuit prowler: 50 yd typed is logged', e.distances[0] === '50' || e.distance === '50', [e.distances, e.distance]);
e = logged('circuit', lunge, { name: 'Prowler', sets: '1', reps: '10' });
check('circuit prowler, trainer, untouched reps box: 10 logged', e.actualReps[0] === '10', e.actualReps);

({ ex } = day('circuit', lunge, { name: 'Prowler', sets: '1', distance: '', distanceUnit: 'yd' }));
check('circuit, distance picked but left blank: a distance box (yd), not the lunge\'s 10 reps', JSON.stringify(boxes(ex)) === '["Distance:distance=yd"]', boxes(ex));
check('...and the line under the name doesn\'t say 10 reps', !/reps/.test(ex.target), ex.target);
({ ex } = day('straight-set', bench, { name: 'Sled Push', sets: '4', distance: '', distanceUnit: 'yd' }));
check('strength block, distance left blank: a distance box per set (yd), no bench reps', JSON.stringify(boxes(ex)) === JSON.stringify(['Set 1:distance=yd', 'Set 2:distance=yd', 'Set 3:distance=yd', 'Set 4:distance=yd']), boxes(ex));
e = logged('straight-set', bench, { name: 'Sled Push', sets: '2', distance: '', distanceUnit: 'yd' }, { '0-0-0-distance': '40', '0-0-1-distance': '30' });
check('...the yards typed are logged per set, no bench reps', JSON.stringify(e.distances) === '["40","30"]' && e.actualReps.every((r) => !r), [e.distances, e.actualReps]);

// Where the swap screen starts: what the library says, else distance for a sled or carry.
const start = (name) => JSON.parse(swapStart(JSON.stringify({ name })));
check('prowler (not in the library) starts on distance, yards', start('Prowler').measure === 'distance' && start('Prowler').distanceUnit === 'yd', start('Prowler'));
check('sled push starts on its usual 4 x 40 yd', JSON.stringify([start('Sled Push').measure, start('Sled Push').sets, start('Sled Push').distance, start('Sled Push').distanceUnit]) === '["distance","4","40","yd"]', start('Sled Push'));
check('dumbbell farmer carry (distance and time in the library) starts on distance', start('Dumbbell Farmer Carry').measure === 'distance', start('Dumbbell Farmer Carry'));
check('rowing machine still starts on time (Glen, 2026-12-11)', start('Rowing Machine').measure === 'time', start('Rowing Machine'));
check('stationary bike starts on its usual 15 min', start('Stationary Bike').measure === 'time' && start('Stationary Bike').duration === '15', start('Stationary Bike'));
check('box jumps start on 3 x 5', start('Box Jumps').measure === 'reps' && start('Box Jumps').reps === '5' && start('Box Jumps').sets === '3', start('Box Jumps'));
check('ski erg still starts on time, though the library says 1000 m', start('Ski Erg').measure === 'time', start('Ski Erg'));
check('a treadmill run (not in the library) starts on time', start('Treadmill Run').measure === 'time', start('Treadmill Run'));
check('a lift with nothing in the library: no say, the coach\'s numbers stay', start('Dumbbell Bench Press').measure === '', start('Dumbbell Bench Press'));

console.log(bad + ' failed');
