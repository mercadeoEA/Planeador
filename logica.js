{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),z=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate()),dia=s=>{const[a,m,d]=s.split('-').map(Number);return new Date(a,m-1,d)};
const mas=(s,n)=>{const d=dia(s);d.setDate(d.getDate()+n);return iso(d)},HOY=()=>iso(new Date()),ahora=()=>new Date().toISOString();
const may=s=>s[0].toUpperCase()+s.slice(1),fmt=(s,o)=>dia(s).toLocaleDateString('es-CO',o);
const h12=h=>{const[a,m]=h.split(':').map(Number);return(a%12||12)+':'+z(m)+(a<12?' a. m.':' p. m.')};
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const cuando=f=>f===HOY()?'hoy':f===mas(HOY(),1)?'mañana':f===mas(HOY(),-1)?'ayer':fmt(f,{weekday:'short',day:'numeric',month:'short'});
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const SIN='Sin área',COL=['#08979d','#8474a1','#ffc84a','#6ec6ca','#ccabd8','#4f8a5b'];
const POR='Por hacer',FIN='Realizada',PAL=['#08979d','#ccabd8','#8474a1','#6ec6ca','#ffc84a'];
const URG=['Sin clasificar','Prioritario','Programar','Delegar','No importante'],URGC=['','#ffc84a','#08979d','#8474a1','#8d9ba0'],PESO=[3,1,2,4,5];
const REP={dia:'cada día',hab:'lunes a viernes',sem:'cada semana',mes:'cada mes'};
let db,T=[],tt,tick,foco=null,editId=null,subs=[],tocado={},auto=true,todo=false,proyEd=null,pintado='';

/* ---------- Proyectos ---------- */
const proys=()=>{const g=ls.get('planeador-proyectos')||['Niños','Mamá','Estela de Amor','Personal','Daniel','Casa'];return[...new Set([...g,...T.filter(t=>!t.hecha).map(t=>t.area).filter(a=>a&&a!==SIN)])]};
const color=p=>COL[Math.max(0,proys().indexOf(p))%COL.length];

const estados=()=>{const g=ls.get('planeador-estados')||[{n:'En proceso'},{n:'Por definir con Daniel',p:1},{n:'Esperando respuesta',p:1},{n:'Aplazada por flujo de caja',p:1}];return[...g,...[...new Set(T.filter(t=>!t.hecha&&t.estado&&!g.some(e=>e.n===t.estado)).map(t=>t.estado))].map(n=>({n}))]};
const pausada=t=>!!t.estado&&!!estados().find(e=>e.n===t.estado)?.p,colE=n=>PAL[Math.max(0,estados().findIndex(e=>e.n===n))%PAL.length];
const sello=(x,c)=>`<i class="es" style="--c:${c}">${esc(x)}</i>`,sellos=(t,sf)=>(t.area&&t.area!==SIN&&!sf?sello(t.area,color(t.area)):'')+(t.hecha?'':(+t.pri?sello(URG[t.pri]+(+t.pri===3&&t.quien?': '+t.quien:''),URGC[t.pri]):'')+(t.estado?sello(t.estado,colE(t.estado)):''));

