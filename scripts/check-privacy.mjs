// Fails if tracked files contain things that must never be in the public repo:
// tokens, secrets, e-mail addresses, recipe images or private data exports.
import { execSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const files = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);
const problems = [];
const patterns = [
  [/github_pat_[A-Za-z0-9_]{20,}/, 'GitHub fine-grained token'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub token'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/[A-Za-z0-9._%+-]+@(?!example\.|users\.noreply\.github\.com|anthropic\.com)[A-Za-z0-9.-]+\.(com|de|net|org|io|me|at|ch|eu|info)\b/, 'e-mail address'],
];
const allowedBinary = /^apps\/web\/public\/icons\//;
for (const f of files) {
  if (/(^|\/)\.dev\.vars$|(^|\/)\.env(\.|$)(?!example)/.test(f)) problems.push(`${f}: secret env file`);
  if (/\.(jpe?g|webp|heic|avif|gif)$/i.test(f) || (/\.png$/i.test(f) && !allowedBinary.test(f))) {
    problems.push(`${f}: image file outside public/icons (recipe images belong in the PRIVATE data repo)`);
  }
  if (/^(local-data|private-fixtures)\//.test(f)) problems.push(`${f}: private local data`);
  let text;
  try {
    if (statSync(f).size > 2_000_000) continue;
    text = readFileSync(f, 'utf8');
  } catch {
    continue;
  }
  if (f === 'scripts/check-privacy.mjs' || f === 'pnpm-lock.yaml') continue;
  for (const [re, what] of patterns) if (re.test(text)) problems.push(`${f}: looks like it contains a ${what}`);
}
if (problems.length) {
  console.error('Privacy check failed:\n' + problems.map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log(`Privacy check ok (${files.length} files).`);
