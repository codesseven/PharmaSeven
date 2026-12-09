// PHARMA SEVEN - Secure Electron Preload Bridge (Cloud-First + 24h Emergency POS Vault)
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pharmaDesktop', {
  isElectron: true,
  platform: process.platform,
  arch: process.arch,
  getRuntimeInfo: () => ipcRenderer.invoke('desktop:get-runtime-info'),
  getHealth: () => ipcRenderer.invoke('desktop:get-health'),
  selectDirectory: (title) => ipcRenderer.invoke('desktop:select-directory', title),
  migrateDataDirectory: (newDir) => ipcRenderer.invoke('desktop:migrate-data-dir', newDir),
  createBackup: (customDir) => ipcRenderer.invoke('desktop:create-backup', customDir),
  listBackups: () => ipcRenderer.invoke('desktop:list-backups'),
  verifyBackup: (filePath) => ipcRenderer.invoke('desktop:verify-backup', filePath),
  selectBackupFile: () => ipcRenderer.invoke('desktop:select-backup-file'),
  restoreBackup: (filePath) => ipcRenderer.invoke('desktop:restore-backup', filePath),
  getSyncQueue: (tenantCode) => ipcRenderer.invoke('desktop:get-sync-queue', tenantCode),
  checkUpdates: () => ipcRenderer.invoke('desktop:check-updates'),
  getUpdateState: () => ipcRenderer.invoke('desktop:get-update-state'),
  applyReadyUpdate: () => ipcRenderer.invoke('desktop:apply-ready-update'),
  installUpdate: (updatePayload) => ipcRenderer.invoke('desktop:install-update', updatePayload),
  dismissUpdateNotice: (updateKey) => ipcRenderer.invoke('desktop:dismiss-update-notice', updateKey),
  setBillingBusyState: (busy, reason) => ipcRenderer.invoke('desktop:set-busy-state', { busy: Boolean(busy), reason: reason || '' }),
  getUpdateHistory: () => ipcRenderer.invoke('desktop:get-update-history'),
  setUpdateChannel: (channel) => ipcRenderer.invoke('desktop:set-update-channel', channel),
  rollbackLastUpdate: () => ipcRenderer.invoke('desktop:rollback-last-update'),
  onUpdateConfirmed: (callback) => {
    const handler = (_event, info) => callback(info);
    ipcRenderer.on('desktop:update-confirmed', handler);
    return () => ipcRenderer.removeListener('desktop:update-confirmed', handler);
  },
  onUpdateAvailable: (callback) => {
    const handler = (_event, info) => callback(info);
    ipcRenderer.on('desktop:update-available', handler);
    return () => ipcRenderer.removeListener('desktop:update-available', handler);
  },
  onUpdateState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('desktop:update-state', handler);
    return () => ipcRenderer.removeListener('desktop:update-state', handler);
  },
  onUpdateProgress: (callback) => {
    const handler = (_event, progress) => callback(progress);
    ipcRenderer.on('desktop:update-progress', handler);
    return () => ipcRenderer.removeListener('desktop:update-progress', handler);
  },
  openDataFolder: () => ipcRenderer.invoke('desktop:open-data-folder'),

  // 24-Hour Encrypted Emergency Offline POS IPC APIs (Desktop ONLY)
  getEmergencyStatus: (tenantCode) => ipcRenderer.invoke('emergency:get-status', tenantCode),
  cacheEmergencySnapshot: (tenantCode, snapshot) => ipcRenderer.invoke('emergency:cache-snapshot', { tenantCode, snapshot }),
  getEmergencyBills: (tenantCode, includeSynced) => ipcRenderer.invoke('emergency:get-bills', { tenantCode, includeSynced }),
  syncEmergencyBills: (params) => ipcRenderer.invoke('emergency:sync-to-cloud', params),
  resolveEmergencyConflict: (idempotencyKey, action) => ipcRenderer.invoke('emergency:resolve-conflict', { idempotencyKey, action }),
  setSimulatedOffline: (offline) => ipcRenderer.invoke('emergency:set-simulated-offline', offline),
  getCloudConfig: () => ipcRenderer.invoke('emergency:get-cloud-config'),
  setCloudUrl: (url) => ipcRenderer.invoke('emergency:set-cloud-url', url),
  getEmergencyAuditLogs: () => ipcRenderer.invoke('emergency:get-audit-logs'),
  setSubscriptionEntitlement: (tenantCode, payload) => ipcRenderer.invoke('desktop:set-subscription-entitlement', { tenantCode, payload }),
  getSubscriptionEntitlement: (tenantCode) => ipcRenderer.invoke('desktop:get-subscription-entitlement', tenantCode),
  getMachineIdentity: () => ipcRenderer.invoke('desktop:get-machine-identity'),
  registerSecuritySession: (tenantCode, authToken) => ipcRenderer.invoke('desktop:register-security-session', { tenantCode, authToken }),
  checkSecurityStatus: () => ipcRenderer.invoke('desktop:check-security-status'),
  getSecurityState: () => ipcRenderer.invoke('desktop:get-security-state'),
  onSecurityStateChanged: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('desktop:security-state-changed', handler);
    return () => ipcRenderer.removeListener('desktop:security-state-changed', handler);
  },
  setScannerAutoPick: (enabled) => ipcRenderer.invoke('desktop:set-scanner-auto-pick', Boolean(enabled)),
  getScannerHardwareStatus: () => ipcRenderer.invoke('desktop:get-scanner-hardware-status'),
  onScannerHardwareChanged: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('desktop:scanner-hardware-changed', handler);
    return () => ipcRenderer.removeListener('desktop:scanner-hardware-changed', handler);
  }
});
