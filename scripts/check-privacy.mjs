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

// KptnCook (docs/DECISIONS.md Nr. 133): no real recipe links or image URLs in test data.
// Fixtures (files in a fixtures/ or testdata/ folder) must not contain any KptnCook address.
// Test code may use addresses whose path only has placeholders ("…/r/invented-1").
const isFixture = (f) => /(^|\/)(fixtures?|__fixtures__|testdata|test-data)\//.test(f);
const isTestCode = (f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f) || /(^|\/)(test|tests|e2e)\//.test(f);
const KPTN_URL = /(?:https?:)?\/\/[\w.-]*kptncook[\w.-]*(?:\/[^\s"'`<>)\]]*)?/gi;
const PLACEHOLDER = /^(r|recipe|recipes|rezept|rezepte|de|en|x|invented[\w-]*|\d)$/i;
function kptnProblem(f, text) {
  if (!isFixture(f) && !isTestCode(f)) return undefined;
  for (const [hit] of text.matchAll(KPTN_URL)) {
    if (isFixture(f)) return `KptnCook address in a fixture (${hit.slice(0, 60)})`;
    let url;
    try {
      url = new URL(hit.startsWith('//') ? 'https:' + hit : hit);
    } catch {
      return `KptnCook address that is not a placeholder (${hit.slice(0, 60)})`;
    }
    const parts = [...url.pathname.split('/'), ...url.searchParams.values()].filter(Boolean);
    if (/\.(jpe?g|png|webp|avif|gif|heic)$/i.test(url.pathname) || !parts.every((p) => PLACEHOLDER.test(p))) {
      return `KptnCook recipe or image address in test data (${hit.slice(0, 60)}); use placeholders like /r/invented-1`;
    }
  }
  return undefined;
}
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
  const kptn = kptnProblem(f, text);
  if (kptn) problems.push(`${f}: ${kptn}`);
}
if (problems.length) {
  console.error('Privacy check failed:\n' + problems.map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log(`Privacy check ok (${files.length} files).`);
