// The workout rules, in ONE place. The website imports this file and the iPhone app
// bundles it (see src/rules/app.js), so a set, a weight or a total can never mean
// something different on one of them. No React and no browser APIs in here.

import { calcBlockTonnage, calcCardio, getDefaultWeight } from '../components/program/DailyTonnage';
import { applyExerciseDefaults } from '../data/exerciseDefaults';
import { cnsLoadForDay } from '../utils/cnsLoadCalc';
import { computeTargetTime } from '../utils/sprintTargets';

// Builder format -> the flat shape everything else reads.
export function normalizeExercise(exercise, { swappedName, swappedSets, swappedReps } = {}) {
  const ex = applyExerciseDefaults({ ...exercise });
  // Toggling "Enable %" back OFF in the builder leaves the per-set rows
  // behind, so a 3x15 accessory can still carry one orphaned
  // {reps: 5, percentage: 75}. Flattening that prescribes 1 set of 5 at 75%
  // of a 1RM — wrong sets, wrong reps, wrong load. With percentages off,
  // setsCount/reps is the truth. Only an explicit `false` counts: older
  // programs leave the flag undefined alongside a genuine percentage array.
  if (ex.isPercentageBased === false
      && (parseInt(ex.setsCount) || 0) > 0 && String(ex.reps ?? '').trim() !== '') {
    ex.sets = parseInt(ex.setsCount);
  }
  if (Array.isArray(ex.sets) && ex.sets.length > 0 && typeof ex.sets[0] === 'object') {
    // Builder format: sets are objects per set. Could be percentage-driven
    // (1RM-based) or bodyweight/manual-weight (just reps per set). Either
    // way we flatten into repsPerSet and a numeric sets count so the rest
    // of the renderer doesn't have to know about the array shape.
    ex.repsPerSet = ex.sets.map(s => s?.reps);
    if (ex.sets[0]?.percentage != null) {
      ex.percentages = ex.sets.map(s => s.percentage);
      ex.dropPercentages = ex.sets.map(s => s.dropPercentage);
      ex.dropRepsPerSet = ex.sets.map(s => s.dropReps);
      ex.stripPercentages = ex.sets.map(s => s.stripPercentage);
      ex.stripRepsPerSet = ex.sets.map(s => s.stripReps);
      ex.isPercentageBased = true;
    }
    ex.setsCount = ex.sets.length;
    ex.sets = ex.sets.length;
  }
  // A swap with a sets/reps override runs the substituted movement as a plain
  // sets × reps the client fills in — NOT the original's %1RM scheme (they're
  // doing a different lift). Drop the percentage/per-set structure so the
  // non-percentage renderer takes over with the new numbers.
  if (swappedName && (swappedReps || swappedSets)) {
    const cnt = parseInt(swappedSets, 10)
      || (typeof ex.sets === 'number' ? ex.sets : parseInt(ex.setsCount)) || 3;
    ex.setsCount = cnt;
    ex.sets = cnt;
    if (swappedReps) ex.reps = swappedReps;
    ex.repsPerSet = null;
    ex.percentages = null;
    ex.isPercentageBased = false;
  }
  return ex;
}

// Stamp the athlete's saved substitutions onto a day's exercises.
export function applySwaps(blocks, swaps, week, day) {
  const lw = parseInt(week) || 1;
  const ld = parseInt(day) || 1;
  const applies = (s) => {
    const fw = parseInt(s.fromW);
    if (!fw) return true;
    const fd = parseInt(s.fromD) || 1;
    return lw > fw || (lw === fw && ld >= fd);
  };
  if (Object.keys(swaps).length && Array.isArray(blocks)) {
    for (const block of blocks) {
      if (!Array.isArray(block?.exercises)) continue;
      for (const ex of block.exercises) {
        const s = ex?.name ? swaps[ex.name.toLowerCase()] : null;
        if (s && s.name && applies(s)) {
          ex.swappedName = s.name;
          if (s.video) ex.swappedVideo = s.video;
          if (s.sets) ex.swappedSets = String(s.sets);
          if (s.reps) ex.swappedReps = String(s.reps);
        }
      }
    }
  }
}

