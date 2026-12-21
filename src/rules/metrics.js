// What a client really did, as plain totals. One definition for the website, the
// iPhone app and old workouts.
//
// The rule: checked off with nothing typed = done as written. Typed numbers win.
// Nothing here guesses from an exercise's name whether its weight "counts".
import { cnsLoadForExercise } from '../utils/cnsLoadCalc';
import { calculateWeight, get1RM } from '../utils/trackerHelpers';
import { repFactor, weightFactor } from './exerciseFacts';
import { normalizeExercise } from './workoutRules';

const CARDIO = ['cardio', 'conditioning', 'movement'];
const EASY = ['warmup', 'mobility', 'cooldown'];
// A cardio machine or a run by name. Whole words: "Crunch" has "run" in it and "DB Row" is a lift.
export const CARDIO_NAME = /\b(bike|airdyne|assault|echo|ski|skierg|cycl\w*|spin\w*|rower|rowing|erg|run|running|treadmill|jog\w*|swim\w*|elliptical|stair ?(climber|master|mill))\b/i;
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

// A cardio machine or run by name inside a lifting block (superset, tri-set...): cardio too.
export const machineIn = (type, name) =>
  !CARDIO.includes(type) && !EASY.includes(type) && CARDIO_NAME.test(str(name)) && distanceKind(str(name), 'conditioning') !== 'carry';

/**
 * A typed time, in seconds. The one reading behind both the count and the "= 2 min 5 sec" shown
 * under the box (Glen, 2026-12-17: "people write it differently ... read it back right away").
 *  - In a minutes box, "2.05" is 2:05: a phone's number pad has no ":". Two digits after the dot,
 *    00 to 59, read as seconds; one digit is a decimal ("2.5" is 2 1/2 minutes).
 *  - A machine in a lifting block is usually done for seconds, so a plain number in its minutes box
 *    is seconds when, with a distance, minutes would be a pace under 40 m a minute (slower than a
 *    slow walk), or with no distance when it is 30 or more (Debbie's rower "119.7", Renae's SkiErg
 *    "46.3").
 */
export function readTime(value, unit, machine = false, meters = 0) {
  const v = str(value);
  if (!v) return 0;
  const dot = unit === 'min' && v.match(/^(\d+)\.([0-5]\d)$/);
  const minutes = dot ? Number(dot[1]) * 60 + Number(dot[2]) : toSeconds(v, unit);
  if (!machine || unit !== 'min' || !minutes || !/^\d+(\.\d+)?$/.test(v)) return minutes;
  const n = num(v);
  return (meters ? meters / (minutes / 60) < 40 : n >= 30) ? n : minutes;
}