/* ---------- Entender lo que se escribe ---------- */
const DIAS=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'],MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const prox=(n,hoyVale)=>{const d=(n-dia(HOY()).getDay()+7)%7;return mas(HOY(),d||(hoyVale?0:7))};
function entender(s){
  let r=s;const o={};
  const saca=(re,f)=>{const m=r.match(new RegExp('(?<![\\p{L}\\d])(?:'+re+')(?![\\p{L}\\d])','iu'));if(!m||f(m)===false)return false;r=r.slice(0,m.index)+' '+r.slice(m.index+m[0].length);return true};
  const D='(domingo|lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado)s?';
  saca('#([\\p{L}\\d_-]+)',m=>{const x=norm(m[1].replace(/_/g,''));o.area=proys().find(p=>norm(p).replace(/\s/g,'').startsWith(x))||may(m[1].replace(/_/g,' '))});
  saca('@([\\p{L}\\d_-]+)',m=>{const x=norm(m[1].replace(/_/g,' ')),e=[...estados().map(y=>y.n)].find(n=>norm(n).includes(x));if(!e)return false;o.estado=e});
  saca('p([1-4])',m=>{o.pri=+m[1]});
  saca('(?:por )?(\\d{1,3}) ?min(?:utos?)?',m=>{o.min=Math.min(240,+m[1])});
  saca('de lunes a viernes|(?:cada|todos los) d[ií]as? h[áa]bil(?:es)?',()=>{o.rep='hab'})
  ||saca('(?:cada|todos los) '+D,m=>{o.rep='sem';o.fecha=prox(DIAS.indexOf(norm(m[1])),true)})
  ||saca('cada d[ií]a|todos los d[ií]as|diario',()=>{o.rep='dia'})||saca('cada semana|todas las semanas',()=>{o.rep='sem'})||saca('cada mes|todos los meses',()=>{o.rep='mes'});
  const hora=m=>{let h=+m[1],i=+(m[2]||0);const p=norm(m[3]||'').replace(/[^a-z]/g,'');if(h>23||i>59)return false;
    if(/^p|tarde|noche|mediodia/.test(p)){if(h<12)h+=12}else if(/^am$|manana/.test(p)){if(h===12)h=0}else if(m[3]===undefined&&h>=1&&h<=6&&m[0].match(/a las?/i))h+=12;
    o.hora=z(h)+':'+z(i)};
  const AP='(a\\.? ?m\\.?|p\\.? ?m\\.?|de la ma[ñn]ana|de la tarde|de la noche|del mediod[ií]a)';
  saca('a las? (\\d{1,2})(?::(\\d{2}))?(?: ?'+AP+')?',hora)||saca('(\\d{1,2})(?::(\\d{2}))? ?'+AP,hora)||saca('(\\d{1,2}):(\\d{2})',hora);
  const f=(d,m)=>{const a=new Date().getFullYear();for(const y of[a,a+1]){const x=new Date(y,m,d);if(x.getMonth()!==m||x.getDate()!==d)return false;if(iso(x)>=HOY()){o.fecha=iso(x);return}}return false};
  if(!o.fecha)saca('pasado ma[ñn]ana',()=>{o.fecha=mas(HOY(),2)})||saca('hoy',()=>{o.fecha=HOY()})||saca('(?<!la )ma[ñn]ana',()=>{o.fecha=mas(HOY(),1)})
  ||saca('en (\\d{1,3}) d[ií]as?',m=>{o.fecha=mas(HOY(),+m[1])})||saca('(?:el )?(\\d{1,2}) de ('+MESES.join('|')+')',m=>f(+m[1],MESES.indexOf(norm(m[2]))))
  ||saca('(?:el )?(\\d{1,2})/(\\d{1,2})',m=>f(+m[1],m[2]-1))||saca('(?:el |este |el pr[óo]ximo |pr[óo]ximo )?'+D,m=>{o.fecha=prox(DIAS.indexOf(norm(m[1])))});
  if(!o.fecha&&(o.hora||o.rep)){const n=new Date();o.fecha=o.hora&&o.hora<=z(n.getHours())+':'+z(n.getMinutes())?mas(HOY(),1):HOY()}
  if(o.rep==='hab')while([0,6].includes(dia(o.fecha).getDay()))o.fecha=mas(o.fecha,1);
  o.t=r.replace(/\s+/g,' ').replace(/\s+([,.;:])/g,'$1').trim().replace(/[\s,;:]+$/,'')||s.trim();
  return o;
}
function siguiente(t){
  let f=t.fecha||HOY();const base=dia(f).getDate(),d0=t.diaMes||base;
  do{if(t.rep==='mes'){const x=dia(f),y=x.getFullYear(),m=x.getMonth()+1;f=iso(new Date(y,m,Math.min(d0,new Date(y,m+1,0).getDate())))}
    else{f=mas(f,t.rep==='sem'?7:1);if(t.rep==='hab')while([0,6].includes(dia(f).getDay()))f=mas(f,1)}}while(f<=HOY());
  return{fecha:f,diaMes:t.rep==='mes'?d0:0};
}
const enlaceCal=t=>{
  const f=t.fecha||HOY(),c=d=>iso(d).replaceAll('-',''),d=dia(f);let x;
  if(t.hora){const[a,m]=t.hora.split(':').map(Number);d.setHours(a,m);const e=new Date(+d+(t.min||30)*6e4),k=y=>c(y)+'T'+z(y.getHours())+z(y.getMinutes())+'00';x=k(d)+'/'+k(e)}else x=c(d)+'/'+c(dia(mas(f,1)));
  const p=new URLSearchParams({action:'TEMPLATE',text:t.t||'Tarea',dates:x}),n=[t.paso&&'Primer paso: '+t.paso,t.nota].filter(Boolean).join('\n').slice(0,800);if(n)p.set('details',n);
  const tz=Intl.DateTimeFormat().resolvedOptions().timeZone;if(tz)p.set('ctz',tz);
  const R={dia:'DAILY',sem:'WEEKLY',mes:'MONTHLY',hab:'WEEKLY;BYDAY=MO,TU,WE,TH,FR'}[t.rep];if(R)p.set('recur','RRULE:FREQ='+R);
  return'https://calendar.google.com/calendar/render?'+p};

