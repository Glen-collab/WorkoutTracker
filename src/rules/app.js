// Entry point for the iPhone app: the same rules as the website, behind two calls
// that take and return JSON. Built into the app by `bin/update-rules.sh` there.
import { isFunctional } from '../components/program/DailyTonnage';
import { calculateWeight, get1RM, getBlockTypeName, getCircuitTypeName } from '../utils/trackerHelpers';
import { computeTargetTime } from '../utils/sprintTargets';
import { dumbbells, weightFactor, weightSide } from './exerciseFacts';
import { CARDIO_NAME, defaultUnits, machineIn, metricsFromLog, plannedStats, plannedVolume, readTime, timeText, toMeters, workoutStats } from './metrics';
import { applySwaps, buildWorkoutData, normalizeExercise } from './workoutRules';
import { swapChoices, swapLastWeek } from './swaps';
import { getExerciseDefaults } from '../data/exerciseDefaults';

const STRENGTH = ['straight-set', 'superset', 'triset'];
const str = (v) => (v == null || v === false ? '' : String(v).trim());
// "30" + sec -> "30 sec", but "30 sec each" is already complete.
const unit = (v, u, d) => (str(v) ? (/[a-z]/i.test(str(v)) ? str(v) : `${str(v)} ${u || d}`) : '');
const join = (parts, sep = ', ') => parts.filter(Boolean).join(sep);
const digits = (v) => str(v).match(/\d+/)?.[0] || '';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const field = (set, name, hint) => ({ key: `${set}-${name}`, name, hint: str(hint) });
const row = (label, ...fields) => ({ label, fields: fields.filter(Boolean) });

function videoURL(v) {
  const s = str(v);
  if (!s) return '';
  return s.includes('://') ? s : `https://iframe.videodelivery.net/${s}`;
}

// Cardio with a goal (Glen, 2026-12-08): whatever the trainer filled in is the goal, and each set's
// box asks for the other thing. 3 x 5 cal or 3 x 300 m -> the time; 10 min -> the calories (bike,
// ski) or the distance (row, run). Nothing filled in -> null, and the old boxes stay.
// Whole words, machines only: "Crunch" has "run" in it and "DB Row" is a lift.
const CALORIE_MACHINE = /\b(bike|airdyne|assault|echo|ski|skierg|cycl\w*|spin\w*)\b/i;
const DISTANCE_LABEL = { m: 'Meters', yd: 'Yards', ft: 'Feet', km: 'Km', mi: 'Miles' };
// raw: what the trainer wrote. The library's defaults fill in numbers nobody prescribed.
// last: this exercise on this day last week, as saved ({ durations, distances, calorieSets } per set,
// and its targetDistance, targetDuration, calories); last.cardio: every one of that name, when the
// day had it twice. Its number is the empty box's gray hint, never a value: skip the box and nothing
// is logged (Glen, 2026-12-18: "the previous time ... like we do the weights", as a hint).
// Only for the same amount: a 500 m time is no hint for 1000 m (Glen, 2026-12-18: "I have the
// rower twice in a week but different rep schemes").
const amount = (v) => str(v).replace(/[^\d.]/g, '').replace(/\.0*$/, '');
function cardioGoal(ex, n, name, raw, lastAny) {
  const cal = str(raw.calories); const dur = str(raw.duration); const dist = str(raw.distance);
  const meters = toMeters(dist, ex.distanceUnit || 'm');
  const last = (lastAny?.cardio || (lastAny ? [lastAny] : [])).find((c) =>
    amount(c.targetDistance) === amount(dist) && amount(c.targetDuration) === amount(dur) && amount(c.calories) === amount(cal));
  const was = (what, i, plain) => {
    const v = str({ duration: last?.durations, distance: last?.distances, calories: last?.calorieSets }[what]?.[i]);
    if (!v) return plain;
    if (what === 'duration') return `last ${timeText(readTime(v, 'min', true, meters)) || v}`;
    return `last ${v}${/^\d+(\.\d+)?$/.test(v) ? (what === 'calories' ? ' cal' : ` ${ex.distanceUnit || 'm'}`) : ''}`;
  };
  // A second box holds the goal itself, its number as the gray hint: blank means "did what was
  // written", a number means more or less (Glen, 2026-12-10: "what if I do more or less ... mileage").
  const sets = (f, goal, what) => ({ what, rows: Array.from({ length: Math.max(n, 1) }, (_, i) => row(n > 1 ? `Set ${i + 1}` : 'Result', f(i), field(i, goal, what))) });
  if (cal && !dur && !dist) return sets((i) => field(i, 'duration', was('duration', i, 'Time')), 'calories', `${cal} cal`);
  if (dist && !dur && !cal) return sets((i) => field(i, 'duration', was('duration', i, 'Time')), 'distance', unit(dist, ex.distanceUnit, 'm'));
  if (dur && !dist && !cal && CARDIO_NAME.test(name)) {
    const what = unit(dur, ex.durationUnit, 'min');
    return CALORIE_MACHINE.test(name)
      ? sets((i) => field(i, 'calories', was('calories', i, 'Calories')), 'duration', what)
      : sets((i) => field(i, 'distance', was('distance', i, DISTANCE_LABEL[ex.distanceUnit] || 'Distance')), 'duration', what);
  }
  return null;
}

