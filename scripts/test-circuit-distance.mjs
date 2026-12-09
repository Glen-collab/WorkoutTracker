// A circuit exercise shows the distance the coach wrote (a client, 2026-12-09: sled push and
// farmers carry in a circuit showed only Rest). Bundle with esbuild, then run with node.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ExerciseCard from '../src/components/program/ExerciseCard.jsx';

let failed = 0;
const check = (name, ok) => { console.log((ok ? '  PASS  ' : '  FAIL  ') + name); if (!ok) failed++; };
const text = (exercise) => renderToStaticMarkup(React.createElement(ExerciseCard, {
  exercise, blockIndex: 0, exIndex: 0, blockType: 'circuit', maxes: {}, trackingData: {},
  onUpdateTracking: () => {}, onMarkComplete: () => {},
})).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const sled = text({ name: 'Sled Push', distance: '50', distanceUnit: 'm', weight: '180', rest: '90 sec' });
check('sled push shows its distance in meters', sled.includes('Distance: 50 m'));
check('  and its rest', sled.includes('Rest: 90 sec'));
check('farmers carry with no unit reads yards, like the app', text({ name: 'Farmers Carry', distance: '40', rest: '60 sec' }).includes('Distance: 40 yd'));
check('a ski erg for calories shows the calories', text({ name: 'Ski Erg', calories: '20' }).includes('Calories: 20'));
check('a timed one shows its time with the unit', text({ name: 'Wall Balls', duration: '45', durationUnit: 'sec' }).includes('Duration: 45 sec'));
check('nothing written, no distance', !text({ name: 'Burpees', reps: '10' }).includes('Distance'));
console.log(`\n${failed} failed`);
process.exit(failed ? 1 : 0);
