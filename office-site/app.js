const apps=[['write','MIST Write','Документи та форматований текст','W','#176bea'],['grid','MIST Grid','Таблиці та обчислення','G','#16a36a'],['present','MIST Present','Презентації та слайди','P','#ed7b22'],['mail','MIST Mail','Пошта та чернетки','M','#087fba'],['notes','MIST Notes','Нотатки та ідеї','N','#d89b14'],['cloud','MIST Cloud','Файли та документи','C','#4384e8'],['base','MIST Base','Записи та бази даних','B','#365fd4'],['publish','MIST Publish','Публікації та макети','Pu','#7846d5'],['diagram','MIST Diagram','Схеми та зв’язки','D','#3182ce'],['connect','MIST Connect','Команди та спільна робота','Co','#14a39a'],['forms','MIST Forms','Форми та опитування','F','#0d9488'],['space','MIST Space','Проєкти та матеріали','S','#8855d8'],['tasks','MIST Tasks','Завдання та дедлайни','T','#2563eb'],['studio','MIST Studio','Дизайн та зображення','St','#9333ea'],['analytics','MIST Analytics','Звіти та статистика','A','#0f766e']];
const featured=document.querySelector('#featured-apps'),other=document.querySelector('#other-apps');
const icon=(a)=>a[0]==='write'?`<div class="app-icon write-app-icon"><img src="../icons/mist-write.png" alt=""/></div>`:a[0]==='grid'?`<div class="app-icon grid-app-icon"><img src="./mist-grid.png" alt=""/></div>`:a[0]==='present'?`<div class="app-icon present-app-icon"><img src="./mist-present.png" alt=""/></div>`:`<div class="app-icon" style="background:${a[4]}">${a[3]}</div>`;
const openApp=(id)=>{window.location.href=id==='grid'?'./grid/index.html':id==='present'?'./present/':`./workspace.html?app=${encodeURIComponent(id)}`};
apps.slice(0,3).forEach((a)=>{const c=document.createElement('article');c.className='featured-card';c.innerHTML=`${icon(a)}<h3>${a[1]}</h3><p>${a[2]}</p><span class="open-link">Відкрити →</span>`;c.onclick=()=>openApp(a[0]);featured.append(c)});
apps.slice(3).forEach((a)=>{const c=document.createElement('article');c.className='app-card';c.innerHTML=`${icon(a)}<div><strong>${a[1]}</strong><span>${a[2]}</span></div>`;c.onclick=()=>openApp(a[0]);other.append(c)});
document.querySelector('.menu-toggle').addEventListener('click',()=>document.querySelector('.main-nav').classList.toggle('mobile-open'));

// Resolve the newest Windows installer from MIST 2026 releases specifically.
(async()=>{
  const buttons=[...document.querySelectorAll('#download-app,#download-app-top')];
  if(!buttons.length)return;
  try{
    const response=await fetch('https://api.github.com/repos/taemaoml-tech/miston/releases?per_page=100',{headers:{Accept:'application/vnd.github+json'},cache:'no-store'});
    if(!response.ok)throw new Error(`GitHub releases request failed: ${response.status}`);
    const releases=await response.json();
    const candidates=releases.flatMap(release=>(release.assets||[])
      .filter(asset=>/^MIST-2026-Setup-.*\.exe$/i.test(asset.name))
      .map(asset=>({asset,release,date:Date.parse(release.published_at||release.created_at||'')||0})))
      .sort((a,b)=>b.date-a.date);
    if(!candidates.length)return;
    const {asset,release}=candidates[0];
    for(const button of buttons){
      button.href=asset.browser_download_url;
      button.removeAttribute('target');
      button.removeAttribute('rel');
      button.setAttribute('download',asset.name);
    }
    const version=document.querySelector('#download-version');
    if(version)version.textContent=`Windows · ${release.tag_name.replace(/^mist-2026-v/i,'v')}`;
  }catch(error){console.warn('Не вдалося оновити посилання на інсталятор MIST 2026.',error)}
})();