// The website's card calls this too, so both show the same boxes. inStrength: a superset or
// straight set, where only calories or a cardio machine's name turn it on.
// The builder's weight box, as a client reads it: BWT -> "Body weight", 135 -> "135 lbs" (Glen, 2026-12-08).
// Anything else ("Yellow band", "25-35", "70%") as the coach wrote it.
const BODY_WEIGHT = /^(bw|bwt|bw\.|body ?weight|body ?wt\.?)$/i;
export const isBodyWeight = (v) => BODY_WEIGHT.test(str(v));
export function weightText(v) {
  const w = str(v);
  if (isBodyWeight(w)) return 'Body weight';
  return /^\d+(\.\d+)?$/.test(w) ? `${w} lbs` : w;
}

export function cardioGoalFor(raw, ex, n, inStrength, last) {
  // A swap is judged by what was swapped in and the amount the swap set, not the coach's exercise.
  const w = raw.swappedName ? { name: str(raw.swappedName), calories: str(ex.calories), duration: str(ex.duration), distance: str(ex.distance) } : raw;
  if (inStrength && (ex.isPercentageBased || ex.weight || !(str(w.calories) || CARDIO_NAME.test(str(w.name))))) return null;
  return cardioGoal(ex, n, str(w.name), w, last);
}

// Is this a cardio machine or a run? The swap screen starts a ski erg on time (Glen, 2026-12-11).
export const cardioName = (json) => String(CARDIO_NAME.test(str(JSON.parse(json).name)));

// Where the swap screen starts for the exercise swapped in (Glen, 2026-12-12: "choose what it says
// but if we can't then distance for sure"): a cardio machine on time (as before); else the library's
// usual amount; else distance for a sled, prowler or carry; else '' and the coach's numbers stay.
const SLED_OR_CARRY = /sled|prowler|carry|carries|yoke|farmer/i;
export function swapStart(json) {
  const name = str(JSON.parse(json).name);
  const d = getExerciseDefaults(name);
  const out = (measure, a = {}) => JSON.stringify({ measure, sets: str(d.setsCount), reps: '', duration: '', durationUnit: '', distance: '', distanceUnit: '', ...a });
  // A cardio machine or a run keeps starting on time (Glen, 2026-12-11), whatever the library says.
  if (CARDIO_NAME.test(name)) return out('time', { duration: str(d.duration), durationUnit: str(d.durationUnit) || 'min' });
  if (str(d.distance) && (SLED_OR_CARRY.test(name) || !str(d.duration))) return out('distance', { distance: str(d.distance), distanceUnit: str(d.distanceUnit) });
  if (str(d.duration)) return out('time', { duration: str(d.duration), durationUnit: str(d.durationUnit) });
  if (str(d.reps)) return out('reps', { reps: str(d.reps) });
  if (SLED_OR_CARRY.test(name)) return out('distance', { distanceUnit: 'yd' });
  return out('');
}

