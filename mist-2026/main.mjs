import { app, BrowserWindow, Menu, shell, dialog, ipcMain } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EDITORS = {
  write: { title: 'MIST Write', page: 'workspace.html', extension: '.mwrite', filter: 'Документ MIST Write' },
  grid: { title: 'MIST Grid', page: path.join('grid', 'index.html'), extension: '.mgrid', filter: 'Таблиця MIST Grid' },
  present: { title: 'MIST Present', page: path.join('present', 'index.html'), extension: '.mpresent', filter: 'Презентація MIST Present' },
};
const editorByExecutable = new Map([['mist write.exe', 'write'], ['mist grid.exe', 'grid'], ['mist present.exe', 'present']]);
const standaloneEditor = app.isPackaged ? editorByExecutable.get(path.basename(process.execPath).toLowerCase()) : null;
const APP_TITLE = standaloneEditor ? EDITORS[standaloneEditor].title : 'MIST 2026';
const APP_ICON = standaloneEditor ? path.join(__dirname, 'icons', `mist-${standaloneEditor}.png`) : path.join(__dirname, 'icon.png');

app.setName(APP_TITLE);
let mainWindow;
const issuedFiles = new Set();
const settingsPath = () => path.join(app.getPath('appData'), 'MIST 2026', 'mist-2026-settings.json');

