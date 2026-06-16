const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // History
  getHistory: () => ipcRenderer.invoke('get-history'),
  addHistory: (entry) => ipcRenderer.invoke('add-history', entry),
  clearHistory: () => ipcRenderer.invoke('clear-history'),

  // Bookmarks
  getBookmarks: () => ipcRenderer.invoke('get-bookmarks'),
  saveBookmark: (bookmark) => ipcRenderer.invoke('save-bookmark', bookmark),
  deleteBookmark: (id) => ipcRenderer.invoke('delete-bookmark', id),

  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),

  // Window controls
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),

  // External links
  openExternal: (url) => ipcRenderer.invoke('open-external', url),

  // Menu events (main → renderer)
  onMenuNewTab: (cb) => ipcRenderer.on('menu-new-tab', cb),
  onMenuCloseTab: (cb) => ipcRenderer.on('menu-close-tab', cb),
  onMenuReload: (cb) => ipcRenderer.on('menu-reload', cb),
  onMenuForceReload: (cb) => ipcRenderer.on('menu-force-reload', cb),
  onMenuBack: (cb) => ipcRenderer.on('menu-back', cb),
  onMenuForward: (cb) => ipcRenderer.on('menu-forward', cb),
  onMenuShowHistory: (cb) => ipcRenderer.on('menu-show-history', cb),
  onMenuShowBookmarks: (cb) => ipcRenderer.on('menu-show-bookmarks', cb),
  onMenuBookmark: (cb) => ipcRenderer.on('menu-bookmark', cb),
  onMenuFocusAddress: (cb) => ipcRenderer.on('menu-focus-address', cb),
  onMenuZoomIn: (cb) => ipcRenderer.on('menu-zoom-in', cb),
  onMenuZoomOut: (cb) => ipcRenderer.on('menu-zoom-out', cb),
  onMenuZoomReset: (cb) => ipcRenderer.on('menu-zoom-reset', cb),
  onHistoryCleared: (cb) => ipcRenderer.on('history-cleared', cb),

  // Download events
  onDownloadProgress: (cb) => ipcRenderer.on('download-progress', (_, data) => cb(data)),
  onDownloadDone: (cb) => ipcRenderer.on('download-done', (_, data) => cb(data)),

  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel),
});
