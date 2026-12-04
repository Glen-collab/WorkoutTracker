// Plain-English explanations for every number the tracker shows a client.
//
// A rookie sees "TONNAGE 12,400 lbs" and has no idea whether that's good, bad,
// or even what it counted. Every stat tile and graph tab is tappable and opens
// one of these. Two layers on purpose:
//   short — 1-2 sentences. What it is, in the words a trainer would actually
//           use on the gym floor. This is what most people read.
//   more  — the "...read more" expansion for the person who wants the why:
//           how it's calculated, what's excluded, and how to read a change.
//
// Voice: Glen talking to a beginner. No hedging, no jargon without unpacking it,
// and honest about what's an estimate. Keep it that way when adding entries.

export const METRIC_INFO = {
  tonnage: {
    emoji: '🏋️',
    title: 'Tonnage',
    short: 'The total pounds you moved — weight times reps, added up across every set. It is the simplest measure of how much work you actually did.',
    more: [
      'Bench 100 lbs for 10 reps and that is 1,000 lbs of tonnage, even though you never had 1,000 lbs on the bar. Do that for 3 sets and it is 3,000.',
      'Only exercises you mark complete count, and moves done "each side" count double, because you really did do both sides. Type the weight of one dumbbell: two 50s count as 100.',
      'Never compare your tonnage to somebody else\'s. Squats and deadlifts pile up huge numbers; an arm day never will. Compare it to your own last week. Climbing means you are doing more work than you used to. A planned drop usually means a deload week, which is where the strength actually shows up.',
      'Pull-ups, push-ups and other bodyweight moves count the share of your body weight your coach sets. Stretching and cardio do not add tonnage.',
    ],
  },

  core: {
    emoji: '🔥',
    title: 'Core work',
    short: 'Your ab work converted into "how many crunches would that be?" — so planks, hollow holds and leg raises all land on one scale you can compare week to week.',
    more: [
      'Core is hard to score. A 60-second plank and 20 crunches are both real work but nothing alike, so we translate everything into one currency.',
      'Reps count as reps. Holds count as one crunch for every 2 seconds — so a 60-second plank comes out around 30. Anything done each side counts double.',
      'It is a tracking estimate, not a scientific figure. The point is not the number itself, it is watching it climb over the weeks.',
      'If you hold a weight for your core work, that weight counts in Tonnage too.',
    ],
  },

  cardio_time: {
    emoji: '⏱️',
    title: 'Cardio time',
    short: 'Total minutes of conditioning work — treadmill, rower, bike, sled, intervals. Only counts what you marked complete.',
    more: [
      'Conditioning is tracked on its own clock because it is a different kind of work than lifting. Twenty hard minutes on a rower does not belong in a tonnage number.',
      'Only time you enter, or time your coach wrote, counts here. Planks and holds are kept separate.',
      'Rest between intervals is not subtracted. This is the time you spent on the machine, not pure working time.',
    ],
  },

  distance: {
    emoji: '📏',
    title: 'Distance',
    short: 'How far you traveled on the cardio machines, in miles. Meters get converted automatically — about 1,600 m to a mile.',
    more: [
      'Rowers and skiergs are usually logged in meters, treadmills in miles. Everything is converted to miles here so a whole week reads as one number.',
      'Plenty of machines have no distance at all — assault bike, stair climber, versaclimber. Those give you time and calories but no miles.',
      'That is why a brutal cardio day can show very little distance. Low miles does not mean you went easy.',
    ],
  },

  calories: {
    emoji: '🔥',
    title: 'Estimated calories',
    short: 'A rough estimate of the energy you burned this session, based on your bodyweight, how long you worked, and how hard.',
    more: [
      'It uses how long you trained, how hard you said it was, your cardio time and distance, and your body weight. Fill those in and it gets more accurate.',
      'The word estimate is doing real work in that sentence. No app, no watch and no cardio machine actually measures your calorie burn — every one of them is running a formula on a handful of inputs. Ours is no different.',
      'Use it to compare your own sessions to each other. Do not use it as a number to eat back at the end of the day.',
    ],
  },

  cns_load: {
    emoji: '⚡',
    title: 'CNS Load',
    short: 'How hard your nervous system got taxed — not your muscles. It is driven by intensity, not volume: only near-max efforts count toward it.',
    more: [
      'Muscles recover in a day or two. Your nervous system takes longer, and it is usually the thing that is fried when you feel flat and slow but nothing is actually sore.',
      'One single at 95% costs more here than five sets at 70%. That is not a quirk — that is the whole idea. Heavy barbell work, max-effort sprints and hard plyos are what drive this number up.',
      'Anything under about 80% of your max reads as zero, and so does steady cardio. That is intentional, not a bug: a rowing session can wreck your lungs while leaving your nervous system totally fresh.',
      'So a flat CNS line is not a lazy week. It means the week was built out of volume and conditioning rather than max effort — which is most weeks, for most people, and exactly how it should be.',
    ],
  },

  load: {
    emoji: '⚖️',
    title: 'Compared to your usual week',
    short: 'The last 7 days next to your normal week. It uses how long you trained and how hard you said it was.',
    more: [
      'Minutes times effort puts lifting, running and class on the same scale.',
      'It shows up after about a month, once most of your workouts have an effort and a time.',
      'A lighter week is often planned. If it says a lot harder and you feel worn down, tell your coach.',
    ],
  },

  projection: {
    emoji: '📈',
    title: 'Projected vs. logged',
    short: 'The dashed line is the plan your coach built for the whole program. The solid line with dots is what you have actually logged so far.',
    more: [
      'The dashed roadmap comes from the prescribed sets, reps and percentages in your program, run through the same math as your real numbers and scaled to your own maxes and bodyweight. It is what the program expects the week to look like.',
      'The solid line only connects weeks you have logged, so unfinished weeks ahead do not drag it down to zero.',
      'Landing under the dashed line is not a failure — missed days, lighter weights and swapped exercises all move it. It is there so you can see the shape of the plan, especially the deload weeks that are supposed to dip.',
    ],
  },

  workouts: {
    emoji: '✅',
    title: 'Workouts completed',
    short: 'How many of this week\'s scheduled sessions you have logged. Hitting the number consistently beats any single great workout.',
    more: [
      'A session only counts once you hit Log Workout at the end. Marking exercises complete during the session feeds your live stats but does not close out the day.',
      'If your coach hid a day from your week, it is not counted against you here.',
    ],
  },
};

export function getMetricInfo(key) {
  return METRIC_INFO[key] || null;
}
