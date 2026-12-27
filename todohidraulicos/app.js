'use strict';
document.documentElement.classList.add('js');

// Portada: la animación arranca cuando las fotos ya están listas (máximo 6 s de espera)
const root=document.documentElement;
const portada=document.querySelector('#inicio');
root.classList.add('espera');
let contar;
const empezar=()=>{if(!root.classList.contains('espera'))return;root.classList.remove('espera');contar=setTimeout(cifras,5450)};
Promise.all([...document.querySelectorAll('.hero img')].map(img=>img.decode().catch(()=>{}))).then(empezar);
setTimeout(empezar,6000);
// Las cifras suben desde cero
function cifras(){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  document.querySelectorAll('.cifras .num').forEach(n=>{
    const final=n.textContent,meta=parseInt(final.replace(/\D/g,''),10),signo=final.replace(/\d/g,''),t0=performance.now();
    const paso=t=>{const u=Math.min(Math.max((t-t0)/1300,0),1);n.textContent=u<1?signo+Math.round(meta*(1-(1-u)**3)):final;if(u<1)requestAnimationFrame(paso)};
    requestAnimationFrame(paso);
  });
}
// Si el visitante baja, toca o escribe antes de que termine la entrada, se muestra todo y la excavadora sigue trabajando
const adelantar=()=>{
  if(!document.getAnimations)return;
  empezar();
  document.getAnimations().forEach(a=>{
    const t=a.effect&&a.effect.target;
    if(!t||a.timeline!==document.timeline||!t.closest('.hero,.nav,.loader'))return;
    const d=a.effect.getComputedTiming();
    if(d.iterations===Infinity){if(a.currentTime<d.delay)a.currentTime=d.delay}
    else if(a.playState!=='finished')a.finish();
  });
};
['wheel','touchmove','click','keydown'].forEach(tipo=>window.addEventListener(tipo,adelantar,{once:true,passive:true}));
// Fuera de la vista la portada descansa, para no gastar batería
if('IntersectionObserver' in window)new IntersectionObserver(v=>portada.classList.toggle('lejos',!v[0].isIntersecting)).observe(portada);
const pausa=document.querySelector('.pausa');
pausa.hidden=false;
pausa.addEventListener('click',()=>{const q=root.classList.toggle('quieto');pausa.setAttribute('aria-pressed',String(q));pausa.setAttribute('aria-label',q?'Reanudar el movimiento':'Pausar el movimiento')});

// Menú: marca la sección que se está viendo
if('IntersectionObserver' in window){
const activa=new IntersectionObserver(vistas=>vistas.forEach(v=>{if(!v.isIntersecting)return;document.querySelectorAll('.links a').forEach(a=>{if(!a.classList.contains('cotizar')&&a.hash==='#'+v.target.id)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')})}),{rootMargin:'-45% 0px -50% 0px'});
document.querySelectorAll('main section[id]').forEach(s=>activa.observe(s));
}
const menuButton=document.querySelector('.toggle');
const menu=document.querySelector('.links');
menuButton.addEventListener('click',()=>{const open=menu.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(open));menuButton.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú')});
menu.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{menu.classList.remove('open');menuButton.setAttribute('aria-expanded','false')}));
if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('show');observer.unobserve(entry.target)}}),{threshold:.12});document.querySelectorAll('.reveal').forEach(el=>observer.observe(el))}else document.querySelectorAll('.reveal').forEach(el=>el.classList.add('show'));
document.querySelector('#contact-form').addEventListener('submit',event=>{
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  const lines=['Hola, TODOHIDRAULICOS. Escribo desde la página web.','',`Nombre: ${data.get('nombre')}`,`Correo: ${data.get('correo')}`];
  if(data.get('telefono'))lines.push(`Teléfono: ${data.get('telefono')}`);
  if(data.get('ciudad'))lines.push(`Ciudad: ${data.get('ciudad')}`);
  const fotos=lasFotos();
  lines.push(`Equipo: ${data.get('equipo')}`,`Servicio: ${data.get('servicio')}`,'',data.get('mensaje'),...fotos.length?['',`Le envío ${fotos.length} ${fotos.length===1?'foto':'fotos'} en este chat.`]:[]);
  window.open(`https://wa.me/573158540467?text=${encodeURIComponent(lines.join('\n'))}`,'_blank','noopener');
});
// Las fotos no se suben a la página: el celular las comparte directo al chat de WhatsApp
const contacto=document.querySelector('#contact-form'),campoFotos=contacto.elements.fotos,mandar=document.querySelector('#mandarfotos');
const lasFotos=()=>[...campoFotos.files].filter(f=>f.type.startsWith('image/')).slice(0,5);
try{campoFotos.parentNode.hidden=!navigator.canShare?.({files:[new File(['x'],'foto.jpg',{type:'image/jpeg'})]})}catch{/* este navegador no comparte fotos */}
campoFotos.addEventListener('change',()=>{mandar.hidden=true;contacto.querySelector('.aviso').textContent=''});
contacto.addEventListener('submit',()=>{
  const n=lasFotos().length;mandar.hidden=!n;if(!n)return;
  mandar.textContent=n===1?'Mandar la foto':`Mandar las ${n} fotos`;
  contacto.querySelector('.aviso').textContent='1. Envíe el mensaje en WhatsApp. 2. Vuelva aquí y toque el botón de las fotos. 3. Escoja WhatsApp y el chat de TODOHIDRAULICOS.';
});
mandar.addEventListener('click',()=>navigator.share({files:lasFotos()}).catch(e=>{if(e.name!=='AbortError')contacto.querySelector('.aviso').textContent='No se pudieron compartir. Adjúntelas en el chat de WhatsApp.'}));
contacto.querySelector('[type=submit]').disabled=false;

