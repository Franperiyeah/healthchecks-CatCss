export class Invalid extends Error {}
export function requireValid(condition,message) {
  if (!condition) throw new Invalid(message);
}

function field(text,min,max) {
  const values = new Set();
  for (const part of text.split(',')) {
    const match = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(part);
    requireValid(match,'Use numbers, *, ranges, lists and steps.');
    const [,base,end,stepText] = match;
    const start = base === '*' ? min : Number(base);
    const stop = end ? Number(end) : base === '*' || stepText ? max : start;
    const step = Number(stepText ?? 1);
    requireValid(!(base === '*' && end) && start >= min && stop <= max &&
      start <= stop && step >= 1 && step <= max-min+1,'Cron field outside its range.');
    for (let i=start;i<=stop;i+=step) values.add(i);
  }
  return [...values].sort((a,b)=>a-b);
}

// Five numeric fields. Skip nonexistent local times and fire only once on a clock rollback.
export function nextDue(check,after) {
  if (!check.cron) return after + check.period*1000;
  const parts = check.cron.trim().split(/\s+/);
  requireValid(parts.length===5,'Cron needs minute, hour, day, month and weekday.');
  const [minutes,hours,days,months,weekdays] = parts.map((p,i)=>
    field(p,[0,0,1,1,0][i],[59,23,31,12,7][i]));
  let start;
  try { start = Temporal.Instant.fromEpochMilliseconds(after).toZonedDateTimeISO(check.zone); }
  catch { throw new Invalid('Choose a valid time zone.'); }
  let date = start.toPlainDate();
  for (let n=0;n<366*9;n++,date=date.add({days:1})) {
    if (!months.includes(date.month)) continue;
    const inMonth = days.includes(date.day);
    const inWeek = weekdays.includes(date.dayOfWeek) || (date.dayOfWeek===7 && weekdays.includes(0));
    const both = !parts[2].startsWith('*') && !parts[4].startsWith('*');
    if (!(both ? inMonth || inWeek : inMonth && inWeek)) continue;
    for (const hour of hours) for (const minute of minutes) {
      if (!n && hour*60+minute<=start.hour*60+start.minute) continue;
      const local = date.toPlainDateTime({hour,minute});
      const t = local.toZonedDateTime(check.zone,{disambiguation:'earlier'});
      if (t.epochMilliseconds>after && t.toPlainDateTime().equals(local)) return t.epochMilliseconds;
    }
  }
  throw new Invalid('No matching calendar date in the next nine years.');
}
