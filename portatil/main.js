// PokéArena em janela própria: o motor vem junto, sem navegador, Node ou internet.
const { app, BrowserWindow, Menu, dialog, protocol, screen, session } = require('electron');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, 'jogo'), HOME = 'jogo://app/';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.dae': 'text/xml; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
};

// configurações ao lado do programa, para a pasta ser mesmo portátil
if (app.isPackaged) {
  const data = path.join(path.dirname(process.execPath), 'dados');
  try { fs.mkdirSync(data, { recursive: true }); fs.accessSync(data, fs.constants.W_OK); app.setPath('userData', data); } catch { /* pasta protegida: usa a do usuário */ }
}
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('force_high_performance_gpu'); // notebook com duas placas: usa a forte
protocol.registerSchemesAsPrivileged([{ scheme: 'jogo', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

let win = null;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(start);
}

function start() {
  Menu.setApplicationMenu(null); // sem atalhos de navegador (Ctrl+W, Ctrl+R) no meio da luta
  session.defaultSession.setSpellCheckerEnabled(false); // e nada de baixar dicionário
  protocol.handle('jogo', async (req) => {
    let rel;
    try { rel = decodeURIComponent(new URL(req.url).pathname); } catch { return new Response(null, { status: 400 }); }
    const file = path.normalize(path.join(ROOT, rel === '/' ? 'index.html' : rel));
    if (!file.startsWith(ROOT + path.sep)) return new Response(null, { status: 403 });
    try { return new Response(await fs.promises.readFile(file), { headers: { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' } }); } catch { return new Response(null, { status: 404 }); }
  });

  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1600, width), height: Math.min(900, height), minWidth: 960, minHeight: 540, show: false, backgroundColor: '#0a0d16', title: 'PokéArena',
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, spellcheck: false },
  });
  win.maximize();
  win.show();
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(HOME)) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  win.webContents.on('render-process-gone', (e, d) => {
    if (d.reason === 'clean-exit') return;
    const again = dialog.showMessageBoxSync(win, { type: 'error', title: 'PokéArena', message: 'O jogo parou de responder.', detail: `Motivo: ${d.reason}`, buttons: ['Reabrir', 'Sair'] });
    if (again === 0) win.loadURL(HOME); else app.quit();
  });
  win.on('closed', () => { win = null; });
  win.loadURL(HOME);
}
