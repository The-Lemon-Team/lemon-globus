import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(pkgRoot, '..', '..');
const distDir = path.join(pkgRoot, 'dist');

if (existsSync(distDir)) {
  rmSync(distDir, { recursive: true, force: true });
}

const candidates = [
  path.join(repoRoot, 'playground', 'node_modules', '@angular', 'compiler-cli', 'bundles', 'src', 'bin', 'ngc.js'),
  path.join(repoRoot, 'node_modules', '@angular', 'compiler-cli', 'bundles', 'src', 'bin', 'ngc.js'),
];
const ngcEntry = candidates.find((p) => existsSync(p));
if (!ngcEntry) {
  throw new Error('Could not find @angular/compiler-cli ngc.js. Run npm install in lemon-globus/playground first.');
}

execFileSync(process.execPath, [ngcEntry, '-p', path.join(pkgRoot, 'tsconfig.lib.json')], {
  cwd: pkgRoot,
  stdio: 'inherit',
});