// A swap in a block with no per-set boxes (a circuit, AMRAP, EMOM), or reps or time where the
// cardio boxes don't fit: one box for what the swap screen picked, its number as the hint
// (Glen, 2026-12-12: Lunge Matrix -> Prowler in a circuit left nothing to fill in).
// A measure picked with its number left blank still gets its box, the unit as the hint.
// In a Conditioning block each set gets its own (Glen, 2026-12-30: "only one block for the sets
// instead of three"); a circuit or an AMRAP keeps one, it has rounds, not sets.
function swapBox(raw, ex, units, i = 0, label = '') {
  const dur = str(ex.duration), far = str(ex.distance), reps = str(ex.reps), cal = str(ex.calories);
  const box = (name, f) => row(label || name, f);
  if (cal) return box('Calories', field(i, 'calories', `${cal} cal`));
  if (far) return box('Distance', field(i, 'distance', unit(far, ex.distanceUnit, units.distance)));
  if (dur) return box('Time', field(i, 'duration', unit(dur, ex.durationUnit, units.time)));
  if (str(raw.swappedDistanceUnit)) return box('Distance', field(i, 'distance', str(raw.swappedDistanceUnit)));
  if (str(raw.swappedDurationUnit)) return box('Time', field(i, 'duration', str(raw.swappedDurationUnit)));
  if (reps) return box('Reps', field(i, 'reps', reps));
  return null;
}

// The max a percentage lift runs off, by the names the app and the website keep: bench, squat, deadlift, clean.
const MAX_KEYS = { bench: 'bench', squat: 'squat', deadlift: 'deadlift', clean: 'clean', powerClean: 'clean' };
function maxKey(name, base) {
  if (MAX_KEYS[base]) return MAX_KEYS[base];
  for (const k of ['bench', 'squat', 'deadlift', 'clean']) if (get1RM(name, { [k]: 1 }) === 1) return k;
  return '';
}

// Walking lunges for distance: the yards are the work, not the clock, so no Time box, only the weight
// when loaded (Glen, 2026-12-28: "the lunges isn't a time thing"). A lunge given a time keeps it.
export function untimedDistance(ex, name) {
  return /\blunges?\b/i.test(str(name) || str(ex?.name)) && /\d/.test(str(ex?.distance)) && !/\d/.test(str(ex?.duration));
}

