import { cp, mkdir, access, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(appDir, '..');
const copies = [
  [path.join(projectDir, 'office-site'), path.join(appDir, 'office-site')],
  [path.join(projectDir, 'client', 'public', 'icons'), path.join(appDir, 'icons')],
];

for (const [source, target] of copies) {
  await access(source);
  await mkdir(target, { recursive: true });
  await cp(source, target, { recursive: true, force: true });
}

await cp(path.join(appDir, 'dashboard.html'), path.join(appDir, 'office-site', 'index.html'), { force: true });

async function appendOnce(relativePath, marker, source) {
  const filePath = path.join(appDir, 'office-site', relativePath);
  let content = await readFile(filePath, 'utf8');
  if (!content.includes(marker)) {
    content += `\n;\n${source}\n`;
    await writeFile(filePath, content, 'utf8');
  }
}

await appendOnce('workspace.js', 'mist2026-native-files-v1', `
// mist2026-native-files-v1
const mist2026WriteSave = save;
save = function () {
  mist2026WriteSave();
  if (current?.filePath) void window.mistDesktop.saveFile(current.filePath, JSON.stringify({ type: 'mwrite', title: current.title, html: current.html, updated: current.updated }));
};
window.mistDesktop.onCreateDocument(({ path: filePath, name }) => {
  const doc = { id: crypto.randomUUID(), title: name || 'Без назви', html: '<p><br></p>', updated: Date.now(), filePath };
  docs.unshift(doc); persist(); openDoc(doc.id); save();
});
window.mistDesktop.onOpenDocument(({ path: filePath, name, content }) => {
  try {
    const data = JSON.parse(content);
    if (data.type !== 'mwrite' || typeof data.html !== 'string') throw new Error('Непідтримуваний формат MIST Write.');
    const doc = { id: crypto.randomUUID(), title: data.title || name.replace(/\\.mwrite$/i, ''), html: data.html, updated: data.updated || Date.now(), filePath };
    docs.unshift(doc); persist(); openDoc(doc.id);
  } catch (error) { alert(error.message || 'Не вдалося відкрити документ.'); }
});`);

await appendOnce(path.join('grid', 'grid.js'), 'mist2026-native-files-v1', `
// mist2026-native-files-v1
const mist2026GridSaveAll = saveAll;
saveAll = function () {
  mist2026GridSaveAll();
  for (const item of books) if (item.filePath) void window.mistDesktop.saveFile(item.filePath, JSON.stringify(item));
};
window.mistDesktop.onCreateDocument(({ path: filePath, name }) => {
  createBook(); book.title = name || 'Без назви'; book.filePath = filePath; $('#book-title').value = book.title; persist();
});
window.mistDesktop.onOpenDocument(({ path: filePath, name, content }) => {
  try {
    const data = JSON.parse(content);
    if (!Array.isArray(data.sheets)) throw new Error('Файл не містить аркушів MIST Grid.');
    data.id = crypto.randomUUID(); data.filePath = filePath; data.title = name.replace(/\\.mgrid$/i, ''); data.updated = Date.now();
    books.unshift(data); saveAll(); renderHome(); openBook(data.id); persist();
  } catch (error) { alert(error.message || 'Не вдалося відкрити таблицю.'); }
});`);

await appendOnce(path.join('present', 'present.js'), 'mist2026-native-files-v1', `
// mist2026-native-files-v1
const mist2026PresentSaveLibrary = saveLibrary;
saveLibrary = function () {
  mist2026PresentSaveLibrary();
  for (const item of books) if (item.filePath) void window.mistDesktop.saveFile(item.filePath, JSON.stringify(item));
};
window.mistDesktop.onCreateDocument(({ path: filePath, name }) => {
  newBook(); book.title = name || 'Без назви'; book.filePath = filePath; $('#title').value = book.title; save();
});
window.mistDesktop.onOpenDocument(({ path: filePath, name, content }) => {
  try {
    const data = JSON.parse(content);
    if (!Array.isArray(data.slides)) throw new Error('Файл не містить слайдів MIST Present.');
    data.id = crypto.randomUUID(); data.filePath = filePath; data.title = name.replace(/\\.mpresent$/i, ''); data.updated = Date.now();
    books.unshift(data); saveLibrary(); renderLibrary(); openBook(data.id); save();
  } catch (error) { alert(error.message || 'Не вдалося відкрити презентацію.'); }
});`);

for (const relative of [
  'office-site/index.html',
  'office-site/grid/index.html',
  'office-site/present/index.html',
  'office-site/workspace.html',
  'icons/mist-write.png',
  'dashboard.css',
  'dashboard.js',
]) {
  await access(path.join(appDir, relative));
}

console.log('MIST 2026 offline Office files are ready.');
