// Cardio goal boxes (Glen, 2026-12-08). Run: npx esbuild scripts/test-cardio-goal.mjs --bundle --platform=node --format=esm --outfile=/tmp/c.mjs && node /tmp/c.mjs
import { prepare } from '../src/rules/app.js';
let bad = 0; const check = (l, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + l); bad += ok ? 0 : 1; };
const day = (type, ex) => JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type, exercises: [ex] }] } }, week: 1, day: 1, maxes: {} })));
const boxes = (b) => b?.[0]?.exercises?.[0]?.rows?.map((r) => `${r.label}:${r.fields.map((f) => f.name).join('+')}`) ?? b;
const target = (b) => b?.[0]?.exercises?.[0]?.target;
let b = day('conditioning', { name: 'Assault Bike', calories: '5', setsCount: '3' });
check('3 x 5 cal: a time box per set, and the calories as written', JSON.stringify(boxes(b)) === '["Set 1:duration+calories","Set 2:duration+calories","Set 3:duration+calories"]' && b[0].exercises[0].rows[0].fields[1].hint === '5 cal');
b = day('conditioning', { name: 'Assault Bike', duration: '10', durationUnit: 'min', setsCount: '1' });
check('10 min on a bike: calories, and the minutes as written', JSON.stringify(boxes(b)) === '["Result:calories+duration"]' && b[0].exercises[0].rows[0].fields[1].hint === '10 min');
b = day('conditioning', { name: 'Rowing Machine', duration: '10', durationUnit: 'min', distanceUnit: 'm' });
check('10 min on a rower: meters', JSON.stringify(boxes(b)) === '["Result:distance+duration"]' && b[0].exercises[0].rows[0].fields[0].hint === 'Meters');
b = day('conditioning', { name: 'Rowing Machine', distance: '500', distanceUnit: 'm', setsCount: '4' });
check('4 x 500 m row: a time per set, and the meters as written', boxes(b).length === 4 && boxes(b)[0] === 'Set 1:duration+distance' && b[0].exercises[0].rows[0].fields[1].hint === '500 m');
b = day('conditioning', { name: 'Run', distance: '1', distanceUnit: 'mi', setsCount: '1' });
check('a 1 mile run: time, and a miles box with 1 mi as the hint', boxes(b)[0] === 'Result:duration+distance' && b[0].exercises[0].rows[0].fields[1].hint === '1 mi');
b = day('conditioning', { name: 'Assault Bike' });
check('nothing filled in: the old time and distance boxes', JSON.stringify(boxes(b).map((x) => x.split(':')[1])) === '["duration","distance"]');
b = day('superset', { name: 'Assault Bike', calories: '10', sets: 3 });
check('in a superset too: 3 sets of 10 cal, time each', target(b) === '3 sets of 10 cal' && boxes(b).length === 3 && boxes(b)[0] === 'Set 1:duration+calories');
b = day('superset', { name: 'Disk Crunch', reps: '25', sets: 3, weight: 'BW' });
check('Crunch is not a run', !boxes(b).some((x) => x.includes('duration') || x.includes('calories')));
b = day('superset', { name: 'Single Arm DB Row', reps: '10', sets: 3 });
check('a DB Row is a lift', boxes(b)[0].includes('reps'));
b = day('superset', { name: 'Plank', duration: '30', sets: 3 });
check('a plank keeps its old boxes', !boxes(b).some((x) => x.includes('calories') || x.includes('distance')));
console.log(bad + ' failed');
// Choose Your Own Cardio: a machine, minutes, miles and intervals, not sets and reps.
{
  const own = JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'conditioning', exercises: [{ name: 'Choose Your Own Cardio', isUserDefined: true, userDefinedKind: 'cardio' }] }] } }, week: 1, day: 1, maxes: {} })))[0].exercises[0];
  const keys = own.rows.map((r) => r.fields.map((f) => f.key).join(',')).join(' ');
  console.log((keys === 'null-custom_name null-duration null-distance null-interval' ? 'PASS' : 'FAIL') + ' choose your own cardio: machine, minutes, miles, intervals (' + keys + ')');
  const mine = JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'superset', exercises: [{ name: 'Write Your Own Exercise', isUserDefined: true, userDefinedKind: 'strength' }] }] } }, week: 1, day: 1, maxes: {} })))[0].exercises[0];
  console.log((mine.rows.map((r) => r.label).join(',') === 'Exercise,Amount' ? 'PASS' : 'FAIL') + ' write your own exercise is unchanged');
}
// A hold: a time box per set with the target as its hint, plus weight when loaded (Glen, 2026-12-08).
{
  const hold = JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'superset', exercises: [{ name: 'Waiter Hold Opposite Knee Up Balance', setsCount: '3', duration: '30', durationUnit: 'sec', weight: '3', qualifier: 'each leg' }] }] } }, week: 1, day: 1, maxes: {} })))[0].exercises[0];
  const f = hold.rows.map((r) => r.fields.map((x) => `${x.name}=${x.hint}`).join(',')).join(' ');
  console.log((f === 'weight=3,duration=30 sec weight=3,duration=30 sec weight=3,duration=30 sec' ? 'PASS' : 'FAIL') + ' a loaded hold: weight and time each set (' + f + ')');
}
// Last time's number as the gray hint, never a value (Glen, 2026-12-18).
{
  const hints = (type, ex, last) => JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type, exercises: [ex] }] } }, week: 1, day: 1, maxes: {}, last })))[0].exercises[0].rows.map((r) => r.fields.map((f) => f.hint).join('|'));
  const ski = { name: 'SkiErg', distance: '100', distanceUnit: 'm', sets: 3 };
  let h = hints('superset', ski, { skierg: { durations: ['1:52', '115', ''], targetDistance: '100' } });
  let ok = JSON.stringify(h) === '["last 1 min 52 sec|100 m","last 1 min 55 sec|100 m","Time|100 m"]';
  console.log((ok ? 'PASS' : 'FAIL') + ' SkiErg 3 x 100 m: last time per set, "115" read as seconds, a blank set stays "Time" (' + h + ')'); if (!ok) bad++;
  h = hints('superset', ski, {});
  ok = JSON.stringify(h) === '["Time|100 m","Time|100 m","Time|100 m"]';
  console.log((ok ? 'PASS' : 'FAIL') + ' no last time: unchanged (' + h + ')'); if (!ok) bad++;
  h = hints('conditioning', { name: 'Assault Bike', duration: '10', durationUnit: 'min', setsCount: '1' }, { 'assault bike': { calorieSets: ['142'], targetDuration: '10' } });
  ok = h[0] === 'last 142 cal|10 min';
  console.log((ok ? 'PASS' : 'FAIL') + ' 10 min bike: last calories (' + h + ')'); if (!ok) bad++;
  h = hints('conditioning', { name: 'Rowing Machine', duration: '10', durationUnit: 'min', distanceUnit: 'm' }, { 'rowing machine': { distances: ['2400'], targetDuration: '10' } });
  ok = h[0] === 'last 2400 m|10 min';
  console.log((ok ? 'PASS' : 'FAIL') + ' 10 min row: last meters (' + h + ')'); if (!ok) bad++;
  const row = JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'superset', exercises: [ski] }] } }, week: 1, day: 1, maxes: {}, last: { skierg: { durations: ['1:52'], targetDistance: '100' } } })))[0].exercises[0].rows[0];
  ok = !('value' in row.fields[0]) && row.fields[0].key === '0-duration';
  console.log((ok ? 'PASS' : 'FAIL') + ' the hint is not a value (' + JSON.stringify(row.fields[0]) + ')'); if (!ok) bad++;
  // Same amount only, and the right one when the day had it twice (Glen, 2026-12-18).
  const row1000 = { name: 'Rowing Machine', distance: '1000', distanceUnit: 'm', setsCount: '1' };
  h = hints('conditioning', row1000, { 'rowing machine': { durations: ['1:19.7', '1:18.6', '119.6'], targetDistance: '500' } });
  ok = h[0] === 'Time|1000 m';
  console.log((ok ? 'PASS' : 'FAIL') + ' last week 3 x 500 m: no hint on 1000 m (' + h + ')'); if (!ok) bad++;
  h = hints('triset', row1000, { 'rowing machine': { cardio: [{ durations: ['2:01'], targetDuration: '5', targetDistance: '' }, { durations: ['3:41.2'], targetDistance: '1000' }] } });
  ok = h[0] === 'last 3 min 41.2 sec|1000 m';
  console.log((ok ? 'PASS' : 'FAIL') + ' rower twice last week: the 1000 m one (' + h + ')'); if (!ok) bad++;
  h = hints('conditioning', row1000, { 'rowing machine': { durations: ['3:41'], targetDistance: '1000.0' } });
  ok = h[0] === 'last 3 min 41 sec|1000 m';
  console.log((ok ? 'PASS' : 'FAIL') + ' "1000.0" is 1000 (' + h + ')'); if (!ok) bad++;
  console.log(bad + ' failed (with last-time checks)');
}