// Agendar visita: días hábiles, horas libres y solicitud a la base de datos
const agenda=document.querySelector('#visita-form');
const horas=agenda.querySelector('.horas');
const pedir=agenda.querySelector('[type=submit]'),aviso=agenda.querySelector('.aviso'),porWa=agenda.querySelector('.porwa'),listo=document.querySelector('.listo');
function opcion(nombre,valor,texto,leido){
  const l=document.createElement('label'),r=document.createElement('input'),t=document.createElement('span');
  r.type='radio';r.name=nombre;r.value=valor;r.required=true;t.textContent=texto;
  if(leido)r.setAttribute('aria-label',leido);
  l.append(r,t);
  return l;
}
const tope=+hoy+60*DIA;
const meses=[];
for(let n=0;n<4;n++){
  const uno=new Date(Date.UTC(hoy.getUTCFullYear(),hoy.getUTCMonth()+n,1)),cerrados=festivos(uno.getUTCFullYear());
  const hoja=document.createElement('div');hoja.className='hoja';
  for(let k=(uno.getUTCDay()+6)%7;k;k--)hoja.append(document.createElement('i'));
  for(let f=uno;f.getUTCMonth()===uno.getUTCMonth();f=new Date(+f+DIA)){
    const abierto=f>hoy&&+f<=tope&&f.getUTCDay()&&!cerrados.has(clave(f));
    let celda;
    if(abierto)celda=opcion('dia',clave(f),f.getUTCDate(),fecha(f,{weekday:'long',day:'numeric',month:'long'}));
    else{celda=document.createElement('span');celda.className=+f===+hoy?'no hoy':'no';celda.textContent=f.getUTCDate()}
    hoja.append(celda);
  }
  if(hoja.querySelector('input'))meses.push({hoja,nombre:mayus(fecha(uno,{month:'long'}))+' '+uno.getUTCFullYear()});
}
agenda.querySelector('.meses').append(...meses.map(m=>m.hoja));
const antes=agenda.querySelector('.antes'),despues=agenda.querySelector('.despues');
let actual=0;
const ocupadas=new Set();
const lleno=dia=>horasDe(new Date(dia)).every(h=>ocupadas.has(dia+h));
function verMes(n){
  actual=n;
  meses.forEach((m,k)=>{m.hoja.hidden=k!==n;m.hoja.querySelectorAll('input').forEach(r=>{const nada=lleno(r.value);r.disabled=nada||k!==n&&!r.checked;r.parentNode.classList.toggle('lleno',nada)})});
  agenda.querySelector('.mesnombre').textContent=meses[n].nombre;
  antes.disabled=!n;despues.disabled=n===meses.length-1;
}
antes.addEventListener('click',()=>verMes(actual-1));
despues.addEventListener('click',()=>verMes(actual+1));
function verHoras(valor){
  const f=new Date(valor),previa=horas.querySelector('input:checked')?.value;
  agenda.querySelector('.elegido').textContent=mayus(fecha(f,{weekday:'long'}))+' '+fecha(f,{day:'numeric',month:'long'});
  horas.replaceChildren(...horasDe(f).map(h=>{
    const nada=ocupadas.has(valor+h),o=opcion('hora',h,HORAS[h],nada?HORAS[h]+', ocupada':''),r=o.firstChild;
    r.disabled=nada;r.checked=!nada&&h===previa;o.classList.toggle('lleno',nada);
    return o;
  }));
}
const dias=[...agenda.querySelectorAll('[name=dia]')];
function pintar(){
  const puesto=dias.find(r=>r.checked);
  const dia=puesto&&!lleno(puesto.value)?puesto:dias.find(r=>!lleno(r.value));
  if(!dia){horas.replaceChildren();agenda.querySelector('.elegido').textContent='No hay horas libres';return}
  dia.checked=true;
  verMes(dia===puesto?actual:meses.findIndex(m=>m.hoja.contains(dia)));verHoras(dia.value);
}
pintar();
async function bd(funcion,datos){
  const r=await fetch(`${BD}/rest/v1/rpc/${funcion}`,{method:'POST',headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json'},body:JSON.stringify(datos),signal:AbortSignal.timeout(12000)});
  const t=await r.json();
  if(!r.ok)throw new Error(t.message);
  return t;
}
async function verOcupadas(){
  try{const t=await bd('horas_ocupadas',{});ocupadas.clear();t.forEach(x=>ocupadas.add(x.fecha+x.hora));pintar()}catch{/* sin conexión: la base valida al enviar */}
}
if('IntersectionObserver' in window){
  const cerca=new IntersectionObserver(v=>{if(v[0].isIntersecting){cerca.disconnect();verOcupadas()}},{rootMargin:'1200px'});
  cerca.observe(agenda);
}else verOcupadas();
agenda.addEventListener('input',e=>{
  if(e.target.name==='dia')verHoras(e.target.value);
  aviso.textContent='';porWa.hidden=true;
});
// Mapa de Google, satelital o de calles. El de la sede se carga al acercarse; el de la visita, al pedirlo
function mapaGoogle(caja,lugar){
  let marco=caja.querySelector('iframe');
  if(!marco){marco=document.createElement('iframe');marco.title=caja.dataset.titulo;marco.referrerPolicy='no-referrer';marco.allowFullscreen=true;caja.append(marco)}
  caja.dataset.lugar=lugar;
  const t=caja.querySelector('[aria-pressed=true]').dataset.t;
  marco.src=`https://www.google.com/maps?hl=es&output=embed&t=${t}&z=${t==='h'?18:17}&q=${encodeURIComponent(lugar)}`;
}
// El punto que marcó administración parado en la sede; si no hay, se usa la dirección escrita
let puntos;
// Compara la distancia en línea recta. Solo sale cuando las dos sedes tienen su punto marcado; la ubicación no se guarda ni se envía
const cercana=document.querySelector('.cercana');
cercana.querySelector('button').addEventListener('click',e=>{
  const b=e.currentTarget,di=t=>{cercana.querySelector('span').textContent=t;b.disabled=false};b.disabled=true;cercana.querySelector('span').textContent='Buscando su ubicación…';
  navigator.geolocation.getCurrentPosition(async({coords:c})=>{
    const km=p=>{const g=Math.PI/180;return Math.hypot((p.longitud-c.longitude)*g*Math.cos((+p.latitud+c.latitude)/2*g),(p.latitud-c.latitude)*g)*6371};
    const [p]=(await puntos).map(p=>({s:p.sede,km:km(p)})).sort((x,y)=>x.km-y.km),t=document.querySelector(`.gmapa[data-sede=${p.s}]`).closest('.place').querySelector('h3').textContent;
    agenda.elements.sede.value=p.s;di(`${t}, a unos ${p.km<1?Math.round(p.km*100)*10+' metros':p.km.toLocaleString('es-CO',{maximumFractionDigits:1})+' km'} en línea recta.`);
  },()=>di('No pudimos ver su ubicación. Actívela en el celular e intente de nuevo.'),{enableHighAccuracy:false,timeout:12000,maximumAge:60000});
});
async function mostrarMapa(caja){
  if(caja.dataset.sede)try{
    const l=await(puntos??=bd('puntos_sedes',{})),p=l.find(x=>x.sede===caja.dataset.sede);
    if(l.length>1&&'geolocation' in navigator)cercana.hidden=false;
    if(p){caja.dataset.lugar=`${p.latitud},${p.longitud}`;caja.closest('.place').querySelector('.ir').href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(caja.dataset.lugar)}
  }catch{/* sin conexión: queda la dirección escrita */}
  if(!caja.querySelector('iframe')||caja.dataset.sede)mapaGoogle(caja,caja.dataset.lugar);
}
document.querySelectorAll('.gmapa').forEach(caja=>{
  const b=caja.querySelectorAll('button');
  b.forEach(x=>x.addEventListener('click',()=>{b.forEach(y=>y.setAttribute('aria-pressed',y===x));mapaGoogle(caja,caja.dataset.lugar)}));
  if(!caja.dataset.lugar)return;
  if(!('IntersectionObserver' in window)){mostrarMapa(caja);return}
  const cerca=new IntersectionObserver(v=>{if(v.some(x=>x.isIntersecting)){cerca.disconnect();mostrarMapa(caja)}},{rootMargin:'900px'});
  cerca.observe(caja);
});
// Ubicación GPS: solo se pide al tocar el botón
const ubicar=agenda.querySelector('.ubicar'),gpsNota=agenda.querySelector('.gpsnota'),gpsLinks=agenda.querySelector('.gpslinks');
const gpsAyuda=gpsNota.textContent,lugar=agenda.elements.lugar;
const confirma=agenda.querySelector('.confirma'),verLugar=agenda.querySelector('.verlugar');
function confirmar(lugar,nota){confirma.hidden=!lugar;if(lugar){confirma.querySelector('p').textContent=nota;mapaGoogle(confirma.querySelector('.gmapa'),lugar)}}
let mapa='',punto=null;
function ponerMapa(url,nota,boton){
  mapa=url;if(!url)punto=null;gpsNota.textContent=nota;ubicar.querySelector('span').textContent=boton;
  gpsLinks.hidden=!url;verLugar.hidden=!!url;lugar.required=!url;if(!url)confirmar('');
  if(url)agenda.querySelector('.gpsver').href=url;
  aviso.textContent='';porWa.hidden=true;
}
if('geolocation' in navigator)ubicar.disabled=false;else ubicar.closest('.gps').hidden=true;
ubicar.addEventListener('click',()=>{
  ubicar.disabled=true;gpsNota.textContent='Buscando su ubicación…';
  navigator.geolocation.getCurrentPosition(({coords:c})=>{
    ubicar.disabled=false;
    const m=Math.round(c.accuracy),lejos=m>500;
    ponerMapa(`https://www.google.com/maps?q=${c.latitude.toFixed(6)},${c.longitude.toFixed(6)}`,
      lejos?`Ubicación poco exacta (unos ${m>=1000?Math.round(m/1000)+' km':m+' m'}). Encienda el GPS e intente de nuevo, o escriba la dirección.`:`Ubicación agregada ✓ (precisión: unos ${m} m)`,
      lejos?'Intentar de nuevo':'Actualizar ubicación');
    punto={p_latitud:+c.latitude.toFixed(6),p_longitud:+c.longitude.toFixed(6),p_precision:m};
    confirmar(`${punto.p_latitud},${punto.p_longitud}`,'¿El equipo está en este punto? Si no es, toque «Actualizar ubicación» o escriba la dirección.');
    if(lejos){lugar.required=true;mapa+=` (aproximada, unos ${m} m)`}
  },e=>{
    ubicar.disabled=false;
    gpsNota.textContent=e.code===1?'No hay permiso para ver la ubicación. Actívelo en el navegador o escriba la dirección.':'No pudimos encontrar la ubicación. Encienda el GPS e intente de nuevo, o escriba la dirección.';
  },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
});
agenda.querySelector('.gpsquitar').addEventListener('click',()=>{ponerMapa('',gpsAyuda,'Usar mi ubicación GPS');ubicar.focus()});
verLugar.addEventListener('click',()=>{
  const t=lugar.value.trim();
  if(!t){lugar.focus();gpsNota.textContent='Primero escriba la ciudad y la dirección.';return}
  gpsNota.textContent=gpsAyuda;confirmar(t+', Colombia','Punto aproximado según la dirección que escribió. Si no es, corríjala y toque de nuevo.');
});
lugar.addEventListener('input',()=>{if(!punto)confirmar('')});
const FALLOS={
  hora_ocupada:'Esa hora se acaba de ocupar. Escoja otra, por favor.',
  dia_no_disponible:'Ese día ya no está disponible. Escoja otro, por favor.',
  datos_invalidos:'Revise los datos: el teléfono y el correo deben estar completos.',
  demasiadas_solicitudes:'Ya hay varias solicitudes suyas. Escríbanos por WhatsApp y le ayudamos.'
};
let cita=null;
agenda.addEventListener('submit',async e=>{
  e.preventDefault();
  if(pedir.disabled)return;
  const d=new FormData(agenda),v=n=>d.get(n)?.trim()||null;
  const dia=fecha(new Date(v('dia')),{weekday:'long',day:'numeric',month:'long',year:'numeric'}),hora=HORAS[v('hora')];
  const enlace=codigo=>'https://wa.me/573158540467?text='+encodeURIComponent(['Hola, TODOHIDRAULICOS. Quiero agendar una visita técnica.','',...(codigo?[`Solicitud: ${codigo}`]:[]),`Día: ${dia}`,`Hora: ${hora}`,`Nombre: ${v('nombre')}`,`Teléfono: ${v('telefono')}`,...(v('correo')?[`Correo: ${v('correo')}`]:[]),...(v('lugar')?[`Lugar: ${v('lugar')}`]:[]),...(mapa?[`Ubicación GPS: ${mapa}`]:[]),`Equipo: ${v('equipo')}`,`Sede: ${agenda.elements.sede.selectedOptions[0].textContent}`,'',`Falla: ${v('falla')}`,'','Quedo pendiente de la confirmación.'].join('\n'));
  pedir.disabled=true;pedir.textContent='Guardando…';aviso.textContent='';porWa.hidden=true;
  try{
    const codigo=await bd('solicitar_visita',{p_fecha:v('dia'),p_hora:v('hora'),p_nombre:v('nombre'),p_telefono:v('telefono'),p_correo:v('correo'),p_lugar:v('lugar'),p_equipo:v('equipo'),p_falla:v('falla'),p_autorizo:d.has('autorizo'),p_sede:v('sede'),...punto});
    listo.querySelector('.cuando').textContent=`${mayus(dia)}, ${hora}`;
    listo.querySelector('.codigo').textContent=codigo;cita={codigo,dia:v('dia'),hora:v('hora')};
    listo.querySelector('a').href=enlace(codigo);
    agenda.hidden=true;listo.hidden=false;listo.focus();
  }catch(x){
    aviso.textContent=FALLOS[x.message]||'No pudimos guardar la solicitud. Envíela por WhatsApp y la agendamos.';
    if(x.message==='hora_ocupada'||x.message==='dia_no_disponible')verOcupadas();
    else if(x.message!=='datos_invalidos'){porWa.href=enlace();porWa.hidden=false}
  }
  pedir.disabled=false;pedir.textContent='Solicitar visita';
});
// La cita queda en el calendario del cliente, que le recuerda solo: un día antes y dos horas antes
listo.querySelector('#calendario').addEventListener('click',()=>{
  const u=t=>new Date(t).toISOString().replace(/[-:]|\.\d+/g,''),i=+new Date(`${cita.dia}T${cita.hora}:00-05:00`),limpio=t=>t.replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,' ');
  const t=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TODOHIDRAULICOS//Visitas//ES','BEGIN:VEVENT',`UID:${cita.codigo}@todohidraulicos`,`DTSTAMP:${u(Date.now())}`,`DTSTART:${u(i)}`,`DTEND:${u(i+72e5)}`,'SUMMARY:Visita técnica de TODOHIDRAULICOS (por confirmar)',`DESCRIPTION:${limpio(`Código ${cita.codigo}. Para cambiarla: ${location.origin}/#cambiar o 315 854 0467`)}`,...['P1D','PT2H'].flatMap(a=>['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Visita técnica de TODOHIDRAULICOS',`TRIGGER:-${a}`,'END:VALARM']),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([t],{type:'text/calendar'}));a.href=url;a.download=`Visita-${cita.codigo}.ics`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
});
listo.querySelector('#otravisita').addEventListener('click',()=>{
  agenda.reset();ponerMapa('',gpsAyuda,'Usar mi ubicación GPS');listo.hidden=true;agenda.hidden=false;actual=0;pintar();verOcupadas();
});
pedir.disabled=false;

// Consultar la orden: la base responde solo si el número y el teléfono coinciden
const consulta=document.querySelector('#orden-form'),estadoOrden=document.querySelector('.estado-orden');
const califica=document.querySelector('#calificar-form');let deOrden=null;
califica.querySelector('.estrellas div').append(...[1,2,3,4,5].map(n=>{const o=opcion('estrellas',n,'★',n===1?'1 estrella':n+' estrellas');return o}));
califica.addEventListener('change',()=>{const n=+califica.elements.estrellas.value;califica.querySelectorAll('.estrellas label').forEach((l,i)=>l.classList.toggle('llena',i<n))});
califica.addEventListener('reset',()=>califica.querySelectorAll('.llena').forEach(l=>l.classList.remove('llena')));
califica.addEventListener('submit',async e=>{
  e.preventDefault();
  const b=califica.querySelector('button'),nota=califica.querySelector('.aviso'),d=new FormData(califica);if(b.disabled)return;
  b.disabled=true;nota.textContent='Enviando…';
  try{
    const r=await bd('calificar',{...deOrden,p_estrellas:+d.get('estrellas'),p_comentario:d.get('comentario').trim()||null,p_autoriza:d.has('autoriza')});
    if(r==='ok')verOpiniones(true);
    nota.textContent={ok:'¡Gracias por su calificación!',ya_califico:'Ya había calificado este trabajo. ¡Gracias!'}[r]||'No se pudo guardar la calificación.';b.hidden=r==='ok'||r==='ya_califico';
  }catch{nota.textContent='No se pudo enviar. Revise internet e intente de nuevo.'}
  b.disabled=false;
});
// El código QR del recibo trae el número de orden
{const n=new URLSearchParams(location.search).get('orden');if(/^\d{1,9}$/.test(n||''))consulta.elements.numero.value='OT-'+n.padStart(4,'0')}
consulta.addEventListener('submit',async e=>{
  e.preventDefault();
  const b=consulta.querySelector('button'),nota=consulta.querySelector('.aviso'),numero=parseInt(consulta.elements.numero.value.replace(/\D/g,''),10);
  if(b.disabled)return;
  estadoOrden.hidden=true;
  if(!numero){nota.textContent='Escriba el número de orden. Ejemplo: OT-0001.';return}
  b.disabled=true;nota.textContent='Consultando…';
  try{
    const o=await bd('consultar_orden',{p_numero:numero,p_telefono:consulta.elements.telefono.value});
    if(!o)nota.textContent='No encontramos una orden con ese número y ese teléfono. Revíselos o llámenos.';
    else{
      const pasos=[['recibido','Recibido en el taller'],['diagnostico','En diagnóstico'],['reparacion','En reparación'],['listo','Listo para entregar'],['entregado','Entregado']],va=pasos.findIndex(p=>p[0]===o.estado),dia=t=>fecha(new Date(+new Date(t)-5*36e5),{day:'numeric',month:'long',year:'numeric'});
      nota.textContent='';
      estadoOrden.querySelector('.equipo').textContent=[o.equipo,o.marca].filter(Boolean).join(' ');
      estadoOrden.querySelector('ol').replaceChildren(...(va<0?[]:pasos).map(([,t],i)=>{const l=document.createElement('li');l.textContent=t;l.className=i<=va?'hecho':'';if(i===va)l.setAttribute('aria-current','step');return l}));
      estadoOrden.querySelector('.nota').textContent=va<0?'Esta orden fue anulada. Llámenos si tiene dudas.':`Recibido el ${dia(o.recibida)}.`+(o.entregada?` Entregado el ${dia(o.entregada)}.`:o.prometida?` Entrega estimada: ${fecha(new Date(o.prometida),{day:'numeric',month:'long',year:'numeric'})}.`:'')+(o.sede&&!o.entregada&&va>=0?` ${o.estado==='listo'?'Recójalo':'Se recoge'} en ${document.querySelector(`#visita-form [value=${o.sede==='sur'?'sur':'neiva'}]`).textContent.replace(' · ',', ')}.`:'');
      califica.hidden=o.estado!=='entregado';califica.reset();califica.querySelector('.aviso').textContent='';califica.querySelector('button').hidden=false;deOrden={p_numero:numero,p_telefono:consulta.elements.telefono.value};
      estadoOrden.hidden=false;estadoOrden.focus();
    }
  }catch(x){nota.textContent=x.message==='demasiadas_consultas'?'Hizo muchas consultas seguidas. Espere una hora o llámenos.':'No pudimos consultar. Revise internet e intente de nuevo.'}
  b.disabled=false;
});

// Cambiar o cancelar la visita con el código y el teléfono
const busca=document.querySelector('#cambiar-form'),mia=document.querySelector('.mivisita'),mueve=document.querySelector('#mover-form'),dicho=busca.querySelector('.aviso');
const diaLargo=f=>mayus(fecha(new Date(f),{weekday:'long',day:'numeric',month:'long'}));
const opt=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;return o};
let citada=null,siguiendo=0;
// El día de la visita se puede ver por dónde viene el técnico, desde que marca «Voy en camino» hasta que llega
async function seguirTecnico(v){
  clearTimeout(siguiendo);const p=mia.querySelector('.porcamino'),cita=citada;if(p.cita!==cita){p.cita=cita;p.hidden=true}if(v.estado!=='confirmada'||v.fecha!==clave(hoy))return;
  try{
    const s=await bd('seguir_visita',cita);if(cita!==citada)return;const hora=t=>new Date(t).toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour:'numeric',minute:'2-digit'});
    if(!s||!s.va&&!s.llego){p.textContent='Cuando el técnico salga, aquí verá por dónde viene.';p.hidden=false}
    else if(s.llego){p.textContent='El técnico ya marcó que llegó.';p.hidden=false;return}
    else{
      p.replaceChildren(`El técnico va en camino. Salió a las ${hora(s.salio)}${s.minutos?`, a unos ${s.minutos} minutos`:''}. `);
      if(s.latitud!=null){const a=document.createElement('a');a.className='subraya';a.href=`https://www.google.com/maps?q=${s.latitud},${s.longitud}`;a.target='_blank';a.rel='noopener noreferrer';a.textContent=`Ver dónde va (${hora(s.en)})`;p.append(a)}p.hidden=false;
    }
    const otra=()=>{siguiendo=setTimeout(()=>document.hidden?otra():seguirTecnico(v),120000)};otra();
  }catch{/* sin conexión: la visita sigue igual */}
}
function horasMover(){const f=mueve.elements.dia.value;mueve.elements.hora.replaceChildren(...f?horasDe(new Date(f)).filter(h=>!ocupadas.has(f+h)).map(h=>opt(h,HORAS[h])):[])}
mueve.elements.dia.addEventListener('change',horasMover);
async function gestionar(accion,mas,listo){
  const botones=[...busca.querySelectorAll('button'),...mueve.querySelectorAll('button')];if(botones[0].disabled)return;
  botones.forEach(b=>{b.disabled=true});dicho.textContent='Consultando…';
  try{
    const v=await bd('gestionar_visita',{...citada,p_accion:accion,...mas});
    if(!v){mia.hidden=true;dicho.textContent='No encontramos una visita con ese código y ese teléfono. Revíselos o llámenos.'}
    else{
      await verOcupadas();
      mia.querySelector('.equipo').textContent=`${diaLargo(v.fecha)}, ${HORAS[v.hora]}`;
      mia.querySelector('.nota').textContent=`${v.equipo}. ${{solicitada:'Por confirmar: le avisamos por WhatsApp o por teléfono.',confirmada:'Visita confirmada.',cancelada:'Visita cancelada.',terminada:'Visita terminada.'}[v.estado]}${v.abierta||v.estado==='cancelada'||v.estado==='terminada'?'':' Ya no se puede cambiar por aquí. Llámenos al 315 854 0467.'}`;
      mueve.hidden=!v.abierta;mueve.elements.dia.replaceChildren(...dias.filter(r=>!lleno(r.value)).map(r=>opt(r.value,diaLargo(r.value))));horasMover();
      dicho.textContent=listo;mia.hidden=false;mia.focus();seguirTecnico(v);
    }
  }catch(x){
    dicho.textContent=x.message==='demasiadas_consultas'?'Hizo muchas consultas seguidas. Espere una hora o llámenos.':x.message==='visita_cerrada'?'Esta visita ya no se puede cambiar por aquí. Llámenos al 315 854 0467.':FALLOS[x.message]||'No pudimos consultar. Revise internet e intente de nuevo.';
    if(x.message==='hora_ocupada')verOcupadas().then(horasMover);
  }
  botones.forEach(b=>{b.disabled=false});
}
busca.addEventListener('submit',e=>{e.preventDefault();citada={p_codigo:busca.elements.codigo.value,p_telefono:busca.elements.telefono.value};gestionar('ver',{},'')});
mueve.addEventListener('submit',e=>{e.preventDefault();gestionar('mover',{p_fecha:mueve.elements.dia.value,p_hora:mueve.elements.hora.value},'Listo: cambiamos su visita. Le confirmamos la nueva hora.')});
document.querySelector('#cancelarvisita').addEventListener('click',()=>{if(confirm('¿Cancelar la visita?'))gestionar('cancelar',{},'Su visita quedó cancelada.')});

