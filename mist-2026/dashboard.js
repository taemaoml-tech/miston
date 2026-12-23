const api = window.mistDesktop;
const $ = (selector) => document.querySelector(selector);
const state = { files: [], settings: { folders: [], recent: [], pinned: [], theme: 'light' }, filter: 'recent', layout: 'list', needle: '' };
const kinds = {
  '.mwrite': { app: 'write', label: 'Документ MIST Write', icon: '../icons/mist-write.png', short: 'MIST Write' },
  '.mgrid': { app: 'grid', label: 'Таблиця MIST Grid', icon: './mist-grid.png', short: 'MIST Grid' },
  '.mpresent': { app: 'present', label: 'Презентація MIST Present', icon: './mist-present.png', short: 'MIST Present' },
};
let toastTimer;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function formatDate(value) {
  return new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}
function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 2600);
}
function pathName(filePath) { return filePath.split(/[\\/]/).filter(Boolean).at(-1) || filePath; }
function iconFor(file) { return kinds[file.extension]?.icon || '../icon.png'; }

async function refresh() {
  if (!api) {
    $('#empty-files').classList.add('visible');
    $('#file-list').hidden = true;
    $('#empty-title').textContent = 'Запустіть MIST 2026 для роботи з файлами';
    return;
  }
  try {
    const [settings, files] = await Promise.all([api.getSettings(), api.listFiles()]);
    state.settings = settings;
    state.files = files;
    document.body.classList.toggle('dark', settings.theme === 'dark');
    renderFiles();
    renderPinned();
    renderFolders();
  } catch (error) {
    toast(error.message || 'Не вдалося оновити бібліотеку.');
  }
}

function getVisibleFiles() {
  const query = state.needle.trim().toLocaleLowerCase('uk');
  let files = [...state.files];
  if (state.filter === 'recent') {
    const order = new Map(state.settings.recent.map((item, index) => [item.path, index]));
    files = files.filter((file) => order.has(file.path)).sort((a, b) => order.get(a.path) - order.get(b.path));
  } else if (state.filter === 'pinned') {
    const order = new Set(state.settings.pinned);
    files = files.filter((file) => order.has(file.path));
  } else if (['write', 'grid', 'present'].includes(state.filter)) {
    const extension = { write: '.mwrite', grid: '.mgrid', present: '.mpresent' }[state.filter];
    files = files.filter((file) => file.extension === extension);
  }
  if (query) files = files.filter((file) => `${file.name} ${file.extension} ${file.path}`.toLocaleLowerCase('uk').includes(query));
  const sort = $('#sort-files').value;
  if (sort === 'name') files.sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  else if (sort === 'type') files.sort((a, b) => a.extension.localeCompare(b.extension) || a.name.localeCompare(b.name, 'uk'));
  else if (state.filter !== 'recent') files.sort((a, b) => b.modified - a.modified);
  return files;
}

function renderFiles() {
  const rows = $('#file-rows');
  const files = getVisibleFiles();
  const empty = files.length === 0;
  $('#empty-files').classList.toggle('visible', empty);
  $('#file-list').hidden = empty;
  if (empty) {
    const hasFolders = state.settings.folders.length > 0;
    $('#empty-title').textContent = state.filter === 'pinned'
      ? 'Немає закріплених файлів'
      : state.filter === 'recent' && hasFolders
        ? 'Відкритих файлів ще немає'
        : hasFolders
          ? 'У цих папках поки немає файлів MIST'
          : 'Додайте папку до бібліотеки';
    $('#empty-copy').textContent = hasFolders
      ? 'Файли форматів .mwrite, .mgrid і .mpresent з’являться тут після додавання до вибраних папок.'
      : 'MIST 2026 не сканує файли без вашого дозволу. Оберіть папку, щоб бачити тут свої документи.';
    $('#empty-add-folder').hidden = hasFolders;
  }
  rows.innerHTML = files.map((file) => {
    const kind = kinds[file.extension];
    return `<div class="file-row" role="button" tabindex="0" data-path="${escapeHtml(file.path)}" title="${escapeHtml(file.path)}"><span class="file-name"><img class="file-type-icon" src="${kind.icon}" alt=""/><span>${escapeHtml(file.name)}</span></span><span class="file-ext">${escapeHtml(file.extension)}</span><span class="file-date">${escapeHtml(formatDate(file.modified))}</span><span><button class="file-menu" data-pin="${escapeHtml(file.path)}" aria-label="${state.settings.pinned.includes(file.path) ? 'Відкріпити' : 'Закріпити'} файл">${state.settings.pinned.includes(file.path) ? '★' : '⋮'}</button></span></div>`;
  }).join('');
  rows.querySelectorAll('.file-row').forEach((row) => row.addEventListener('click', async (event) => {
    if (event.target.closest('[data-pin]')) return;
    try { await api.openFile(row.dataset.path); } catch (error) { toast(error.message || 'Не вдалося відкрити файл.'); }
  }));
  rows.querySelectorAll('.file-row').forEach((row) => row.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); row.click(); }
  }));
  rows.querySelectorAll('[data-pin]').forEach((button) => button.addEventListener('click', async (event) => {
    event.stopPropagation();
    state.settings.pinned = await api.togglePin(button.dataset.pin);
    renderFiles();
    renderPinned();
  }));
  $('#file-count').textContent = `${state.files.length} файлів · ${state.settings.folders.length} папок`;
}

