const $ = id => document.getElementById(id);
const jobs = [
  ['Database backup', 'Infrastructure', 60, 12, [0,1,2,21]],
  ['Invoice delivery', 'Production', 15, 4, [0,13]],
  ['Event ingestion', 'Analytics', 5, 1, []],
  ['Session cleanup', 'Production', 30, 33, [27]],
  ['Warehouse sync', 'Analytics', 60, 21, [11,12]],
  ['Certificate audit', 'Infrastructure', 720, 185, []],
  ['Queue heartbeat', 'Production', 1, 0, []],
  ['Archive rotation', 'Infrastructure', 1440, 340, [], true]
].map(([name, project, interval, age, errors, paused]) => ({
  name, project, interval, age, errors, grace: Math.max(5,Math.round(interval/5)),
  status: paused ? 'Paused' : errors.includes(0) ? 'Down' : age > interval ? 'Late' : 'Up'
}));
let filter = 'All';
const duration = n => n >= 60 ? Math.floor(n / 60) + 'h' + (n % 60 ? ' ' + n % 60 + 'm' : '') : n + 'm';
const ago = n => n ? duration(n) + ' ago' : 'Just now';
const cadence = job => 'Every ' + duration(job.interval);
function node(tag, label, cls) {
  const item = document.createElement(tag);
  item.textContent = label;
  if (cls) item.className = cls;
  return item;
}
function runAge(job,i) {
  if (job === simulated && recovered && i) return original.age+(i-1)*job.interval;
  return job.age+i*job.interval;
}
function seconds(job, i) {
  const x = (job === simulated && recovered && i ? i-1 : i) + jobs.indexOf(job) * 7;
  return Math.round(18 + 5*Math.sin(x*0.67) + 3*Math.cos(x*1.73) + (x*17%11) + (job.errors.includes(i) ? 16 : 0));
}
function inspect(job, index = 0) {
  const panel = document.querySelector('dialog');
  $('title').textContent = job.name;
  $('subtitle').textContent = [job.project,job.status,cadence(job),'Grace '+duration(job.grace),'Demo data'].join(' · ');
  const only = $('failOnly');
  only.setAttribute('aria-pressed','false');
  only.disabled = !job.errors.length;
  const items = [];
  function selectRun(i) {
    const failed = job.errors.includes(i);
    const value = seconds(job,i);
    const report = $('report');
    report.className = 'cat-card '+(failed ? 'Failed' : 'Healthy');
    report.replaceChildren(node('b',failed ? 'Run failed' : 'Run succeeded','state'),
      node('strong',value+'s'),node('small','Duration · '+ago(runAge(job,i))),
      node('code',failed ? 'Exit 1 · '+(job === simulated && i === Number(recovered) ? 'Simulated failure' : 'Task returned an error') : 'Exit 0 · Task completed'));
    items.forEach((item,k) => item.firstChild.setAttribute('aria-pressed',String(i===k)));
  }
  if (job.status === 'Down') {
    let n = 1;
    while (job.errors.includes(n)) n++;
    $('subtitle').textContent += ' · Incident started '+ago(runAge(job,n-1));
  }
  $('events').replaceChildren();
  for (let i=0;i<36;i++) {
    const failed = job.errors.includes(i);
    const li = node('li','',failed ? 'Failed' : 'Healthy');
    const btn = node('button','','cat-page-header');
    btn.append(node('span',failed ? 'Failed' : 'Succeeded','state'),node('span',seconds(job,i)+'s · '+ago(runAge(job,i))));
    btn.onclick = () => selectRun(i);
    li.append(btn);
    $('events').append(li);
    items.push(li);
  }
  only.onclick = () => {
    const active = only.getAttribute('aria-pressed') !== 'true';
    only.setAttribute('aria-pressed',String(active));
    items.forEach((li,i) => li.hidden = active && !job.errors.includes(i));
    if (active && $('events').querySelector('[aria-pressed=true]').parentElement.hidden) selectRun(job.errors[0]);
  };
  selectRun(index);
  panel.showModal();
  panel.scrollTop = 0;
  $('events').scrollTop = items[index].offsetTop;
}
function row(job) {
  const button = node('button', '', 'line job ' + job.status);
  const title = node('span',job.name,'name');
  title.append(node('small',job.project+' · '+cadence(job)+' · '+duration(job.grace)+' grace'));
  const history = node('span','','bars');
  history.setAttribute('aria-hidden','true');
  for (let i = 35; i >= 0; i--) {
    history.append(node('i','', job.errors.includes(i) ? 'miss' : ''));
  }
  const rate = (36 - job.errors.length) / 36 * 100;
  const success = node('span', (rate === 100 ? '100' : rate.toFixed(1)) + '%','num');
  success.setAttribute('aria-label', success.textContent + ' success over 36 runs');
  const state = node('span',job.status,'state');
  state.dataset.icon = {Up:'ok',Late:'clock',Down:'bell',Paused:'pause'}[job.status];
  icon(state);
  const ping = node('span',ago(job.age),'age');
  ping.append(node('small',seconds(job,0)+'s'));
  button.append(title,state,history,success,ping);
  button.onclick = () => inspect(job);
  return button;
}
function render() {
  const scoped = jobs.filter(j => $('project').selectedIndex === 0 || j.project === $('project').value);
  const failed = scoped.filter(j => j.status === 'Down');
  $('count').textContent = failed.length;
  $('late').replaceChildren();
  const previous = $('series').value;
  $('series').replaceChildren(...scoped.map(j => new Option(j.name,j.name)));
  if (scoped.some(j => j.name === previous)) $('series').value = previous;
  chart();
  $('alerts').replaceChildren(...failed.map(j => eventButton(j,0)));
  for (const job of scoped.filter(j => j.status === 'Late')) {
    const warning = node('button','','event Late');
    const label = node('span',job.name,'name');
    label.append(node('small',job.project+' · Late'));
    warning.append(label,node('small',duration(job.interval+job.grace-job.age)+' grace left'));
    warning.onclick = () => inspect(job);
    $('late').append(warning);
  }
  if (!failed.length && !$('late').childElementCount) $('alerts').append(node('p','All checks on schedule.','empty'));
  const incidents = page === 'incidents';
  $('feed').replaceChildren(node('h2',incidents ? 'Open incidents' : 'Latest 20 runs'));
  if (incidents) {
    if (!failed.length) $('feed').append(node('p','No open incidents.','empty'));
    $('feed').append(...failed.map(j => eventButton(j,0)));
    if ($('late').childElementCount) {
      $('feed').append(node('h3','Within grace period'));
      for (const warning of $('late').children) {
        const copy = warning.cloneNode(true);
        copy.onclick = warning.onclick;
        $('feed').append(copy);
      }
    }
    if (recovered && scoped.includes(simulated)) {
      $('feed').append(node('h3','Resolved in this demo'),eventButton(simulated,0));
    }
  } else if (page === 'activity') {
    const runs = scoped.flatMap(job => Array.from({length:36},(_,i) => ({job,i,age:runAge(job,i)})));
    $('feed').append(...runs.sort((a,b) => a.age-b.age).slice(0,20).map(r => eventButton(r.job,r.i)));
  }
  for (const button of $('summary').children) {
    const status = button.dataset.status;
    button.setAttribute('aria-pressed',String(status === filter));
    const matches = scoped.filter(j => status === 'All' || j.status === status).length;
    button.querySelector('strong').textContent = matches;
    const ring = button.querySelector('.ring');
    ring.style.setProperty('--share', (100*matches/scoped.length)+'%');
    ring.title = matches+' of '+scoped.length+' checks';
  }
  renderRows();
}
function renderRows() {
  const scoped = jobs.filter(j => !$('project').selectedIndex || j.project === $('project').value);
  const visible = scoped.filter(j => (filter === 'All' || j.status === filter) &&
    j.name.toLowerCase().includes($('query').value.trim().toLowerCase()));
  const rank = ['Down','Late','Up','Paused'];
  visible.sort([
    (a,b) => rank.indexOf(a.status)-rank.indexOf(b.status),
    (a,b) => a.name.localeCompare(b.name),
    (a,b) => a.age-b.age,
    (a,b) => b.errors.length-a.errors.length
  ][$('sort').selectedIndex]);
  $('total').textContent = visible.length;
  $('rows').replaceChildren(...visible.map(row));
  if (!visible.length) $('rows').append(node('p','No checks match these filters.','empty'));
}
for (const status of ['All','Up','Late','Down','Paused']) {
  const button = node('button','','cat-card cat-stat ' + status);
  button.dataset.status = status;
  button.append(node('span',status === 'All' ? 'All checks' : status,'state'),node('strong','','cat-stat-value'));
  const ring = node('span','','ring');
  ring.setAttribute('aria-hidden','true');
  ring.dataset.icon = {All:'grid',Up:'ok',Late:'clock',Down:'bell',Paused:'pause'}[status];
  button.append(ring);
  button.onclick = () => { filter = status; $('query').value = ''; render(); };
  $('summary').append(button);
}
$('sort').onchange = $('query').oninput = renderRows;
$('project').onchange = render;
$('reset').onclick = () => {
  $('project').selectedIndex = $('sort').selectedIndex = 0;
  $('query').value = '';
  filter = 'All';
  render();
};
function showThemeAction() {
  const button = $('theme');
  const dark = document.documentElement.dataset.catTheme === 'dark';
  button.textContent = button.title = dark ? 'Light mode' : 'Dark mode';
  button.dataset.icon = dark ? 'sun' : 'moon';
  icon(button);
}
$('theme').onclick = () => {
  const root = document.documentElement.dataset;
  root.catTheme = root.catTheme === 'dark' ? 'light' : 'dark';
  showThemeAction();
  try { localStorage.setItem('pulse.theme',root.catTheme); } catch {}
};