function strengthRows(raw, ex, maxes, last) {
  const count = (typeof ex.sets === 'number' && ex.sets > 0) ? ex.sets : (parseInt(ex.setsCount) || parseInt(ex.sets) || 1);
  const q = str(ex.qualifier);
  const dropType = q === 'drop set' || q === 'strip set';
  const tail = q && !dropType ? ` ${q}` : '';
  const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
  const noClock = untimedDistance(ex, str(raw.swappedName) || str(raw.name));
  const clock = (i) => !noClock && field(i, 'duration', ex.duration ? unit(ex.duration, ex.durationUnit, 'sec') : 'Time');

  // A bike for calories, or a timed row, inside a superset: the same goal rule as on its own.
  const goal = cardioGoalFor(raw, ex, count, true, last);
  if (goal) return { target: `${plural(count, 'set')} of ${goal.what}${tail}`, rows: goal.rows };
  if (!ex.isPercentageBased && (ex.duration || ex.distance)) {
    const what = join([unit(ex.duration, ex.durationUnit, 'sec'), unit(ex.distance, ex.distanceUnit, 'yd')]);
    return {
      target: `${plural(count, 'set')} of ${what}${tail}`,
      // A set distance (row 300 m) inside a superset: the time is what improves (Glen, 2026-12-07).
      // A hold (balance 30 sec) gets a time box per set too: people like to see each set (Glen, 2026-12-08).
      // The target is the gray hint; a loaded one keeps its weight box.
      rows: each(count, (i) => [row(`Set ${i + 1}`,
        ...(ex.weight && !isBodyWeight(ex.weight) ? [field(i, 'weight', ex.weight)] : []),
        clock(i))].filter((r) => r.fields.length)),
    };
  }
  // A swap with distance or time picked and the number left blank: a box per set for it.
  const blank = raw.swappedName && !ex.reps && (str(raw.swappedDistanceUnit) ? 'distance' : str(raw.swappedDurationUnit) ? 'duration' : '');
  if (blank) {
    const u = str(blank === 'distance' ? raw.swappedDistanceUnit : raw.swappedDurationUnit);
    return { target: `${plural(count, 'set')}${tail}`, rows: each(count, (i) => [row(`Set ${i + 1}`, field(i, blank, u))]) };
  }
  if (isFunctional(ex.name)) {
    const what = join([str(ex.reps) && `${str(ex.reps)} reps`, unit(ex.duration, ex.durationUnit, 'sec')]);
    return { target: `${plural(count, 'set')}${what ? ` of ${what}` : ''}${tail}`, rows: ex.reps ? [row('Reps', field(0, 'reps', ex.reps))] : [] };
  }

  const pcts = Array.isArray(ex.percentages) ? ex.percentages : [];
  const base = ex.baseMax;
  const repsAt = (i) => str(ex.repsPerSet?.[i]) || str(ex.reps);
  // Drop and strip sets add lighter rows under the main one.
  const extras = (i, weight) => [
    dropType && Number(ex.dropRepsPerSet?.[i]) > 0 && row('Drop', field(`${i}-drop`, 'weight', weight?.(ex.dropPercentages?.[i])), field(`${i}-drop`, 'reps', ex.dropRepsPerSet[i])),
    q === 'strip set' && Number(ex.stripRepsPerSet?.[i]) > 0 && row('Strip', field(`${i}-strip`, 'weight', weight?.(ex.stripPercentages?.[i])), field(`${i}-strip`, 'reps', ex.stripRepsPerSet[i])),
  ].filter(Boolean);

  if (ex.isPercentageBased && pcts.length && base === 'bodyweight') {
    return {
      target: `Bodyweight, ${plural(pcts.length, 'set')}${tail}`,
      rows: each(pcts.length, (i) => [ex.duration && !ex.reps
        ? row(`Set ${i + 1}`, field(i, 'duration', unit(ex.duration, ex.durationUnit, 'sec')))
        : row(`Set ${i + 1}`, field(i, 'reps', repsAt(i)))]),
    };
  }
  if (ex.isPercentageBased && pcts.length && base === 'manual') {
    // A hold or a carry with no reps: weight and time, "Pick your weight, 3 sets of 40 yd" (Glen, 2026-12-23).
    const far = join([unit(ex.duration, ex.durationUnit, 'sec'), unit(ex.distance, ex.distanceUnit, 'yd')]);
    if (far && !repsAt(0)) {
      return {
        target: `Pick your weight, ${plural(pcts.length, 'set')} of ${far}${tail}`,
        rows: each(pcts.length, (i) => [row(`Set ${i + 1}`, field(i, 'weight', last?.weights?.[i]),
          clock(i))].filter((r) => r.fields.length)),
      };
    }
    return {
      target: `Pick your weight, ${plural(pcts.length, 'set')}${tail}`,
      rows: each(pcts.length, (i) => [row(`Set ${i + 1}`, field(i, 'weight', last?.weights?.[i]), field(i, 'reps', repsAt(i))), ...extras(i)]),
    };
  }
  const oneRM = ex.isPercentageBased ? get1RM(ex.name, maxes, base) : 0;
  // No max yet: say which one, so the app can ask for it right here (Glen, 2026-12-09).
  // Asked once: after they log a weight, last week's weight fills the box and the ask goes away
  // (Glen, 2026-12-27: "just ask the first week ... it will carry over to the next week").
  const hadWeight = (last?.weights || []).some((w) => str(w));
  const needsMax = ex.isPercentageBased && pcts.length && !(oneRM > 0) && !hadWeight ? maxKey(ex.name, base) : '';
  // Which hand the weight goes in: "85 lbs in each hand" (Glen, 2026-12-18).
  const side = weightSide({ ...ex, name: str(raw.swappedName) || str(raw.name) });
  if (ex.isPercentageBased && pcts.length && oneRM > 0) {
    const weight = (p) => (p ? calculateWeight(oneRM, p) : '');
    const ws = [...new Set(pcts.map((p) => weight(p)))];
    const lift = { bench: 'bench press', squat: 'squat', deadlift: 'deadlift', clean: 'clean' }[maxKey(ex.name, base)] || 'max';
    // A carry or a hold off a max: "3 sets of 40 yd with 85 lbs in each hand, off your 275 bench press".
    // No reps to write, so each set asks for the weight and the time, like the same carry without a max.
    const far = join([unit(ex.duration, ex.durationUnit, 'sec'), unit(ex.distance, ex.distanceUnit, 'yd')]);
    if (far && !repsAt(0)) {
      const load = ws.length === 1 && ws[0] ? ` with ${ws[0]} lbs${side ? ` ${side}` : ''}` : side ? `, the weight ${side}` : '';
      return {
        // The qualifier already went with the weight ("85 lbs each"): don't say it twice.
        target: `${plural(pcts.length, 'set')} of ${far}${load}${side && side !== 'in each hand' ? '' : tail}, off your ${oneRM} ${lift}`,
        rows: each(pcts.length, (i) => [row(`Set ${i + 1}`, field(i, 'weight', weight(pcts[i])),
          clock(i))].filter((r) => r.fields.length)),
      };
    }
    // The same reps and weight every set: say it plainly, "3 sets of 12, 55 lbs each arm, off your
    // 275 bench press" (Glen, 2026-12-18). A wave or a climb keeps the scheme's name; the boxes have the weights.
    const rs = [...new Set(pcts.map((_, i) => repsAt(i)))];
    const sideTail = side && side !== 'in each hand' ? '' : tail;
    if (ws.length === 1 && ws[0] && rs.length === 1 && rs[0]) {
      return {
        target: `${plural(pcts.length, 'set')} of ${rs[0]}${sideTail}, ${ws[0]} lbs${side ? ` ${side}` : ''}, off your ${oneRM} ${lift}`,
        rows: each(pcts.length, (i) => [row(`Set ${i + 1}`, field(i, 'weight', weight(pcts[i])), field(i, 'reps', repsAt(i))), ...extras(i, weight)]),
      };
    }
    return {
      target: `${str(ex.schemeName) || 'Working sets'}, from your max of ${oneRM}${side ? `, the weight ${side}` : ''}${sideTail}`,
      rows: each(pcts.length, (i) => [row(`Set ${i + 1}`, field(i, 'weight', weight(pcts[i])), field(i, 'reps', repsAt(i))), ...extras(i, weight)]),
    };
  }
  const n = pcts.length && ex.isPercentageBased ? pcts.length : count;
  const reps = str(ex.reps) || str(ex.repsPerSet?.[0]);
  // "65 lbs each arm": the side goes with the weight, so nobody wonders if it's both together.
  const sided = side && /^\d+(\.\d+)?$/.test(str(ex.weight));
  const repsTail = sided && side !== 'in each hand' ? '' : tail;
  // A carry off a max that isn't saved yet: still "3 sets of 60 yd", with weight and time boxes (Glen, 2026-12-23).
  const farNoMax = needsMax && !reps ? join([unit(ex.duration, ex.durationUnit, 'sec'), unit(ex.distance, ex.distanceUnit, 'yd')]) : '';
  if (farNoMax) {
    return { needsMax,
      target: join([`${plural(n, 'set')} of ${farNoMax}${repsTail}`, str(ex.weight) && !isBodyWeight(ex.weight) && (sided ? `${weightText(ex.weight)} ${side}` : `weight: ${weightText(ex.weight)}`)]),
      rows: each(n, (i) => [row(`Set ${i + 1}`, field(i, 'weight', last?.weights?.[i] || str(ex.weight)),
        clock(i))].filter((r) => r.fields.length)),
    };
  }
  return { needsMax,
    target: join([`${plural(n, 'set')}${reps ? ` of ${reps}` : ''}${repsTail}`, str(ex.weight) && (isBodyWeight(ex.weight) ? 'body weight'
      : sided ? `${weightText(ex.weight)} ${side}` : `weight: ${weightText(ex.weight)}`)]),
    // Body weight: nothing to weigh, so just the reps (Glen, 2026-12-08).
    // The box shows last week's weight, else the builder's (Glen, 2026-12-08: the weight I put in didn't come over).
    rows: each(n, (i) => [row(`Set ${i + 1}`, ...(isBodyWeight(ex.weight) ? [] : [field(i, 'weight', last?.weights?.[i] || str(ex.weight))]), field(i, 'reps', repsAt(i)))]),
  };
}

