import { $, el, options, row, eventRow, graph, detail } from './views.js';

let data={checks:[],projects:[],volume:[]};
let page, active, editing, sequence=0, signature='', filter='All';
const routes=['overview','checks','incidents','activity','projects'];
const priority=['Down','Late','New','Up','Paused'];
const current=()=>data.checks.find(job=>job.id===active);
const projects=()=>data.projects.map(p=>[p.id,p.name]);
const byProject=()=>data.checks.filter(job=>!$('project').value || job.project===$('project').value);

async function call(path,method='GET',body) {
  const response=await fetch(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const result=await response.json();
  if (!response.ok) throw Error(result.error||'Check paused');
  return result;
}
async function refresh(force=false) {
  const ticket=++sequence;
  try {
    const next=await call('/api/workspace');
    if (ticket!==sequence) return;
    const key=JSON.stringify(next);
    $('connection').textContent='Local workspace';
    if (force || signature!==key) {
      signature=key;
      data=next;
      data.checks.forEach(j=>j.projectName=data.projects.find(p=>p.id===j.project)?.name || 'Personal');
      options($('project'),[['','All projects'],...projects()]);
      render();
    }
  } catch (error) {
    $('connection').textContent='Offline · Data may be stale';
    if (force) throw error;
  }
}
function inspect(id) {
  active=id;
  $('feedback').textContent='';
  detail(current());
  if (!$('drawer').open) $('drawer').showModal();
  $('drawer').scrollTop=0;
}
function table() {
  const jobs=byProject();
  const tags=[...new Set(jobs.flatMap(j=>j.tags))].sort();
  options($('tag'),[['','All tags'],...tags.map(t=>[t,t])]);
  const q=$('query').value.trim().toLowerCase();
  const visible=jobs.filter(j=>(filter==='All'||j.status===filter) &&
    (!$('tag').value||j.tags.includes($('tag').value)) &&
    [j.name,j.projectName,...j.tags,j.status].join(' ').toLowerCase().includes(q));
  visible.sort([
    (a,b)=>priority.indexOf(a.status)-priority.indexOf(b.status),
    (a,b)=>a.name.localeCompare(b.name),
    (a,b)=>(a.due??Infinity)-(b.due??Infinity)
  ][$('sort').selectedIndex]);
  $('total').textContent=visible.length;
  $('rows').replaceChildren(...visible.map(j=>row(j,inspect)));
  if (!visible.length) $('rows').append(el('p','No checks match your filters.','empty'));
}
function render() {
  const jobs=byProject();
  const attention=jobs.filter(j=>['Late','Down'].includes(j.status)).sort((a,b)=>priority.indexOf(a.status)-priority.indexOf(b.status));
  $('count').textContent=attention.length;
  const main=page==='overview'||page==='checks';
  $('welcome').hidden=!main||jobs.length>0;
  $('checks').hidden=$('metrics').hidden=!main||!jobs.length;
  $('overview').hidden=page!=='overview';
  $('feed').hidden=main;
  for (const button of $('summary').children) {
    const status=button.dataset.status;
    const n=jobs.filter(j=>status==='All'||status===j.status).length;
    button.querySelector('strong').textContent=n;
    button.setAttribute('aria-pressed',String(filter===status));
    button.lastChild.style.setProperty('--share',100*n/(jobs.length||1)+'%');
  }
  if (main) {
    table();
    graph(data.volume,jobs);
    $('alerts').replaceChildren(...attention.slice(0,3).map(j=>eventRow(j,inspect)));
    if (!attention.length) $('alerts').append(el('p','No late or failed checks.','empty'));
  } else {
    const feed=$('feed');
    feed.replaceChildren();
    if (page==='projects') {
      for (const p of data.projects) {
        const group=el('div','','cat-page-header group');
        const n=data.checks.filter(j=>j.project===p.id).length;
        const name=el('button',p.name+' ('+n+')');
        name.onclick=()=>{ $('project').value=p.id; clear(); location.hash='overview'; };
        const actions=el('div','','cat-cluster');
        const edit=el('button','Rename');
        edit.onclick=()=>promptAction('Rename project',p);
        actions.append(edit);
        if (p.id!=='default') {
          const remove=el('button','Delete','danger');
          remove.disabled=n>0;
          remove.title=n?'Move checks out of this project first':'Delete empty project';
          remove.onclick=()=>promptAction('Delete project',p);
          actions.append(remove);
        }
        group.append(name,actions);
        feed.append(group);
      }
    } else if (page==='incidents') {
      feed.append(...attention.map(j=>eventRow(j,inspect)));
      if (!attention.length) feed.append(el('p','No late or failed checks.','empty'));
    } else {
      const events=jobs.flatMap(j=>j.events.map(e=>({j,e}))).sort((a,b)=>b.e.at-a.e.at);
      feed.append(el('h2','Latest 36 signals'),...events.slice(0,36).map(({j,e})=>eventRow(j,inspect,e)));
      if (!events.length) feed.append(el('p','No signals yet.','empty'));
    }
  }
  if ($('drawer').open) {
    if (current()) detail(current());
    else $('drawer').close();
  }
}
function navigate() {
  const hash=location.hash.slice(1);
  page=routes.includes(hash)?hash:'overview';
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+page) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  $('heading').textContent=page[0].toUpperCase()+page.slice(1);
  document.title=$('heading').textContent+' · Pulse by CatCSS';
  render();
  window.scrollTo(0,0);
}
function clear() {
  filter='All';
  $('query').value=$('tag').value='';
  $('sort').selectedIndex=0;
  render();
}
for (const status of ['All','Up','Late','Down','New','Paused']) {
  const button=el('button','','cat-card cat-stat '+status);
  button.dataset.status=status;
  button.append(el('span',status,'state'),el('strong','','cat-stat-value'),el('span','','ring'));
  const paths={All:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    Up:'M4 13l5 5L20 6',Late:'M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2',
    Down:'M12 3 2 21h20Z M12 9v5m0 3v.2',New:'M12 4v16M4 12h16',Paused:'M9 5v14M15 5v14'};
  button.lastChild.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[status]+'"/></svg>';
  button.onclick=()=>{filter=status;render();};
  $('summary').append(button);
}
$('project').onchange=$('reset').onclick=clear;
$('sort').onchange=$('query').oninput=$('tag').onchange=table;
$('quick').onclick=()=>{
  if (!['overview','checks'].includes(page)) { location.hash='checks'; navigate(); }
  requestAnimationFrame(()=>($('checks').hidden?$('first'):$('query')).focus());
};
document.onkeydown=e=>{
  if ((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')) {
    e.preventDefault(); $('quick').click();
  }
};
const root=document.documentElement.dataset;
const theme=()=> $('mode').textContent=root.catTheme==='light'?'Dark mode':'Light mode';
theme();
$('mode').onclick=()=>{
  root.catTheme=root.catTheme==='dark'?'light':'dark';
  try {localStorage.setItem('pulse.theme',root.catTheme);} catch {}
  theme();
};
for (const close of document.querySelectorAll('[data-close]')) close.onclick=()=>close.closest('dialog').close();
const form=$('form'),fields=form.elements;
for(const [i,day] of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].entries()){
  const label=el('label',day),box=el('input');
  box.type='checkbox';box.value=i;box.name='day';box.defaultChecked=i>0&&i<6;
  label.prepend(box); $('days').append(label);
}
for (const zone of ['UTC',...Intl.supportedValuesOf('timeZone')]) $('zones').append(new Option(zone,zone));
fields.kind.onchange=()=>{
  const kind=fields.kind.value;
  for (const [id,show] of Object.entries({interval:kind==='interval',at:['daily','weekly'].includes(kind),days:kind==='weekly',cron:kind==='cron',zone:kind!=='interval'})) {
    $(id).hidden=!show;
    $(id).querySelectorAll('input').forEach(input=>input.disabled=!show);
  }
};
function editor(job) {
  editing=job?.id;
  form.reset();
  form.querySelector('[role=alert]').textContent='';
  $('formTitle').textContent=job?'Edit check':'New check';
  fields.namedItem('name').value=job?.name||'';
  fields.tags.value=job?.tags.join(', ')||'';
  options(fields.project,projects(),job?.project||$('project').value||'default');
  fields.period.value=job?.period??60;
  fields.grace.value=job?.grace??15;
  fields.kind.value=job?.cron?'cron':'interval';
  fields.cron.value=job?.cron||'';
  fields.zone.value=job?.cron?job.zone:Intl.DateTimeFormat().resolvedOptions().timeZone;
  const match=job?.cron.match(/^(\d+) (\d+) \* \* (\*|[0-6](?:,[0-6])*)$/);
  if(match){
    fields.kind.value=match[3]==='*'?'daily':'weekly';
    fields.at.value=match[2].padStart(2,'0')+':'+match[1].padStart(2,'0');
    if(match[3]!=='*') fields.day.forEach(box=>box.checked=match[3].split(',').includes(box.value));
  }
  fields.kind.onchange();
  $('editor').showModal();
}
$('newCheck').onclick=$('first').onclick=()=>editor();
$('edit').onclick=()=>editor(current());
form.onsubmit=async e=>{
  e.preventDefault();
  const body=Object.fromEntries(new FormData(form));
  let cron=body.cron?.trim()||'';
  const alert=form.querySelector('[role=alert]');
  if(body.kind==='cron'&&!cron) {alert.textContent='Enter a cron expression.';return;}
  if(body.at){
    const [hour,minute]=body.at.split(':').map(Number);
    const days=body.kind==='daily'?'*':new FormData(form).getAll('day').join(',');
    if(!days){alert.textContent='Select at least one weekday.';return;}
    cron=minute+' '+hour+' * * '+days;
  }
  e.submitter.disabled=true;
  try {
    const result=await call('/api/checks'+(editing?'/'+editing:''),editing?'PUT':'POST',{
      name:body.name,project:body.project,tags:body.tags.split(',').map(t=>t.trim()).filter(Boolean),
      period:Number(fields.period.value),grace:Number(body.grace),cron,zone:body.zone||'UTC'
    });
    $('editor').close();
    await refresh(true);
    $('project').value=body.project;
    clear();
    inspect(result.id);
  } catch(error){alert.textContent=error.message;}
  finally {e.submitter.disabled=false;}
};
function promptAction(action,item) {
  const deleting=action.startsWith('Delete');
  const check=action==='Delete check';
  const f=$('confirm'),field=f.elements.namedItem('name');
  field.closest('label').hidden=field.disabled=deleting;
  field.value=item?.name||'';
  f.querySelector('[role=alert]').textContent='';
  $('promptTitle').textContent=action;
  $('explain').textContent=deleting?'Permanently remove “'+item.name+'”'+(check?' and its entire signal history?':'?'):'Group related checks in one workspace.';
  $('apply').textContent=deleting?'Delete permanently':'Save project';
  $('apply').className=deleting?'danger':'primary';
  f.onsubmit=async e=>{
    e.preventDefault();
    $('apply').disabled=true;
    try {
      const path='/api/'+(check?'checks':'projects')+(item?'/'+item.id:'');
      const result=await call(path,deleting?'DELETE':item?'PUT':'POST',deleting?undefined:{name:field.value});
      $('prompt').close();
      await refresh(true);
      if(!deleting&&!item){$('project').value=result.id;clear();location.hash='overview';}
    } catch(error){f.querySelector('[role=alert]').textContent=error.message;}
    finally {$('apply').disabled=false;}
  };
  $('prompt').showModal();
}
$('newProject').onclick=()=>promptAction('New project');
$('remove').onclick=()=>promptAction('Delete check',current());
async function action(path,method,body) {
  try {await call(path,method,body);await refresh(true);$('feedback').textContent='Saved.';}
  catch(error){$('feedback').textContent=error.message;}
}
$('pause').onclick=()=>action('/api/checks/'+active,'PATCH',{paused:!current().paused});
$('success').onclick=()=>action('/ping/'+active,'POST');
$('failure').onclick=()=>action('/ping/'+active+'/fail','POST');
$('copy').onclick=async()=>{
  try {await navigator.clipboard.writeText($('command').textContent);$('feedback').textContent='Copied.';}
  catch {$('feedback').textContent='Select the command and copy it manually.';}
};
window.onhashchange=navigate;
navigate();
await refresh();
setInterval(()=>{if(!document.hidden) refresh();},2500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden) refresh();});
