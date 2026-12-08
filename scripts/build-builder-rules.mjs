// node scripts/build-builder-rules.mjs <out.js>   Bundles src/rules/app.js for the workout builder,
// so its "Client sees" line runs the same rules as the app and the website (Glen, 2026-12-08).
import { build } from 'esbuild';

// DailyTonnage.jsx also holds a React card. Only its math is needed, so React is stubbed out.
const stub = { name: 'no-react', setup(b) {
  b.onResolve({ filter: /^react$|MetricSheet$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
  b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'module.exports = {}', loader: 'js' }));
} };
await build({
  entryPoints: ['src/rules/app.js'], outfile: process.argv[2], bundle: true, minify: true, format: 'esm',
  target: 'es2020', plugins: [stub], loader: { '.js': 'jsx' },
  banner: { js: '// Generated from WorkoutTracker/src/rules/app.js by scripts/build-builder-rules.mjs. Do not edit;\n// rebuild with workoutbuilder/scripts/update-rules.sh after any change to the rules.\n/* eslint-disable */' },
});
