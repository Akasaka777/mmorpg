// Electron entry: serves the bundled game from app/ through a privileged app:// protocol.
const { app, BrowserWindow, protocol, net, Menu, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

const appDir = path.join(__dirname, '..', 'app');

// On machines with two graphics chips (most gaming laptops) Windows hands a window the slow one unless it is asked not to (v0.17.1).
app.commandLine.appendSwitch('force_high_performance_gpu');

// Portable save data: the packaged game keeps its profile (localStorage = save data and settings) in a "userdata"
// folder next to the executable instead of the OS app-data folder, so deleting the extracted game folder also deletes
// its saves and a fresh install starts fresh. Falls back to the default location if that folder is not writable.
if (app.isPackaged) {
  const dir = path.join(path.dirname(process.execPath), 'userdata');
  try { fs.mkdirSync(dir, { recursive: true }); fs.accessSync(dir, fs.constants.W_OK); app.setPath('userData', dir); } catch (e) { /* read-only install location */ }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 960, minHeight: 540,
    title: 'Ars Gladii', backgroundColor: '#0d0f1a', autoHideMenuBar: true,
    icon: path.join(appDir, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, backgroundThrottling: false },
  });
  win.setMenuBarVisibility(false);
  win.loadURL('app://game/index.html');
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.type === 'keyDown' && input.key === 'F12') { win.webContents.toggleDevTools(); e.preventDefault(); }
  });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    const rel = decodeURIComponent(u.pathname);
    const file = path.normalize(path.join(appDir, rel));
    if (!file.startsWith(appDir)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  ipcMain.on('ag-quit', () => app.quit());
  ipcMain.on('ag-fullscreen', (e, on) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.setFullScreen(!!on); });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