// A lift or a timed move in a Conditioning block runs as plain sets, each with its own boxes,
// as in a superset: "3 sets of 20" box jumps, "3 sets of 60 sec" battle ropes. Rounds for time,
// AMRAP and EMOM are the Circuit / MetCon block. A run, a machine, a distance or calories keeps
// the cardio boxes, and so does anything with no reps or time written (Glen, 2026-12-27).
export function liftInConditioning(raw, ex, type) {
  // A swap keeps the one box its amount asks for (swapBox); a bare "Row" is the rowing machine.
  if (type !== 'conditioning' || raw.isUserDefined || ex.sprintDistance || str(raw.swappedName)) return false;
  const name = str(ex.name);
  if (CARDIO_NAME.test(name) || /^row(ing)?$/i.test(name) || machineIn(type, name) || str(ex.distance) || str(ex.calories)) return false;
  const n = (typeof ex.sets === 'number' && ex.sets) || parseInt(ex.setsCount) || 0;
  return /\d/.test(str(ex.reps)) || (/\d/.test(str(ex.duration)) && n > 1);
}

function prepareExercise(raw, index, type, ctx) {
  const ex = normalizeExercise(raw, raw);
  if (raw.swappedName) ex.name = str(raw.swappedName);   // its boxes go by what's being done
  const strength = STRENGTH.includes(type);
  let target; let rows = []; let needsMax = '';
  if (raw.isUserDefined) {
    // Choose Your Own Cardio: a machine and how long or how far, as on the website (Glen, 2026-12-08).
    const cardioKind = raw.userDefinedKind === 'cardio';
    target = str(raw.notes) ? '' : cardioKind ? 'Your choice of cardio. Write in what you did.' : 'Your choice. Write in what you did.';
    rows = cardioKind
      ? [row('Machine or exercise', field(null, 'custom_name', 'Like Stairmaster or a run')),
        row('Minutes', field(null, 'duration', 'min')), row('Miles', field(null, 'distance', 'mi')),
        row('Intervals', field(null, 'interval', 'Like 30s on, 30s off'))]
      : [row('Exercise', field(null, 'custom_name', '')), row('Amount', field(null, 'sets', 'Sets'), field(null, 'reps', 'Reps'))];
  } else if (ex.sprintDistance) {
    const n = parseInt(ex.setsCount || ex.sets) || 1;
    const goal = computeTargetTime(ctx.sprintPBs?.[ex.sprintDistance], ex.targetPct);
    target = join([`${plural(n, 'sprint')} of ${ex.sprintDistance}`, str(ex.targetPct) && `${str(ex.targetPct).replace('%', '')}% effort`, goal && `goal ${goal}`]);
    rows = Array.from({ length: n }, (_, i) => row(`Sprint ${i + 1}`, field(i, 'sprintTime', 'Time')));
  } else if (strength || liftInConditioning(raw, ex, type)) {
    // In a Conditioning block only the coach's own "each leg" counts: the library's was
    // never shown there, and "30 sec each leg" on high knees is wrong.
    let exq = strength ? ex : { ...ex, qualifier: str(raw.qualifier) };
    // "30 sec" or "2 min" typed in the reps box there is a time: a time box per set.
    if (!strength && /\d\s*(s|sec|secs|seconds?|min|mins|minutes?)\b/i.test(str(ex.reps)) && !/\d/.test(str(ex.duration))) {
      exq = { ...exq, duration: str(ex.reps), durationUnit: '', reps: '' };
    }
    ({ target, rows, needsMax } = strengthRows(raw, exq, ctx.maxes, ctx.last?.[(str(raw.swappedName) || str(raw.name)).toLowerCase()]));
  } else {
    const n = (typeof ex.sets === 'number' && ex.sets) || parseInt(ex.setsCount) || 0;
    const cardio = ['conditioning', 'cardio', 'movement'].includes(type);
    const units = defaultUnits(type);
    target = join([
      n > 1 && `${n} sets`, str(ex.reps) && `${str(ex.reps)}${/[a-z]/i.test(str(ex.reps)) ? '' : ' reps'}${str(ex.qualifier) ? ` ${str(ex.qualifier)}` : ''}`,
      unit(ex.duration, ex.durationUnit, units.time), unit(ex.distance, ex.distanceUnit, units.distance),
      weightText(ex.weight), str(ex.speed) && unit(ex.speed, ex.speedUnit, 'mph'), str(ex.incline) && `incline ${str(ex.incline)}`,
      str(ex.calories) && `${str(ex.calories)} cal`,
    ]);
    const goal = cardio ? cardioGoalFor(raw, ex, n, false, ctx.last?.[(str(raw.swappedName) || str(raw.name)).toLowerCase()]) : null;
    const picked = raw.swappedName ? swapBox(raw, ex, units) : null;
    if (goal) {
      rows = goal.rows;
    } else if (picked && type === 'conditioning' && n > 1) {
      rows = Array.from({ length: n }, (_, i) => swapBox(raw, ex, units, i, `Set ${i + 1}`));
    } else if (picked) {
      rows = [picked];
    } else if (cardio) {
      // Both boxes always: a 3 mile run has a time, and a 20 minute row has a distance.
      // The unit is the label, so it's still there while they type.
      const label = { sec: 'Seconds', min: 'Minutes', hr: 'Hours', m: 'Meters', yd: 'Yards', ft: 'Feet', km: 'Km', mi: 'Miles' };
      const all = (v) => (/^[\d.]+$/.test(str(v)) ? String(v * Math.max(n, 1)) : str(v));
      const time = row(label[ex.durationUnit || units.time] || 'Time', field(null, 'duration', all(ex.duration)));
      const far = row(label[ex.distanceUnit || units.distance] || 'Distance', field(null, 'distance', all(ex.distance)));
      // Movement holds stretches and mobility as often as sprints (Glen, 2026-12-08: "Meters
      // shouldn't be on there" for Cat-Cow, 5 reps). There, only what the coach wrote gets a box;
      // reps alone is just a check-off. Nothing written at all keeps both, like conditioning.
      const hasTime = /\d/.test(str(ex.duration)), hasFar = /\d/.test(str(ex.distance));
      if (type === 'movement' && (hasTime || hasFar || str(ex.reps))) rows = [hasTime && time, hasFar && far].filter(Boolean);
      else rows = [time, far];
    } else if (type === 'circuit' && ex.weight) rows = [row('Weight', field(0, 'weight', isBodyWeight(ex.weight) ? 'Body weight' : ex.weight))];
  }
  const name = str(raw.swappedName) || str(raw.name) || 'Exercise';
  const library = ctx.videos?.[str(raw.name).toLowerCase()];
  return {
    index, name, target: str(target), rows, needsMax: needsMax || '', each: dumbbells({ ...ex, name }) === 2, side: weightSide({ ...ex, name }),
    // What the swap screen starts from: this exercise as it stands now.
    amount: { sets: String(parseInt(ex.setsCount) || (typeof ex.sets === 'number' ? ex.sets : 0) || ''), reps: str(ex.reps) || str(ex.repsPerSet?.[0]),
      duration: str(ex.duration), durationUnit: str(ex.durationUnit), distance: str(ex.distance), distanceUnit: str(ex.distanceUnit),
      calories: str(ex.calories) },
    // What the coach wrote, when the client has swapped it for something else.
    from: raw.swappedName ? str(raw.name) : '', prescribed: str(raw.name),
    notes: join([str(ex.notes), str(ex.tempo) && `Tempo ${str(ex.tempo)}`, str(ex.rest) && `Rest ${str(ex.rest)}`, str(ex.targetRpe) && `Effort ${str(ex.targetRpe)} of 10`], '\n'),
    video: raw.swappedName ? videoURL(raw.swappedVideo) : (videoURL(ctx.overrides?.[raw.name]) || videoURL(raw.youtube) || videoURL(library)),
  };
}

