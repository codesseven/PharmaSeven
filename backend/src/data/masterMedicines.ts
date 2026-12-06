import * as fs from 'fs';
import * as path from 'path';
import * as vm from 'vm';

let masterList: any[] = [];

// Try multiple candidate paths
const candidates = [
  path.resolve(process.cwd(), 'server', 'data', 'masterMedicines.js'),
  path.resolve(process.cwd(), '..', 'server', 'data', 'masterMedicines.js'),
  path.resolve(__dirname, '..', '..', '..', 'server', 'data', 'masterMedicines.js')
];

for (const p of candidates) {
  if (fs.existsSync(p)) {
    try {
      const raw = fs.readFileSync(p, 'utf8');
      const jsonStr = raw.replace(/^[\s\S]*?export const initialMasterMedicines =\s*/, '').replace(/;\s*$/, '');
      masterList = vm.runInNewContext(`(${jsonStr})`, Object.create(null), { timeout: 1500 });
      if (Array.isArray(masterList) && masterList.length > 0) {
        break;
      }
    } catch {
      // ignore
    }
  }
}

export const masterMedicinesCatalog = masterList;
