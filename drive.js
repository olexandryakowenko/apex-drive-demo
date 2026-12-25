import {icon as i} from './icons.js?v=2';
import {dateKey,shift,schedule,advance,canRead,total,validateReading,delivery} from './model.mjs';
const $=s=>document.querySelector(s),app=$('#app'),sheet=$('#sheet');
// A separate, pre-approved fictional car for the public walkthrough.
// Never modify or read the sign-in demonstration from this mode.
const showcase=new URLSearchParams(location.search).get('demo')==='1';
const key=showcase?'apex-drive-showcase-1':'apex-drive-demo-4';
const init=()=>({status:'start',stage:2,sold:false,start:dateKey(),readings:[],service:true,promo:false,sent:'',seen:[],offset:0});
function read(){
 const fresh=()=>showcase?{...init(),status:'approved'}:init();
 try{return JSON.parse(localStorage.getItem(key))||fresh()}catch{return fresh()}
}
let viewer=null;
let data=read(),role='client',page='garage',tab='orders',orders=[],openOrder,busy=false,noticeTimer,formCode='',tries=0;
const save=()=>{try{localStorage.setItem(key,JSON.stringify(data))}catch{}};
const allowed=()=>canRead(data.status,role);
const day=()=>shift(dateKey(),data.offset);
const number=n=>Number(n).toLocaleString('uk-UA');
const km=n=>number(n)+' км', money=n=>number(n)+' ₴';
const date=(d,long=false)=>new Intl.DateTimeFormat('uk-UA',{day:'numeric',month:long?'long':'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z')).replace(/\s*р\.$/,'');
const field=(name,val)=>`<div class="pair"><span>${name}</span><strong>${val}</strong></div>`;
const btn=(act,text,cl='quiet',attrs='')=>`<button type="button" class="${cl}" data-act="${act}" ${attrs}>${text}</button>`;
const glyph=(icon,cl='')=>`<span class="glyph ${cl}">${i(icon,22)}</span>`;
function installHint(){
 const installed=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
 if(installed||location.protocol!=='https:'||!/iPhone/i.test(navigator.userAgent))return '';
 return btn('install',i('phone',19)+'Як додати на iPhone','link install-hint');
}
function installHelp(){
 popup('На Початковий екран',`
  <div class="install-name"><img src="favicon.svg" alt="" width="54" height="54"><div><strong>APEX Drive</strong><small>${showcase?'Швидкий запуск демоавто':'Демо з підтвердженням доступу'}</small></div></div>
  <ol class="install-steps">
   <li>Відкрийте цю сторінку в <b>Safari</b> і торкніть <b>«Поширити»</b>.</li>
   <li>Виберіть <b>«На Початковий екран»</b>. Якщо такого пункту немає, торкніть «Редагувати дії».</li>
   <li>Увімкніть <b>«Відкрити як вебпрограму»</b>, якщо бачите цей перемикач, і торкніть <b>«Додати»</b>.</li>
  </ol>
  <p class="foot">Запускайте APEX Drive з іконки, щоб відкрити гараж без панелей Safari.</p>
  ${btn('close','Зрозуміло','primary full')}`);
}