function renderPinned() {
  const files = state.files.filter((file) => state.settings.pinned.includes(file.path)).slice(0, 4);
  $('#pinned-files').innerHTML = files.length ? files.map((file) => `<button class="compact-row" data-open-path="${escapeHtml(file.path)}"><img src="${iconFor(file)}" alt=""/><span class="compact-label">${escapeHtml(file.name)}</span><span class="compact-meta">${escapeHtml(file.extension)}</span></button>`).join('') : '<div class="compact-empty">Закріпіть файли, щоб швидко знаходити їх тут.</div>';
  $('#pinned-files').querySelectorAll('[data-open-path]').forEach((button) => button.onclick = () => api.openFile(button.dataset.openPath).catch((error) => toast(error.message)));
}

function renderFolders() {
  const folders = state.settings.folders;
  const markup = folders.length ? folders.map((folder) => `<div class="compact-row folder-row"><span class="folder-symbol">📁</span><span class="compact-label" title="${escapeHtml(folder)}">${escapeHtml(pathName(folder))}</span><span class="compact-meta">Папка</span></div>`).join('') : '<div class="compact-empty">Додайте папку, щоб MIST 2026 знайшов ваші документи.</div>';
  $('#library-folders').innerHTML = markup;
  $('#settings-folders').innerHTML = folders.length ? folders.map((folder) => `<div class="settings-folder"><span title="${escapeHtml(folder)}">${escapeHtml(folder)}</span><button type="button" data-remove-folder="${escapeHtml(folder)}" aria-label="Прибрати папку зі списку">Прибрати</button></div>`).join('') : '<div class="compact-empty">Папки ще не додані.</div>';
  $('#settings-folders').querySelectorAll('[data-remove-folder]').forEach((button) => button.onclick = async () => { state.settings = await api.removeFolder(button.dataset.removeFolder); await refresh(); });
}

async function addFolder() {
  try {
    const settings = await api.pickFolder();
    if (settings) { state.settings = settings; await refresh(); toast('Папку додано до бібліотеки.'); }
  } catch (error) { toast(error.message || 'Не вдалося додати папку.'); }
}

$('#create-button').onclick = () => $('#create-menu').classList.toggle('hidden');
document.addEventListener('click', (event) => {
  if (!event.target.closest('.create-wrap')) $('#create-menu').classList.add('hidden');
});
document.querySelectorAll('[data-create]').forEach((button) => button.onclick = async () => {
  $('#create-menu').classList.add('hidden');
  try { await api.createDocument(button.dataset.create); } catch (error) { toast(error.message || 'Не вдалося створити документ.'); }
});
$('#create-folder').onclick = async () => {
  $('#create-menu').classList.add('hidden');
  const name = prompt('Назва нової папки', 'Нова папка');
  if (!name) return;
  try {
    const result = await api.createFolder(name);
    if (!result.canceled) { await refresh(); toast(`Папку створено: ${pathName(result.path)}`); }
  } catch (error) { toast(error.message || 'Не вдалося створити папку.'); }
};
$('#add-folder').onclick = $('#empty-add-folder').onclick = $('#settings-add-folder').onclick = addFolder;
$('#manage-folders').onclick = $('#settings-button').onclick = () => $('#settings-dialog').showModal();
$('#sidebar-account').onclick = $('#account-button').onclick = () => toast('MIST Account ще не підключений. Локальні документи доступні без входу.');
document.querySelectorAll('.app-launch').forEach((button) => button.onclick = async () => {
  try { await api.openApp(button.dataset.app); } catch (error) { toast(error.message || 'Не вдалося відкрити програму.'); }
});
document.querySelectorAll('.locked').forEach((button) => button.onclick = () => toast(`${button.textContent.trim()} — дата виходу уточнюється.`));
document.querySelectorAll('[data-filter]').forEach((button) => button.onclick = () => {
  state.filter = button.dataset.filter;
  document.querySelectorAll('.file-tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.filter === state.filter));
  document.querySelectorAll('.side-nav [data-view]').forEach((tab) => tab.classList.toggle('active', tab.dataset.view === state.filter));
  renderFiles();
});
$('#file-search').oninput = (event) => { state.needle = event.target.value; $('#top-search').value = state.needle; renderFiles(); };
$('#top-search').oninput = (event) => { state.needle = event.target.value; $('#file-search').value = state.needle; renderFiles(); };
$('#sort-files').onchange = renderFiles;
document.querySelectorAll('[data-layout]').forEach((button) => button.onclick = () => {
  state.layout = button.dataset.layout;
  document.querySelectorAll('[data-layout]').forEach((item) => item.classList.toggle('active', item === button));
  $('#file-rows').classList.toggle('grid-layout', state.layout === 'grid');
  $('.file-list-head').hidden = state.layout === 'grid';
});
$('#theme-select').onchange = async (event) => { await api.saveSettings({ theme: event.target.value }); document.body.classList.toggle('dark', event.target.value === 'dark'); };
$('#settings-dialog').addEventListener('close', () => { if ($('#settings-dialog').returnValue === 'ok') refresh(); });
document.querySelectorAll('[data-window]').forEach((button) => button.onclick = () => api.windowAction(button.dataset.window));
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
    event.preventDefault();
    $('#file-search').focus();
  }
  if (event.key === 'Escape') $('#create-menu').classList.add('hidden');
});
$('#theme-select').value = state.settings.theme;
refresh().then(() => { $('#theme-select').value = state.settings.theme; });
window.addEventListener('focus', () => { if (api) void refresh(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && api) void refresh(); });
