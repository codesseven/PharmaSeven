import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(import.meta.dirname, '..', 'client', 'dist');
if (!fs.existsSync(distDir)) {
  console.error('[BUILD-META] client/dist not found:', distDir);
  process.exit(1);
}

const nowMs = Date.now();
const meta = {
  builtAtMs: nowMs,
  builtAtIso: new Date(nowMs).toISOString()
};
fs.writeFileSync(path.join(distDir, '.ph7-build.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');
console.log(`[BUILD-META] Stamped ${meta.builtAtIso} into client/dist/.ph7-build.json`);