function eventButton(job, i) {
  const failed = job.errors.includes(i);
  const el = node('button','','event ' + (failed ? 'Failed' : 'Healthy'));
  const title = node('span',job.name,'name');
  title.append(node('small',job.project + ' · ' + (failed ? 'Run failed' : 'Run succeeded')));
  const meta = node('small',ago(runAge(job,i)));
  if (page !== 'activity' && failed && i === 0) {
    let count = 1;
    while (job.errors.includes(count)) count++;
    meta.textContent = 'Started '+ago(job.age+(count-1)*job.interval).toLowerCase();
    meta.append(node('b',count === 1 ? '1 failure' : count+' in a row'));
  }
  el.append(title,meta);
  el.onclick = () => inspect(job,i);
  return el;
}

const plot = $('plot');
let size = 36;
let selected = size - 1;
let series;
let points = [];

function preview(index) {
  selected = Math.max(0, Math.min(size - 1, index));
  const [x,y,value] = points[selected];
  const i = size - 1 - selected;
  const failed = series.errors.includes(i);
  const label = [ago(runAge(series,i)),value+'s',failed ? 'Failed' : 'Succeeded'].join(' · ');
  plot.setAttribute('aria-valuenow',selected+1);
  plot.setAttribute('aria-valuetext',label);
  $('hint').textContent = label;
  $('hint').style.left = Math.max(0, Math.min(plot.clientWidth-$('hint').offsetWidth,x-$('hint').offsetWidth/2))+'px';
  $('cursor').style.left = x+'px';
  $('cursor').style.setProperty('--y',y+'px');
  $('cursor').classList.toggle('Failed',failed);
}