// Everything the athlete entered, in the shape the server stores.
export function buildWorkoutData({ program, week, day, trackingData, recommendations, maxes, sprintPBs, isOneOnOne }) {
  return {
    week,
    day,
    blocks: program?.blocks?.map((block, blockIndex) => ({
      type: block.type || 'straight-set',
      rounds: block.rounds || '',
      trainerNotes: block.trainerNotes || block.notes || '',
      clientNotes: trackingData[`block-notes-${blockIndex}`] || '',
      exercises: block.exercises?.map((ex, exIndex) => {
        // setsCount-first: an empty sets[] array must not collapse the count
        // to 0 (which would log zero sets for the exercise).
        const setsCount = (typeof ex.sets === 'number' && ex.sets > 0)
          ? ex.sets
          : (parseInt(ex.setsCount) || (Array.isArray(ex.sets) ? ex.sets.length : parseInt(ex.sets)) || 1);
        // 1-on-1: an untouched pre-filled reps box logs the prescribed reps.
        const prescribedReps = String(ex.reps || ex.repsPerSet?.[0] || '').match(/\d+/)?.[0] || '';

        // Build flat weights[] and actualReps[] arrays from tracking data
        const weights = [];
        const actualReps = [];
        const prescribedWeights = [];
        const durations = [];   // per-set duration (timed/loaded work)
        const distances = [];   // per-set distance (carries)
        for (let si = 0; si < setsCount; si++) {
          const trackedWeight = trackingData[`${blockIndex}-${exIndex}-${si}-weight`];
          const trackedReps = trackingData[`${blockIndex}-${exIndex}-${si}-reps`];
          durations.push(trackingData[`${blockIndex}-${exIndex}-${si}-duration`] || '');
          distances.push(trackingData[`${blockIndex}-${exIndex}-${si}-distance`] || '');
          // Fall back to preset weight from sets array
          const presetWeight = Array.isArray(ex.sets) && ex.sets[si] ? (ex.sets[si].weight || '') : '';
          const presetReps = Array.isArray(ex.sets) && ex.sets[si] ? (ex.sets[si].reps || '') : '';
          const repsPerSet = ex.repsPerSet?.[si] ? String(ex.repsPerSet[si]).match(/\d+/)?.[0] || '' : '';
          weights.push(trackedWeight || presetWeight || '');
          actualReps.push(trackedReps || presetReps || (isOneOnOne ? (repsPerSet || prescribedReps) : ''));
          // Track prescribed weights for comparison
          if (ex.isPercentageBased && ex.percentages?.[si] && maxes) {
            const baseMax = ex.baseMax || 'bench';
            const oneRM = maxes[baseMax] || 0;
            if (oneRM > 0) {
              prescribedWeights.push(Math.round(oneRM * (ex.percentages[si] / 100) / 5) * 5);
            } else {
              prescribedWeights.push('');
            }
          } else {
            prescribedWeights.push(presetWeight || ex.weight || '');
          }
        }

        // Capture conditioning/cardio fields (duration, distance, speed, incline).
        // Fall back to the first per-set value so timed/loaded work (planks,
        // carries) still populates the single field readers (volume calc,
        // email) even though it's logged per set.
        const trackedDuration = trackingData[`${blockIndex}-${exIndex}-null-duration`] || durations.find(Boolean) || '';
        const trackedDistance = trackingData[`${blockIndex}-${exIndex}-null-distance`] || distances.find(Boolean) || '';
        const isCompleted = trackingData[`complete-${blockIndex}-${exIndex}`] || false;
        // Client-entered name for "write your own" exercises + swapped cardio
        const customName = trackingData[`${blockIndex}-${exIndex}-null-custom_name`] || '';
        // This-session swap (trackingData) OR a persisted swap stamped onto
        // the exercise at load — either way the log records what they did.
        const swappedName = trackingData[`${blockIndex}-${exIndex}-null-swapped_exercise`] || ex.swappedName || '';

        const result = {
          name: customName || swappedName || ex.name || 'Unknown Exercise',
          // Preserve what was prescribed vs what they actually did, so the
          // coach dashboard can flag swaps and the AI summary can note them.
          prescribedName: ex.name || '',
          swappedExercise: swappedName || '',
          isUserDefined: !!ex.isUserDefined,
          userDefinedKind: ex.userDefinedKind || '',
          customSets: trackingData[`${blockIndex}-${exIndex}-null-sets`] || '',
          customReps: trackingData[`${blockIndex}-${exIndex}-null-reps`] || '',
          customWeight: trackingData[`${blockIndex}-${exIndex}-null-weight`] || '',
          customInterval: trackingData[`${blockIndex}-${exIndex}-null-interval`] || '',
          sets: setsCount,
          targetReps: ex.reps || '',
          actualReps,
          weights,
          prescribedWeights,
          durations,
          distances,
          isPercentageBased: !!ex.isPercentageBased,
          percentages: ex.percentages || [],
          repsPerSet: ex.repsPerSet || [],
          scheme: ex.schemeName || ex.scheme || '',
          // Fall back to the arrow stored in trackingData (set via tap OR
          // restored from a reopened log) so a re-log never drops the arrow.
          recommendation: recommendations[`${blockIndex}-${exIndex}`]
            || trackingData[`rec-${blockIndex}-${exIndex}`] || null,
          // Conditioning/cardio fields
          targetDuration: ex.duration || '',
          targetDistance: ex.distance || '',
          targetSpeed: ex.speed || '',
          targetIncline: ex.incline || '',
          targetIntensity: ex.intensity || '',
          actualDuration: trackedDuration,
          actualDistance: trackedDistance,
          durationUnit: ex.durationUnit || 'min',
          distanceUnit: ex.distanceUnit || 'mi',
          speedUnit: ex.speedUnit || 'mph',
          completed: isCompleted,
          bodyweightPct: ex.bodyweightPct || '',
          qualifier: ex.qualifier || '',
          notes: ex.notes || '',
          clientNote: trackingData[`${blockIndex}-${exIndex}-null-note`] || '',
          // RPE: what the coach prescribed vs what the athlete reported —
          // the gap is the fatigue / retest signal back to the coach.
          targetRpe: ex.targetRpe || '',
          actualRpe: trackingData[`${blockIndex}-${exIndex}-null-actualRpe`] || '',
          // Sprint %PB: the prescription + the athlete's own PB/target + what
          // they actually ran (per rep), so the coach email shows target vs
          // actual per sprint.
          ...(ex.sprintDistance ? (() => {
            const n = parseInt(ex.setsCount || ex.sets) || setsCount || 1;
            const times = [];
            for (let si = 0; si < n; si++) {
              const t = trackingData[`${blockIndex}-${exIndex}-${si}-sprintTime`];
              if (t != null && String(t).trim() !== '') times.push(t);
            }
            const pb = (sprintPBs && sprintPBs[ex.sprintDistance]) || '';
            return {
              sprintDistance: ex.sprintDistance,
              targetPct: ex.targetPct || '',
              sprintPB: pb,
              sprintTarget: computeTargetTime(pb, ex.targetPct),
              sprintTimes: times,
            };
          })() : {}),
        };

        return result;
      }),
    })) || [],
  };
}