const title='BMW 530i',spec='G30 · 2019 · 2.0 бензин';
const car=`<img class="car" src="images/drive.webp" alt="Сріблястий BMW у студії, ілюстрація" fetchpriority="high">`;
const brand=`<div class="brand" aria-label="APEX Drive"><img src="favicon.svg" width="35" height="35" alt=""><b>APEX</b><span>DRIVE</span></div>`;
const badge=`<small class="demo">ДЕМО</small>`;
const pages={garage:['garage','Гараж'],history:['history','Історія'],service:['service','План ТО'],profile:['profile','Профіль']};
function nav(){return `<nav aria-label="Головне меню">${Object.entries(pages).map(([id,[icon,label]])=>btn('go/'+id,i(icon)+label,page===id?'active':'',page===id?'aria-current="page"':'')).join('')}</nav>`}
function header(){
 const pending=data.status==='pending';
 const controls=`<div class="switch" aria-label="Демонстраційна роль">${btn('client',i('profile',17)+'Клієнт',role==='client'?'chosen':'')}${btn('staff',i('shield',17)+'Приймальник'+(pending?'<span class="dot"></span>':''),role==='staff'?'chosen':'')}</div>`;
 return `<header><div class="wrap bar">${brand}${allowed()?nav():''}<div class="actions">${badge}${allowed()?btn('inbox',i('bell',22)+(messages().some(m=>!data.seen.includes(m.id))?'<span class="dot"></span>':''),'round','aria-label="Сповіщення"')+btn('go/profile',identity().tag,'avatar','aria-label="Відкрити профіль"'):controls}</div></div></header>`
}
function toast(t){clearTimeout(noticeTimer);const el=$('#announce');el.textContent=t;el.className='show';noticeTimer=setTimeout(()=>el.className='',3200)}
function stepper(n){return `<div class="steps">${['Телефон','Код із SMS','Доступ'].map((t,j)=>`<span class="${j===n?'current':j<n?'past':''}">${j<n?i('check',16):''}${t}</span>`).join('')}</div>`}
function gate(){
 const state=data.status;
 if(role==='staff')return staff();
 if(state==='start')return `${stepper(0)}
 <h2>Вхід за номером</h2>
 <p>Підтвердьте номер, який ви залишили в сервісі.</p>
 <div class="num">${i('phone',22)} <b>${identity().number}</b><small>Тестовий</small></div>
 ${btn('request','Отримати код','primary full')}
 <div class="privacy">${i('shield',21)}<span>Історія авто відкриється лише після підтвердження майстром-приймальником.</span></div>
 ${showcase?'':'<a class="secondary quick-demo full" href="?demo=1">Спробувати на демоавто</a>'}`;
 if(state==='otp')return `${stepper(1)}<h2>Код перевірки</h2><p>Введіть код для номера <b class="nowrap">${identity().number}</b>.</p>
 <form id="otp"><input name="code" autofocus aria-label="Код із шести цифр" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="••••••" required>
 <div class="tipline">${btn('fill','Вставити демо-код <b>'+formCode+'</b>','link')}${btn('resend','Новий код','quiet')}</div><div role="alert" class="error" id="err"></div>
 <button class="primary full">Підтвердити номер</button></form>${btn('back','Назад','quiet full')}`;
 if(state==='pending')return `${stepper(2)}<h2>Запит надіслано</h2><p>Номер підтверджено. Майстер-приймальник має уточнити дані та дозволити підключення авто.</p>
 <div class="notice">${i('clock')}Очікуємо на перевірку</div>
 ${btn('staff','Перейти в роль приймальника','primary full')}${btn('cancel','Скасувати запит','quiet full')}`;
 return `${glyph('lock')}<h2>${state==='denied'?'Запит відхилено':'Доступ відкликано'}</h2><p>${data.sold&&state==='revoked'?'Авто від’єднано. Наступний запит надійде з тестового номера нового власника.':'Історія закрита. Зв’яжіться з майстром-приймальником, щоб уточнити дані, або надішліть новий запит.'}</p>${btn('retry',data.sold?'Вхід нового власника':'Почати знову','primary full')}`
}
function staff(){
 const s=data.status;
 const intro=`<div class="eyebrow">Робоче місце приймальника</div>`;
 if(!['pending','approved'].includes(s))return `${intro}<h2>Запитів немає</h2><p>Тут з’явиться запит, коли клієнт підтвердить свій номер кодом із SMS.</p>${btn('client','Повернутися до клієнта','primary full')}`;
 const ok=s==='approved';
 return `${intro}<h2>${ok?'Доступ надано':'Новий запит'}</h2>
 <p class="success">${i('check')} Номер підтверджено · ${identity().number}</p>
 <div class="facts">${field('Клієнт',identity().name+' · Демо')}${field('Автомобіль',title+' · 2019')}${field('Картка авто','DEMO-530I-01')}</div>
 ${ok?`<p>Клієнту відкрито історію лише цього автомобіля.</p>${btn('client','Переглянути як клієнт','primary full')}${masterOps()}${btn('revoke','Відкликати доступ','danger full')}`:`<label class="verify"><input type="checkbox" id="verified"><span>Особу клієнта та право власності на це авто перевірено під час особистого контакту.</span></label>${btn('approve','Підтвердити доступ','primary full','disabled id="approve"')}${btn('deny','Відхилити запит','quiet full')}`}`
}
function login(){
return `<main class="wrap welcome"><section class="studio">
 <div class="headline"><div class="eyebrow line">APEX AUTOLAB</div><h1>Мій гараж<span>.</span></h1><p>Електронна сервісна книжка вашого авто</p></div>
 <div class="scene">${car}</div>
 </section><section class="gate"><div class="panel entry">${gate()}</div><div class="caption">Вигадані дані · Без надсилання SMS</div>${installHint()}</section></main>`}