function draw() {
  const w = plot.clientWidth, h = plot.clientHeight;
  if (!w || !h || !series) return;
  const step = (w-20)/(size-1);
  points = Array.from({length:size},(_,i) => {
    const value = seconds(series,size-1-i);
    return [10+i*step, h-9-value*(h-26)/60, value];
  });
  // Limit tangents at extrema so the curve never invents peaks.
  const slopes = points.map(([,y],i) => {
    const a = y-(points[i-1]?.[1] ?? y);
    const b = (points[i+1]?.[1] ?? y)-y;
    return a*b > 0 ? 2*a*b/(a+b) : 0;
  });
  let path = 'M10 '+points[0][1];
  points.slice(1).forEach(([x,y],i) => {
    path += ` C${x-step*2/3} ${points[i][1]+slopes[i]/3} ${x-step/3} ${y-slopes[i+1]/3} ${x} ${y}`;
  });
  const marks = points.map(([x,y],i) => {
    if (!series.errors.includes(size-1-i)) return '';
    return `<circle class="error-dot" cx="${x}" cy="${y}" r="4.25"/>`;
  }).join('');
  plot.innerHTML = `<svg aria-hidden="true" width="${w}" height="${h}">
    <defs><linearGradient id="fade" x2="0" y2="1">
      <stop stop-color="currentColor" stop-opacity=".29"/>
      <stop offset="1" stop-color="currentColor" stop-opacity="0"/>
    </linearGradient></defs>
    ${[0,20,40,60].map(n => `<path d="M10 ${h-9-n*(h-26)/60}h${w-20}" stroke="var(--edge)" stroke-dasharray="3 5"/>`).join('')}
    <path d="${path} L${w-10} ${h} H10 Z" fill="url(#fade)"/>
    <path d="${path}" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round"/>
    ${marks}</svg><span id="cursor"></span><span id="hint"></span>`;
  preview(selected);
}

