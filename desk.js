import { profile } from './profile.js';
import { initializeMonitor } from './monitor.js';

const $ = selector => document.querySelector(selector);
const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);
const desktop = $('#desktop');
const layer = $('#windows');
const taskbar = $('#task-apps');
const dialog = $('#search-dialog');
const searchInput = $('#search-input');
const stacked = window.matchMedia('(orientation: portrait)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const areas = [
  {id: 'about', title: '关于我', file: '关于我.txt', type: 'file', keywords: '自我介绍 个人简介'},
  {id: 'projects', title: '项目', file: '项目实践', type: 'folder', keywords: '作品 案例 艺文教育 演艺运营'},
  {id: 'experience', title: '经历', file: '经历.log', type: 'work', keywords: '实习 教育 时间线 香港岭南大学 邓迪大学 华南农业大学'},
  {id: 'resume', title: '简历', file: '简历.txt', type: 'resume', keywords: '打印 下载 PDF CV'},
  {id: 'contact', title: '联系', file: '联系我', type: 'mail', keywords: '邮箱 email 电话 合作'}
];
const details = profile.projects.map(project => ({
  id: 'project-' + project.id, type: 'folder', title: project.name, file: project.name,
  project, keywords: [project.category, project.organization, project.description, ...project.tags].join(' ')
}));
const catalog = new Map([...areas, ...details].map(item => [item.id, item]));
const windows = new Map();
const icon = type => `<i class="file-icon ${type}" aria-hidden="true"></i>`;
const tags = skills => `<div class="tags">${skills.map(skill => `<span class="tag">${escape(skill)}</span>`).join('')}</div>`;
const viewHeader = (title, description) => `<header class="view-header"><h2>${escape(title)}</h2>${description ? `<p>${escape(description)}</p>` : ''}</header>`;

let active;
let zIndex = 1;
let reading = false;
let taskState = '';
let filter = '全部';
let toastTimer;

function aboutView() {
  return `
    <div class="about-main">
      <div>
        <span class="eyebrow">个人简介 · ${escape(profile.romanized)}</span>
        <h1>你好，我是<span class="name">${escape(profile.name)}。</span></h1>
        <p class="role">${escape(profile.role)}</p>
        <p class="intro">${escape(profile.intro)}</p>
      </div>
      <figure class="postcard" aria-label="像素风日落插画">
        <canvas id="postcard" width="144" height="120" aria-hidden="true"></canvas>
      </figure>
    </div>
    <div class="about-footer">
      <button type="button" class="button primary" data-open="projects">浏览项目</button>
      <button type="button" class="button" data-open="resume">查看简历</button>
    </div>`;
}

function timeline(entries) {
  return `<ol class="timeline">${entries.map(entry => `
    <li>
      <p class="period">${escape(entry.period)} · ${escape(entry.location)}</p>
      <h4>${escape(entry.organization)}</h4>
      <p class="entry-role">${escape(entry.role)}</p>
      <ul class="entry-points">${entry.details.map(detail => `<li>${escape(detail)}</li>`).join('')}</ul>
    </li>`).join('')}</ol>`;
}

function experienceSections() {
  return `
    <section class="experience-section"><h3>教育背景</h3>${timeline(profile.education)}</section>
    <section class="experience-section"><h3>实习经历</h3>${timeline(profile.internships)}</section>`;
}

function phoneLink(phone) {
  const number = phone.number.replace(/[^+\d]/g, '');
  return `<a class="contact-address" href="tel:${escape(number)}">${escape(phone.number)}</a>`;
}

function projectList() {
  return details.filter(item => filter === '全部' || item.project.category === filter).map(({id, project}) => `
    <button class="project-card" type="button" data-open="${escape(id)}" data-project="${escape(project.id)}">
      <span class="project-mark" aria-hidden="true">${escape(project.mark)}</span>
      <span><strong>${escape(project.name)}</strong><small>${escape(project.description)}</small></span>
      <span class="project-year">${escape(project.year)}</span>
    </button>`).join('');
}

