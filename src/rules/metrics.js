// What a client really did, as plain totals. One definition for the website, the
// iPhone app and old workouts.
//
// The rule: checked off with nothing typed = done as written. Typed numbers win.
// Nothing here guesses from an exercise's name whether its weight "counts".
import { cnsLoadForExercise } from '../utils/cnsLoadCalc';
import { calculateWeight, get1RM } from '../utils/trackerHelpers';
import { normalizeExercise } from './workoutRules';

const CARDIO = ['cardio', 'conditioning', 'movement'];
const STRENGTH = ['straight-set', 'superset', 'triset', 'circuit'];
const EASY = ['warmup', 'mobility', 'cooldown'];
const DOUBLE = ['each', 'each arm', 'each leg', 'each side', 'all one arm first', 'all one leg first'];
const METERS = { m: 1, yd: 0.9144, ft: 0.3048, km: 1000, mi: 1609.344 };
const SECONDS = { sec: 1, min: 60, hr: 3600 };

const str = (v) => (v == null ? '' : String(v).trim());
const num = (v) => parseFloat(str(v).replace(/,/g, '').match(/\d+(\.\d+)?|\.\d+/)?.[0]) || 0;

// The unit the screen shows when the coach left it blank.
export const defaultUnits = (type) => ({
  time: CARDIO.includes(type) ? 'min' : 'sec',
  distance: type === 'cardio' ? 'mi' : CARDIO.includes(type) ? 'm' : 'yd',
});

// "25:30", "1:05:00", "90 sec", "1 hr", "30" + unit -> seconds
export function toSeconds(value, unit) {
  const s = str(value).toLowerCase();
  if (s.includes(':')) {
    const p = s.split(':').map((x) => parseFloat(x) || 0);
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
  }
  const word = s.match(/\d\s*(h|m|s)/)?.[1];
  return num(s) * (word ? { h: 3600, m: 60, s: 1 }[word] : SECONDS[unit] || 60);
}

// "2000 m", "3.1 miles", "40 yd", "5" + unit -> meters
export function toMeters(value, unit) {
  const s = str(value).toLowerCase();
  const word = s.match(/\d\s*(km|k\b|mi|m\b|meter|yd|yard|ft|feet)/)?.[1];
  const named = word && { km: 'km', k: 'km', mi: 'mi', m: 'm', meter: 'm', yd: 'yd', yard: 'yd', ft: 'ft', feet: 'ft' }[word];
  const n = num(s);
  // Nobody does 100 miles of anything in a workout: that's meters with the wrong unit saved.
  return n * METERS[named || (unit === 'mi' && n >= 100 ? 'm' : unit)] || 0;
}