/* ---------- Guardar ---------- */
const toast=(m,undo)=>{clearTimeout(tt);$('tm').textContent=m;$('tu').hidden=!undo;$('tu').onclick=()=>{$('toast').hidden=true;undo()};$('toast').hidden=false;tt=setTimeout(()=>$('toast').hidden=true,6000)};
const guardar=async f=>{try{await f();return true}catch{toast('No se pudo guardar. Revisa el espacio del celular.');return false}};
const ref=id=>db.doc('tareas/'+id),upd=(id,o)=>guardar(()=>ref(id).update(o)),una=id=>T.find(t=>t.id===id),cuerpo=({id,...r})=>r;
async function terminar(id){
  const t=una(id);if(!t||t.hecha)return;let sig='';
  if(t.rep&&t.rep!=='no'){const r=db.collection('tareas').doc();sig=r.id;if(!await guardar(()=>r.set({...cuerpo(t),...siguiente(t),subs:(t.subs||[]).map(s=>({...s,ok:false})),hecha:'',sig:'',top:0,estado:'',creada:ahora()})))return}
  if(await upd(id,{hecha:ahora(),sig}))toast(sig?'Listo. Vuelve '+cuando(una(sig).fecha):'Listo, una menos',()=>reabrir(id));
}
async function reabrir(id){const s=una(id)?.sig;if(await upd(id,{hecha:'',sig:''})&&s&&una(s)&&!una(s).hecha)guardar(()=>ref(s).delete())}

/* ---------- Pantallas ---------- */
const pesa=t=>(t.top&&iso(new Date(t.top))===HOY()?-1:0)*10+PESO[+t.pri||0];
const orden=(a,b)=>(a.hora||'99').localeCompare(b.hora||'99')||pesa(a)-pesa(b)||(b.top||0)-(a.top||0)||(a.ord??0)-(b.ord??0);
const fila=(t,o={})=>{const s=t.subs||[],m=[t.fecha&&!o.sinDia&&cuando(t.fecha),t.hora&&h12(t.hora),s.length&&`${s.filter(x=>x.ok).length} de ${s.length}`,REP[t.rep]].filter(Boolean).map(esc).join(' · ');
  return`<div class="t ${t.hecha?'ok':''}"><button class="ck x${+t.pri||0}" data-a="${t.hecha?'des':'ok'}" data-id="${esc(t.id)}" aria-label="${t.hecha?'Reabrir':'Terminar'}: ${esc(t.t)}"><span><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></span></button><button class="tx" data-a="ed" data-id="${esc(t.id)}">${esc(t.t)}${m?`<small>${m}</small>`:''}<span class="ss">${sellos(t,o.sinP)}</span></button></div>`};
