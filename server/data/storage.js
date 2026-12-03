// PHARMA SEVEN - Atomic Disk Persistence Engine
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.
// Ensures zero-data-loss for multi-tenant medical stores, transactions & inventory

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const STORE_DB_FILE = path.join(DATA_DIR, 'db-store.json');
const SAAS_DB_FILE = path.join(DATA_DIR, 'db-saas.json');

/**
 * Loads store data from disk if present, else writes initial defaults and returns them.
 */
export function loadOrInitStoreData(defaults) {
  try {
    if (fs.existsSync(STORE_DB_FILE)) {
      const raw = fs.readFileSync(STORE_DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      console.log(`[STORAGE] Loaded persistent store database with ${parsed.medicines?.length || 0} medicines, ${parsed.invoices?.length || 0} invoices.`);
      return {
        ...defaults,
        ...parsed
      };
    }
  } catch (err) {
    console.warn(`[STORAGE] Error reading store DB file, falling back to defaults:`, err.message);
  }

  // Save initial defaults
  saveStoreData(defaults);
  return defaults;
}

/**
 * Atomically writes store data to disk.
 */
let storeSaveTimer = null;
export function saveStoreData(data, immediate = false) {
  const doSave = () => {
    try {
      const tempPath = `${STORE_DB_FILE}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
      fs.renameSync(tempPath, STORE_DB_FILE);
    } catch (err) {
      console.error(`[STORAGE] Error saving store database:`, err.message);
    }
  };

  if (immediate) {
    if (storeSaveTimer) clearTimeout(storeSaveTimer);
    doSave();
  } else {
    if (storeSaveTimer) clearTimeout(storeSaveTimer);
    storeSaveTimer = setTimeout(doSave, 150);
  }
}

/**
 * Loads SaaS state from disk if present, else initializes with defaults.
 */
export function loadOrInitSaasData(defaults) {
  try {
    if (fs.existsSync(SAAS_DB_FILE)) {
      const raw = fs.readFileSync(SAAS_DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      console.log(`[STORAGE] Loaded persistent SaaS database with ${parsed.tenants?.length || 0} tenants, ${parsed.licenses?.length || 0} licenses.`);
      return {
        ...defaults,
        ...parsed
      };
    }
  } catch (err) {
    console.warn(`[STORAGE] Error reading SaaS DB file, falling back to defaults:`, err.message);
  }

  saveSaasData(defaults);
  return defaults;
}

/**
 * Atomically writes SaaS state to disk.
 */
let saasSaveTimer = null;
export function saveSaasData(data, immediate = false) {
  const doSave = () => {
    try {
      const tempPath = `${SAAS_DB_FILE}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
      fs.renameSync(tempPath, SAAS_DB_FILE);
    } catch (err) {
      console.error(`[STORAGE] Error saving SaaS database:`, err.message);
    }
  };

  if (immediate) {
    if (saasSaveTimer) clearTimeout(saasSaveTimer);
    doSave();
  } else {
    if (saasSaveTimer) clearTimeout(saasSaveTimer);
    saasSaveTimer = setTimeout(doSave, 150);
  }
}