// A weight someone lifted. "25-35" is the low end; "BW", "blue band" and "70%" are not pounds.
function pounds(v) {
  const s = str(v).toLowerCase();
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(?:(?:-|to)\s*\d+(?:\.\d+)?)?\s*(lbs?\.?|pounds?|#|kgs?)?$/);
  return m ? parseFloat(m[1]) * (m[2]?.startsWith('kg') ? 2.20462 : 1) : 0;
}

function distanceKind(name, type) {
  const n = name.toLowerCase();
  if (/swim/.test(n)) return 'swim';
  if (/bike|cycl/.test(n)) return 'bike';
  if (/ski ?erg/.test(n)) return 'ski';
  if (/\brow(er|ing)?\b/.test(n)) return 'row';
  if (/sled|carry|carries|yoke|farmer|prowler/.test(n)) return 'carry';
  if (/sprint/.test(n)) return 'sprint';
  if (/run|jog|walk|treadmill|ruck|hike/.test(n)) return 'run';
  return CARDIO.includes(type) ? 'other' : 'carry';
}

const add = (o, k, v) => { if (v > 0) o[k] = (o[k] || 0) + v; };

export function buildMetrics({ blocks, tracking = {}, maxes = {}, bodyWeight = 0, minutes = 0, effort = 0 }) {
  const t = { planned: 0, done: 0, sets: 0, reps: 0, lifted: 0, body: 0, hold_sec: 0, cardio_sec: 0, heavy: 0 };
  const meters = {};
  let missingWeight = false;

  (blocks || []).forEach((block, bi) => {
    const type = block.type || 'straight-set';
    if (type === 'theme') return;
    const units = defaultUnits(type);
    (Array.isArray(block.exercises) ? block.exercises : []).forEach((raw, ei) => {
      t.planned += 1;
      if (!tracking[`complete-${bi}-${ei}`]) return;
      t.done += 1;
      const got = (set, field) => str(tracking[`${bi}-${ei}-${set}-${field}`]);
      const ex = normalizeExercise(raw, raw);
      const swapped = got(null, 'swapped_exercise') || str(raw.swappedName);
      const name = got(null, 'custom_name') || swapped || str(raw.name);
      const written = (typeof ex.sets === 'number' && ex.sets > 0 ? ex.sets : 0) || parseInt(ex.setsCount) || parseInt(ex.sets) || 1;
      const count = parseInt(got(0, 'sets')) || parseInt(got(null, 'sets')) || (written > 1 ? written : (type === 'circuit' && parseInt(block.rounds)) || 1);
      const sides = DOUBLE.includes(str(ex.qualifier).toLowerCase()) ? 2 : Number(str(ex.qualifier).match(/^x([234]) combo$/)?.[1]) || 1;
      const every = (f) => Array.from({ length: count }, (_, i) => f(i));

      // Time and distance. Typed on one line is the total; written by the coach is per set.
      const amount = (field, convert, unit) => {
        const total = convert(got(null, field), unit);
        if (total) return total;
        const each = every((i) => convert(got(i, field), unit));
        return each.some(Boolean) ? each.reduce((a, b) => a + b, 0) : convert(ex[field], unit) * count;
      };
      const seconds = amount('duration', toSeconds, ex.durationUnit || units.time);
      let far = amount('distance', toMeters, ex.distanceUnit || units.distance);
      const times = every((i) => num(got(i, 'sprintTime')) && toSeconds(got(i, 'sprintTime'), 'sec'));
      if (ex.sprintDistance) far = toMeters(ex.sprintDistance, 'yd') * (times.filter(Boolean).length || count);
      if (EASY.includes(type)) return; // counts as done, not as work
      add(meters, ex.sprintDistance ? 'sprint' : distanceKind(name, type), far);
      if (CARDIO.includes(type)) t.cardio_sec += seconds || times.reduce((a, b) => a + b, 0);
      else if (!far) t.hold_sec += seconds * sides;

      // Sets, reps and pounds.
      const pcts = ex.isPercentageBased && !swapped && Array.isArray(ex.percentages) ? ex.percentages : [];
      const oneRM = pcts.length && !['bodyweight', 'manual'].includes(ex.baseMax) ? get1RM(ex.name, maxes, ex.baseMax) : 0;
      const list = str(ex.reps).split(',');
      const share = swapped ? 0 : num(ex.bodyweightPct);
      if (share && !bodyWeight) missingWeight = true;
      const heavySets = [];
      if (STRENGTH.includes(type)) t.sets += count;
      const lift = (weight, reps) => {
        if (!/assisted/i.test(name)) t.lifted += weight * reps * sides;
        t.body += bodyWeight * (share / 100) * reps * sides;
      };
      every((i) => {
        const reps = num(got(i, 'reps')) || num(got(null, 'reps')) || (/cal/i.test(str(ex.reps)) ? 0 : num(ex.repsPerSet?.[i]) || num(list.length > 1 ? list[i] : ex.reps));
        if (!reps || seconds || far) return;
        const typed = pounds(got(i, 'weight')) || pounds(got(null, 'weight')) || (type === 'circuit' ? pounds(got(0, 'weight')) : 0);
        const weight = typed || (oneRM && pcts[i] ? calculateWeight(oneRM, pcts[i]) : 0) || (swapped ? 0 : pounds(ex.weight));
        t.reps += reps * sides;
        lift(weight, reps);
        const max = oneRM || get1RM(name, maxes);
        if (max && weight) heavySets.push({ percentage: (weight / max) * 100, reps });
        for (const extra of ['drop', 'strip']) {
          const r = num(got(`${i}-${extra}`, 'reps')) || num(ex[`${extra}RepsPerSet`]?.[i]);
          const p = ex[`${extra}Percentages`]?.[i];
          if (r && (ex.qualifier === 'strip set' || ex.qualifier === `${extra} set`)) {
            t.reps += r; lift(pounds(got(`${i}-${extra}`, 'weight')) || (oneRM && p ? calculateWeight(oneRM, p) : 0), r);
          }
        }
      });
      // Near-max work, from the weight that was on the bar.
      t.heavy += cnsLoadForExercise(heavySets.length ? { ...ex, name, isPercentageBased: true, sets: heavySets } : { ...ex, name, setsCount: count, percentages: [], weight: '' }, maxes).load || 0;
    });
  });

  const mins = minutes > 0 && minutes <= 600 ? Math.round(minutes) : 0;
  const hard = effort >= 1 && effort <= 10 ? Math.round(effort) : 0;
  Object.keys(t).forEach((k) => { t[k] = Math.round(t[k]); });
  Object.keys(meters).forEach((k) => { meters[k] = Math.round(meters[k]); });
  return { v: 1, ...t, meters, minutes: mins, effort: hard, load: mins * hard, ...(missingWeight ? { needs_body_weight: true } : {}) };
}

// A workout logged before this file existed, worked out the same way.
export function metricsFromLog({ workout_data: data, maxes, body_weight: bodyWeight, trainer_logged: coach }) {
  const tracking = {};
  const list = data?.blocks || [];
  // Coaches often log a session without check marks: then everything was done.
  const all = coach && !list.some((b) => b.exercises?.some((e) => e.completed));
  const blocks = list.map((b, bi) => {
    const type = b.type || 'straight-set'; const units = defaultUnits(type);
    return { type, rounds: b.rounds, exercises: (b.exercises || []).map((e, ei) => {
      if (e.completed || all) tracking[`complete-${bi}-${ei}`] = true;
      const put = (k, v) => { if (str(v)) tracking[`${bi}-${ei}-${k}`] = v; };
      (e.weights || []).forEach((v, i) => put(`${i}-weight`, v || e.prescribedWeights?.[i]));
      (e.actualReps || []).forEach((v, i) => put(`${i}-reps`, v));
      (e.sprintTimes || []).forEach((v, i) => put(`${i}-sprintTime`, v));
      for (const [f, per, total] of [['duration', e.durations, e.actualDuration], ['distance', e.distances, e.actualDistance]]) {
        if (per?.some((v) => str(v))) per.forEach((v, i) => put(`${i}-${f}`, v)); else put(`null-${f}`, total);
      }
      put('null-custom_name', e.isUserDefined ? e.name : ''); put('null-swapped_exercise', e.swappedExercise);
      put('null-sets', e.customSets); put('null-reps', e.customReps); put('null-weight', e.customWeight);
      // Old logs saved "min" and "mi" whenever the coach left the unit blank.
      const strength = !CARDIO.includes(type);
      return { name: e.prescribedName || e.name, setsCount: e.sets, reps: e.targetReps, repsPerSet: e.repsPerSet, percentages: e.percentages,
        isPercentageBased: e.isPercentageBased, qualifier: e.qualifier, bodyweightPct: e.bodyweightPct,
        duration: e.targetDuration, distance: e.targetDistance, sprintDistance: e.sprintDistance, targetPct: e.targetPct,
        durationUnit: strength && e.durationUnit === 'min' && num(e.targetDuration) >= 10 ? units.time : e.durationUnit,
        distanceUnit: strength && e.distanceUnit === 'mi' ? units.distance : e.distanceUnit };
    }) };
  });
  return buildMetrics({ blocks, tracking, maxes, bodyWeight: num(bodyWeight) });
}
