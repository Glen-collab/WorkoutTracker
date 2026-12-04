// node scripts/build-app-rules.mjs <out.js>   Bundles src/rules/app.js for the iPhone app.
import { build } from 'esbuild';

// DailyTonnage.jsx also holds a React card. The app needs only its math, so React
// is swapped for an empty module and the card is dropped.
const stub = { name: 'no-react', setup(b) {
  b.onResolve({ filter: /^react$|MetricSheet$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
  b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'module.exports = {}', loader: 'js' }));
} };
await build({
  entryPoints: ['src/rules/app.js'], outfile: process.argv[2], bundle: true, minify: true, format: 'iife',
  globalName: 'BSA', target: 'safari17', plugins: [stub], loader: { '.js': 'jsx' },
  banner: { js: '// Generated from WorkoutTracker/src/rules/app.js. Do not edit.' },
});