// Resumen de calificaciones: cuenta todas, también las bajas. Las barras crecen al llegar a ellas y se mueven solas cuando alguien califica
const resumen=document.querySelector('.resumenop');
resumen.querySelector('ul').append(...[5,4,3,2,1].map(n=>{const f=document.createElement('li'),a=document.createElement('span'),b=document.createElement('i'),c=document.createElement('span');a.textContent=n+' ★';a.setAttribute('aria-hidden','true');b.append(document.createElement('i'));c.setAttribute('aria-hidden','true');f.append(a,b,c);return f}));
resumen.querySelector('button').addEventListener('click',()=>TH.tramite('calificar'));
let notaVista=0;
function pintarResumen(notas){
  const total=notas.reduce((a,n)=>a+n,0),media=total?notas.reduce((a,n,i)=>a+n*(5-i),0)/total:0,cifra=resumen.querySelector('.notamedia b'),es=v=>v.toLocaleString('es-CO',{minimumFractionDigits:1,maximumFractionDigits:1}),pon=v=>{cifra.textContent=total?es(v):'–'};
  const e=resumen.querySelector('.puestas');e.textContent='★★★★★';e.style.setProperty('--llena',media/5*100+'%');e.setAttribute('aria-label',total?`${es(media)} de 5 estrellas`:'Sin calificaciones todavía');
  resumen.querySelector('.cuantasop').textContent=total?`${total.toLocaleString('es-CO')} ${total===1?'calificación':'calificaciones'}`:'Todavía no hay calificaciones. La primera puede ser la suya.';
  [...resumen.querySelectorAll('li')].forEach((f,i)=>{const p=total?Math.round(notas[i]/total*100):0;f.querySelector('i i').style.setProperty('--lleva',total?notas[i]/total:0);f.lastChild.textContent=p+' %';f.setAttribute('aria-label',`${5-i} ${i===4?'estrella':'estrellas'}: ${p} %`)});
  const de=notaVista,quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;notaVista=media;if(quieto||de===media)return pon(media);
  const t0=performance.now();(function paso(t){const x=Math.min(1,Math.max(0,(t-t0)/900));pon(de+(media-de)*(1-(1-x)**3));if(x<1)requestAnimationFrame(paso)})(t0);
}
async function verResumen(ya){
  const notas=await bd('resumen_opiniones',{});if(!Array.isArray(notas)||notas.length!==5)return;
  document.querySelector('#opiniones').hidden=false;
  if(ya||!('IntersectionObserver' in window))return pintarResumen(notas);
  pintarResumen([0,0,0,0,0]);const o=new IntersectionObserver(v=>{if(v[0].isIntersecting){o.disconnect();pintarResumen(notas)}},{threshold:.35});o.observe(resumen);
}
addEventListener('calificado',()=>verResumen(true).catch(()=>{}));
// Opiniones: solo las que el cliente autorizó y la empresa aprobó
async function verOpiniones(ya){
  verResumen(ya).catch(()=>{});
  try{
    const l=await bd('opiniones',{});if(!l.length)return;
    document.querySelector('.opiniones').replaceChildren(...l.map(o=>{
      const q=document.createElement('blockquote'),s=document.createElement('p'),t=document.createElement('p'),n=document.createElement('footer');
      s.className='puestas';s.textContent='★'.repeat(o.estrellas);s.setAttribute('role','img');s.setAttribute('aria-label',`${o.estrellas} de 5 estrellas`);t.textContent=o.comentario;n.textContent=`${o.nombre} · ${o.equipo}`;q.append(s,t,n);return q;
    }));
    document.querySelector('#opiniones').hidden=false;
  }catch{/* sin conexión no se muestran */}
}
async function verAntes(){
  try{if(await TH.comparar(document.querySelector('.comparados')))document.querySelector('#antes').hidden=false}catch{/* sin conexión no se muestran */}
}
if('IntersectionObserver' in window){const o=new IntersectionObserver(v=>{if(v[0].isIntersecting){o.disconnect();verOpiniones();verAntes()}},{rootMargin:'900px'});o.observe(consulta)}else{verOpiniones();verAntes()}

