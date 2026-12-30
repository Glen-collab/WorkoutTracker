// The workout rules, in ONE place. The website imports this file and the iPhone app
// bundles it (see src/rules/app.js), so a set, a weight or a total can never mean
// something different on one of them. No React and no browser APIs in here.

import { applyExerciseDefaults } from '../data/exerciseDefaults';
import { computeTargetTime } from '../utils/sprintTargets';
import { swapApplies } from './swaps';

// Builder format -> the flat shape everything else reads.
export function normalizeExercise(exercise, { swappedName, swappedSets, swappedReps, swappedDuration, swappedDurationUnit,
  swappedDistance, swappedDistanceUnit, swappedCalories } = {}) {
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
    // A set saved with 0 reps asks for no reps: the builder writes 0 on a carry off a max
    // (Glen, 2026-12-23: "Farmers Carry 35% of bench, 60 yd" read "3 sets of 0").
    ex.repsPerSet = ex.sets.map(s => (String(s?.reps ?? '').trim() === '0' ? '' : s?.reps));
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
  // A swapped-in exercise is a different movement: never the original's weight, %1RM scheme,
  // drop sets or calories (Glen, 2026-12-11: "it was the same weights as the last exercise").
  // It runs as plain sets of what the swap says: reps, a time or a distance. A swap with no
  // amount (older ones) keeps the original's set count and reps.
  if (swappedName) {
    const cnt = parseInt(swappedSets, 10)
      || (typeof ex.sets === 'number' ? ex.sets : parseInt(ex.setsCount)) || 3;
    const reps = String(ex.reps ?? '').trim() || String(ex.repsPerSet?.[0] ?? '').trim();
    Object.assign(ex, { setsCount: cnt, sets: cnt, repsPerSet: null, percentages: null, isPercentageBased: false,
      weight: '', bodyweightPct: '', calories: '', qualifier: '', dropPercentages: null, dropRepsPerSet: null,
      stripPercentages: null, stripRepsPerSet: null, reps });
    const s = (v) => String(v ?? '').trim();
    // Calories on a bike or a rower (Glen, 2026-12-30: "there wasn't calories on the reps, time or distance").
    if (s(swappedCalories)) {
      Object.assign(ex, { calories: s(swappedCalories), duration: '', distance: '', reps: '' });
    } else if (s(swappedDuration)) {
      Object.assign(ex, { duration: s(swappedDuration), durationUnit: s(swappedDurationUnit) || 'sec', distance: '', reps: '' });
    } else if (s(swappedDistance)) {
      Object.assign(ex, { distance: s(swappedDistance), distanceUnit: s(swappedDistanceUnit) || 'm', duration: '', reps: '' });
    } else if (s(swappedReps)) {
      Object.assign(ex, { reps: s(swappedReps), duration: '', distance: '' });
    } else if (s(swappedDistanceUnit)) {
      // Distance picked, number left blank to fill in as they go: not the original's reps.
      Object.assign(ex, { distance: '', distanceUnit: s(swappedDistanceUnit), duration: '', reps: '' });
    } else if (s(swappedDurationUnit)) {
      Object.assign(ex, { duration: '', durationUnit: s(swappedDurationUnit), distance: '', reps: '' });
    }
  }
  return ex;
}

