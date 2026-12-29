const $ = id => document.getElementById(id);
const jobs = [
  ['Database backup', 'Infrastructure', 60, 12, [0,1,2,21]],
  ['Invoice delivery', 'Production', 15, 4, [0,13]],
  ['Event ingestion', 'Analytics', 5, 1, []],
  ['Session cleanup', 'Production', 30, 7, [27]],
  ['Warehouse sync', 'Analytics', 60, 21, [11,12]],
  ['Certificate audit', 'Infrastructure', 720, 185, []],
  ['Queue heartbeat', 'Production', 1, 0, []],
  ['Archive rotation', 'Infrastructure', 1440, 340, [], true]
].map(([name, project, interval, age, errors, paused]) => ({
  name, project, interval, age, errors,
  status: paused ? 'Paused' : errors.includes(0) ? 'Failed' : 'Healthy'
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
function inspect(job) {
  $('title').textContent = job.name;
  $('subtitle').textContent = [job.project, cadence(job), job.status].join(' · ');
  $('events').replaceChildren();
  for (let i = 0; i < 36; i++) {
    const failed = job.errors.includes(i);
    const line = node('li', '', failed ? 'Failed' : 'Healthy');
    line.append(node('b', failed ? 'Run failed' : 'Run succeeded'), node('span', ago(job.age + i * job.interval)));
    $('events').append(line);
  }
  document.querySelector('dialog').showModal();
  document.querySelector('dialog').scrollTop = 0;
}
function row(job) {
  const button = node('button', '', 'line job ' + job.status);
  const title = node('span',job.name,'name');
  title.append(node('small',job.project + ' · ' + cadence(job)));
  const history = node('span','','bars');
  history.setAttribute('aria-hidden','true');
  for (let i = 35; i >= 0; i--) {
    history.append(node('i','', job.errors.includes(i) ? 'miss' : ''));
  }
  const rate = (36 - job.errors.length) / 36 * 100;
  const success = node('span', (rate === 100 ? '100' : rate.toFixed(1)) + '%','num');
  success.setAttribute('aria-label', success.textContent + ' success over 36 runs');
  button.append(title, node('span',job.status,'state'),history,success,node('span',ago(job.age),'age'));
  button.onclick = () => inspect(job);
  return button;
}
function render() {
  const scoped = jobs.filter(j => $('project').selectedIndex === 0 || j.project === $('project').value);
  for (const button of $('summary').children) {
    const status = button.dataset.status;
    button.setAttribute('aria-pressed',String(status === filter));
    button.lastChild.textContent = scoped.filter(j => status === 'All' || j.status === status).length;
  }
  const visible = scoped.filter(j => (filter === 'All' || j.status === filter) &&
    j.name.toLowerCase().includes($('query').value.trim().toLowerCase()));
  $('total').textContent = visible.length;
  $('rows').replaceChildren(...visible.map(row));
  if (!visible.length) $('rows').append(node('p','No checks match these filters.','empty'));
}
for (const status of ['All','Healthy','Failed','Paused']) {
  const button = node('button','','cat-card ' + status);
  button.dataset.status = status;
  button.append(node('span',status === 'All' ? 'All checks' : status,'state'),node('strong',''));
  button.onclick = () => { filter = status; render(); };
  $('summary').append(button);
}
$('query').oninput = $('project').onchange = render;
$('reset').onclick = () => {
  $('project').selectedIndex = 0;
  $('query').value = '';
  filter = 'All';
  render();
};
$('theme').onclick = () => {
  const root = document.documentElement.dataset;
  root.catTheme = root.catTheme === 'dark' ? 'light' : 'dark';
  $('theme').textContent = root.catTheme === 'dark' ? 'Light mode' : 'Dark mode';
};
render();