const reading=()=>data.readings.at(-1)?.km??orders[0].km;
const plan=()=>schedule(orders,reading(),day());
const near=t=>t.status==='soon'||t.status==='due';
const status={ok:'За планом',soon:'Незабаром',due:'Час заміни',unknown:'Немає даних'};
function leftText(t){return t.left>0?'Ще '+km(t.left):t.left<0?'Перевищено на '+km(-t.left):'Час заміни'}
function daysText(t){
 let n=Math.abs(t.days),u=n%10===1&&n%100!==11?'день':[2,3,4].includes(n%10)&&![12,13,14].includes(n%100)?'дні':'днів';
 return t.days===0?'Сьогодні':(t.days<0?'Прострочено на ':'Через ')+n+' '+u;
}
const remaining=t=>t.clock?daysText(t):leftText(t);
function task(t,more=false){
return `<button class="task ${t.status}" data-act="task/${t.type}">
<span class="task-line">${i(t.icon,22)}<strong>${t.title}</strong><b>${remaining(t)}</b></span>
<span class="meter"><span style="width:${t.pct}%"></span></span>
<span class="task-line meta">${km(t.target)} або ${date(t.due)}</span>
${more?`<span class="task-line extra">${leftText(t)} · ${daysText(t).toLowerCase()}</span>`:''}</button>`
}
function row(o){
return `<button class="row" data-act="order/${o.id}">${glyph(o.icon)}<span class="stretch"><strong>${o.title}</strong><small>${date(o.date)} · ${km(o.km)}</small></span><span class="right"><b>${data.sold?'Запис':money(total(o))}</b><small>№ ${o.id}</small></span></button>`}
const heading=(name,action='')=>`<div class="between"><h2>${name}</h2>${action}</div>`;
const booking=`<a class="primary book" href="https://apexauto.roapp.page/booking/" target="_blank" rel="noopener noreferrer">${i('cal')}Запис у RO App · сайт сервісу</a>`;
function garage(){
 return `${live()}<div class="grid">
 <section class="panel vehicle"><div class="car-top"><div><h1>${title}</h1><p>${spec}</p></div>${btn('node/parts',i('tune',18)+'Меню авто','chips','aria-haspopup="dialog"')}</div>
 ${showroom()}
 <div class="odometer"><div><small>${i('gauge',17)} Поточний пробіг</small><strong>${number(reading())} <em>км</em></strong></div>${btn('mileage',i('edit',18)+'Внести пробіг','primary')}</div></section>
 <section class="panel block next">${heading('Найближче ТО',btn('go/service','Весь план','link'))}<div>${plan().slice(0,3).map(t=>task(t)).join('')}</div>${booking}</section>
 <section class="panel block last">${heading('Останні візити',btn('go/history','Уся історія','link'))}${orders.slice(0,2).map(row).join('')}</section>
 <section class="panel block shortcuts">${heading('Сервісна книжка')}${Object.entries(tabs).slice(1).map(([id,[txt,icon]])=>btn('book/'+id,glyph(icon)+'<strong>'+txt+'</strong><span class="tail">'+(id==='parts'?orders.flatMap(o=>o.parts).length:orders.length)+'</span>','row')).join('')}</section>
 </div>`
}
const tabs={orders:['Наряди','list'],parts:['Запчастини','box'],diag:['Діагностика','scan']};
function history(){
 return `<section class="narrow"><div class="eyebrow">${title}</div><h1>Історія сервісу</h1>
 ${live()}<div class="toolrow"><div class="switch">${Object.entries(tabs).map(([id,[label]])=>btn('book/'+id,label,tab===id?'chosen':'')).join('')}</div>
 <label class="search">${i('search',18)}<input id="query" type="search" aria-label="Пошук в історії" placeholder="Пошук в історії"></label></div>
 <div id="results" class="panel block">${results('')}</div></section>`
}
function results(query){
 const match=(...s)=>s.join(' ').toLowerCase().includes(query.toLowerCase().trim());
 return orders.map(o=>{
 let keys=[o.title,o.id,o.km,date(o.date),o.advisor,...o.jobs.flatMap(j=>[j.tech,j.name])];
 if(tab==='orders')return match(...keys,o.diag,o.advice,...o.parts.flatMap(p=>[p.name,p.ref]))?row(o):'';
 if(tab==='parts')return o.parts.filter(p=>match(p.name,p.ref,...keys)).map(p=>`<button class="row" data-act="order/${o.id}">${glyph('box')}<span class="stretch"><strong>${p.name}</strong><small>${p.ref} · ${date(o.date)}</small></span><span class="right"><b>${data.sold?'':money(p.price*p.qty)}</b><small>${p.qty} ${p.unit}</small></span></button>`).join('');
 return match(...keys,o.diag,o.advice)?`<button class="diagtile" data-act="order/${o.id}"><small>${date(o.date)} · ${km(o.km)} · № ${o.id}</small><strong>${o.title}</strong><span>${o.diag}</span><span class="link">Висновок та рекомендації</span></button>`:''
 }).join('')||'<p class="empty">Збігів немає. Спробуйте іншу назву або номер наряду.</p>';
}
function toggle(id,label,text){return `<label class="setting"><span><strong>${label}</strong><small>${text}</small></span><input class="toggle" type="checkbox" id="${id}" ${data[id]?'checked':''}></label>`}
function profile(){
 return `<section class="narrow"><div class="eyebrow">Мій профіль</div><h1>${identity().name}</h1>
 ${installHint()}
 <div class="panel block profile">${heading('Доступ до авто',glyph('shield','ok'))}${field('Телефон',identity().number)}${field('Автомобіль',title)}${field('Підтвердив','Данило С. · приймальник')}${data.sold?'<p class="foot">Доступні технічні записи без особистих документів попереднього власника.</p>':btn('sale','Авто продано · від’єднати','link')}</div>
 <div class="panel block profile">${heading('Сповіщення',btn('inbox','Переглянути','link'))}
 ${toggle('service','Сервісні нагадування','Коли до ТО залишається 2 000 км або 30 днів.')}
 ${toggle('promo','Пропозиції APEX','За вашою згодою, щонайбільше раз на календарний місяць.')}
 <p class="foot">У демо повідомлення є лише в цьому браузері. Жодних реальних розсилок.</p></div>
 <div class="panel block profile">${heading('Керування демо')}<p>Використано вигадані записи. Майстер-приймальник може відкликати доступ до авто.</p>
 ${showcase?'<a class="secondary quick-demo full" href="?">Перевірити вхід за номером</a>':''}
 <div class="toolrow">${btn('staff',i('shield')+'Роль приймальника','secondary')}${btn('reset','Скинути демо й вийти','danger')}</div></div></section>`
}
function service(){
 return `<section class="narrow"><div class="eyebrow">${title} · ${km(reading())}</div><h1>План обслуговування</h1>
 <p>Орієнтуйтеся на пробіг або дату, залежно від того, що настане раніше.</p>
 <div class="toolrow">${btn('mileage',i('edit',17)+'Оновити пробіг','primary')}<div class="switch">${btn('shift/0','Сьогодні',data.offset?'':'chosen')}${btn('shift/30','Демо +30 днів',data.offset?'chosen':'')}</div></div>
 <div class="panel block">${plan().map(t=>task(t,true)).join('')}</div>
 <p class="foot">Шкала показує використану частину інтервалу. Умовні інтервали демо показано для прикладу. Фактичний регламент узгодьте з майстром для вашого авто.</p>
 </section>`
}
function messages(){
 const alerts=data.service?plan().filter(near).map(t=>({id:t.type+t.status+t.due,act:'task/'+t.type,icon:t.icon,title:t.title,txt:remaining(t)+' · '+date(t.due)+' або '+km(t.target)})):[];
 if(data.promo&&data.sent===dateKey().slice(0,7))alerts.push({id:'promo'+data.sent,act:'promo',icon:'chat',title:'Пропозиція місяця · Демо',txt:'Сезонний огляд автомобіля від APEX Autolab.'});
 return alerts
}
function orderInfo(o){
 return `<div class="paper"><div class="eyebrow">APEX Autolab · Демо · ${title}</div><h3>${o.title}</h3><p>${date(o.date,true)} · ${km(o.km)} · ${o.done?'Закрито':steps[data.stage]}</p>${o.done?'':statusTrack()}${attachments(o)}
 ${field('Майстер-приймальник',o.advisor)}
 <h4>${o.done?"Виконані роботи":"Попередній кошторис робіт"}</h4>${o.jobs.map(j=>field(j.name+'<small>Виконавець · '+j.tech+'</small>',data.sold?"":money(j.price))).join('')}
 <h4>${o.done?"Встановлені запчастини й матеріали":"Заплановані запчастини"}</h4>${o.parts.map(p=>field(p.name+'<small>'+p.ref+' · '+p.qty+' '+p.unit+(data.sold?'':' × '+money(p.price))+'</small>',data.sold?'':money(p.price*p.qty))).join('')||'<p>Під час цього візиту деталей не змінювали.</p>'}
 ${data.sold?'<p class="foot">Технічний запис. Особистий наряд попереднього власника закритий для перегляду.</p>':`<div class="costs">${field('Роботи',money(o.jobs.reduce((n,j)=>n+j.price,0)))}${field('Запчастини й матеріали',money(o.parts.reduce((n,p)=>n+p.price*p.qty,0)))}</div><div class="sum">${field(o.done?'Разом':'Орієнтовно',money(total(o)))}</div>`}
 <h4>Діагностика</h4><p>${o.diag}</p><h4>Рекомендація майстра</h4><p>${o.advice}</p></div>
 ${data.sold?'':btn('print',i('print')+'Друк / PDF','secondary full')}`
}
function taskInfo(t){
 return `<div class="notice ${t.status}">${i(t.icon)}${status[t.status]} · ${remaining(t)}</div><p>${t.detail}. Демоінтервал — ${km(t.km)} або ${t.months} міс.</p>
 ${field('Наступна заміна',km(t.target))}${field('Гранична дата',date(t.due,true))}
 ${field('За пробігом',leftText(t))}${field('За часом',daysText(t))}
 <h4>Попередня заміна</h4>${row(t.order)}<p class="foot">Термін настає за першою з двох умов. Інтервали наведені для демонстрації.</p>${booking}<small class="caption">Відкриється реальний запис APEX у RO App</small>`
}
function popup(title,html){
 if(sheet.open) sheet.close();
 sheet.innerHTML=`<div class="modal-title"><h2 id="dialog-title">${title}</h2>${btn('close',i('x'),'round','aria-label="Закрити"')}</div><div class="body">${html}</div>`;
 sheet.showModal();sheet.scrollTop=0;
}
function record(){
 const last=data.readings.at(-1);
 popup('Поточний пробіг',`<p>Введіть показник одометра за сьогодні, ${date(dateKey(),true)}.</p>
 ${field('Наряд № '+orders[0].id,km(orders[0].km))}${last?field('Внесено '+date(last.date),km(last.km)):''}
 <form id="mileage"><label for="measure">Новий пробіг, км</label><input type="text" id="measure" name="measure" autofocus autocomplete="off" placeholder="Наприклад, ${number(reading()+500)}" inputmode="numeric" maxlength="12">
 <div id="err" role="alert" class="error"></div><button class="primary full">Зберегти пробіг</button></form>
 ${last?btn('undo','Скасувати останнє внесення','quiet full'):''}<p class="foot">Зміна вплине лише на план ТО в цьому демо. Пробіг у наряді залишиться без змін.</p>`)
}
function inbox(){
 const list=messages();
 data.seen=[...new Set([...data.seen,...list.map(m=>m.id)])];save();$('.round .dot')?.remove();
 popup('Сповіщення',list.map(m=>btn(m.act,glyph(m.icon)+'<span class="stretch"><strong>'+m.title+'</strong><small>'+m.txt+'</small></span>','row')).join('')||'<p>Нових сповіщень немає.</p>');
 $('.body').insertAdjacentHTML('beforeend',btn('go/profile','Налаштувати сповіщення','secondary full'));
}
function monthly(){
 const month=dateKey().slice(0,7);
 if(delivery(month,data.promo,data.sent)){data.sent=month;save();}
}
function render(){
 if(viewer){viewer.dispose();viewer=null}
 if(sheet.open)sheet.close();sheet.innerHTML='';
 const access=allowed();
 if(access&&!orders.length){
  app.innerHTML='<main class="wrap opening"><p>Відкриваємо гараж…</p></main>';
  if(!busy){busy=true;import('./examples.mjs').then(m=>{busy=false;if(allowed()){orders=m.examples(data.start);openOrder=m.current(data.start,data.stage===4);if(openOrder.done)orders.unshift(openOrder);render()}}).catch(()=>{busy=false;app.innerHTML='<p>Не вдалося завантажити приклад. Оновіть сторінку.</p>'})}
  return;
 }
 if(!access){orders=[];openOrder=null}
 if(access)monthly();
 document.body.className=access?'signed':'guest';
 document.title='APEX Drive · '+(access?pages[page][1]:role==='staff'?'Приймальник':'Вхід');
 app.innerHTML=header()+(access?`<main class="wrap dashboard">${data.offset?btn('shift/0',i('clock')+'Демо на '+date(day(),true)+' · Повернути сьогодні','sim'):''}${({garage,history,service,profile})[page]()}</main>`:login())+`<footer class="wrap"><img src="images/mark.webp" alt="APEX Autolab · Engineering at the Limit"><span>${access?'Демонстраційні дані':'APEX Drive · Демоверсія'}</span></footer>`;
 const room=$('.showroom');
 if(room)import('./studio.js?v=13').then(m=>{if(room.isConnected)viewer=m.mount(room,nodeInfo)});
}
function go(p){page=p;render();window.scrollTo(0,0)}
function move(event){
 const next=advance(data.status,event);if(next===data.status)return;
 data.status=next;
 if(next==='revoked')data={...init(),status:'revoked',sold:data.sold,stage:data.stage,start:data.start};
 save();render();window.scrollTo(0,0)
}
function code(){formCode=String(Math.floor(Math.random()*900000)+100000);tries=0;}
function click(act){
 let [k,arg]=act.split('/');
 if(k==='close')return sheet.close();
 if(k==='install')return installHelp();
 if(k==='staff'||k==='client'){role=k;return go('garage')}
 if(role==='staff'){
  if(k==='approve'&&$('#verified')?.checked&&data.status==='pending'){move('approve');toast('Доступ підтверджено')}
  if(k==='deny')move('deny');
  if(k==='stage'&&data.status==='approved'&&data.stage<4&&!data.sold){data.stage++;save();render();toast('Статус змінено · '+steps[data.stage])}
  if(k==='revoke')popup('Відкликати доступ?',`<p>Історія стане недоступною. Для повторного входу потрібне нове підтвердження.</p>${btn('confirmRevoke','Відкликати доступ','primary full')}${btn('close','Скасувати','quiet full')}`);
  if(k==='confirmRevoke')move('revoke');
  return
 }
 if(!allowed()){
  if(k==='request'){code();move('request');$('input[name=code]')?.focus()}
  if(k==='resend'){code();render();toast('Новий тестовий код готовий')}
  if(k==='fill'&&formCode){const input=$('input[name=code]');input.value=formCode;input.focus();$('#err').textContent=''}
  if(['cancel','back','retry'].includes(k))move(k);
  return
 }
 switch(k){
 case 'disc':{const b=sheet.querySelector('.brake-view');if(b){let bare=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(bare));b.querySelector('span').textContent=bare?'Повернути колесо':'Зняти колесо'}break}
 case 'node':nodeInfo(arg);break;
 case 'view':
  if(viewer?.ready){sheet.close();viewer.control(arg)}
  break;
 case 'door':
  if(viewer?.ready){sheet.close();viewer.toggle(arg)}
  break;
 case 'go':tab='orders';go(arg);break;
 case 'book':tab=arg;go('history');break;
 case 'print':window.print();break;
 case 'order':if(findOrder(arg))popup((data.sold?'Запис № ':'Наряд № ')+arg,orderInfo(findOrder(arg)));break;
 case 'sale':case 'sold': decide(k);break;
 case 'report':if(!data.sold&&findOrder(arg))report(findOrder(arg));break;
 case 'photo':if(!data.sold)popup('Фото автомобіля',`<div class="scene">${car}</div><p class="foot">Тестове зображення автомобіля. Створено для демо.</p>${backTo(openOrder.id)}`);break;
 case 'video':if(!data.sold)popup('Ендоскопія',`<video src="images/scope.mp4" controls playsinline muted preload="auto" autoplay loop></video><p class="foot">Циліндр 1 · Навчальна 3D-візуалізація. Реальних матеріалів клієнта немає.</p>${backTo(openOrder.id)}`);break;
 case 'task':popup(plan().find(t=>t.type===arg).title,taskInfo(plan().find(t=>t.type===arg)));break;
 case 'vehicle':popup('Дані автомобіля',`<div class="scene">${car}</div>${field('Модель',title)}${field('Кузов','G30')}${field('Рік випуску','2019')}${field('Двигун','2.0 л · бензин')}${field('Картка','DEMO-530I-01')}${field('Огляд','360° · демомодель')}${field('Пробіг',km(reading()))}${btn('go/history','Історія автомобіля','secondary full')}`);break;
 case 'mileage':record();break;
 case 'undo':data.readings.pop();save();render();toast('Попередній пробіг відновлено');break;
 case 'shift':data.offset=Number(arg);save();render();break;
 case 'inbox':inbox();break;
 case 'promo':popup('Пропозиція місяця','<h3>Сезонний огляд</h3><p>Плануєте подорож? Під час наступного візиту запитайте майстра про перевірку акумулятора, освітлення та шин.</p><small>Це приклад повідомлення. Реальної акції немає.</small>'+btn('go/profile','Керувати підпискою','secondary full'));break;
 case 'reset':popup('Скинути демо?',`<p>Введений пробіг і налаштування буде очищено. Вхід почнеться з перевірки номера.</p>${btn('confirmReset','Скинути й вийти','primary full')}${btn('close','Скасувати','quiet full')}`);break;
 case 'confirmReset':data=init();save();tab='orders';go('garage');break;
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)click(b.dataset.act);if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()}});
document.addEventListener('input',e=>{if(e.target.id==='query'&&allowed())$('#results').innerHTML=results(e.target.value)});
document.addEventListener('change',e=>{
 if(e.target.id==='verified')$('#approve').disabled=!e.target.checked;
 if(['promo','service'].includes(e.target.id)&&allowed()){
 data[e.target.id]=e.target.checked;save();render();toast(e.target.checked?'Сповіщення увімкнено':'Сповіщення вимкнено')
 }
});
document.addEventListener('submit',e=>{
 e.preventDefault();const f=new FormData(e.target);
 if(e.target.id==='otp'&&role==='client'&&data.status==='otp'){
  if(!formCode||formCode!==f.get('code')){
    if(++tries>=3){code();render();$('#err').textContent='Забагато спроб. Використайте новий демо-код.'}
    else $('#err').textContent='Код не збігається. Перевірте шість цифр.';
    return
  }
  formCode='';move('verified');
 }else if(e.target.id==='mileage'&&allowed()){
 const val=f.get('measure');const msg=validateReading(val,reading());
 if(msg){$('#err').textContent=msg;return}
 const n=Number(val.replace(/\s/g,''));data.readings.push({km:n,date:dateKey()});save();render();toast('Пробіг оновлено · '+km(n))
 }
});
window.addEventListener('storage',e=>{if(e.key===key){orders=[];openOrder=null;data=read();if(data.status==='otp'&&!formCode)code();render()}});
if(data.status==='otp')code();

