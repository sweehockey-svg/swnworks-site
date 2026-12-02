const $=s=>document.querySelector(s);
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const days=['Måndag','Tisdag','Onsdag','Torsdag','Fredag'];
const money=n=>new Intl.NumberFormat('sv-SE').format(n)+' kr';
const catalog=new Map(menuGroups.flatMap((g,rank)=>g.items.map(d=>[d.id,{...d,rank}])));
lunchMenus.forEach(items=>items.forEach(d=>catalog.set(d.id,{...d,rank:0,lunch:true})));
const card=(d,lunchDay=null,allowed=true)=>`<article class="dish"><div class="dish-top"><h4 class="dish-title"><span>${d.no?d.no+'. ':''}${escapeHTML(d.name)}${d.vegetarian?' <abbr class="veg" title="Vegetarisk" aria-label="Vegetarisk">V</abbr>':''}</span>${allowed?`<button class="add" data-add="${d.id}" ${lunchDay===null?'':`data-lunch-day="${lunchDay}"`} title="Lägg till i listan" aria-label="Lägg till ${escapeHTML(d.name)} i listan">+</button>`:''}</h4><span class="dish-price">${money(d.price)}</span></div><p>${escapeHTML(d.description||'')}</p></article>`;
const normal=s=>s.toLocaleLowerCase('sv').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
function renderMenu(){const cat=$('#category').value,q=normal($('#search').value);let count=0;
 $('#dishes').innerHTML=menuGroups.filter(g=>!cat||cat==='vegetarian'||g.title===cat).map(g=>{const dishes=g.items.filter(d=>(cat!=='vegetarian'||d.vegetarian)&&normal([d.name,d.description,g.title].join(' ')).includes(q));count+=dishes.length;return dishes.length?`<section class="menu-group"><h3 class="group-title">${escapeHTML(g.title)}</h3>${g.note?`<p class="fine">${escapeHTML(g.note)}</p>`:''}<div class="dish-grid">${dishes.map(d=>card(d)).join('')}</div></section>`:'';}).join('')||'<p>Ingen rätt matchar din sökning. Prova ett annat sökord eller välj Visa alla rätter.</p>';
 $('#menu-count').textContent=count+(count===1?' rätt':' rätter');$('#reset').hidden=!cat&&!q;
}
function scrollMenu(){const target=$('#dishes');const height=$('.menu-controls').getBoundingClientRect().height;window.scrollTo({top:Math.max(0,window.scrollY+target.getBoundingClientRect().top-height-18),behavior:'instant'});}
$('#category').addEventListener('change',()=>{renderMenu();requestAnimationFrame(scrollMenu);});$('#search').addEventListener('input',renderMenu);
$('#reset').addEventListener('click',()=>{$('#category').value='';$('#search').value='';renderMenu();$('#category').focus({preventScroll:true});requestAnimationFrame(scrollMenu);});renderMenu();
function getLunchState(now=new Date(),mode='auto'){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Stockholm',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
 let day=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(parts.weekday),minutes=Number(parts.hour)*60+Number(parts.minute);
 if(mode==='before'){day=2;minutes=600;}if(mode==='during'){day=2;minutes=720;}if(mode==='after'){day=2;minutes=900;}if(mode==='weekend'){day=5;minutes=780;}
 if(day<5&&minutes<840)return{day,collapsed:false,allowed:minutes>=660,status:minutes<660?'Lunch serveras idag 11.00–14.00.':'Lunch serveras nu, fram till 14.00.'};
 const next=day<4?day+1:0;return{day:next,collapsed:true,allowed:false,status:'Nästa lunch: '+days[next].toLocaleLowerCase('sv')+' 11.00–14.00.',label:day<4?'Visa morgondagens lunch':'Visa måndagens lunch'};
}
let selectedDay=null,lunchOpen=false,lunchKey='',manualDay=false;
$('.day-tabs').innerHTML=days.map((day,i)=>`<button type="button" data-day="${i}" aria-label="${day}" aria-pressed="false"><span class="day-full">${day}</span><span class="day-short" aria-hidden="true">${day.slice(0,3)}</span></button>`).join('');
function renderLunch(){const state=getLunchState(new Date(),$('#lunch-mode').value),key=state.day+'|'+state.collapsed+'|'+$('#lunch-mode').value;
 if(key!==lunchKey){lunchOpen=!state.collapsed;lunchKey=key;if(!manualDay)selectedDay=state.day;}if(selectedDay===null)selectedDay=state.day;
 const compact=state.collapsed&&!lunchOpen;$('.lunch-intro').hidden=compact;$('#lunch').dataset.compact=String(compact);$('#lunch-status').textContent=state.status;
 $('#lunch-toggle').hidden=!state.collapsed;$('#lunch-toggle').textContent=lunchOpen?'Dölj lunchmenyn':state.label;$('#lunch-toggle').setAttribute('aria-expanded',String(lunchOpen));$('#lunch-details').hidden=!lunchOpen;
 document.querySelectorAll('[data-day]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.day)===selectedDay)));
 $('#lunch-day').textContent=days[selectedDay];$('#lunch-dishes').innerHTML=lunchMenus[selectedDay].map(d=>card(d,selectedDay,state.allowed&&selectedDay===state.day)).join('');
}
$('.day-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-day]');if(!b)return;selectedDay=Number(b.dataset.day);manualDay=true;renderLunch();});
$('#lunch-toggle').addEventListener('click',()=>{lunchOpen=!lunchOpen;renderLunch();});$('#lunch-mode').addEventListener('change',()=>{manualDay=false;selectedDay=null;lunchKey='';renderLunch();});renderLunch();setInterval(renderLunch,30000);document.addEventListener('visibilitychange',renderLunch);
const storageKey='swnworks-svanen-demo-list-v1';let selections=[];
try{const saved=JSON.parse(localStorage.getItem(storageKey)||'[]');if(Array.isArray(saved)){const seen=new Set();selections=saved.filter(d=>d&&catalog.has(d.id)&&Number.isInteger(d.qty)&&d.qty>0&&d.qty<=99&&!seen.has(d.id)&&seen.add(d.id));}}catch{}
function saveList(){try{localStorage.setItem(storageKey,JSON.stringify(selections));}catch{}renderList();}
function renderList(){selections.sort((a,b)=>catalog.get(a.id).rank-catalog.get(b.id).rank||(catalog.get(a.id).no||100)-(catalog.get(b.id).no||100));const count=selections.reduce((n,d)=>n+d.qty,0);
 $('#list-trigger').hidden=!count;$('#list-trigger').textContent='Din lista ('+count+')';
 $('#order-items').innerHTML=selections.length?selections.map(i=>{const d=catalog.get(i.id);return `<div class="order-row"><div class="order-name">${i.qty} st ${d.no?'nummer '+d.no+'. ':''}${escapeHTML(d.name)}${d.vegetarian?' <abbr class="veg" title="Vegetarisk" aria-label="Vegetarisk">V</abbr>':''}${d.lunch?' <span class="fine">(lunch)</span>':''}</div><div class="row-tools"><span class="unit-price">${money(d.price)}/st</span><button class="qty" data-adjust="${d.id}" data-delta="-1" aria-label="Minska antal ${escapeHTML(d.name)}">−</button><button class="qty" data-adjust="${d.id}" data-delta="1" ${i.qty>=99?'disabled':''} aria-label="Öka antal ${escapeHTML(d.name)}">+</button><button class="remove" data-remove="${d.id}" aria-label="Ta bort ${escapeHTML(d.name)}">Ta bort</button></div></div>`;}).join(''):'<p>Din lista är tom. Välj rätter med plusknappen i menyn.</p>';
 $('#total').textContent=selections.length?'Summa enligt exempelmenyn: '+money(selections.reduce((n,i)=>n+catalog.get(i.id).price*i.qty,0)):'';$('#clear-list').hidden=!selections.length;
}
const dialog=$('#order-dialog');function openList(){renderList();$('#call-status').textContent='';dialog.showModal();}
document.addEventListener('click',e=>{const b=e.target.closest('[data-add]');if(b){const d=catalog.get(b.dataset.add);if(!d)return;if(b.dataset.lunchDay!==undefined){const state=getLunchState(new Date(),$('#lunch-mode').value);if(!state.allowed||state.day!==Number(b.dataset.lunchDay)){renderLunch();return;}}
 const item=selections.find(i=>i.id===d.id);if(item){if(item.qty>=99){$('#live').textContent='Maximalt 99 av samma rätt.';return;}item.qty++;}else selections.push({id:d.id,qty:1});saveList();$('#live').textContent=d.name+' tillagd i din lista.';
 }if(e.target.closest('[data-call]'))openList();});
$('#list-trigger').addEventListener('click',openList);$('[data-close]').addEventListener('click',()=>dialog.close());
$('#order-items').addEventListener('click',e=>{const b=e.target.closest('[data-adjust],[data-remove]');if(!b)return;const id=b.dataset.adjust||b.dataset.remove;const item=selections.find(i=>i.id===id);if(!item)return;if(b.dataset.remove)selections=selections.filter(i=>i.id!==id);else{item.qty=Math.min(99,item.qty+Number(b.dataset.delta));if(item.qty<=0)selections=selections.filter(i=>i.id!==id);}saveList();const next=document.querySelector('[data-adjust="'+id+'"]')||$('[data-close]');next.focus();});
$('#clear-list').addEventListener('click',()=>{selections=[];saveList();$('[data-close]').focus();});$('#demo-call').addEventListener('click',()=>{$('#call-status').textContent='Det här är en demo. Inget samtal startas. Din lista finns kvar när du stänger den.';});renderList();
$('#contact-form').addEventListener('submit',e=>{e.preventDefault();$('#form-status').textContent='Så fungerar formuläret! Detta är en demo – inget har skickats eller sparats.';e.target.reset();});