// Botón fijo de WhatsApp: sale al pasar la portada y se aparta cuando el formulario está a la vista
const fijo=document.querySelector('.wa-fijo');
if('IntersectionObserver' in window){
const tapado=new Set();
const vigia=new IntersectionObserver(vistas=>{vistas.forEach(v=>v.isIntersecting?tapado.add(v.target):tapado.delete(v.target));fijo.classList.toggle('visible',!tapado.size)});
vigia.observe(document.querySelector('#inicio'));
vigia.observe(document.querySelector('#contact-form'));
vigia.observe(agenda);
}else fijo.classList.add('visible');

// Galería: abre la foto en grande
const visor=document.querySelector('.visor');
const marco=visor.querySelector('figure');
document.querySelectorAll('.obra').forEach(obra=>obra.addEventListener('click',()=>{
  const pie=obra.querySelector('span').textContent;
  const foto=new Image();
  // Primero la liviana; si el celular no la entiende, la de siempre
  foto.onerror=()=>{foto.onerror=null;foto.src=obra.dataset.grande};
  foto.src=obra.dataset.grande.replace('.webp','.avif');
  foto.alt=pie;
  marco.querySelector('img')?.remove();
  marco.prepend(foto);
  marco.querySelector('figcaption').textContent=pie;
  visor.showModal();
}));
visor.addEventListener('click',e=>{if(e.target===visor||e.target.closest('.cerrar'))visor.close()});

