const { app, BrowserWindow, ipcMain, Menu, dialog, shell, session } = require('electron');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(app.getPath('userData'), 'mybrowser');
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');
const BOOKMARKS_FILE = path.join(DATA_DIR, 'bookmarks.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJSON(file, fallback) {
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {}
  return fallback;
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    frame: false,
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false,
    },
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: '#1e1e2e',
    show: false,
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.once('ready-to-show', () => mainWindow.show());

  mainWindow.webContents.session.on('will-download', (event, item) => {
    const filename = item.getFilename();
    item.on('updated', (e, state) => {
      if (state === 'progressing') {
        const received = item.getReceivedBytes();
        const total = item.getTotalBytes();
        mainWindow.webContents.send('download-progress', { filename, received, total });
      }
    });
    item.once('done', (e, state) => {
      mainWindow.webContents.send('download-done', { filename, state, savePath: item.getSavePath() });
    });
  });

  setupMenu();
}

function setupMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'New Tab', accelerator: 'CmdOrCtrl+T', click: () => mainWindow.webContents.send('menu-new-tab') },
        { label: 'Close Tab', accelerator: 'CmdOrCtrl+W', click: () => mainWindow.webContents.send('menu-close-tab') },
        { type: 'separator' },
        { label: 'Quit', accelerator: 'CmdOrCtrl+Q', click: () => app.quit() },
      ],
    },
    {
      label: 'View',
      submenu: [
        { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: () => mainWindow.webContents.send('menu-reload') },
        { label: 'Force Reload', accelerator: 'CmdOrCtrl+Shift+R', click: () => mainWindow.webContents.send('menu-force-reload') },
        { type: 'separator' },
        { label: 'Toggle DevTools', accelerator: 'F12', click: () => mainWindow.webContents.toggleDevTools() },
        { type: 'separator' },
        { label: 'Zoom In', accelerator: 'CmdOrCtrl+Plus', click: () => mainWindow.webContents.send('menu-zoom-in') },
        { label: 'Zoom Out', accelerator: 'CmdOrCtrl+-', click: () => mainWindow.webContents.send('menu-zoom-out') },
        { label: 'Reset Zoom', accelerator: 'CmdOrCtrl+0', click: () => mainWindow.webContents.send('menu-zoom-reset') },
        { type: 'separator' },
        { label: 'Toggle Fullscreen', accelerator: 'F11', click: () => mainWindow.setFullScreen(!mainWindow.isFullScreen()) },
      ],
    },
    {
      label: 'History',
      submenu: [
        { label: 'Back', accelerator: 'Alt+Left', click: () => mainWindow.webContents.send('menu-back') },
        { label: 'Forward', accelerator: 'Alt+Right', click: () => mainWindow.webContents.send('menu-forward') },
        { type: 'separator' },
        { label: 'Show History', accelerator: 'CmdOrCtrl+H', click: () => mainWindow.webContents.send('menu-show-history') },
        { label: 'Clear History', click: () => {
          writeJSON(HISTORY_FILE, []);
          mainWindow.webContents.send('history-cleared');
        }},
      ],
    },
    {
      label: 'Bookmarks',
      submenu: [
        { label: 'Bookmark This Page', accelerator: 'CmdOrCtrl+D', click: () => mainWindow.webContents.send('menu-bookmark') },
        { label: 'Show Bookmarks', accelerator: 'CmdOrCtrl+B', click: () => mainWindow.webContents.send('menu-show-bookmarks') },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { label: 'Minimize', accelerator: 'CmdOrCtrl+M', click: () => mainWindow.minimize() },
        { label: 'Focus Address Bar', accelerator: 'CmdOrCtrl+L', click: () => mainWindow.webContents.send('menu-focus-address') },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// IPC Handlers
ipcMain.handle('get-history', () => readJSON(HISTORY_FILE, []));

ipcMain.handle('add-history', (event, entry) => {
  ensureDataDir();
  const history = readJSON(HISTORY_FILE, []);
  history.unshift({ ...entry, timestamp: Date.now() });
  if (history.length > 5000) history.splice(5000);
  writeJSON(HISTORY_FILE, history);
  return true;
});

ipcMain.handle('clear-history', () => {
  ensureDataDir();
  writeJSON(HISTORY_FILE, []);
  return true;
});

ipcMain.handle('get-bookmarks', () => readJSON(BOOKMARKS_FILE, []));

ipcMain.handle('save-bookmark', (event, bookmark) => {
  ensureDataDir();
  const bookmarks = readJSON(BOOKMARKS_FILE, []);
  const existing = bookmarks.findIndex(b => b.url === bookmark.url);
  if (existing === -1) {
    bookmarks.push({ ...bookmark, id: Date.now() });
  } else {
    bookmarks[existing] = { ...bookmarks[existing], ...bookmark };
  }
  writeJSON(BOOKMARKS_FILE, bookmarks);
  return bookmarks;
});

ipcMain.handle('delete-bookmark', (event, id) => {
  ensureDataDir();
  const bookmarks = readJSON(BOOKMARKS_FILE, []).filter(b => b.id !== id);
  writeJSON(BOOKMARKS_FILE, bookmarks);
  return bookmarks;
});

ipcMain.handle('get-settings', () => readJSON(SETTINGS_FILE, {
  homepage: 'https://www.google.com',
  searchEngine: 'https://www.google.com/search?q=',
  theme: 'dark',
  newTabPage: 'default',
}));

ipcMain.handle('save-settings', (event, settings) => {
  ensureDataDir();
  writeJSON(SETTINGS_FILE, settings);
  return settings;
});

ipcMain.handle('window-minimize', () => mainWindow.minimize());
ipcMain.handle('window-maximize', () => {
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.handle('window-close', () => mainWindow.close());

ipcMain.handle('open-external', (event, url) => shell.openExternal(url));

ipcMain.handle('show-download-dialog', async (event, filename) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: path.join(app.getPath('downloads'), filename),
  });
  return result.filePath || null;
});

app.whenReady().then(() => {
  ensureDataDir();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
