export const $ = id => document.getElementById(id);
export function el(tag,text='',cls='') {
  const item=document.createElement(tag);
  item.textContent=text;
  item.className=cls;
  return item;
}
export function options(target,list,value=target.value) {
  const signature=JSON.stringify(list);
  if (target.dataset.options!==signature) {
    target.replaceChildren(...list.map(([id,text])=>new Option(text,id)));
    target.dataset.options=signature;
  }
  target.value=list.some(([id])=>id===value)?value:list[0]?.[0]??'';
}
const stamp = t => t ? new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}) : '—';
const state = job => el('span',job.status,'state '+job.status);
function schedule(job) {
  if (job.cron) return job.cron+' · '+job.zone;
  for (const [seconds,unit] of [[86400,'d'],[3600,'h'],[60,'m'],[1,'s']]) {
    if (job.period%seconds===0) return 'Every '+job.period/seconds+unit;
  }
}
export function row(job,open) {
  const button=el('button','','line job '+job.status);
  const title=el('span',job.name,'name');
  title.append(el('small',job.projectName+' · '+schedule(job)));
  for (const tag of job.tags) title.append(el('span',tag,'chip'));
  const history=el('span','','bars');
  for (const event of [...job.events].reverse()) {
    const tick=el('i','',event.outcome==='fail'?'miss':'');
    tick.title=event.outcome+' · '+stamp(event.at);
    history.append(tick);
  }
  if (!job.events.length) history.append(el('small','Waiting for signal'));
  const failures=job.events.filter(e=>e.outcome==='fail').length;
  history.setAttribute('role','img');
  history.setAttribute('aria-label',job.events.length+' signals, '+failures+' failed');
  button.append(title,state(job),history,el('small',stamp(job.events[0]?.at)),el('small',stamp(job.due)));
  button.onclick=()=>open(job.id);
  return button;
}
export function eventRow(job,open,event) {
  const line=el('button','','event '+(event?(event.outcome==='ok'?'Up':'Down'):job.status));
  const title=el('span',job.name,'name');
  const message=event?(event.outcome==='ok'?'Success':'Failure'):
    job.outcome==='fail'?'Explicit failure':job.status==='Late'?'Within grace':'Missed deadline';
  title.append(el('small',job.projectName+' · '+message));
  const at=event?.at??(job.outcome==='fail'?job.events[0]?.at:job.due);
  line.append(title,el('small',stamp(at)));
  line.onclick=()=>open(job.id);
  return line;
}
export function graph(data,jobs) {
  const ids=new Set(jobs.map(j=>j.id));
  const bars=Array.from({length:24},()=>({total:0,failed:0}));
  for (const entry of data) if (ids.has(entry.check_id)) {
    bars[23-entry.bucket].total+=entry.total;
    bars[23-entry.bucket].failed+=entry.failed;
  }
  const max=Math.max(1,...bars.map(b=>b.total));
  const sum=key=>bars.reduce((n,b)=>n+b[key],0);
  $('stats').replaceChildren(el('strong',sum('total')),el('small',' received · '+sum('failed')+' failed'));
  $('graph').replaceChildren(...bars.map((b,i)=>{
    const column=el('div','','column');
    const text=(24-i)+'–'+(23-i)+'h ago · '+b.total+' received · '+b.failed+' failed';
    column.tabIndex=i===23?0:-1;
    column.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const target=e.key==='ArrowLeft'?column.previousElementSibling:column.nextElementSibling;
      if(target){column.tabIndex=-1;target.tabIndex=0;target.focus();}
    };
    column.setAttribute('role','img');
    column.setAttribute('aria-label',text);
    const ok=el('i'),fail=el('i','','bad');
    ok.style.height=100*(b.total-b.failed)/max+'%';
    fail.style.height=100*b.failed/max+'%';
    const tip=el('span',text,'bubble');
    if(i>14) tip.style.right='0'; else tip.style.left='0';
    column.append(fail,ok,tip);
    return column;
  }));
}
export function detail(job) {
  $('detailName').textContent=job.name;
  $('detail').replaceChildren(state(job),el('p',[job.projectName,...job.tags].join(' · ')),
    el('small',schedule(job)+' · '+job.grace+'s grace'),
    el('p',job.paused?'Monitoring paused':(job.outcome==='fail'?'Waiting for recovery':'Due '+stamp(job.due))));
  $('command').textContent='Invoke-RestMethod -Method Post -Uri "'+location.origin+'/ping/'+job.id+'"';
  $('pause').textContent=job.paused?'Resume':'Pause';
  $('failure').disabled=$('success').disabled=Boolean(job.paused);
  $('history').replaceChildren(...job.events.map(event=>{
    const item=el('div','','cat-page-header');
    item.append(el('span',event.outcome==='ok'?'Success':'Failure','state '+(event.outcome==='ok'?'Up':'Down')),el('small',new Date(event.at).toLocaleString()));
    return item;
  }));
  if (!job.events.length) $('history').append(el('small','No signals received.'));
}