function identity(){return data.sold?{name:'Олег Д.',tag:'ОД',number:'+380 00 000 00 02'}:{name:'Ірина М.',tag:'ІМ',number:'+380 00 000 00 01'}}
const steps=['Прийнято','Діагностика','У роботі','Готово до видачі','Закрито'];
function live(){
 if(data.stage===4||data.sold)return '';
 return `<button class="repair" data-act="order/D-1106">
 <span class="flame">${i('service',23)}</span>
 <span class="stretch"><small>Наряд № D-1106</small><strong>${openOrder.title}</strong></span>
 <span class="progress"><span>${steps.map((s,n)=>`<span class="${n<=data.stage?'on':''}"></span>`).join('')}</span><b>${steps[data.stage]}</b></span>
 <span class="repairdetails">Деталі наряду</span></button>`
}
function statusTrack(){
 return `<ol class="track">${steps.map((name,n)=>`<li class="${n===data.stage?'live':n<data.stage?'passed':''}"><span>${n<data.stage?i('check',13):''}</span>${name}</li>`).join('')}</ol>`
}
function attachments(o){
 if(data.sold)return '';
 const all=o.id==='D-1106';
 return `<div class="media"><h4>Матеріали діагностики</h4><div class="files">${btn('report/'+o.id,i('list')+'Звіт','secondary')}${all?btn('photo',i('car')+'Фото','secondary')+btn('video',i('scan')+'Відео','secondary'):''}</div></div>`
}
function backTo(id){return btn('order/'+id,'До наряду № '+id,'secondary full')}
function report(o){
 popup('Діагностичний звіт',`<div class="paper"><div class="eyebrow">APEX Autolab · Демо</div><h3>${o.title}</h3>
 ${field(title,'№ '+o.id)}${field(date(o.date),km(o.km))}${field('Підготував майстер',o.jobs[0].tech)}
 ${o.id==='D-1106'?'<h4>Комп’ютерна діагностика</h4>'+field('Блок керування двигуном','На зв’язку')+field('Активні помилки','0')+field('Напруга під час перевірки','13,9 В'):''}
 <h4>Результат огляду</h4><p>${o.diag}</p><h4>Рекомендації</h4><p>${o.advice}</p><small>Тестові дані. Звіт створений для демонстрації.</small></div>${btn('print',i('print')+'Друк / PDF','primary full')}${backTo(o.id)}`)
}
function masterOps(){
 if(data.sold)return '';
 return `<div class="ops"><small>Демо · Наряд D-1106</small>${field('Статус',steps[data.stage])}
 ${data.stage<4?btn('stage','Наступний етап · '+steps[data.stage+1],'secondary full'):''}</div>`
}
function findOrder(id){return orders.find(o=>o.id===id)||(id===openOrder?.id?openOrder:null)}
function decide(act){
 if(!['sale','sold'].includes(act)||data.sold)return;
 if(act==='sale'){
  popup('Зміна власника',`<p>Попередній власник втратить доступ одразу. Новому власнику після перевірки буде доступна лише технічна історія без чужих сум, документів і вкладень.</p>
  ${btn('sold','Від’єднати автомобіль','primary full')}
  ${btn('close','Скасувати','quiet full')}`)
 }else {
  data={...init(),status:'revoked',start:data.start,sold:true,stage:data.stage};
  role='client';save();go('garage')
 }
}


