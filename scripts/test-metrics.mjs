// node scripts/test-metrics.mjs    Every rule in src/rules/metrics.js, in plain numbers.
import { execSync } from 'child_process';
import fs from 'fs'; import os from 'os'; import path from 'path'; import vm from 'vm';
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bsa-')), 'r.js');
execSync(`node scripts/build-app-rules.mjs ${out}`);
const c = vm.createContext({}); vm.runInContext(`${fs.readFileSync(out, 'utf8')};globalThis.B=BSA`, c);
let bad = 0;
const check = (name, got, want) => { const ok = Math.abs(got - want) < 1.01; bad += !ok; console.log(ok ? '  PASS ' : '  FAIL ', name, ok ? '' : `got ${got}, want ${want}`); };
const maxes = { squat: 300, bench: 200, deadlift: 400, clean: 200 };
const full = (type, ex, typed = {}, extra = {}, block = {}) => JSON.parse(c.B.log(JSON.stringify({
  program: { allWorkouts: { '1-1': [{ type, ...block, exercises: [ex] }] } }, week: 1, day: 1, maxes, profile: { weight: 180 },
  tracking: { 'complete-0-0': true, ...Object.fromEntries(Object.entries(typed).map(([k, v]) => [`0-0-${k}`, v])) }, ...extra })));
const run = (...a) => full(...a).volume_stats.metrics;
const S = 'straight-set'; const set = (w, r) => Object.fromEntries([0, 1, 2].flatMap((i) => [[`${i}-weight`, w], [`${i}-reps`, r]]));

for (const name of ['Bench Press', 'Back Squat', 'Barbell Row', 'Barbell Lunge', 'Power Clean', 'Barbell Hip Thrust', 'Face Pull', 'Weighted Sit-Up'])
  check(`${name} 3 x 10 at 100`, run(S, { name, setsCount: 3, reps: '10' }, set('100', '10')).lifted, 3000);
check('each leg counts twice', run(S, { name: 'Split Squat', setsCount: 3, reps: '10', qualifier: 'each leg' }, set('100', '10')).lifted, 6000);
check('checked off, nothing typed: as written', run(S, { name: 'Row', setsCount: 3, reps: '10', weight: '100 lbs' }).lifted, 3000);
check('8,6,4 reps', run(S, { name: 'Row', setsCount: 3, reps: '8,6,4', weight: '100' }).lifted, 1800);
const pct = { name: 'Back Squat', isPercentageBased: true, baseMax: 'squat', sets: [{ percentage: 90, reps: 3 }, { percentage: 90, reps: 3 }] };
check('percent of max, the weight the screen showed', run(S, pct).lifted, 275 * 6);
check('typed weight beats the percent', run(S, pct, { '0-weight': '200', '1-weight': '200' }).lifted, 1200);
check('heavy work counts when done', run(S, pct).heavy > 30 ? 1 : 0, 1);
check('heavy work that was cut to 60% does not', run(S, pct, { '0-weight': '180', '1-weight': '180' }).heavy, 0);
check('skipped: nothing', run(S, pct, {}, { tracking: {} }).lifted + run(S, pct, {}, { tracking: {} }).heavy, 0);
check('typed but not checked off still counts', run(S, { name: 'Row', setsCount: 1, reps: '10' }, {}, { tracking: { '0-0-0-weight': '50', '0-0-0-reps': '10' } }).lifted, 500);
check('a note alone does not', run(S, { name: 'Row', setsCount: 1, reps: '10' }, {}, { tracking: { '0-0-null-note': 'hurt' } }).done, 0);
const chin = { name: 'Chin-Ups', setsCount: 3, reps: '5', bodyweightPct: '95' };
check('chin-ups at the coach\'s 95%', run(S, chin).body, 180 * 0.95 * 15);
check('plus 25 lbs on a belt', run(S, chin, set('25', '5')).lifted, 375);
check('no percent written: no body weight', run(S, { ...chin, bodyweightPct: '' }).body, 0);
check('the builder\'s hidden 70 is ignored', run(S, { name: 'Chin-Ups', isPercentageBased: true, baseMax: 'bodyweight', sets: [{ percentage: 70, reps: 5 }] }).body, 0);
check('no body weight on file: flagged', run(S, chin, {}, { profile: {} }).needs_body_weight ? 1 : 0, 1);
check('drop set', run(S, { ...pct, qualifier: 'drop set', sets: [{ percentage: 90, reps: 3, dropPercentage: 50, dropReps: 10 }] }).lifted, 275 * 3 + 155 * 10);
check('band is not pounds', run(S, { name: 'Row', setsCount: 1, reps: '10', weight: '2 bands' }).lifted, 0);
check('plank 3 x 30, no unit saved', run(S, { name: 'Plank', setsCount: 3, duration: '30' }).hold_sec, 90);
check('plank is not cardio', run(S, { name: 'Plank', setsCount: 3, duration: '30' }).cardio_sec, 0);
check('run typed 25:30', run('cardio', { name: 'Treadmill', duration: '30', durationUnit: 'min' }, { 'null-duration': '25:30' }).cardio_sec, 1530);
check('run typed 1:05:00', run('cardio', { name: 'Long Run', distance: '8', distanceUnit: 'mi' }, { 'null-duration': '1:05:00' }).cardio_sec, 3900);
check('3 mile run checked off', run('conditioning', { name: 'Long Run', distance: '3', distanceUnit: 'mi' }).meters.run, 4828);
check('3 x 1000 m row', run('conditioning', { name: 'Rowing Machine', setsCount: '3', distance: '1000', distanceUnit: 'm' }).meters.row, 3000);
check('typed 2000 m on a mile target', run('conditioning', { name: 'Rowing Machine', distance: '1', distanceUnit: 'mi' }, { 'null-distance': '2000 m' }).meters.row, 2000);
check('"400 mi" is really 400 m', run('conditioning', { name: 'Long Run', setsCount: '4', distance: '400', distanceUnit: 'mi' }).meters.run, 1600);
check('carry 3 x 40, no unit saved', run(S, { name: 'Farmers Carry', setsCount: 3, distance: '40' }).meters.carry, 110);
check('circuit rounds multiply', run('circuit', { name: 'Kettlebell Swing', reps: '10', weight: '50' }, {}, {}, { rounds: '4' }).lifted, 2000);
check('sets and rounds are not multiplied together', run('circuit', { name: 'Kettlebell Swing', setsCount: '4', reps: '10', weight: '50' }, {}, {}, { rounds: '4' }).lifted, 2000);
check('warm-up is checked off, not work', run('warmup', { name: 'Bike', duration: '5', durationUnit: 'min' }).cardio_sec, 0);
check('50 minutes at effort 7', run(S, chin, {}, { minutes: 50, effort: 7 }).load, 350);
const same = full(S, pct, set('205', '3'));
const old = JSON.parse(c.B.history(JSON.stringify({ workout_data: same.workout_data, maxes, body_weight: 180 })));
check('an old log works out the same', old.lifted, same.volume_stats.metrics.lifted);
check('old plank log with the wrong unit', JSON.parse(c.B.history(JSON.stringify({ workout_data: full(S, { name: 'Plank', setsCount: 3, duration: '30' }).workout_data }))).hold_sec, 90);
console.log(`${bad} failed`); process.exit(bad ? 1 : 0);
