// Pure functions for the demonstration. Production access checks belong on the server.
export const dateKey = (date=new Date()) => new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
const stamp = key => Date.parse(key+'T00:00:00Z');
export const shift = (key,days) => new Date(stamp(key)+days*86400000).toISOString().slice(0,10);
export function plusMonths(key,count) {
  const d = new Date(stamp(key)), day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth()+count,1);
  const last=new Date(d); last.setUTCMonth(last.getUTCMonth()+1,0);
  d.setUTCDate(Math.min(day,last.getUTCDate()));
  return d.toISOString().slice(0,10);
}
export const rules=[
  {type:'oil',title:'Моторна олива',icon:'oil',km:10000,months:12,detail:'Заміна оливи та оливного фільтра'},
  {type:'brake',title:'Гальмівна рідина',icon:'drop',km:40000,months:24,detail:'Заміна гальмівної рідини'},
  {type:'cabin',title:'Фільтр салону',icon:'wind',km:15000,months:12,detail:'Заміна салонного фільтра'},
  {type:'air',title:'Повітряний фільтр',icon:'layers',km:20000,months:24,detail:'Заміна повітряного фільтра двигуна'}
];
export function schedule(orders,km,day) {
  return rules.map(rule=>{
    const order=orders.filter(o=>o.done && o.jobs.some(j=>j.reset===rule.type)).sort((a,b)=>b.date.localeCompare(a.date)||b.km-a.km)[0];
    if(!order)return {...rule,status:'unknown',pct:0};
    const target=order.km+rule.km, due=plusMonths(order.date,rule.months);
    const days=Math.round((stamp(due)-stamp(day))/86400000), left=target-km;
    const byTime=(stamp(day)-stamp(order.date))/(stamp(due)-stamp(order.date));
    const byKm=(km-order.km)/rule.km;
    const pct=Math.round(100*Math.min(1,Math.max(0,byTime,byKm)));
    const status=days<=0||left<=0?'due':days<=30||left<=2000?'soon':'ok';
    return {...rule,target,due,order,days,left,pct,status,clock:days<=0||(left>0&&(days<=30||(left>2000&&byTime>=byKm)))};
  }).sort((a,b)=>['due','soon','ok','unknown'].indexOf(a.status)-['due','soon','ok','unknown'].indexOf(b.status)||b.pct-a.pct);
}
export function validateReading(input,min) {
  const clean=input.trim().replace(/[ \u00a0\u202f]/g,'');
  if(!/^\d{1,7}$/.test(clean))return 'Введіть ціле число кілометрів, до 7 цифр.';
  if(+clean<min)return 'Пробіг не може бути меншим за попередній показник.';
  if(+clean===min)return 'Цей пробіг уже збережено.';
  return null;
}
export function advance(state,event){
 const transitions={
  start:{request:'otp'},otp:{back:'start',verified:'pending'},
  pending:{approve:'approved',deny:'denied',cancel:'start'},
  approved:{revoke:'revoked'},denied:{retry:'start'},revoked:{retry:'start'}
 };
 return transitions[state]?.[event]||state;
}
export const canRead=(state,role)=>state==='approved'&&role==='client';
export const total=o=>o.jobs.reduce((n,j)=>n+j.price,0)+o.parts.reduce((n,p)=>n+p.qty*p.price,0);
export function delivery(month,consent,already){
 return !!consent && month!==already;
}