sheet.addEventListener('close',()=>{if(!sheet.open)sheet.innerHTML=''});
render();
function showroom(){
 return `<div class="showroom"><div class="stage" tabindex="0" role="group" aria-label="Огляд автомобіля">
 <div class="shadow"></div>${'<i aria-hidden="true" class="contact"></i>'.repeat(4)}<canvas hidden></canvas><div class="photoframe hero-frame"></div></div>
 <div class="views" role="group" aria-label="Ракурси автомобіля">
  <button data-mode="prev" title="Назад" aria-label="Назад" disabled>${i('prev',22)}</button>
  <div class="dial" aria-hidden="true"><i></i></div>
  <button data-mode="next" title="Вперед" aria-label="Вперед" disabled>${i('next',22)}</button>
 </div>
 <div class="model-hint" role="status">Завантажуємо модель…</div></div>`
}

function nodeInfo(id){
 if(!allowed())return;
 if(id==='parts'){
  const doors=[['leftFront','Передні ліві'],['rightFront','Передні праві'],['leftRear','Задні ліві'],['rightRear','Задні праві']];
  const info=btn('vehicle',i('list',18)+'Дані авто','secondary full');
  const controls=viewer?.ready?`<div class="view-zoom">
   ${btn('view/minus','−','round','aria-label="Зменшити"'+(viewer.zoom<=1?' disabled':''))}
   ${btn('view/reset',Number(viewer.zoom.toFixed(1)).toLocaleString('uk-UA')+'× · Скинути вигляд','quiet')}
   ${btn('view/plus','+','round','aria-label="Збільшити"'+(viewer.zoom>=4?' disabled':''))}
  </div>
  <div class="view-grid">
   ${[['hood','Капот','hood'],['doors','Двері','door'],['trunk','Багажник','boot'],['spin','360°','orbit']].map(([key,name,icon])=>btn('view/'+key,i(icon,22)+name,'view-toggle','aria-pressed="'+viewer.isOpen(key)+'"')).join('')}
  </div>
  ${viewer.hasOpen?btn('view/close','Закрити все','secondary full'):''}
  ${info}
  <div class="eyebrow">Двері</div><div class="door-grid">${doors.map(([key,name])=>{
   const open=viewer.isOpen(key);
   return btn('door/'+key,name+'<small>'+(open?'Зачинити':'Відчинити')+'</small>','door-toggle',`aria-pressed="${open}"`)
  }).join('')}</div>`:info;
  return popup('Меню авто',controls+'<div class="eyebrow">Вузли й обслуговування</div>'+[['front','Передні гальма'],['rear','Задні гальма'],['lights','Передні фари'],['engine','Двигун'],['gear','АКПП'],['cabin','Фільтр салону'],['inside','Салон'],['luggage','Багажне відділення']].map(([key,label])=>btn('node/'+key,label,'secondary full')).join(''));
 }
 if(id==='inside'||id==='luggage'){
  const boot=id==='luggage',name=boot?'Багажник':'Салон';
  return popup(name,`<div class="inside-frame closeup ${boot?'boot':''}" role="img" aria-label="${name} автомобіля"></div>
  <small class="illustration">Демоілюстрація · ${title}</small>
  ${boot?'':btn('node/cabin','Фільтр салону','secondary full')+btn('node/gear','АКПП','secondary full')}
  ${btn('close','Повернутися до авто','quiet full')}`)
 }
 if(id==='lights'){
  const o=findOrder('D-0940');
  return popup('Передні фари',`<div class="lamps" role="img" aria-label="Світлодіодна фара"></div>
  <h4>Ліва фара</h4>${field('Що замінили','Модуль LED')}${field('Код у демо',o.parts[0].ref)}${field('Дата заміни',date(o.date))}${field('На пробігу',km(o.km))}
  <h4>Права фара</h4><p>Записів про заміну немає.</p>
  <p class="foot">Окремої заміни ламп у нарядах не зафіксовано.</p>${row(o)}`);
 }
 if(id==='brakes')return popup('Гальмівна система',btn('node/front',i('disc')+'Передні колеса','secondary full')+btn('node/rear',i('disc')+'Задні колеса','secondary full')+task(plan().find(t=>t.type==='brake')));
 if(id==='front'||id==='rear'){
 const front=id==='front',replacement=orders.find(o=>o.id==='D-0887'),inspection=orders.find(o=>o.id==='D-1085');
 popup((front?'Передні':'Задні')+' гальма',`<div class="eyebrow">${title} · Обидва колеса осі</div>
 <button class="brake-view" type="button" data-act="disc" aria-pressed="false"><img src="images/brakes.webp" alt="Колесо з гальмівним диском та супортом"><img src="images/rotor.webp" alt="Відкритий диск і синій супорт"><span>Зняти колесо</span></button>
 <small class="illustration">Демоілюстрація · натисніть, щоб змінити вигляд</small>
 <h4>Гальмівні колодки</h4>${field('Залишок на огляді',front?'7 мм':'5 мм')}
 ${field('Перевірка',date(inspection.date))}
 ${front?field('Остання заміна',date(replacement.date))+field('Після заміни',km(reading()-replacement.km))+row(replacement):field('Остання заміна','Запису немає')}
 <p class="foot">Строк заміни визначає майстер за фактичним зносом. Дати заміни дисків в історії немає.</p>
 <h4>Остання перевірка</h4>${row(inspection)}
 <h4>Спільно для обох осей</h4>${task(plan().find(t=>t.type==='brake'))}`)
 } else if(id==='engine'){
 popup('Двигун',`<div class="motor closeup" role="img" aria-label="Демоілюстрація двигуна"></div><div class="eyebrow">${title} · 2.0 бензин</div>${plan().filter(t=>['oil','air'].includes(t.type)).map(t=>task(t,true)).join('')}<h4>Діагностика та роботи</h4>${live()}${orders.filter(o=>['D-1052','D-0994','D-1106'].includes(o.id)).map(row).join('')}`)
 } else if(id==='gear'){
 popup('АКПП',`<div class="eyebrow">${title} · Коробка передач</div><h3 style="margin:20px 0 12px">Заміна оливи в АКПП</h3><p>У збережених нарядах немає запису про заміну оливи в коробці. Без дати й пробігу розрахувати залишок неможливо.</p><p>Якщо роботу виконували в іншому сервісі, покажіть документ майстру-приймальнику.</p>${btn('go/history','Переглянути історію','secondary full')}`)
 }else if(id==='cabin'){
 popup('Салон',`${task(plan().find(t=>t.type==='cabin'),true)}<h4>Попередня заміна</h4>${row(plan().find(t=>t.type==='cabin').order)}`)
 }
}