function projectView(project) {
  return `<article class="project-detail">
    <span class="project-mark" aria-hidden="true">${escape(project.mark)}</span>
    ${viewHeader(project.name, [project.category, project.year, project.organization].join(' · '))}
    ${tags(project.tags)}
    <section><h3>项目背景</h3><p class="body-text">${escape(project.context)}</p></section>
    <section><h3>我的做法</h3><p class="body-text">${escape(project.approach)}</p></section>
    <section><h3>成果</h3><p class="body-text">${escape(project.result)}</p></section>
    <button type="button" class="button" data-open="projects">返回项目列表</button>
  </article>`;
}

function buildContent(item) {
  const categories = ['全部', ...new Set(profile.projects.map(project => project.category))];
  switch (item.id) {
    case 'about':
      return aboutView();
    case 'projects':
      return `${viewHeader('项目实践', '演艺活动、年轻社群推广与美育课程共创')}
        <div class="filter-row" id="filters" aria-label="按类别筛选">${categories.map(category => `
          <button type="button" class="filter" data-filter="${escape(category)}" aria-pressed="${category === filter}">${escape(category)}</button>`).join('')}</div>
        <div class="project-list" id="projects-list">${projectList()}</div>`;
    case 'experience':
      return `${viewHeader('教育与实习经历')}${experienceSections()}`;
    case 'contact':
      return `${viewHeader('联系我', profile.contactIntro)}
        <div class="contact-list">
          <div class="contact-row"><span class="contact-label">邮箱</span>
            <a class="contact-address email-address" href="mailto:${escape(profile.email)}">${escape(profile.email)}</a>
            <button type="button" class="button" data-action="copy">复制邮箱</button>
          </div>
          ${profile.phones.map(phone => `<div class="contact-row"><span class="contact-label">${escape(phone.label)}电话</span>${phoneLink(phone)}</div>`).join('')}
        </div>
        <p class="body-text">${escape(profile.location)}</p>`;
    case 'resume':
      return `<article class="resume-body">
        ${viewHeader(profile.name + ' · 个人简历', profile.role)}
        <div class="resume-actions"><button type="button" class="button primary" data-action="print">打印 / 保存 PDF</button></div>
        <ul class="resume-contact">
          <li>${escape(profile.location)}</li>
          <li><a href="mailto:${escape(profile.email)}">${escape(profile.email)}</a></li>
          ${profile.phones.map(phone => `<li>${phoneLink(phone)}（${escape(phone.label)}）</li>`).join('')}
        </ul>
        <section><h3>个人简介</h3><p class="body-text">${escape(profile.bio)}</p></section>
        ${experienceSections()}
        <section><h3>语言</h3><ul class="resume-list">${profile.languages.map(language => `<li>${escape(language)}</li>`).join('')}</ul></section>
        <section><h3>技能</h3><ul class="resume-list">${profile.skills.map(skill => `<li><strong>${escape(skill.name)}</strong> · ${escape(skill.description)}</li>`).join('')}</ul></section>
        <section><h3>兴趣</h3><p class="body-text">${escape(profile.interests)}</p></section>
      </article>`;
    default:
      return projectView(item.project);
  }
}

function createWindow(item) {
  const element = document.createElement('section');
  element.className = 'desk-window';
  element.dataset.id = item.id;
  element.setAttribute('aria-labelledby', 'title-' + item.id);
  element.innerHTML = `
    <header class="window-titlebar">
      ${icon(item.type)}<h2 class="window-title" id="title-${escape(item.id)}">${escape(item.file)}</h2>
      <span class="grip" aria-hidden="true"></span>
      <div class="window-actions">
        <button type="button" data-action="minimize" title="最小化" aria-label="最小化">−</button>
        <button type="button" data-action="maximize" title="最大化" aria-label="最大化">□</button>
        <button type="button" data-action="close" title="关闭" aria-label="关闭">×</button>
      </div>
    </header>
    <div class="window-content" tabindex="0">${buildContent(item)}</div>`;
  const entry = {element, item, open: false, minimized: false, z: 0};
  windows.set(item.id, entry);
  if (item.project && (reading || stacked.matches)) {
    windows.get('projects').element.after(element);
  } else {
    layer.append(element);
  }
  return entry;
}