// Tonnage, cardio and calories for the logged day.
export function buildVolumeStats({ program, trackingData, maxes, profile, isOneOnOne }) {
  const userGender = profile?.gender || '';
  const userWeight = profile?.weight || getDefaultWeight(userGender);
  const weightKg = userWeight * 0.453592;

  // 1-on-1: the prescribed reps shown greyed in each box aren't in
  // trackingData until touched, so the volume math (which reads
  // trackingData) would miss them. Build an effective copy that fills any
  // empty reps with the prescribed value so a left-alone "got all 10" set
  // still counts. Only complete exercises count toward tonnage anyway, so
  // filling every set is safe.
  let volTracking = trackingData;
  if (isOneOnOne) {
    volTracking = { ...trackingData };
    (program?.blocks || []).forEach((block, bi) => {
      (block.exercises || []).forEach((ex, ei) => {
        const sc = (typeof ex.sets === 'number' && ex.sets > 0)
          ? ex.sets
          : (parseInt(ex.setsCount) || (Array.isArray(ex.sets) ? ex.sets.length : parseInt(ex.sets)) || 1);
        const presc = String(ex.reps || ex.repsPerSet?.[0] || '').match(/\d+/)?.[0] || '';
        for (let si = 0; si < sc; si++) {
          const rk = `${bi}-${ei}-${si}-reps`;
          if (volTracking[rk] === '' || volTracking[rk] == null) {
            const perSet = ex.repsPerSet?.[si] ? (String(ex.repsPerSet[si]).match(/\d+/)?.[0] || '') : '';
            const v = perSet || presc;
            if (v) volTracking[rk] = v;
          }
        }
      });
    });
  }
  let totalTonnage = 0, totalCore = 0, totalCardioMin = 0, totalCardioMiles = 0, totalCardioCal = 0;
  let totalBwCalories = 0; // Tiered bodyweight/functional exercise calories
  let completedExercises = 0;
  let warmupExercises = 0, cooldownExercises = 0;
  (program?.blocks || []).forEach((block, blockIndex) => {
    const blockType = block.type || 'straight-set';

    // Count warm-up and cooldown exercises for flat-rate calories
    if (blockType === 'warmup' || blockType === 'mobility') {
      warmupExercises += (block.exercises || []).length;
      return; // Skip further processing for warmup/mobility
    }
    if (blockType === 'cooldown') {
      cooldownExercises += (block.exercises || []).length;
      return; // Skip further processing for cooldown
    }

    const bt = calcBlockTonnage(block, maxes || {}, volTracking, blockIndex, userWeight, userGender);
    totalTonnage += bt.tonnage;
    totalCore += bt.coreEquiv;
    totalBwCalories += bt.bwCalories || 0; // Add tiered bodyweight calories
    const c = calcCardio(block, volTracking, blockIndex, weightKg);
    totalCardioMin += c.minutes;
    totalCardioMiles += c.miles;
    totalCardioCal += c.calories;
    // Count completed exercises for calorie estimate (only weighted exercises)
    (block.exercises || []).forEach((ex, exIndex) => {
      if (trackingData?.[`complete-${blockIndex}-${exIndex}`]) completedExercises++;
    });
  });

  // Calorie estimate
  // Warm-up: 4 kcal per exercise (more dynamic)
  // Cooldown: 3 kcal per exercise (slower, parasympathetic)
  const warmupCal = warmupExercises * 4;
  const cooldownCal = cooldownExercises * 3;

  // Strength: MET formula + work bonuses (only for weighted exercises)
  const strengthMinutes = completedExercises * 3;
  const baseMET = 6;
  const strengthCal = baseMET * weightKg * (strengthMinutes / 60);
  const tonnageBonus = (totalTonnage / 1000) * 10; // ~10 cal per 1000 lbs lifted

  // Total: warmup + cooldown + strength + tonnage bonus + bodyweight + cardio (per-exercise MET-based)
  const estCalories = Math.round(warmupCal + cooldownCal + strengthCal + tonnageBonus + totalBwCalories + totalCardioCal);

  // Neural load of the prescribed session — stored in volume_stats (JSON,
  // no migration) so get-weekly-stats can sum it into a cross-week CNS line.
  let cnsLoad = 0;
  try { cnsLoad = cnsLoadForDay(program?.blocks || [], maxes).total; } catch { cnsLoad = 0; }

  return {
    tonnage: Math.round(totalTonnage),
    core_crunches: Math.round(totalCore),
    cardio_minutes: Math.round(totalCardioMin * 10) / 10,
    cardio_miles: Math.round(totalCardioMiles * 100) / 100,
    est_calories: estCalories,
    cns_load: cnsLoad,
  };
}