function dayBlocks(input) {
  const blocks = JSON.parse(JSON.stringify(input.program?.allWorkouts?.[`${input.week}-${input.day}`] || []));
  applySwaps(blocks, input.swaps || {}, input.week, input.day);
  return blocks;
}

// { program, week, day, maxes, swaps, sprintPBs, videos, overrides, last, name } -> screens of plain text
export function prepare(json) {
  const input = JSON.parse(json);
  const first = str(input.name).split(' ')[0] || 'Athlete';
  return JSON.stringify(dayBlocks(input).map((b, index) => {
    const type = b.type || 'straight-set';
    return {
      index, type,
      title: getBlockTypeName(type),
      detail: type === 'circuit' ? join([getCircuitTypeName(b.circuitType), digits(b.rounds) && `${digits(b.rounds)} rounds`, str(b.timeLimit) && unit(b.timeLimit, '', 'min').trim(), str(b.restBetweenRounds) && `rest ${str(b.restBetweenRounds)}`]) : '',
      text: join([str(b.themeText).replace(/\[name\]/gi, first), str(b.notes)], '\n\n'),
      video: videoURL(b.video),
      exercises: (Array.isArray(b.exercises) ? b.exercises : []).map((e, i) => prepareExercise(e, i, type, input)),
    };
  }));
}