const filas=(x,o)=>x.map(t=>fila(t,o)).join(''),vac=(h,p)=>`<div class="vac"><h2>${h}</h2><p>${p}</p></div>`;
const ruta=()=>{const[v,p]=(location.hash.slice(1)||'hoy').split('/');let n='';try{n=decodeURIComponent(p||'')}catch{}return['hoy','proximos','bandeja','proyectos','proyecto','estado','urgencia','buscar','hechas'].includes(v)?[v,n]:['hoy','']};
function pintar(){
  const h=HOY(),[v,p]=ruta(),act=document.activeElement,k=act?.dataset?.a&&[act.dataset.a,act.dataset.id];pintado=h;
  const ab=T.filter(t=>!t.hecha).sort(orden),deHoy=ab.filter(t=>t.fecha===h),atr=ab.filter(t=>t.fecha&&t.fecha<h).sort((a,b)=>a.fecha.localeCompare(b.fecha)),ban=ab.filter(t=>!t.fecha&&(!t.area||t.area===SIN)).sort((a,b)=>pesa(a)-pesa(b)||(b.creada||'').localeCompare(a.creada||''));
  const hechas=T.filter(t=>t.hecha).sort((a,b)=>b.hecha.localeCompare(a.hecha)),hh=hechas.filter(t=>iso(new Date(t.hecha))===h);
  $('nh').textContent=deHoy.length+atr.length||'';$('nb').textContent=ban.length||'';
  document.querySelectorAll('#nav a').forEach(a=>a.hash==='#'+(['proyecto','estado','urgencia','hechas'].includes(v)?'proyectos':v)?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('atras').hidden=!['proyecto','estado','urgencia','buscar','hechas'].includes(v);$('lupa').hidden=v==='buscar';$('bus').hidden=v!=='buscar';$('aj').hidden=v!=='proyectos';
  const S={hoy:['Hoy',may(fmt(h,{weekday:'long',day:'numeric',month:'long'}))],proximos:['Próximos','Lo que viene, día por día'],bandeja:['Bandeja','Lo que falta por organizar'],proyectos:['Listas',''],proyecto:[p,'Frente'],estado:[p,'Estado'],urgencia:[URG[+p]||'','Urgencia'],buscar:['Buscar',''],hechas:['Realizadas','Las últimas 100']}[v];
  $('ti').textContent=S[0];$('su').textContent=S[1];$('su').hidden=!S[1];let H='';
  if(v==='hoy'){
    const e=ls.get('energia'),en=e?.d===h?e.v:'',con=deHoy.filter(t=>t.hora),s=deHoy.filter(t=>!t.hora&&!pausada(t)),pz=deHoy.filter(t=>!t.hora&&pausada(t)),u=s[0],n=en==='baja'?1:3,vis=s.slice(1,n),res=s.slice(n);
    H=`<div class="row seg" role="group" aria-label="Mi energía hoy"><span class="soft">Energía</span>${[['baja','Baja'],['normal','Normal'],['alta','Muy alta']].map(x=>`<button data-e="${x[0]}" aria-pressed="${en===x[0]}">${x[1]}</button>`).join('')}</div>`;
    if(en==='baja'||en==='alta')H+=`<p class="soft" style="margin-top:8px">${en==='baja'?'Hoy basta con una. Lo demás puede esperar.':'Usa el impulso para cerrar lo de hoy. Las ideas nuevas anótalas y decídelas mañana.'}</p>`;
    if(u)H+=`<div class="uno"><b>Empieza por aquí</b><h2>${esc(u.t)}</h2>${sellos(u)}${u.paso?`<p><b>Primer paso:</b> ${esc(u.paso)}</p>`:''}<div class="row"><button class="pri" data-a="foco" data-id="${esc(u.id)}">Enfocarme</button><button data-a="ok" data-id="${esc(u.id)}">Ya lo hice</button><button data-a="man" data-id="${esc(u.id)}">Mañana</button><button data-a="ed" data-id="${esc(u.id)}">Editar</button></div></div>`;
    if(con.length)H+='<h3>Con hora</h3>'+filas(con,{sinDia:1});
    if(vis.length)H+='<h3>Después</h3>'+filas(vis,{sinDia:1});
    if(res.length)H+=`<details id="resto" ${todo?'open':''}><summary>Si te queda energía (${res.length})</summary>${filas(res,{sinDia:1})}</details>`;
    if(pz.length)H+='<h3>En pausa</h3>'+filas(pz,{sinDia:1});
    if(atr.length)H+=`<h3>De otros días<button class="txt" data-a="traer">Pasar a hoy</button></h3>`+filas(atr);
    if(!deHoy.length&&!atr.length)H+=vac(hh.length?'Terminaste lo de hoy':'Tu día está libre',hh.length?'Puedes parar aquí.':ban.length?'Abre la Bandeja y ponle “Hoy” a lo más importante.':'Toca el botón + y anota lo primero que tengas en la cabeza.');
    if(hh.length)H+=`<details><summary>Hechas hoy (${hh.length})</summary>${filas(hh,{sinDia:1})}</details>`;
  }
  if(v==='proximos'){
    for(let i=0;i<14;i++){const d=mas(h,i),x=ab.filter(t=>t.fecha===d);H+=`<h3><span>${i<2?['Hoy','Mañana'][i]+', ':''}${i<2?fmt(d,{weekday:'long',day:'numeric'}):may(fmt(d,{weekday:'long',day:'numeric',month:'short'}))}</span><button class="txt" data-a="add" data-f="${d}" aria-label="Agregar para ${esc(fmt(d,{weekday:'long',day:'numeric'}))}">Agregar</button></h3>${filas(x,{sinDia:1})}`}
    const l=ab.filter(t=>t.fecha>mas(h,13)).sort((a,b)=>a.fecha.localeCompare(b.fecha));if(l.length)H+='<h3>Más adelante</h3>'+filas(l);
  }
  if(v==='bandeja')H=ban.length?filas(ban):vac('Bandeja vacía','Lo que anotes sin día ni frente llega aquí para que lo organices después.');
  const lin=(a,x,c,n,tx)=>`<button class="py" data-a="${a}" data-p="${esc(x)}"><span class="dot" style="background:${c}"></span><b>${esc(tx||x)}</b><span class="soft">${n||''}</span></button>`;
  if(v==='proyectos')H='<h3>Frentes<button class="txt" data-a="npy">Nuevo</button></h3>'+proys().map(x=>lin('py',x,color(x),ab.filter(t=>t.area===x).length)).join('')
    +'<h3>Estados<button class="txt" data-a="nes">Nuevo</button></h3>'+estados().map(e=>lin('es',e.n,colE(e.n),ab.filter(t=>t.estado===e.n).length)).join('')+lin('hechas',FIN,'#055b5c',hechas.length)
    +'<h3>Urgencia</h3>'+[1,2,3,4].map(i=>lin('ur',i,URGC[i],ab.filter(t=>+t.pri===i).length,URG[i])).join('');
  if(v==='estado'||v==='urgencia'){const x=ab.filter(t=>v==='estado'?t.estado===p:+t.pri===+p);H=(x.length?filas(x):vac('Nada por aquí','Al editar una tarea puedes ponerla en esta lista.'))+`<div class="row" style="margin-top:14px">${x.length?'<button class="pri" data-a="cop">Copiar lista</button>':''}${v==='estado'?`<button data-a="ees" data-p="${esc(p)}">Editar estado</button>`:''}</div>`}
  if(v==='proyecto'){const x=ab.filter(t=>t.area===p).sort((a,b)=>(a.fecha||'9').localeCompare(b.fecha||'9')||orden(a,b));H=(x.length?filas(x,{sinP:1}):vac('Nada pendiente','Toca + para agregar algo a este frente.'))+`<p style="margin-top:14px"><button data-a="epy" data-p="${esc(p)}">Editar frente</button></p>`}
  if(v==='hechas')H=hechas.length?filas(hechas.slice(0,100)):vac('Todavía nada','Aquí verás lo que vayas terminando.');
  if(v==='buscar'){const q=norm($('q').value.trim()),x=q?[...ab,...hechas].filter(t=>norm([t.t,t.paso,t.nota,t.area,t.estado,t.quien,...(t.subs||[]).map(s=>s.t)].join(' ')).includes(q)).slice(0,100):[];H=!q?'':x.length?filas(x):vac('Nada coincide','Prueba con otra palabra.')}
  $('v').innerHTML=H;
  const c=ls.get('planeador-copia');$('uc').textContent=c?'Última copia: '+cuando(c)+'.':'Todavía no has hecho una copia.';
  if(k&&!document.contains(act))[...document.querySelectorAll('#v [data-a]')].find(x=>x.dataset.a===k[0]&&x.dataset.id===k[1])?.focus();
}

/* ---------- Agregar y editar ---------- */
const NUEVA=()=>({t:'',paso:'',area:SIN,min:0,fecha:'',hora:'',rep:'no',pri:0,estado:'',quien:'',nota:'',subs:[]});
let base=NUEVA();
const opciones=a=>{const l=[SIN,...new Set([...proys(),...(a&&a!==SIN?[a]:[])])];$('f-area').innerHTML=l.map(x=>`<option value="${esc(x)}">${x===SIN?'Bandeja':esc(x)}</option>`).join('');$('f-area').value=a||SIN;$('cha').innerHTML=l.slice(1).map(x=>`<button type="button" data-p="${esc(x)}" aria-pressed="${x===a}"><span class="dot" style="background:${color(x)}"></span>${esc(x)}</button>`).join('')};
$('cha').onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=b.dataset.p;tocado.area=1;opciones($('f-area').value===x?SIN:x);if(!editId)leerTexto();[...$('cha').children].find(y=>y.dataset.p===x)?.focus()};
const opE=e=>{$('f-estado').innerHTML=[POR,...estados().map(x=>x.n),FIN].map(x=>`<option value="${x===POR?'':esc(x)}">${esc(x)}</option>`).join('');$('f-estado').value=e||''};
const verQ=()=>{$('lq').hidden=$('f-pri').value!=='3'};
const chips=()=>{const f=$('f-fecha').value;document.querySelectorAll('#chd button').forEach(b=>b.setAttribute('aria-pressed',f===fch(b.dataset.f)))};
const fch=x=>x===''?'':x==='l'?prox(1):mas(HOY(),+x);
const pSubs=()=>{$('subs').innerHTML=subs.map((s,i)=>`<div class="sb ${s.ok?'si':''}"><button type="button" class="ck" data-s="${i}" aria-label="Marcar: ${esc(s.t)}"><span>${s.ok?'<svg style="opacity:1" viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>':''}</span></button><span>${esc(s.t)}</span><button type="button" class="txt" data-q="${i}" aria-label="Quitar: ${esc(s.t)}">Quitar</button></div>`).join('')};
function abrir(id,pre){
  const t=id?una(id):{...NUEVA(),...pre};if(!t)return;editId=id||null;base=t;tocado={};auto=!id;subs=(t.subs||[]).map(s=>({...s}));
  opciones(t.area);opE(t.hecha?FIN:t.estado);for(const c of['t','quien','paso','fecha','hora','nota'])$('f-'+c).value=t[c]||'';$('f-rep').value=t.rep||'no';$('f-pri').value=+t.pri||0;$('f-min').value=t.min||'';$('f-sub').value='';
  $('f-err').textContent='';$('lee').hidden=true;$('f-b').hidden=$('ex').hidden=!id;$('f-l').hidden=!!id;$('gu').textContent=id?'Guardar':'Agregar';$('op').open=!!id;pSubs();chips();verQ();$('ed').showModal();$('ed').scrollTop=0;if(!id)$('f-t').focus();else $('f-x').focus({preventScroll:true});
}
const CAMP={estado:'estado',fecha:'fecha',hora:'hora',area:'area',pri:'pri',rep:'rep',min:'min'};
function leerTexto(){
  if(editId)return;const s=$('f-t').value,o=auto&&s.trim()?entender(s):{t:s.trim()};
  for(const c in CAMP)if(!tocado[c]){const x=o[c]??base[c];if(c==='area')opciones(x);else $('f-'+c).value=x||(c==='pri'?0:c==='rep'?'no':'')}
  chips();verQ();const hay=Object.keys(o).length>1;$('lee').hidden=!hay;
  if(hay){const c=campos();$('lee').innerHTML=`<b>${esc(o.t)}</b> · ${[c.fecha&&cuando(c.fecha),c.hora&&h12(c.hora),c.area!==SIN&&c.area,c.pri&&URG[c.pri],c.estado,REP[c.rep],c.min&&c.min+' min'].filter(Boolean).map(esc).join(' · ')}<button type="button" id="tal">Dejar el texto tal cual</button>`}
}
const campos=()=>({t:!editId&&auto&&$('f-t').value.trim()?entender($('f-t').value).t:$('f-t').value.trim(),paso:$('f-paso').value.trim(),nota:$('f-nota').value.trim(),area:$('f-area').value||SIN,pri:+$('f-pri').value||0,quien:$('f-pri').value==='3'?$('f-quien').value.trim():'',estado:$('f-estado').value,min:Math.min(240,Math.max(0,Math.round(+$('f-min').value||0))),fecha:$('f-fecha').value||($('f-hora').value||$('f-rep').value!=='no'?HOY():''),hora:$('f-hora').value,rep:$('f-rep').value,subs});
$('f-t').oninput=leerTexto;
for(const c in CAMP)$('f-'+c).addEventListener('input',()=>{tocado[c]=1;chips();verQ();if(!editId)leerTexto()});
$('chd').onclick=e=>{const b=e.target.closest('button');if(!b)return;tocado.fecha=1;$('f-fecha').value=fch(b.dataset.f);if(!b.dataset.f){tocado.hora=tocado.rep=1;$('f-hora').value='';$('f-rep').value='no'}leerTexto();chips()};
$('lee').onclick=e=>{if(e.target.id==='tal'){auto=false;leerTexto();$('f-t').focus()}};
const masSub=()=>{const t=$('f-sub').value.trim();if(t){subs.push({t,ok:false});$('f-sub').value='';pSubs()}};
$('bs').onclick=()=>{masSub();$('f-sub').focus()};$('f-sub').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();masSub()}};
$('subs').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.s){const s=subs[b.dataset.s];s.ok=!s.ok}else subs.splice(+b.dataset.q,1);pSubs()};
$('ef').onsubmit=async e=>{e.preventDefault();masSub();const c=campos(),fin=c.estado===FIN;if(!c.t)return;if(fin)c.estado=base.estado||'';
  if(c.fecha!==base.fecha||c.rep!==base.rep)c.diaMes=c.rep==='mes'?dia(c.fecha).getDate():0;
  const id=editId||db.collection('tareas').doc().id,ya=base.hecha,ok=editId?await upd(id,c):await guardar(()=>ref(id).set({...c,ord:Date.now(),top:0,hecha:'',sig:'',creada:ahora()}));
  if(!ok){$('f-err').textContent='No se pudo guardar.';return}const n=!editId;$('ed').close();if(fin&&!ya)return terminar(id);if(!fin&&ya)return reabrir(id);if(n)toast('Agregada '+(c.fecha?'para '+cuando(c.fecha)+(c.hora?', '+h12(c.hora):''):c.area===SIN?'a la Bandeja':'a '+c.area))};