function render() {
  for (const [id, entry] of windows) {
    entry.element.hidden = reading ? Boolean(entry.item.project && !entry.open) : !entry.open || entry.minimized;
    entry.element.classList.toggle('is-active', id === active);
  }
  for (const button of document.querySelectorAll('.desktop-shortcuts [data-open]')) {
    button.classList.toggle('active', button.dataset.open === active);
    if (button.dataset.open === active) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
  const tasks = [...windows.values()].filter(entry => entry.open);
  const next = JSON.stringify([active, ...tasks.map(({item, minimized}) => [item.id, minimized])]);
  if (taskState === next) return;
  taskState = next;
  const focusedTask = document.activeElement?.dataset.task;
  taskbar.innerHTML = tasks.map(({item, minimized}) => `
    <button type="button" class="task-app ${active === item.id ? 'active' : ''}" data-task="${escape(item.id)}"
      aria-pressed="${active === item.id}" title="${minimized ? '恢复' : '切换至'} ${escape(item.title)}">
      ${icon(item.type)}<span>${escape(item.title)}</span>${minimized ? '<span class="minimized-mark" aria-hidden="true">–</span>' : ''}
    </button>`).join('');
  if (focusedTask) [...taskbar.children].find(button => button.dataset.task === focusedTask)?.focus();
}

function bringForward(entry) {
  if (active !== entry.item.id || entry.z === 0) {
    active = entry.item.id;
    entry.z = ++zIndex;
    entry.element.style.zIndex = entry.z;
  }
}

function openArea(id, focus = true) {
  const item = catalog.get(id);
  if (!item) return;
  const entry = windows.get(id) ?? createWindow(item);
  entry.open = true;
  entry.minimized = false;
  bringForward(entry);
  render();
  if (entry.element.style.left) clampWindow(entry.element);
  if ((reading || stacked.matches) && focus) {
    if (item.project) windows.get('projects').element.after(entry.element);
    entry.element.scrollIntoView({behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start'});
  }
  if (focus) entry.element.querySelector('.window-content').focus({preventScroll: true});
}

function frontmost() {
  return [...windows.values()].filter(entry => entry.open && !entry.minimized)
    .sort((first, second) => second.z - first.z)[0];
}

function hideWindow(entry, close) {
  if (close) {
    entry.open = false;
    entry.minimized = false;
  } else {
    entry.minimized = true;
  }
  if (active === entry.item.id) active = frontmost()?.item.id;
  render();
  if (reading && entry.item.project) {
    openArea('projects');
  } else {
    (taskbar.querySelector(`[data-task="${CSS.escape(entry.item.id)}"]`) ??
      $('#shortcuts').querySelector(`[data-open="${CSS.escape(active ?? entry.item.id)}"]`) ??
      $('.start')).focus({preventScroll: true});
  }
}

function toggleMaximize(entry) {
  const expanded = entry.element.classList.toggle('maximized');
  const button = entry.element.querySelector('[data-action="maximize"]');
  const label = expanded ? '还原窗口' : '最大化';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.textContent = expanded ? '▣' : '□';
  if (!expanded) clampWindow(entry.element);
}

function clampWindow(element, left = element.offsetLeft, top = element.offsetTop) {
  if (element.hidden || stacked.matches || reading || element.classList.contains('maximized')) return;
  const maxLeft = Math.max(7, desktop.clientWidth - element.offsetWidth - 7);
  const maxTop = Math.max(7, desktop.clientHeight - element.offsetHeight - 7);
  element.style.left = Math.max(7, Math.min(left, maxLeft)) + 'px';
  element.style.top = Math.max(7, Math.min(top, maxTop)) + 'px';
}

function enableDrag() {
  let moving;
  layer.addEventListener('focusin', event => {
    const element = event.target.closest('.desk-window');
    if (reading || stacked.matches || !element || active === element.dataset.id) return;
    bringForward(windows.get(element.dataset.id));
    render();
  });
  layer.addEventListener('pointerdown', event => {
    const element = event.target.closest('.desk-window');
    if (!element || reading || stacked.matches || event.button !== 0) return;
    bringForward(windows.get(element.dataset.id));
    render();
    const bar = event.target.closest('.window-titlebar');
    if (!bar || event.target.closest('button') || element.classList.contains('maximized')) return;
    moving = {element, pointer: event.pointerId, x: event.clientX - element.offsetLeft, y: event.clientY - element.offsetTop};
    bar.setPointerCapture(event.pointerId);
  });
  layer.addEventListener('pointermove', event => {
    if (moving?.pointer === event.pointerId) {
      clampWindow(moving.element, event.clientX - moving.x, event.clientY - moving.y);
    }
  });
  for (const eventType of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    layer.addEventListener(eventType, event => {
      if (moving?.pointer === event.pointerId) moving = undefined;
    });
  }
  layer.addEventListener('dblclick', event => {
    const bar = event.target.closest('.window-titlebar');
    if (!reading && !stacked.matches && bar && !event.target.closest('button')) {
      toggleMaximize(windows.get(bar.closest('.desk-window').dataset.id));
    }
  });
}

function setReading(enabled, scroll = true) {
  reading = enabled;
  document.body.classList.toggle('reading', enabled);
  $('#mode').setAttribute('aria-pressed', String(enabled));
  render();
  if (scroll) desktop.scrollTo({top: 0});
  if (!enabled) for (const {element} of windows.values()) {
    if (element.style.left) clampWindow(element);
  }
  try { localStorage.setItem('coastal-reading', String(enabled)); } catch { /* optional preference */ }
}

function renderSearch() {
  const query = searchInput.value.trim().toLowerCase();
  const matches = [...catalog.values()].filter(item => [item.title, item.file, item.keywords].join(' ').toLowerCase().includes(query));
  $('#search-results').innerHTML = matches.length ?
    matches.map(item => `<button type="button" data-open="${escape(item.id)}">${icon(item.type)}<span>${escape(item.title)}</span><small>${item.project ? '项目' : '栏目'}</small></button>`).join('') :
    '<p role="status">没有找到匹配的栏目或项目。</p>';
}

function positionStartMenu() {
  const start = $('.start').getBoundingClientRect();
  const screen = $('.screen').getBoundingClientRect();
  dialog.style.setProperty('--launcher-left', start.left + 'px');
  dialog.style.setProperty('--launcher-bottom', (window.innerHeight - start.top + 5) + 'px');
  dialog.style.setProperty('--launcher-width', (screen.right - start.left - 7) + 'px');
}

function showSearch(fromStart = false) {
  if ($('#screen-ui').inert) return;
  if (!dialog.open) {
    searchInput.value = '';
    dialog.classList.toggle('start-menu', fromStart);
    if (fromStart) positionStartMenu();
    renderSearch();
    dialog.showModal();
  }
  searchInput.focus();
}

function updateScreenTexture() {
  const enabled = $('#crt').checked;
  document.body.classList.toggle('no-crt', !enabled);
  try { localStorage.setItem('coastal-crt', String(enabled)); } catch { /* optional preference */ }
}

function notify(message) {
  const toast = $('#toast');
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 3600);
}

async function copyEmail() {
  try {
    await navigator.clipboard.writeText(profile.email);
    notify('邮箱已复制');
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents($('.email-address'));
    selection.removeAllRanges();
    selection.addRange(range);
    notify('已选中邮箱，请手动复制');
  }
}

function updateClock() {
  const now = new Date();
  const clock = $('#clock');
  clock.dateTime = now.toISOString();
  clock.textContent = new Intl.DateTimeFormat('zh-CN', {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(now);
  clock.title = new Intl.DateTimeFormat('zh-CN', {dateStyle: 'full'}).format(now);
}

function drawPostcard() {
  const canvas = $('#postcard');
  const context = canvas.getContext('2d');
  if (!context) return;
  const {width, height} = canvas;
  const sky = ['#182963', '#244383', '#35599b', '#5375aa', '#7b93b7', '#bca6a9', '#e2ad94'];
  const sea = ['#527db1', '#3a67a0', '#315888', '#244771', '#20365c'];
  const noise = (x, y) => ((x * 7347 + y * 9157 + x * y * 137) % 107) / 107;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const grain = noise(x, y);
      const ridge = 69 + Math.sin(x / 8.5) * 8 + Math.sin(x / 19) * 20;
      const shore = 125 - x * .53 + Math.sin(x / 8) * 4;
      let color;
      if (y < 65) {
        color = sky[Math.floor(y / 10)];
        if ((x - 92) ** 2 + (y - 44) ** 2 < 17 ** 2) color = y > 52 ? '#f6c47f' : '#ffd48e';
        if (x < 64 && y > ridge) color = '#244960';
        if (grain > .95 && y < 37) color = '#8097bf';
      } else {
        color = sea[Math.min(4, Math.floor((y - 65) / 10))];
        if (grain > .81 && (x + Math.floor(y / 2)) % 9 < 4) color = '#86a4c0';
        if (Math.abs(x - 92) < 4 + (y - 65) * .33 && y % 4 === 1 && grain > .33) color = '#c9a36e';
      }
      if (y > shore && x < 72) color = grain > .9 ? '#638980' : y - shore > 12 ? '#263d55' : '#466679';
      context.fillStyle = color;
      context.fillRect(x, y, 1, 1);
    }
  }
}

$('#shortcuts').innerHTML = areas.map(item => `<button type="button" class="shortcut" data-open="${item.id}">${icon(item.type)}<span class="shortcut-label">${item.title}</span></button>`).join('');
areas.forEach(createWindow);
drawPostcard();
enableDrag();
updateClock();
setInterval(updateClock, 15000);
try {
  if (localStorage.getItem('coastal-reading') === 'true') setReading(true, false);
  $('#crt').checked = localStorage.getItem('coastal-crt') !== 'false';
} catch { /* optional preference */ }
updateScreenTexture();
$('#crt').addEventListener('change', updateScreenTexture);
const initialArea = location.hash.slice(1);
openArea(catalog.has(initialArea) ? initialArea : 'about', Boolean(reading && initialArea && catalog.has(initialArea)));

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const {open, action, task} = button.dataset;
  if (open) {
    if (dialog.open) dialog.close();
    openArea(open);
  }
  if (task) {
    const entry = windows.get(task);
    if (!reading && active === task && !entry.minimized) hideWindow(entry, false);
    else openArea(task);
  }
  if (button.id === 'mode') {
    dialog.close();
    setReading(!reading);
  }
  if (button.id === 'search-close') dialog.close();
  if (button.id === 'show-desk') {
    const visible = [...windows.values()].filter(entry => entry.open && !entry.minimized);
    if (visible.length) visible.forEach(entry => { entry.minimized = true; });
    else for (const entry of windows.values()) if (entry.open) entry.minimized = false;
    active = frontmost()?.item.id;
    render();
  }
  if (button.hasAttribute('data-filter')) {
    filter = button.dataset.filter;
    document.querySelectorAll('#filters button').forEach(option => option.setAttribute('aria-pressed', String(option.dataset.filter === filter)));
    $('#projects-list').innerHTML = projectList();
  }
  if (action === 'search') showSearch(button.classList.contains('start'));
  if (action === 'copy') void copyEmail();
  if (action === 'print') window.print();
  const windowElement = button.closest('.desk-window');
  if (windowElement) {
    const entry = windows.get(windowElement.dataset.id);
    if (action === 'minimize') hideWindow(entry, false);
    if (action === 'close') hideWindow(entry, true);
    if (action === 'maximize') toggleMaximize(entry);
  }
});

dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
searchInput.addEventListener('input', renderSearch);
searchInput.addEventListener('keydown', event => {
  const first = $('#search-results button');
  if (!first) return;
  if (event.key === 'Enter') first.click();
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    first.focus();
  }
});
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    showSearch();
  }
});
window.addEventListener('resize', () => {
  if (dialog.open && dialog.classList.contains('start-menu')) positionStartMenu();
  for (const {element} of windows.values()) if (element.style.left) clampWindow(element);
});
initializeMonitor();