async function readSettings() {
  try {
    const saved = JSON.parse(await fs.readFile(settingsPath(), 'utf8'));
    return {
      folders: Array.isArray(saved.folders) ? saved.folders : [],
      recent: Array.isArray(saved.recent) ? saved.recent : [],
      pinned: Array.isArray(saved.pinned) ? saved.pinned : [],
      theme: saved.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return { folders: [], recent: [], pinned: [], theme: 'light' };
  }
}

async function writeSettings(settings) {
  await fs.mkdir(path.dirname(settingsPath()), { recursive: true });
  await fs.writeFile(settingsPath(), JSON.stringify(settings, null, 2), 'utf8');
}

function isInside(parent, target) {
  const relative = path.relative(path.resolve(parent), path.resolve(target));
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function parseDocumentJson(text) {
  const source = String(text).replace(/^\uFEFF/, '').replace(/\0+$/g, '').trim();
  try { return JSON.parse(source); } catch (originalError) {
    let depth = 0, quoted = false, escaped = false, end = -1;
    for (let i = 0; i < source.length; i++) {
      const ch = source[i];
      if (quoted) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') quoted = false;
        continue;
      }
      if (ch === '"') quoted = true;
      else if (ch === '{' || ch === '[') depth++;
      else if (ch === '}' || ch === ']') {
        depth--;
        if (depth === 0) { end = i + 1; break; }
      }
    }
    if (end > 0) {
      try { return JSON.parse(source.slice(0, end)); } catch { /* Preserve the original parse error below. */ }
    }
    throw originalError;
  }
}

async function openAssociatedFile(filePath, preferredEditor = null) {
  const absolutePath = path.resolve(filePath);
  const appId = preferredEditor || Object.entries(EDITORS).find(([, editor]) => path.extname(absolutePath).toLowerCase() === editor.extension)?.[0];
  if (!appId) return false;
  const editor = EDITORS[appId];
  let content;
  try { content = await fs.readFile(absolutePath, 'utf8'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; content = ''; }
  if (content.length > 30 * 1024 * 1024) throw new Error('Файл завеликий для відкриття.');
  if (content.trim()) {
    try { content = JSON.stringify(parseDocumentJson(content)); } catch { /* The editor will report a format error without altering the file. */ }
  }
  const settings = await readSettings();
  const folder = path.dirname(absolutePath);
  if (!settings.folders.some((item) => path.resolve(item).toLowerCase() === folder.toLowerCase())) settings.folders.push(folder);
  settings.recent = [{ path: absolutePath, opened: Date.now() }, ...settings.recent.filter((item) => item.path !== absolutePath)].slice(0, 100);
  await writeSettings(settings);
  issuedFiles.add(absolutePath.toLowerCase());
  const isEmpty = !content.trim();
  editorWindow(appId, {
    kind: isEmpty ? 'create' : 'open',
    data: { path: absolutePath, name: path.basename(absolutePath, isEmpty ? editor.extension : ''), content },
  });
  return true;
}

async function listFiles() {
  const settings = await readSettings();
  const results = [];
  const supported = new Set(['.mwrite', '.mgrid', '.mpresent']);
  const blockedDirs = new Set(['node_modules', '.git', '$recycle.bin', 'system volume information']);
  for (const root of settings.folders) {
    const queue = [{ dir: root, depth: 0 }];
    while (queue.length && results.length < 2500) {
      const current = queue.shift();
      let entries;
      try { entries = await fs.readdir(current.dir, { withFileTypes: true }); } catch { continue; }
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const fullPath = path.join(current.dir, entry.name);
        if (entry.isDirectory()) {
          if (current.depth < 4 && !blockedDirs.has(entry.name.toLowerCase())) queue.push({ dir: fullPath, depth: current.depth + 1 });
          continue;
        }
        const extension = path.extname(entry.name).toLowerCase();
        if (!entry.isFile() || !supported.has(extension)) continue;
        try {
          const info = await fs.stat(fullPath);
          results.push({ path: fullPath, name: path.basename(entry.name, extension), extension, modified: info.mtimeMs, size: info.size });
        } catch { /* The file may change during indexing. */ }
        if (results.length >= 2500) break;
      }
    }
  }
  return results.sort((a, b) => b.modified - a.modified);
}

function editorWindow(appId, pending = null) {
  const editor = EDITORS[appId];
  if (!editor) throw new Error('Невідома програма MIST.');
  const win = new BrowserWindow({
    width: 1440, height: 940, minWidth: 920, minHeight: 620, show: false,
    title: editor.title, backgroundColor: '#f7f8fb', icon: path.join(__dirname, 'icons', `mist-${appId}.png`),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true,
      nodeIntegration: false, sandbox: true, spellcheck: true,
    },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.once('did-finish-load', () => {
    if (pending) win.webContents.send(pending.kind === 'create' ? 'mist:create-document' : 'mist:open-document', pending.data);
  });
  void win.loadFile(path.join(__dirname, 'office-site', editor.page));
  return win;
}

ipcMain.handle('mist:settings', () => readSettings());
ipcMain.handle('mist:list-files', () => listFiles());
ipcMain.handle('mist:pick-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, { title: 'Оберіть папку для бібліотеки MIST', properties: ['openDirectory'] });
  if (result.canceled || !result.filePaths[0]) return null;
  const folder = path.resolve(result.filePaths[0]);
  const settings = await readSettings();
  if (!settings.folders.some((item) => path.resolve(item).toLowerCase() === folder.toLowerCase())) settings.folders.push(folder);
  await writeSettings(settings);
  return settings;
});
ipcMain.handle('mist:remove-folder', async (_event, folder) => {
  const settings = await readSettings();
  settings.folders = settings.folders.filter((item) => path.resolve(item).toLowerCase() !== path.resolve(String(folder)).toLowerCase());
  await writeSettings(settings);
  return settings;
});
ipcMain.handle('mist:save-settings', async (_event, patch) => {
  const settings = await readSettings();
  if (patch?.theme === 'light' || patch?.theme === 'dark') settings.theme = patch.theme;
  await writeSettings(settings);
  return settings;
});
ipcMain.handle('mist:toggle-pin', async (_event, filePath) => {
  const settings = await readSettings();
  settings.pinned = settings.pinned.includes(filePath) ? settings.pinned.filter((item) => item !== filePath) : [...settings.pinned, filePath];
  await writeSettings(settings);
  return settings.pinned;
});
ipcMain.handle('mist:create-folder', async (_event, rawName) => {
  const name = String(rawName || '').trim().replace(/[<>:"/\\|?*]/g, '').replace(/[. ]+$/g, '');
  if (!name) return { canceled: true };
  const result = await dialog.showOpenDialog(mainWindow, { title: 'Оберіть місце для нової папки', properties: ['openDirectory', 'createDirectory'] });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  const destination = path.join(result.filePaths[0], name);
  await fs.mkdir(destination, { recursive: false });
  const settings = await readSettings();
  if (!settings.folders.includes(destination)) settings.folders.push(destination);
  await writeSettings(settings);
  return { canceled: false, path: destination };
});
ipcMain.handle('mist:open-app', (_event, appId) => { editorWindow(String(appId)); return true; });
ipcMain.handle('mist:create-document', async (_event, appId) => {
  const editor = EDITORS[String(appId)];
  if (!editor) throw new Error('Невідома програма MIST.');
  const result = await dialog.showSaveDialog(mainWindow, {
    title: `Створити: ${editor.filter}`,
    defaultPath: path.join(app.getPath('documents'), `Без назви${editor.extension}`),
    filters: [{ name: editor.filter, extensions: [editor.extension.slice(1)] }],
  });
  if (result.canceled || !result.filePath) return false;
  const filePath = path.resolve(result.filePath);
  issuedFiles.add(filePath.toLowerCase());
  editorWindow(String(appId), { kind: 'create', data: { path: filePath, name: path.basename(filePath, editor.extension) } });
  return true;
});
ipcMain.handle('mist:open-file', async (_event, rawPath) => {
  const filePath = path.resolve(String(rawPath || ''));
  const settings = await readSettings();
  if (!settings.folders.some((folder) => isInside(folder, filePath))) throw new Error('Додайте папку з файлом до бібліотеки.');
  const appId = Object.entries(EDITORS).find(([, editor]) => path.extname(filePath).toLowerCase() === editor.extension)?.[0];
  if (!appId) throw new Error('Тип файлу MIST не підтримується.');
  const info = await fs.stat(filePath);
  if (!info.isFile() || info.size > 30 * 1024 * 1024) throw new Error('Файл завеликий або недоступний.');
  let content = await fs.readFile(filePath, 'utf8');
  if (content.trim()) {
    try { content = JSON.stringify(parseDocumentJson(content)); } catch { /* Do not overwrite malformed source data. */ }
  }
  settings.recent = [{ path: filePath, opened: Date.now() }, ...settings.recent.filter((item) => item.path !== filePath)].slice(0, 100);
  await writeSettings(settings);
  issuedFiles.add(filePath.toLowerCase());
  editorWindow(appId, { kind: 'open', data: { path: filePath, name: path.basename(filePath), content } });
  return true;
});
ipcMain.handle('mist:parse-document', (_event, content) => parseDocumentJson(content));
ipcMain.handle('mist:save-file', async (_event, rawPath, content, requestedName) => {
  let filePath = path.resolve(String(rawPath || ''));
  const originalPath = filePath;
  const settings = await readSettings();
  if (!issuedFiles.has(filePath.toLowerCase()) && !settings.folders.some((folder) => isInside(folder, filePath))) throw new Error('Немає дозволу зберігати в цю папку.');
  const extension = path.extname(filePath).toLowerCase();
  const editor = Object.values(EDITORS).find((item) => item.extension === extension);
  requestedName = String(requestedName ?? '').trim();
  if (requestedName && editor) {
    const safeName = requestedName.replace(/[<>:"/\\|?*]/g, '').replace(/[. ]+$/g, '').trim();
    if (safeName) filePath = path.join(path.dirname(filePath), `${safeName}${extension}`);
  }
  if (filePath.toLowerCase() !== originalPath.toLowerCase()) {
    try { await fs.access(filePath); throw new Error('Файл із такою назвою вже існує.'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const temporaryPath = path.join(path.dirname(filePath), `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`);
  try {
    await fs.writeFile(temporaryPath, String(content), 'utf8');
    await fs.rename(temporaryPath, filePath);
    if (filePath.toLowerCase() !== originalPath.toLowerCase()) await fs.rm(originalPath, { force: true });
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }
  issuedFiles.delete(originalPath.toLowerCase()); issuedFiles.add(filePath.toLowerCase());
  settings.recent = settings.recent.map((item) => item.path === originalPath ? { ...item, path: filePath } : item);
  settings.pinned = settings.pinned.map((item) => item === originalPath ? filePath : item);
  await writeSettings(settings);
  return { path: filePath };
});
ipcMain.handle('mist:window-action', (event, action) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (action === 'minimize') win?.minimize();
  else if (action === 'maximize') win?.isMaximized() ? win.unmaximize() : win?.maximize();
  else if (action === 'close') win?.close();
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1536, height: 1024, minWidth: 1080, minHeight: 720, show: false,
    title: APP_TITLE, backgroundColor: '#eaf3fc', icon: APP_ICON, frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true,
      nodeIntegration: false, sandbox: true, spellcheck: true,
    },
  });
  mainWindow.webContents.on('page-title-updated', (event) => { event.preventDefault(); mainWindow?.setTitle(APP_TITLE); });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.once('ready-to-show', () => mainWindow?.show());
  void mainWindow.loadFile(path.join(__dirname, 'office-site', 'index.html'));
}

function setApplicationMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: APP_TITLE, submenu: [
      { label: 'Головна', click: () => mainWindow?.loadFile(path.join(__dirname, 'office-site', 'index.html')) },
      { label: 'Перезавантажити', accelerator: 'F5', click: () => mainWindow?.webContents.reload() },
      { type: 'separator' }, { role: 'quit', label: 'Вийти' },
    ] },
    { label: 'Редагування', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'Вигляд', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_event, commandLine) => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
    const filePath = commandLine.find((arg) => Object.values(EDITORS).some((item) => path.extname(arg).toLowerCase() === item.extension));
    if (filePath) void openAssociatedFile(filePath).catch((error) => dialog.showErrorBox('MIST 2026', error.message));
  });
  app.whenReady().then(() => {
    setApplicationMenu();
    if (standaloneEditor) editorWindow(standaloneEditor);
    else {
      const launchFile = process.argv.find((arg) => Object.values(EDITORS).some((item) => path.extname(arg).toLowerCase() === item.extension));
      if (launchFile) void openAssociatedFile(launchFile, editorByExecutable.get(path.basename(process.execPath).toLowerCase()) || null).catch((error) => dialog.showErrorBox('MIST 2026', error.message));
      else createWindow();
    }
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) standaloneEditor ? editorWindow(standaloneEditor) : createWindow(); });
  });
  app.on('window-all-closed', () => app.quit());
}
