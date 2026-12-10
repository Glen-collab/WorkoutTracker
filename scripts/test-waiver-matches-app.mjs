// The website and the app sign one waiver: same words, same version (Glen, 2026-12-09).
//   node scripts/test-waiver-matches-app.mjs [path to be-strong-again/BeStrongAgain/Core/Intake.swift]
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { legalSections, WAIVER_VERSION } from '../src/components/consent/waiverText.js';

const swift = readFileSync(process.argv[2] || `${homedir()}/be-strong-again/BeStrongAgain/Core/Intake.swift`, 'utf8');
let bad = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) bad += 1; };
const version = /static let version = "([^"]+)"/.exec(swift)?.[1];
check(`same version (${WAIVER_VERSION} / ${version})`, version === WAIVER_VERSION);
const pairs = [...swift.matchAll(/\("([^"]+)", "((?:[^"\\]|\\.)*)"\)/g)].map((m) => [m[1], m[2].replace(/\\"/g, '"')]);
check(`same number of sections (${legalSections.length} / ${pairs.length})`, pairs.length === legalSections.length);
legalSections.forEach((s, i) => check(`section ${i + 1}: ${s.title}`, pairs[i] && pairs[i][0] === s.title && pairs[i][1] === s.text));
console.log(`\n${bad} failed`);
process.exit(bad ? 1 : 0);