// Same input plus { tracking, profile, minutes, effort, trainer } -> what log-workout.php expects.
// trainer: true on the gym iPad, where an empty box means the trainer saw it done as shown.
export function log(json) {
  const input = JSON.parse(json);
  const program = { ...input.program, blocks: dayBlocks(input) };
  const trackingData = { ...input.tracking };
  // Typing a number means they did it, even if they forgot the check mark.
  for (const k of Object.keys(trackingData)) {
    const m = k.match(/^(\d+)-(\d+)-.*-(?!note$)\w+$/);
    if (m && str(trackingData[k])) trackingData[`complete-${m[1]}-${m[2]}`] = true;
  }
  const maxes = input.maxes || {}; const profile = input.profile || {};
  return JSON.stringify({
    workout_data: buildWorkoutData({ program, week: input.week, day: input.day, trackingData, recommendations: {}, maxes, sprintPBs: input.sprintPBs || {}, isOneOnOne: !!input.trainer }),
    volume_stats: workoutStats({ blocks: program.blocks, tracking: trackingData, maxes, profile, minutes: input.minutes, effort: input.effort }),
  });
}

// What one exercise adds to the day's tonnage, done as written: the builder's "Counts as" line.
// { exercise, blockType, maxes } -> { lbs, weight, reps, factor, sets, bodyPct }. The words are the builder's.
export function counts(json) {
  const { exercise, blockType, maxes } = JSON.parse(json);
  const ex = normalizeExercise(exercise, exercise);
  const stats = plannedStats([{ type: blockType || 'straight-set', exercises: [exercise] }], maxes || {}, {});
  const sets = (typeof ex.sets === 'number' && ex.sets > 0 ? ex.sets : 0) || parseInt(ex.setsCount) || parseInt(ex.sets) || 1;
  const w = Number(str(exercise.weight)); const r = Number(str(ex.reps));
  const plain = !ex.isPercentageBased && w > 0 && r > 0;
  return JSON.stringify({ lbs: stats.tonnage, sets, weight: plain ? w : 0, reps: plain ? r : 0,
    factor: weightFactor({ ...ex, name: str(exercise.name) }), bodyPct: Number(str(ex.bodyweightPct)) || 0 });
}