function chart() {
  const job = jobs.find(j => j.name === $('series').value);
  if (job !== series) selected = size-1;
  series = job;
  const values = Array.from({length:size},(_,i) => seconds(job,i));
  $('average').textContent = (values.reduce((a,b) => a+b)/size).toFixed(1)+'s';
  $('start').textContent = ago(runAge(job,size-1));
  plot.setAttribute('aria-valuemax',size);
  draw();
}
new ResizeObserver(draw).observe(plot);
for (const button of $('period').children) {
  button.onclick = () => {
    size = Number(button.dataset.size);
    selected = size-1;
    for (const other of $('period').children) other.setAttribute('aria-pressed',String(other === button));
    chart();
  };
}
function locate(e) {
  preview(Math.round((e.clientX-plot.getBoundingClientRect().left-10)*(size-1)/(plot.clientWidth-20)));
}
plot.onpointermove = locate;
plot.onclick = e => {
  if (e.detail) locate(e);
  inspect(series,size-1-selected);
};
plot.onkeydown = e => {
  const keys = {ArrowLeft:selected-1, ArrowRight:selected+1, ArrowUp:selected+1, ArrowDown:selected-1, Home:0, End:size-1};
  if (Object.hasOwn(keys,e.key)) preview(keys[e.key]);
  else if (e.key === 'Enter' || e.key === ' ') inspect(series,size-1-selected);
  else return;
  e.preventDefault();
};
$('series').onchange = chart;
const paths = {
  bell:'M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3z M10 21h4',
  ok:'M4 13l5 5L20 6',
  pause:'M9 5v14M15 5v14',
  search:'M10 3a7 7 0 1 0 .01 0 M15 15l6 6',
  moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  pulse:'M2 12h5l3-9 4 18 3-9h5',
  alert:'M12 3 2 21h20Z M12 9v5m0 3v.2',
  clock:'M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2',
  sun:'M12 7a5 5 0 1 0 .01 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  play:'M6 4v16l13-8Z'
};
function icon(el) {
  if (!el.querySelector('svg')) el.insertAdjacentHTML('afterbegin',`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[el.dataset.icon]}"/></svg>`);
}
document.querySelectorAll('[data-icon]').forEach(icon);
showThemeAction();
let simulated, original, recovered = false;
function updateDemo(message) {
  $('notice').textContent = message;
  $('simulate').textContent = simulated ? 'Recover check' : 'Simulate failure';
  $('simulate').hidden = recovered;
  $('restart').hidden = !simulated;
  icon($('simulate'));
  render();
  if (simulated && Array.from($('series').options).some(o => o.value === simulated.name)) {
    $('series').value = simulated.name;
    chart();
  }
}
$('simulate').onclick = () => {
  if (!simulated) {
    simulated = jobs.find(j => j.status === 'Up' && (!$('project').selectedIndex || j.project === $('project').value));
    original = {...simulated};
    simulated.status = 'Down';
    simulated.errors = [0,...original.errors];
    filter = 'All';
    $('query').value = '';
    updateDemo(simulated.name+' · Latest run failed in '+simulated.project+'.');
  } else {
    recovered = true;
    simulated.status = 'Up';
    simulated.errors = simulated.errors.map(i => i+1).filter(i => i<36);
    simulated.age = 0;
    updateDemo(simulated.name+' · Recovered on retry. The failed run is still in the history.');
  }
};
$('restart').onclick = () => {
  Object.assign(simulated,original);
  simulated = null;
  recovered = false;
  updateDemo('');
};
let page;
function navigate() {
  const tabs = ['overview','checks','incidents','activity'];
  page = tabs.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  $('heading').textContent = page[0].toUpperCase()+page.slice(1);
  document.title = $('heading').textContent + ' · Pulse — Healthchecks.io concept';
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#'+page) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  $('overview').hidden = page !== 'overview';
  $('checks').hidden = $('summary').hidden = !tabs.slice(0,2).includes(page);
  $('feed').hidden = !$('checks').hidden;
  render();
  window.scrollTo(0,0);
}
document.querySelector('.skip').onclick = event => {
  event.preventDefault();
  $('heading').focus();
};
window.onhashchange = navigate;
navigate();