// Stamp the athlete's saved substitutions onto a day's exercises.
export function applySwaps(blocks, swaps, week, day) {
  if (!swaps || !Object.keys(swaps).length || !Array.isArray(blocks)) return;
  for (const block of blocks) {
    if (!Array.isArray(block?.exercises)) continue;
    for (const ex of block.exercises) {
      const s = ex?.name ? swaps[ex.name.toLowerCase()] : null;
      if (s && s.name && swapApplies(s, week, day)) {
        ex.swappedName = s.name;
        if (s.video) ex.swappedVideo = s.video;
        if (s.sets) ex.swappedSets = String(s.sets);
        if (s.reps) ex.swappedReps = String(s.reps);
        // How much of it: a time or a distance instead of reps (Glen, 2026-12-11).
        for (const k of ['duration', 'durationUnit', 'distance', 'distanceUnit', 'calories']) {
          if (s[k]) ex[`swapped${k[0].toUpperCase()}${k.slice(1)}`] = String(s[k]);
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
        // Count the rows the screen shows: setsCount can be older than sets[], and
        // the client's last set was lost.
        const norm = normalizeExercise(ex, ex);
        const shown = norm.sets;
        // A swap is a different movement: the original's weights and reps are not what was done.
        const swappedIn = !!ex.swappedName;
        const setsCount = (typeof shown === 'number' && shown > 0)
          ? shown
          : (parseInt(ex.setsCount) || (Array.isArray(ex.sets) ? ex.sets.length : parseInt(ex.sets)) || 1);
        // Drop and strip rows under a set, kept by the key they were typed into.
        const extraRows = {};
        for (const [k, v] of Object.entries(trackingData)) {
          const m = k.match(/^(\d+)-(\d+)-(\d+-(?:drop|strip)-(?:weight|reps))$/);
          if (m && +m[1] === blockIndex && +m[2] === exIndex && v) extraRows[m[3]] = v;
        }
        // 1-on-1: an untouched pre-filled reps box logs the prescribed reps.
        const prescribedReps = String((swappedIn ? norm.reps : ex.reps || ex.repsPerSet?.[0]) || '').match(/\d+/)?.[0] || '';

        // Build flat weights[] and actualReps[] arrays from tracking data
        const weights = [];
        const actualReps = [];
        const prescribedWeights = [];
        const durations = [];   // per-set duration (timed/loaded work)
        const distances = [];   // per-set distance (carries)
        const calorieSets = []; // per-set calories (a bike for 10 minutes, Glen 2026-12-08)
        for (let si = 0; si < setsCount; si++) {
          const trackedWeight = trackingData[`${blockIndex}-${exIndex}-${si}-weight`];
          const trackedReps = trackingData[`${blockIndex}-${exIndex}-${si}-reps`];
          durations.push(trackingData[`${blockIndex}-${exIndex}-${si}-duration`] || '');
          distances.push(trackingData[`${blockIndex}-${exIndex}-${si}-distance`] || '');
          calorieSets.push(trackingData[`${blockIndex}-${exIndex}-${si}-calories`] || '');
          // Fall back to preset weight from sets array
          const preset = !swappedIn && Array.isArray(ex.sets) && ex.sets[si] ? ex.sets[si] : {};
          const presetWeight = preset.weight || '';
          const presetReps = preset.reps || '';
          const repsPerSet = !swappedIn && ex.repsPerSet?.[si] ? String(ex.repsPerSet[si]).match(/\d+/)?.[0] || '' : '';
          // A trainer ran it: an empty weight box was the builder's weight it showed (Glen, 2026-12-08),
          // as with reps. Body weight is not a weight to log.
          const shownWeight = isOneOnOne && !swappedIn && !ex.isPercentageBased && !/^(bw|bwt|bw\.|body ?weight|body ?wt\.?)$/i.test(String(ex.weight || '').trim()) ? (ex.weight || '') : '';
          weights.push(trackedWeight || presetWeight || shownWeight || '');
          // A trainer ran it: an empty box was the reps the box SHOWED (repsPerSet, else reps), never a
          // hidden scheme's (Glen, 2026-12-08: shown 3 x 15, logged 10, 10, 8 from a "10-10-8-8" left in the program).
          actualReps.push(trackedReps || (isOneOnOne ? (repsPerSet || prescribedReps || presetReps) : presetReps) || '');
          // Track prescribed weights for comparison
          if (!swappedIn && ex.isPercentageBased && ex.percentages?.[si] && maxes) {
            const baseMax = ex.baseMax || 'bench';
            const oneRM = maxes[baseMax] || 0;
            if (oneRM > 0) {
              prescribedWeights.push(Math.round(oneRM * (ex.percentages[si] / 100) / 5) * 5);
            } else {
              prescribedWeights.push('');
            }
          } else {
            prescribedWeights.push(swappedIn ? '' : presetWeight || ex.weight || '');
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
          targetReps: (swappedIn ? norm.reps : ex.reps) || '',
          actualReps,
          weights,
          prescribedWeights,
          durations,
          distances,
          extraRows,
          isPercentageBased: !!(swappedIn ? norm : ex).isPercentageBased,
          percentages: (swappedIn ? norm : ex).percentages || [],
          repsPerSet: (swappedIn ? norm : ex).repsPerSet || [],
          scheme: ex.schemeName || ex.scheme || '',
          // Fall back to the arrow stored in trackingData (set via tap OR
          // restored from a reopened log) so a re-log never drops the arrow.
          recommendation: recommendations[`${blockIndex}-${exIndex}`]
            || trackingData[`rec-${blockIndex}-${exIndex}`] || null,
          // Conditioning/cardio fields
          targetDuration: (swappedIn ? norm : ex).duration || '',
          targetDistance: (swappedIn ? norm : ex).distance || '',
          targetSpeed: ex.speed || '',
          targetIncline: ex.incline || '',
          targetIntensity: ex.intensity || '',
          actualDuration: trackedDuration,
          actualDistance: trackedDistance,
          durationUnit: (swappedIn ? norm : ex).durationUnit || 'min',
          distanceUnit: (swappedIn ? norm : ex).distanceUnit || 'mi',
          speedUnit: ex.speedUnit || 'mph',
          completed: isCompleted,
          bodyweightPct: (swappedIn ? norm : ex).bodyweightPct || '',
          dumbbells: ex.dumbbells || '',
          calories: (swappedIn ? norm : ex).calories || '',
          calorieSets,
          qualifier: (swappedIn ? norm : ex).qualifier || '',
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
