const $ = id => document.getElementById(id);
let selected, sequence = 0, lastList, lastHistory;
const root = document.documentElement.dataset;
function themeLabel() {
  $('mode').textContent = root.catTheme === 'light' ? 'Dark mode' : 'Light mode';
}
themeLabel();
$('mode').onclick = () => {
  root.catTheme = root.catTheme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('pulse.theme',root.catTheme); } catch {}
  themeLabel();
};
async function request(path,options) {
  const response = await fetch(path,options);
  if (!response.ok) throw Error('Request failed');
  return response.json();
}
function show(data) {
  const job = data.find(j => j.id === selected) || data[0];
  $('empty').hidden = !!job;
  $('detail').hidden = !job;
  if (!job) { $('jobs').replaceChildren(); lastList = null; return; }
  selected = job.id;
  const list = JSON.stringify([selected,data.map(j => [j.id,j.status])]);
  if (list !== lastList) {
    lastList = list;
    $('jobs').replaceChildren(...data.map(j => {
      const button = document.createElement('button');
      button.textContent = j.name+' · '+j.status;
      button.setAttribute('aria-pressed',String(j.id === selected));
      button.onclick = () => { selected = j.id; show(data); };
      return button;
    }));
  }
  $('name').textContent = job.name;
  $('status').className = job.status;
  $('status').textContent = job.status;
  $('timing').textContent = 'Every '+job.period+'s · '+job.grace+'s grace · '+
    (job.status === 'Down' ? 'Waiting for recovery' : 'Due '+new Date(job.due).toLocaleString());
  $('command').textContent = 'Invoke-RestMethod -Method Post -Uri "'+location.origin+'/ping/'+job.id+'"';
  const history = JSON.stringify([job.id,job.events]);
  if (lastHistory === history) return;
  lastHistory = history;
  $('history').replaceChildren(...job.events.map(event => {
    const row = document.createElement('div');
    const ok = event.outcome === 'ok';
    row.className = 'signal '+(ok?'Up':'Down');
    row.textContent = (ok?'Success':'Failure')+' · '+new Date(event.at).toLocaleString();
    return row;
  }));
  if (!job.events.length) $('history').textContent = 'No signals yet.';
}
async function refresh() {
  const ticket = ++sequence;
  try {
    const data = await request('/api/checks');
    if (ticket !== sequence) return;
    show(data);
    $('connection').textContent = 'Connected · Local only';
  } catch {
    if (ticket === sequence) $('connection').textContent = 'Offline · Data may be stale';
  }
}
async function act(button,action) {
  button.disabled = true;
  $('error').textContent = '';
  try { await action(); await refresh(); }
  catch { $('error').textContent = 'Could not save. Check the server and your input.'; }
  finally { button.disabled = false; }
}
$('create').onsubmit = e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  act(e.target.querySelector('button'),async () => {
    const result = await request('/api/checks',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:data.name,period:Number(data.period),grace:Number(data.grace)})});
    selected = result.id;
    e.target.reset();
  });
};
for (const id of ['success','failure']) {
  $(id).onclick = () => act($(id),() => request('/ping/'+selected+(id==='failure'?'/fail':''),{method:'POST'}));
}
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('command').textContent);
    $('copy').textContent = 'Copied';
    setTimeout(() => { $('copy').textContent = 'Copy command'; },1500);
  } catch { $('error').textContent = 'Select the command and copy it manually.'; }
};
refresh();
setInterval(refresh,2000);