/** 125 -> "2 min 5 sec", 46.3 -> "46.3 sec", 600 -> "10 min", 4500 -> "1 hr 15 min". */
export function timeText(seconds) {
  const t = Math.round((Number(seconds) || 0) * 10) / 10;
  if (t <= 0) return '';
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = Math.round((t % 60) * 10) / 10;
  return [h && `${h} hr`, m && `${m} min`, sec && `${sec} sec`].filter(Boolean).join(' ');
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

const CORE = /crunch|sit.?up|plank|\babs?\b|\bcore\b|hollow|v.?up|leg.?raise|flutter|pallof|dead.?bug|bird.?dog|russian.?twist|wood.?chop|anti.?rot|ab.?roll|dragon.?flag|hanging.?(knee|leg|toe)|toes.?to.?bar|knee.?to.?elbow|l.?sit\b|side.?bend|oblique/i;

// ── Calories ────────────────────────────────────────────────────────────────
// An estimate, the same way every time: energy = MET x body weight (kg) x hours.
const MACHINES = [[/assault|air bike|echo/, 10], [/row/, 7], [/ski ?erg/, 7.5], [/stair|versa|jacob/, 9], [/elliptical/, 5], [/recumbent/, 5.5], [/bike|cycl|spin/, 7], [/swim/, 7], [/walk/, 3.5], [/run|jog|treadmill/, 8.3]];
const PACE = { run: 160, bike: 275, row: 250, ski: 220, swim: 40 }; // meters a minute, when only the distance is known

function cardioCalories(name, kind, seconds, meters, kg) {
  const mins = seconds / 60 || meters / (PACE[kind] || 160);
  let met = MACHINES.find(([re]) => re.test(name.toLowerCase()))?.[1] || 7;
  if (kind === 'run' && seconds && meters) {
    // Walking and running cost by speed (the ACSM equations).
    const speed = Math.min(meters / mins, 400);
    met = ((speed < 130 ? 0.1 : 0.2) * speed + 3.5) / 3.5;
  }
  return met * kg * (mins / 60);
}

// Lifting, rests included, by how hard they said it was. Lowered 2026-12-17 (Glen, option 2): the
// old 3.5 / 5 / 6 ran 1.6 to 2 times what watches showed (his Garmin 224 vs our 320 for 36 min;
// Debbie about 168 vs 359). Easy 1-4: 3, normal 5-7 and not said: 3.5, hard 8-10: 4.5.
const liftingMET = (effort) => (!effort ? 3.5 : effort <= 4 ? 3 : effort <= 7 ? 3.5 : 4.5);

/** Most people never type their weight in. Only calories use this. */
export function getDefaultWeight(gender) { return gender === 'M' ? 200 : gender === 'F' ? 150 : 175; }

const add = (o, k, v) => { if (v > 0) o[k] = (o[k] || 0) + v; };

export function buildMetrics({ blocks, tracking = {}, maxes = {}, bodyWeight = 0, gender = '', minutes = 0, effort = 0 }) {
  const t = { planned: 0, done: 0, sets: 0, reps: 0, lifted: 0, body: 0, hold_sec: 0, cardio_sec: 0, heavy: 0, core: 0, calories: 0 };
  const kg = (bodyWeight || getDefaultWeight(gender)) * 0.453592;
  let easy = 0; let cardioMin = 0;
  const meters = {};
  let missingWeight = false;

  (blocks || []).forEach((block, bi) => {
    const type = block.type || 'straight-set';
    if (type === 'theme') return;
    (Array.isArray(block.exercises) ? block.exercises : []).forEach((raw, ei) => {
      t.planned += 1;
      if (!tracking[`complete-${bi}-${ei}`]) return;
      t.done += 1;
      const got = (set, field) => str(tracking[`${bi}-${ei}-${set}-${field}`]);
      const ex = normalizeExercise(raw, raw);
      const swapped = got(null, 'swapped_exercise') || str(raw.swappedName);
      const name = got(null, 'custom_name') || swapped || str(raw.name);
      // A rower or bike inside a superset or tri-set is cardio too (Glen, 2026-12-14: Debbie's row in
      // a tri-set didn't count). Its time reads in minutes, as its card shows it. Sleds and carries aren't.
      const machine = machineIn(type, name);
      const cardio = CARDIO.includes(type) || machine;
      const as = machine ? 'conditioning' : type;   // how its time, distance and kind are read
      const units = defaultUnits(as);
      const written = (typeof ex.sets === 'number' && ex.sets > 0 ? ex.sets : 0) || parseInt(ex.setsCount) || parseInt(ex.sets) || 1;
      const count = parseInt(got(0, 'sets')) || parseInt(got(null, 'sets')) || (written > 1 ? written : (type === 'circuit' && parseInt(block.rounds)) || 1);
      const sides = repFactor(ex);
      const held = weightFactor({ ...ex, name });
      const every = (f) => Array.from({ length: count }, (_, i) => f(i));

      // Time and distance. Typed on one line is the total; written by the coach is per set.
      const amount = (field, convert, unit) => {
        const total = convert(got(null, field), unit, null);
        if (total) return total;
        const each = every((i) => convert(got(i, field), unit, i));
        const planned = convert(ex[field], unit, undefined);
        // A set left blank was done as written (the goal box on cardio, Glen 2026-12-10).
        if (each.some(Boolean)) return each.reduce((a, b) => a + (b || planned), 0);
        // "20 sets of 15 min" on a bike was meant as one ride.
        return field === 'duration' && count > 1 && planned * count > 3 * 3600 ? planned : planned * count;
      };
      // Each typed time is read by readTime, as it is read back under its box. The coach's own number
      // on the plan, with a unit the coach set, is taken as written.
      const du = ex.distanceUnit || units.distance;
      const seen = (v, unit, i) => {
        const meters = i === undefined ? toMeters(ex.distance, du)
          : i === null ? toMeters(got(null, 'distance'), du) || toMeters(ex.distance, du) * count
            : toMeters(got(i, 'distance'), du) || toMeters(ex.distance, du);
        return readTime(v, unit, machine && !(i === undefined && ex.durationUnit), meters);
      };
      const seconds = amount('duration', seen, ex.durationUnit || units.time);
      let far = amount('distance', toMeters, ex.distanceUnit || units.distance);
      const times = every((i) => num(got(i, 'sprintTime')) && toSeconds(got(i, 'sprintTime'), 'sec'));
      if (ex.sprintDistance) far = toMeters(ex.sprintDistance, 'yd') * (times.filter(Boolean).length || count);
      if (EASY.includes(type)) { easy += 1; return; } // counts as done, not as work
      // 31 miles in 27 minutes is a typo, and there's no telling which number is right.
      if (seconds && distanceKind(name, as) === 'run' && far / (seconds / 60) > 450) far = 0;
      const kind = ex.sprintDistance ? 'sprint' : distanceKind(name, as);
      const onMachine = num(ex.calories) || (/cal/i.test(str(ex.reps)) ? num(ex.reps) : 0);
      add(meters, kind, far);
      // A Movement block (speed, agility, golf drills) is cardio only when it covers ground: sprints,
      // shuttles. Rotation drills and the like with just a time are not (Glen, 2026-12-12, choice B).
      if (cardio && (type !== 'movement' || far > 0 || times.some(Boolean))) {
        const secs = seconds || times.reduce((a, b) => a + b, 0);
        t.cardio_sec += secs;
        cardioMin += secs / 60 || far / (PACE[kind] || 160);
        // The machine's own count when that's the goal ("15 cal"), otherwise the estimate.
        t.calories += !secs && !far && onMachine ? onMachine * count : cardioCalories(name, kind, secs, far, kg);
      } else if (!far) t.hold_sec += seconds * sides;
      const core = CORE.test(name) || ['core', 'abs'].includes(type);

      // Sets, reps and pounds.
      const pcts = ex.isPercentageBased && !swapped && Array.isArray(ex.percentages) ? ex.percentages : [];
      const oneRM = pcts.length && !['bodyweight', 'manual'].includes(ex.baseMax) ? get1RM(ex.name, maxes, ex.baseMax) : 0;
      const list = str(ex.reps).split(',');
      // Clients often type their own weight on crunches and step-ups. That isn't a load;
      // body weight counts only by the coach's percent. A bar or machine can weigh that much.
      const gear = (Array.isArray(ex.equipment) ? ex.equipment : []).join();
      const bodyMove = (core || ex.baseMax === 'bodyweight') && !/weighted/i.test(name);
      const load = (v) => {
        const w = pounds(v);
        if (/barbell|machine|cable|smith|landmine|sled/i.test(gear) || w < 100) return w;
        return bodyMove || (gear && bodyWeight && Math.abs(w - bodyWeight) <= bodyWeight * 0.1) ? 0 : w;
      };
      const share = swapped ? 0 : num(ex.bodyweightPct);
      if (share && !bodyWeight) missingWeight = true;
      const heavySets = [];
      if (!cardio) t.sets += count;
      const lift = (weight, reps) => {
        if (!/assisted/i.test(name)) t.lifted += weight * reps * held;
        t.body += bodyWeight * (share / 100) * reps * sides;
      };
      every((i) => {
        let typedReps = num(got(i, 'reps')) || num(got(null, 'reps'));
        // "185 x 155" is a weight in the reps box. Use the reps the coach wrote.
        if (typedReps >= 100 && pounds(got(i, 'weight')) >= 20) typedReps = 0;
        const reps = typedReps || (/cal/i.test(str(ex.reps)) ? 0 : num(ex.repsPerSet?.[i]) || num(list.length > 1 ? list[i] : ex.reps));
        // A hold with "10 reps" left on it by the builder is a hold, unless they typed a weight and reps.
        if (!reps || ((seconds || far) && !(typedReps && pounds(got(i, 'weight'))))) return;
        if (core) t.core += reps * sides;
        const typed = load(got(i, 'weight')) || load(got(null, 'weight')) || (type === 'circuit' ? load(got(0, 'weight')) : 0);
        // "BW" or "blue band" is an answer too: don't put the coach's weight back.
        const said = got(i, 'weight') && !typed;
        const weight = typed || (said ? 0 : load(oneRM && pcts[i] ? calculateWeight(oneRM, pcts[i]) : 0) || (swapped ? 0 : load(ex.weight)));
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
      if (core && seconds) t.core += (seconds * sides) / 2; // 2 seconds held = 1 crunch
      // Near-max work, from the weight that was on the bar.
      t.heavy += cnsLoadForExercise(heavySets.length ? { ...ex, name, isPercentageBased: true, sets: heavySets } : { ...ex, name, setsCount: count, percentages: [], weight: '' }, maxes).load || 0;
    });
  });

  const mins = minutes > 0 && minutes <= 600 ? Math.round(minutes) : 0;
  const hard = effort >= 1 && effort <= 10 ? Math.round(effort) : 0;
  // Lifting time: what's left of the workout after cardio, or 2 minutes a set when they didn't say.
  const lifting = mins ? Math.max(0, mins - cardioMin) : t.sets * 2 + easy;
  t.calories += liftingMET(hard) * kg * (lifting / 60);
  Object.keys(t).forEach((k) => { t[k] = Math.round(t[k]); });
  Object.keys(meters).forEach((k) => { meters[k] = Math.round(meters[k]); });
  return { v: 1, ...t, meters, minutes: mins, effort: hard, load: mins * hard, ...(missingWeight ? { needs_body_weight: true } : {}) };
}

/** What the website's cards, emails and charts read. One workout in, one set of totals out. */
export function workoutStats({ blocks, tracking, maxes, profile, minutes, effort }) {
  const typed = tracking || {};
  const m = buildMetrics({ blocks, tracking: typed, maxes: maxes || {}, bodyWeight: Number(profile?.weight) || 0, gender: profile?.gender,
    minutes: Number(minutes ?? typed['session-end-null-minutes']) || 0, effort: Number(effort ?? typed['session-end-null-effort']) || 0 });
  return { ...summary(m), metrics: m };
}

function summary(m) {
  const far = ['run', 'bike', 'row', 'ski', 'swim', 'other'].reduce((a, k) => a + (m.meters[k] || 0), 0);
  return { tonnage: m.lifted + m.body, core_crunches: m.core, cardio_minutes: Math.round(m.cardio_sec / 6) / 10,
    cardio_miles: Math.round(far / 16.09344) / 100, est_calories: m.calories, cns_load: m.heavy };
}

/** The plan for a day: everything done exactly as written. */
export function plannedStats(blocks, maxes, profile) {
  const tracking = {};
  (blocks || []).forEach((b, bi) => (b.exercises || []).forEach((_, ei) => { tracking[`complete-${bi}-${ei}`] = true; }));
  return workoutStats({ blocks, tracking, maxes, profile });
}

/**
 * The builder's Volume page (Glen, 2026-12-21: "count it like you suggested"): each exercise of a
 * day done as written, by the same rules as a logged workout. Pounds only from a weight or % the
 * coach wrote; warm-up, mobility and cool-down left out; body-weight work as reps (the builder has
 * no body weight to turn a % into pounds); cardio as its own time, distance and written calories.
 * One entry per exercise, in order: { name, type, easy } or { name, type, lifted, reps, core,
 * hold_sec, cardio, cardio_sec, meters, calories, body_pct }.
 */
export function plannedVolume(blocks, maxes) {
  const out = [];
  (blocks || []).forEach((block) => {
    const type = block.type || 'straight-set';
    if (type === 'theme') return;
    (Array.isArray(block.exercises) ? block.exercises : []).forEach((raw) => {
      const name = str(raw.name);
      if (EASY.includes(type)) { out.push({ name, type, easy: true }); return; }
      const m = plannedStats([{ ...block, exercises: [raw] }], maxes || {}, {}).metrics;
      const ex = normalizeExercise(raw, raw);
      const cardio = CARDIO.includes(type) || machineIn(type, name);
      const written = (typeof ex.sets === 'number' && ex.sets > 0 ? ex.sets : 0) || parseInt(ex.setsCount) || parseInt(ex.sets) || 1;
      const count = written > 1 ? written : (type === 'circuit' && parseInt(block.rounds)) || 1;
      out.push({
        name, type, lifted: m.lifted, reps: m.reps, core: m.core, hold_sec: m.hold_sec, cardio,
        cardio_sec: cardio ? m.cardio_sec : 0,
        meters: cardio ? Object.values(m.meters).reduce((a, b) => a + b, 0) : 0,
        calories: cardio ? Math.round(num(ex.calories) * count) : 0,
        body_pct: num(ex.bodyweightPct),
      });
    });
  });
  return out;
}

// A workout logged before this file existed, worked out the same way. The log left out
// parts of the plan (percents, units), so `plan` is that day's blocks from the program.
// `minutes` and `effort` are the ones saved with it (volume_stats.metrics), when it is re-counted
// for a corrected body weight (Glen, 2026-12-17: Debbie's estimates were made at the wrong weight).
export function metricsFromLog({ workout_data: data, maxes, body_weight: bodyWeight, trainer_logged: coach, plan, minutes, effort }) {
  const tracking = {};
  const list = data?.blocks || [];
  // Coaches often log a session without check marks: then everything was done.
  const all = coach && !list.some((b) => b.exercises?.some((e) => e.completed));
  const blocks = list.map((b, bi) => {
    const type = b.type || 'straight-set'; const units = defaultUnits(type);
    return { type, rounds: b.rounds, exercises: (b.exercises || []).map((e, ei) => {
      const weights = Array.isArray(e.weights) ? e.weights : []; const reps = e.actualReps;
      // The oldest logs have no check marks: a weight means it was done.
      if ((e.completed ?? weights.some((v) => str(v))) || all) tracking[`complete-${bi}-${ei}`] = true;
      const put = (k, v) => { if (str(v)) tracking[`${bi}-${ei}-${k}`] = v; };
      weights.forEach((v, i) => put(`${i}-weight`, v || e.prescribedWeights?.[i]));
      if (Array.isArray(reps)) reps.forEach((v, i) => put(`${i}-reps`, v));
      else if (/^\d+(-\d+)?$/.test(str(reps))) put('null-reps', reps); // one number for every set
      Object.entries(e.extraRows || {}).forEach(([k, v]) => put(k, v));
      (e.sprintTimes || []).forEach((v, i) => put(`${i}-sprintTime`, v));
      for (const [f, per, total] of [['duration', e.durations, e.actualDuration], ['distance', e.distances, e.actualDistance]]) {
        if (per?.some((v) => str(v))) per.forEach((v, i) => put(`${i}-${f}`, v)); else put(`null-${f}`, total);
      }
      put('null-custom_name', e.isUserDefined ? e.name : ''); put('null-swapped_exercise', e.swappedExercise);
      put('null-sets', e.customSets); put('null-reps', e.customReps); put('null-weight', e.customWeight);
      // Old logs saved "min" and "mi" whenever the coach left the unit blank.
      const strength = !CARDIO.includes(type);
      const planned = plan?.[bi]?.exercises?.[ei];
      if (planned && str(planned.name) === str(e.prescribedName || e.name)) return planned;
      return { name: e.prescribedName || e.name, setsCount: e.sets, reps: e.targetReps, repsPerSet: e.repsPerSet, percentages: e.percentages,
        isPercentageBased: e.isPercentageBased, qualifier: e.qualifier, bodyweightPct: e.bodyweightPct, dumbbells: e.dumbbells, calories: e.calories,
        duration: e.targetDuration, distance: e.targetDistance, sprintDistance: e.sprintDistance, targetPct: e.targetPct,
        durationUnit: strength && e.durationUnit === 'min' && num(e.targetDuration) >= 10 ? units.time : e.durationUnit,
        distanceUnit: strength && e.distanceUnit === 'mi' ? units.distance : e.distanceUnit };
    }) };
  });
  return workoutStats({ blocks, tracking, maxes, profile: { weight: num(bodyWeight) }, minutes, effort });
}
