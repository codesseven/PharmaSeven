// PHARMA SEVEN - Isolated Preload Bridge for Enterprise Setup Wizard
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pharmaSetup', {
  getInitialState: () => ipcRenderer.invoke('setup:get-initial-state'),
  getAssets: () => ipcRenderer.invoke('setup:get-assets'),
  verifySecretKey: (key) => ipcRenderer.invoke('setup:verify-secret-key', key),
  selectFolder: (title, defaultPath) => ipcRenderer.invoke('setup:select-folder', { title, defaultPath }),
  checkDiskSpace: (targetDir) => ipcRenderer.invoke('setup:check-disk-space', targetDir),
  validatePaths: (installDir, dataDir) => ipcRenderer.invoke('setup:validate-paths', { installDir, dataDir }),
  testCloudDb: (cloudUrl) => ipcRenderer.invoke('setup:test-cloud-db', cloudUrl),
  startInstall: (options) => ipcRenderer.invoke('setup:start-install', options),
  cancelInstall: () => ipcRenderer.invoke('setup:cancel-install'),
  uninstallApp: () => ipcRenderer.invoke('setup:uninstall-app'),
  launchAndExit: (exePath) => ipcRenderer.invoke('setup:launch-and-exit', exePath),
  openLogFile: () => ipcRenderer.invoke('setup:open-log-file'),
  minimizeWindow: () => ipcRenderer.invoke('setup:minimize'),
  closeWindow: () => ipcRenderer.invoke('setup:close'),
  onProgress: (callback) => {
    const handler = (_evt, data) => callback(data);
    ipcRenderer.on('setup:progress', handler);
    return () => ipcRenderer.removeListener('setup:progress', handler);
  }
});