$('f-x').onclick=()=>$('ed').close();
$('f-b').onclick=async()=>{const id=editId,c=cuerpo(una(id)||{});if(await guardar(()=>ref(id).delete())){$('ed').close();toast('Tarea borrada',()=>guardar(()=>ref(id).set(c)))}};
$('f-top').onclick=async()=>{const id=editId;if(await upd(id,{...campos(),estado:'',fecha:HOY(),hora:'',top:Date.now()})){$('ed').close();location.hash='hoy'}};
$('f-foco').onclick=async()=>{const id=editId;const c=campos();if(c.estado===FIN)c.estado='';if(await upd(id,c)){$('ed').close();enfocar(id)}};
$('f-cal').onclick=()=>{$('f-cal').href=enlaceCal(campos())};

/* ---------- Pegar varias y enlaces ---------- */
const lineas=x=>x.split(/\r?\n/).map(l=>l.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+/,'').replace(/^\[[ x]?\]\s*/i,'').trim().slice(0,200)).filter(Boolean).slice(0,100);
const deLinea=l=>{const o={...NUEVA(),...entender(l)};if(o.rep==='mes')o.diaMes=dia(o.fecha).getDate();return o};
function verLista(){const x=lineas($('l-t').value).map(deLinea);$('l-v').innerHTML=x.map(t=>{const m=[t.fecha&&cuando(t.fecha),t.hora&&h12(t.hora),REP[t.rep]].filter(Boolean).join(' · ')||'sin fecha';return`<div class="lv"><b>${esc(t.t)}</b><small>${esc(m)}</small>${sellos(t)}</div>`}).join('');$('l-g').textContent=x.length>1?`Agregar ${x.length} tareas`:'Agregar';$('l-g').disabled=!x.length}
function abrirLista(x=''){$('l-t').value=x;$('l-e').textContent='';verLista();if(!$('ld').open)$('ld').showModal();$('ld').scrollTop=0}
$('l-t').oninput=verLista;$('l-x').onclick=()=>$('ld').close();
$('f-l').onclick=()=>{const x=$('f-t').value;$('ed').close();abrirLista(x);$('l-t').focus()};
$('f-t').addEventListener('paste',e=>{const x=e.clipboardData?.getData('text')||'';if(!editId&&lineas(x).length>1){e.preventDefault();const y=$('f-t').value.trim();$('ed').close();abrirLista((y?y+'\n':'')+x)}});
$('lf').onsubmit=async e=>{e.preventDefault();const x=lineas($('l-t').value).map(deLinea),ids=[];if(!x.length)return;
  for(const[i,t]of x.entries()){const r=db.collection('tareas').doc();if(!await guardar(()=>r.set({...t,ord:Date.now()+i,top:0,hecha:'',sig:'',creada:ahora()}))){$('l-e').textContent=`Se guardaron ${i} de ${x.length}. Revisa el espacio del celular.`;$('l-t').value=lineas($('l-t').value).slice(i).join('\n');return verLista()}ids.push(r.id)}
  $('ld').close();toast(x.length>1?`Agregadas ${x.length} tareas`:'Tarea agregada',async()=>{for(const id of ids)await guardar(()=>ref(id).delete())})};