// The builder's Volume page: { blocks, maxes } -> one entry per exercise (metrics.js plannedVolume).
export const volume = (json) => { const { blocks, maxes } = JSON.parse(json); return JSON.stringify(plannedVolume(blocks, maxes)); };

export const history = (json) => JSON.stringify(metricsFromLog(JSON.parse(json)));

// A typed time read back under its box, the way the count reads it (Glen, 2026-12-17).
// In: { type, name, value, unit (the coach's), distance (typed for that set), plannedDistance, distanceUnit }.
export function timeRead(json) {
  const o = JSON.parse(json);
  const machine = machineIn(str(o.type) || 'straight-set', o.name);
  const units = defaultUnits(machine ? 'conditioning' : str(o.type) || 'straight-set');
  const du = str(o.distanceUnit) || units.distance;
  const meters = toMeters(o.distance, du) || toMeters(o.plannedDistance, du);
  const seconds = readTime(o.value, str(o.unit) || units.time, machine, meters);
  return JSON.stringify({ seconds, text: timeText(seconds) });
}

// Swaps. The app hands over the exercise list once, then asks with what's typed.
let exercises = [];
export function setExercises(json) { exercises = JSON.parse(json).list || []; return String(exercises.length); }
export function choices(json) {
  const { name, query } = JSON.parse(json);
  const { heading, results } = swapChoices(exercises, name, query);
  return JSON.stringify({ heading, results: results.slice(0, 60).map((e) => ({ name: e.name, equipment: str(e.equipment?.[0]), video: str(e.video) })) });
}
// { week } -> the last week a swap made now lasts.
export const swapEnds = (json) => String(swapLastWeek(JSON.parse(json).week));
