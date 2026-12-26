import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];

// 1. Verify .gitignore covers critical outputs & secrets
const gitignorePath = path.join(ROOT, '.gitignore');
const gitignore = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
for (const req of ['node_modules/', '*.apk', '*.jks', 'keystore.properties', '*.db', 'kuon-backup-*.json']) {
  if (!gitignore.includes(req)) {
    errors.push(`.gitignore missing required entry: ${req}`);
  }
}

// 2. Boundary-exact forbidden dependency check (matches exact names or scoped prefixes only!)
const FORBIDDEN_PACKAGES = [
  'react-native-mmkv',
  '@notifee/react-native',
  'react-native-nitro-modules',
  'analytics',
  'firebase-analytics',
];

function isForbiddenPackage(depName) {
  for (const banned of FORBIDDEN_PACKAGES) {
    if (depName === banned) return true;
    if (depName.startsWith(`${banned}/`)) return true;
  }
  return false;
}

// Self-test tricky safe-name fixtures against false positives
const SAFE_FIXTURES = ['threads', 'downloads', 'analytics-free', 'my-analytics-helper'];
for (const safe of SAFE_FIXTURES) {
  if (isForbiddenPackage(safe)) {
    errors.push(`Policy false positive triggered on safe fixture: ${safe}`);
  }
}

const pkgPath = path.join(ROOT, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
for (const dep of Object.keys(allDeps)) {
  if (isForbiddenPackage(dep)) {
    errors.push(`Forbidden dependency detected in package.json: ${dep}`);
  }
}

// 3. Enforce no UTC toISOString().slice(0,10) inside src/
function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(ent.name) && !full.includes('__tests__')) out.push(full);
  }
  return out;
}

for (const file of walk(path.join(ROOT, 'src'))) {
  const content = fs.readFileSync(file, 'utf8');
  if (/toISOString\s*\(\s*\)\s*\.slice\s*\(\s*0\s*,\s*10\s*\)/.test(content)) {
    errors.push(`UTC date-slice bug found in ${path.relative(ROOT, file)} — use src/core/time/studyDate.ts`);
  }
  if (/use(?:Core|Logs|Timer|Exam|Sakuga)Store\s*\(\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>[^;\n]*\?\?\s*[\{\[]/.test(content)) {
    errors.push(`Unstable fallback literal in Zustand selector in ${path.relative(ROOT, file)} — use a module-level constant`);
  }
  if (/\bAlert\.alert\s*\(/.test(content)) {
    errors.push(`Native Alert.alert forbidden in ${path.relative(ROOT, file)} — use showKuonAlert from src/stores/useDialogStore.ts`);
  }
}

// 4. Optional APK existence & basic size sanity check (--apk <path>)
const apkFlagIdx = process.argv.indexOf('--apk');
if (apkFlagIdx !== -1 && process.argv[apkFlagIdx + 1]) {
  const apkPath = path.resolve(ROOT, process.argv[apkFlagIdx + 1]);
  if (!fs.existsSync(apkPath)) {
    errors.push(`APK not found at ${apkPath}`);
  } else {
    const stat = fs.statSync(apkPath);
    if (stat.size < 5 * 1024 * 1024) {
      errors.push(`APK appears unexpectedly small (${stat.size} bytes)`);
    } else {
      console.log(`APK verified: ${apkPath} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
    }
  }
}

if (errors.length > 0) {
  console.error('HYGIENE GUARD FAILED:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('Hygiene guard passed (0 violations, safe-name fixtures clean).');