// Abierto o cerrado según la hora de Colombia y los festivos
const verHorario=()=>{const h=horario();document.querySelectorAll('.estahora').forEach(p=>{p.textContent=h.texto;p.classList.toggle('si',h.abierto);p.hidden=false})};
verHorario();setInterval(verHorario,60000);
// Máquina varada: la ubicación solo sale en el mensaje que la persona envía por WhatsApp
const varada=document.querySelector('#varada'),varadaNota=document.querySelector('#varadanota');
varada.hidden=!('geolocation' in navigator);
varada.addEventListener('click',()=>{
  varada.disabled=true;varadaNota.textContent='Buscando su ubicación…';
  navigator.geolocation.getCurrentPosition(({coords:c})=>{
    varada.disabled=false;const p=`${c.latitude.toFixed(6)},${c.longitude.toFixed(6)}`,a=document.createElement('a');
    a.href='https://wa.me/573158540467?text='+encodeURIComponent(`EMERGENCIA. Hola, TODOHIDRAULICOS. Mi máquina está varada.\nUbicación: https://www.google.com/maps?q=${p} (precisión: unos ${Math.round(c.accuracy)} m)\nMáquina:\nQué le pasó:`);
    a.target='_blank';a.rel='noopener noreferrer';a.className='subraya';a.textContent='Abrir WhatsApp y enviarla';varadaNota.replaceChildren('Ubicación lista. ',a);a.focus();
  },e=>{varada.disabled=false;varadaNota.textContent=e.code===1?'No hay permiso para ver la ubicación. Actívelo en el navegador o llámenos.':'No pudimos encontrar la ubicación. Encienda el GPS e intente de nuevo, o llámenos.'},{enableHighAccuracy:true,timeout:15000,maximumAge:0});
});

