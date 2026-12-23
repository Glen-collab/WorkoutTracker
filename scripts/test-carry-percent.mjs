// A carry off a max: "3 sets of 40 yd with 85 lbs in each hand, off your 275 bench press" (Glen, 2026-12-18).
import { prepare } from '../src/rules/app.js';
let bad = 0; const check = (l, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + l + (ok ? '' : ` (${JSON.stringify(got)})`)); bad += ok ? 0 : 1; };
const carry = (name, extra = {}) => ({ name, setsCount: '3', reps: '', distance: '40', distanceUnit: 'yd', isPercentageBased: true, baseMax: 'bench',
  sets: [1, 2, 3].map(() => ({ reps: '', percentage: 30 })), ...extra });
const list = [carry('Farmers Carry'), carry('Suitcase Carry'), carry('Farmers Carry', { sets: [30, 35, 40].map((p) => ({ reps: '', percentage: p })) }),
  { name: 'Dumbbell Bench Press', setsCount: '3', reps: '10', isPercentageBased: true, baseMax: 'bench', sets: [1, 2, 3].map(() => ({ reps: 10, percentage: 30 })) },
  { name: 'Barbell Bench Press', setsCount: '3', reps: '5', isPercentageBased: true, baseMax: 'bench', sets: [1, 2, 3].map(() => ({ reps: 5, percentage: 80 })) },
  { name: 'Farmers Carry', setsCount: '3', distance: '40', distanceUnit: 'yd', weight: '70' },
  { name: 'Single Arm Dumbbell Bench Press', setsCount: '3', reps: '12', qualifier: 'each arm', isPercentageBased: true, baseMax: 'bench', sets: [1, 2, 3].map(() => ({ reps: 12, percentage: 20 })) },
  { name: 'Back Squat', setsCount: '4', reps: '6', isPercentageBased: true, baseMax: 'squat', schemeName: 'Wave 6-3-6-3', sets: [[6, 70], [3, 80], [6, 72], [3, 82]].map(([reps, percentage]) => ({ reps, percentage })) }];
const ex = JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'superset', exercises: list }] } }, week: 1, day: 1, maxes: { bench: 275, squat: 300 } })))[0].exercises;
const t = (i, w) => check(`${list[i].name} reads "${w}"`, ex[i].target === w, ex[i].target);
t(0, '3 sets of 40 yd with 85 lbs in each hand, off your 275 bench press');
check('each set: the weight filled in and a time box, no reps', ex[0].rows.length === 3 && ex[0].rows.every((r) => r.fields.map((f) => f.name).join() === 'weight,duration' && r.fields[0].hint === '85'), ex[0].rows);
check('the box label says in each hand', ex[0].side === 'in each hand', ex[0].side);
t(1, '3 sets of 40 yd with 85 lbs each, off your 275 bench press');   // the library's "each" comes with it, not its 30 sec
t(2, '3 sets of 40 yd, the weight in each hand, off your 275 bench press');
check('climbing weights go in the boxes: 85, 95, 115', ex[2].rows.map((r) => r.fields[0].hint).join() === '85,95,115', ex[2].rows.map((r) => r.fields[0].hint));
t(3, '3 sets of 10, 85 lbs in each hand, off your 275 bench press');
t(4, '3 sets of 5, 225 lbs, off your 275 bench press');
t(5, '3 sets of 40 yd');
check('a carry without a max keeps its weight box', ex[5].rows[0].fields.map((f) => f.name).join() === 'weight,duration' && ex[5].side === 'in each hand', ex[5].rows[0]);
t(6, '3 sets of 12, 55 lbs each arm, off your 275 bench press');
check('single arm: weight 55 and reps 12 in each box', ex[6].rows.every((r) => r.fields.map((f) => f.hint).join() === '55,12'), ex[6].rows);
t(7, 'Wave 6-3-6-3, from your max of 300');
// The library's amount only fills in when the coach wrote none (Glen, 2026-12-18).
const bike = (o) => JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'conditioning', exercises: [{ name: 'Assault Bike', ...o }] }] } }, week: 1, day: 1, maxes: {} })))[0].exercises[0];
check('Assault Bike 4 min: no 15 cal added', bike({ duration: '4', durationUnit: 'min' }).target === '4 min', bike({ duration: '4', durationUnit: 'min' }).target);
check('Assault Bike with nothing written: the library 15 cal', bike({}).target === '15 cal', bike({}).target);
check('Assault Bike 20 cal: stays 20', bike({ calories: '20' }).target === '20 cal', bike({ calories: '20' }).target);
// The builder saves 0 reps on each set of a carry off a max (Glen, 2026-12-23, Hybrid Athlete week 5).
const zero = JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'superset', exercises: [
  carry('Farmers Carry', { distance: '60', setsCount: '4', weight: '', sets: [1, 2, 3].map(() => ({ reps: 0, percentage: 35, manualWeight: null })) }),
  carry('Farmers Carry', { sets: [1, 2, 3].map(() => ({ reps: '0', percentage: 30 })) })] }] } }, week: 1, day: 1, maxes: { bench: 275 } })))[0].exercises;
check('0 reps on each set: read by the distance, not "3 sets of 0"', zero[0].target === '3 sets of 60 yd with 95 lbs in each hand, off your 275 bench press', zero[0].target);
check('0 reps: weight and time boxes, no reps box', zero[0].rows.every((r) => r.fields.map((f) => `${f.name}:${f.hint}`).join() === 'weight:95,duration:Time'), zero[0].rows);
check('"0" as text reads the same', zero[1].target === '3 sets of 40 yd with 85 lbs in each hand, off your 275 bench press', zero[1].target);
const noMax = JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'superset', exercises: [
  carry('Farmers Carry', { distance: '60', sets: [1, 2, 3].map(() => ({ reps: 0, percentage: 35 })) })] }] } }, week: 1, day: 1, maxes: {} })))[0].exercises[0];
check('no bench max yet: still 60 yd, asks for the max', noMax.target.startsWith('3 sets of 60 yd') && noMax.needsMax === 'bench', [noMax.target, noMax.needsMax]);
check('no bench max yet: weight and time boxes', noMax.rows.every((r) => r.fields.map((f) => f.name).join() === 'weight,duration'), noMax.rows);
const pick = JSON.parse(prepare(JSON.stringify({ program: { allWorkouts: { '1-1': [{ type: 'superset', exercises: [
  { name: 'Hollow Hold', duration: '30', durationUnit: 'sec', isPercentageBased: true, baseMax: 'manual', sets: [1, 2, 3].map(() => ({ reps: 0, percentage: 70 })) },
  carry('Suitcase Carry', { baseMax: 'manual', sets: [1, 2, 3].map(() => ({ reps: 0, percentage: 10 })) })] }] } }, week: 1, day: 1, maxes: {} })))[0].exercises;
check('pick your weight, a hold: weight and its time', pick[0].target === 'Pick your weight, 3 sets of 30 sec' && pick[0].rows.every((r) => r.fields.map((f) => `${f.name}:${f.hint ?? ''}`).join() === 'weight:,duration:30 sec'), [pick[0].target, pick[0].rows]);
check('pick your weight, a carry: by the distance', pick[1].target.startsWith('Pick your weight, 3 sets of 40 yd') && pick[1].rows[0].fields.map((f) => f.name).join() === 'weight,duration', [pick[1].target, pick[1].rows[0]]);
console.log(bad + ' failed');