const finder = $('finder');
function searchAll() {
  const term = $('term').value.trim().toLowerCase();
  const results = $('results');
  results.replaceChildren();
  function add(label, description, action) {
    const button = node('button','','cat-page-header');
    button.append(node('span',label),node('small',description));
    button.onclick = () => {
      finder.close();
      action();
    };
    results.append(button);
  }
  for (const job of jobs) {
    if ([job.name,job.project,job.status].join(' ').toLowerCase().includes(term)) {
      add(job.name,job.project+' · '+job.status,() => inspect(job));
    }
  }
  for (const link of document.querySelectorAll('nav a')) {
    const name = link.hash.slice(1);
    if (name.includes(term)) add(name[0].toUpperCase()+name.slice(1),'Page',() => link.click());
  }
  const n = results.children.length;
  $('matches').textContent = n ? n+' result'+(n === 1 ? '' : 's')+' across all projects' : 'No results. Try a project name or status.';
}
$('quick').onclick = () => {
  $('term').value = '';
  searchAll();
  finder.showModal();
  $('term').focus();
};
$('dismiss').onclick = () => finder.close();
$('term').oninput = searchAll;
finder.onkeydown = e => {
  const buttons = [...$('results').children];
  if (!buttons.length) return;
  if (e.key === 'Enter' && e.target === $('term')) buttons[0].click();
  if (['ArrowDown','ArrowUp'].includes(e.key)) {
    e.preventDefault();
    const i = buttons.indexOf(e.target);
    const next = i + (e.key === 'ArrowDown' ? 1 : -1);
    (next < 0 ? $('term') : buttons[next] || buttons[0]).focus();
  }
};
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (!document.querySelector('dialog[open]')) $('quick').click();
  }
});