// Avisos y promociones que la empresa pone desde el panel. Se piden cuando la página ya cargó
const novedades=document.querySelector('.novedades');
const verNovedades=async()=>{
  try{
    const l=await bd('novedades_pagina',{});horariosEspeciales(l);verHorario();if(!l.length)return;
    novedades.replaceChildren(...l.slice(0,3).map(n=>{const p=document.createElement('p'),b=document.createElement('b'),s=document.createElement('span');b.textContent=n.titulo;s.textContent=n.texto;p.append(b,' ',s);return p}));
    const c=document.createElement('button');c.type='button';c.textContent='×';c.setAttribute('aria-label','Cerrar avisos');c.addEventListener('click',()=>{novedades.hidden=true;sessionStorage.setItem('th-novedades',JSON.stringify(l))});
    if(sessionStorage.getItem('th-novedades')===JSON.stringify(l))return;
    novedades.append(c);novedades.hidden=false;
  }catch{/* sin conexión: la página sigue igual */}
};
// Saludo según la hora de Colombia, con lo que más se pide a esa hora
{
  const h=new Date(Date.now()-5*36e5).getUTCHours(),s=document.querySelector('#saludo'),dice=h<5||h>=19?'Buenas noches':h<12?'Buenos días':'Buenas tardes',NOM={cilindros:['reparar cilindros','sistemas-hidraulicos'],bombas:['revisar bombas','sistemas-hidraulicos'],mangueras:['armar mangueras','repuestos'],motores:['arreglar motores','motores-diesel'],neumatica:['arreglar sistemas de aire','sistemas-neumaticos'],maquinado:['maquinar piezas','maquinado'],mantenimiento:['hacer mantenimiento','maquinaria-pesada']};
  s.textContent=dice+'.';
  const pedir=()=>bd('taller_vivo',{}).then(t=>{const k=NOM[t.hora||t.pedidos[0]?.s];if(!k)return;const a=document.createElement('a');a.href='/todohidraulicos/servicios/'+k[1];a.className='subraya';a.textContent=k[0];s.replaceChildren(`${dice}. ${t.hora?'A esta hora':'Este mes'} lo que más nos piden es `,a,'.')}).catch(()=>{});
  if(document.readyState==='complete')pedir();else addEventListener('load',()=>setTimeout(pedir,600));
}
if(document.readyState==='complete')verNovedades();else addEventListener('load',()=>setTimeout(verNovedades,300));