// Enlace: .../#nueva/texto  Lo que va después de # no se envía a internet. Siempre pide confirmar.
function entrada(){
  const m=location.hash.match(/^#nueva\/([\s\S]+)/);if(!m||!db)return;let x='';try{x=decodeURIComponent(m[1])}catch{}
  history.replaceState(null,'','#hoy');pintar();const l=lineas(x);if(!l.length)return;
  if(l.length>1||$('ed').open||$('ld').open)abrirLista($('ld').open&&$('l-t').value.trim()?$('l-t').value.trim()+'\n'+l.join('\n'):l.join('\n'));
  else{abrir(null,{});$('f-t').value=l[0];leerTexto();$('gu').focus()}
}

/* ---------- Proyectos: crear, renombrar, borrar ---------- */
let tipo='p';
function abrirP(p,t='p'){tipo=t;proyEd=p;$('p-l').textContent=t==='p'?'Nombre del frente':'Nombre del estado';$('p-pl').hidden=t==='p';$('p-pl').style.display=t==='p'?'none':'flex';$('p-p').checked=t==='e'&&(p?!!estados().find(e=>e.n===p)?.p:true);$('p-n').value=p||'';$('p-e').textContent='';$('p-b').hidden=!p;$('pd').showModal()}
$('p-x').onclick=()=>$('pd').close();
const kL=()=>tipo==='p'?'planeador-proyectos':'planeador-estados',cL=()=>tipo==='p'?'area':'estado',lista=()=>tipo==='p'?proys():estados(),nom=x=>typeof x==='string'?x:x.n;
$('pf').onsubmit=async e=>{e.preventDefault();const n=$('p-n').value.trim(),l=lista(),viejo=proyEd,c=cL(),v=tipo==='p'?'proyecto':'estado';if(!n)return;
  if((tipo==='p'?['Bandeja',SIN]:[POR,FIN]).some(x=>norm(x)===norm(n))||l.some(x=>nom(x)!==viejo&&norm(nom(x))===norm(n))){$('p-e').textContent='Ya existe uno con ese nombre.';return}
  const it=tipo==='p'?n:{n,p:$('p-p').checked?1:0};ls.set(kL(),viejo?l.map(x=>nom(x)===viejo?it:x):[...l,it]);
  if(viejo&&viejo!==n)for(const t of T.filter(t=>t[c]===viejo))await upd(t.id,{[c]:n});$('pd').close();if(viejo)location.replace('#'+v+'/'+encodeURIComponent(n));pintar()};
$('p-b').onclick=async()=>{const p=proyEd,l=lista(),c=cL(),k=kL(),x=T.filter(t=>t[c]===p).map(t=>t.id);ls.set(k,l.filter(y=>nom(y)!==p));for(const id of x)await upd(id,{[c]:c==='area'?SIN:''});$('pd').close();location.hash='proyectos';pintar();toast('Borrado. Sus tareas siguen guardadas.',async()=>{ls.set(k,l);for(const id of x)if(una(id))await upd(id,{[c]:p});pintar()})};

/* ---------- Enfoque ---------- */
const quedan=()=>foco.pausa??Math.max(0,foco.fin-Date.now());
function reloj(){if(!foco)return;const s=Math.ceil(quedan()/1000);$('reloj').textContent=z(Math.floor(s/60))+':'+z(s%60);$('fp').textContent=s?foco.paso:'Se acabó el tiempo. ¿Terminaste o le das cinco más?';$('fz').hidden=!s;$('fz').textContent=foco.pausa!=null?'Seguir':'Pausar'}
function abrirFoco(f){foco=f;$('fq').textContent=f.t;$('foco').hidden=false;clearInterval(tick);tick=setInterval(reloj,500);reloj();ls.set('foco',f);$('fl').focus()}
const enfocar=id=>{const t=una(id);abrirFoco({id,t:t.t,paso:t.paso||'Solo esto. Lo demás espera.',fin:Date.now()+(t.min||15)*6e4,pausa:null})};
const cerrarFoco=()=>{clearInterval(tick);foco=null;$('foco').hidden=true;ls.set('foco',null)};
$('fl').onclick=()=>{const id=foco.id;cerrarFoco();terminar(id)};$('fs').onclick=cerrarFoco;
$('fz').onclick=()=>{if(foco.pausa!=null){foco.fin=Date.now()+foco.pausa;foco.pausa=null}else foco.pausa=quedan();ls.set('foco',foco);reloj()};
$('fm').onclick=()=>{if(foco.pausa!=null)foco.pausa+=3e5;else foco.fin=Math.max(Date.now(),foco.fin)+3e5;ls.set('foco',foco);reloj()};

/* ---------- Toques ---------- */
$('v').addEventListener('click',async e=>{const x=e.target.closest('[data-a],[data-e]');if(!x)return;const{a,id,e:en,p,f}=x.dataset;
  if(en){const y=ls.get('energia');ls.set('energia',{d:HOY(),v:y?.d===HOY()&&y.v===en?'':en});return pintar()}
  if(a==='ok')terminar(id);if(a==='des')reabrir(id);if(a==='ed')abrir(id);if(a==='foco')enfocar(id);if(a==='add')abrir(null,{fecha:f});
  if(a==='man'){const v=una(id).fecha;if(await upd(id,{fecha:mas(HOY(),1)}))toast('Quedó para mañana',()=>upd(id,{fecha:v}))}
  if(a==='traer'){const l=T.filter(t=>!t.hecha&&t.fecha&&t.fecha<HOY()).map(t=>[t.id,t.fecha]);for(const[i]of l)await upd(i,{fecha:HOY()});toast('Pasaron a hoy',async()=>{for(const[i,g]of l)await upd(i,{fecha:g})})}
  if(a==='py')location.hash='proyecto/'+encodeURIComponent(p);if(a==='npy')abrirP(null);if(a==='epy')abrirP(p);if(a==='hechas')location.hash='hechas';
  if(a==='es')location.hash='estado/'+encodeURIComponent(p);if(a==='ur')location.hash='urgencia/'+p;if(a==='nes')abrirP(null,'e');if(a==='ees')abrirP(p,'e');
  if(a==='cop'){const[w,q]=ruta(),l=T.filter(t=>!t.hecha&&(w==='estado'?t.estado===q:+t.pri===+q)).sort(orden);try{await navigator.clipboard.writeText((w==='estado'?q:URG[+q])+':\n'+l.map(t=>'- '+t.t+(t.quien?' ('+t.quien+')':'')+(t.fecha?', '+cuando(t.fecha):'')).join('\n'));toast('Lista copiada. Pégala en WhatsApp.')}catch{toast('No se pudo copiar.')}}});
$('v').addEventListener('toggle',e=>{if(e.target.id==='resto')todo=e.target.open},true);
$('mas').onclick=()=>{const[v,p]=ruta();abrir(null,v==='hoy'?{fecha:HOY()}:v==='proyecto'?{area:p}:v==='estado'?{estado:p}:v==='urgencia'?{pri:+p}:{})};
$('lupa').onclick=()=>{location.hash='buscar'};$('atras').onclick=()=>{location.hash=ruta()[0]==='buscar'?'hoy':'proyectos'};$('q').oninput=pintar;
addEventListener('hashchange',()=>{pintar();entrada();scrollTo(0,0);if(ruta()[0]==='buscar')$('q').focus()});
const revisar=()=>{if(pintado!==HOY()&&!$('ed').open&&!$('ld').open)pintar()};setInterval(revisar,30000);document.addEventListener('visibilitychange',revisar);

/* ---------- Copia ---------- */
$('cg').onclick=async()=>{
  const f=new File([JSON.stringify({...JSON.parse(copia.texto()),proyectos:proys(),estados:estados()})],'planeador-'+HOY()+'.json',{type:'application/json'}),fin=()=>{ls.set('planeador-copia',HOY());pintar()};
  if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return fin()}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);fin()};
$('cr').onclick=()=>$('ca').click();
$('ca').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const x=await f.text(),n=copia.recuperar(x),{proyectos:p,estados:g}=JSON.parse(x);if(Array.isArray(g)){const l=estados();ls.set('planeador-estados',[...g.filter(e=>e&&typeof e.n==='string'),...l.filter(e=>!g.some(y=>y?.n===e.n))])}if(Array.isArray(p))ls.set('planeador-proyectos',[...new Set([...proys(),...p.filter(y=>typeof y==='string')])]);pintar();toast('Tareas recuperadas: '+n)}catch{toast('Ese archivo no es una copia del planeador.')}};

navigator.serviceWorker?.register('sw.js').catch(()=>{});navigator.storage?.persist?.().catch(()=>{});
(async()=>{try{db=await window.claude.use('db');db.collection('tareas').onSnapshot(s=>{T=s.docs.map(d=>({...d.data(),id:d.id}));pintar()});const f=ls.get('foco');if(f?.id&&una(f.id))abrirFoco(f);entrada()}catch{$('v').innerHTML=vac('No pude abrir tus tareas','Cierra la app y vuelve a abrirla. Tus datos no se han borrado.')}})();
window.__p={entender,siguiente,enlaceCal};
}
