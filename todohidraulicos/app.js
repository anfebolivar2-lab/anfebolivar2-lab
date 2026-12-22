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
  lines.push(`Equipo: ${data.get('equipo')}`,`Servicio: ${data.get('servicio')}`,'',data.get('mensaje'));
  window.open(`https://wa.me/573158540467?text=${encodeURIComponent(lines.join('\n'))}`,'_blank','noopener');
});
document.querySelector('#contact-form button').disabled=false;

// Agendar visita: próximos días hábiles (sin domingos ni festivos de Colombia) y envío por WhatsApp
const DIA=864e5;
const clave=f=>f.toISOString().slice(0,10);
function festivos(a){
  const f=(m,d)=>new Date(Date.UTC(a,m-1,d));
  const mas=(x,n)=>new Date(+x+n*DIA);
  const lunes=x=>mas(x,(8-x.getUTCDay())%7);
  const g=a%19,s=Math.floor(a/100),h=(s-Math.floor(s/4)-Math.floor((8*s+13)/25)+19*g+15)%30;
  const i=h-Math.floor(h/28)*(1-Math.floor(29/(h+1))*Math.floor((21-g)/11));
  const l=i-(a+Math.floor(a/4)+i+2-s+Math.floor(s/4))%7,mes=3+Math.floor((l+40)/44);
  const pascua=f(mes,l+28-31*Math.floor(mes/4));
  return new Set([f(1,1),f(5,1),f(7,20),f(8,7),f(12,8),f(12,25),
    ...[[1,6],[3,19],[6,29],[8,15],[10,12],[11,1],[11,11]].map(([m,d])=>lunes(f(m,d))),
    ...[-3,-2,43,64,71].map(n=>mas(pascua,n))].map(clave));
}
const agenda=document.querySelector('#visita-form');
const horas=agenda.querySelector('.horas');
const pedir=agenda.querySelector('[type=submit]'),aviso=agenda.querySelector('.aviso');
function opcion(nombre,valor,texto,leido){
  const l=document.createElement('label'),r=document.createElement('input'),t=document.createElement('span');
  r.type='radio';r.name=nombre;r.value=valor;r.required=true;t.textContent=texto;
  if(leido)r.setAttribute('aria-label',leido);
  l.append(r,t);
  return l;
}
const fecha=(f,o)=>new Intl.DateTimeFormat('es-CO',{timeZone:'UTC',...o}).format(f);
const mayus=t=>t[0].toUpperCase()+t.slice(1);
const hoy=new Date(clave(new Date(Date.now()-5*36e5)));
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
function verMes(n){
  actual=n;
  meses.forEach((m,k)=>{m.hoja.hidden=k!==n;m.hoja.querySelectorAll('input').forEach(r=>{r.disabled=k!==n&&!r.checked})});
  agenda.querySelector('.mesnombre').textContent=meses[n].nombre;
  antes.disabled=!n;despues.disabled=n===meses.length-1;
}
antes.addEventListener('click',()=>verMes(actual-1));
despues.addEventListener('click',()=>verMes(actual+1));
function verHoras(valor){
  const f=new Date(valor),previa=horas.querySelector('input:checked')?.value;
  const turnos=['8:00 a. m.','10:00 a. m.'];
  if(f.getUTCDay()!==6)turnos.push('2:00 p. m.','4:00 p. m.');
  agenda.querySelector('.elegido').textContent=mayus(fecha(f,{weekday:'long'}))+' '+fecha(f,{day:'numeric',month:'long'});
  horas.replaceChildren(...turnos.map(x=>opcion('hora',x,x)));
  horas.querySelectorAll('input').forEach(r=>{r.checked=r.value===previa});
}
const primero=meses[0].hoja.querySelector('input');
primero.checked=true;verMes(0);verHoras(primero.value);
agenda.addEventListener('input',e=>{
  if(e.target.name==='dia')verHoras(e.target.value);
  pedir.textContent='Solicitar visita por WhatsApp';aviso.textContent='';
});
// Ubicación GPS: solo se pide al tocar el botón y solo viaja en el mensaje de WhatsApp
const ubicar=agenda.querySelector('.ubicar'),gpsNota=agenda.querySelector('.gpsnota'),gpsLinks=agenda.querySelector('.gpslinks');
const gpsAyuda=gpsNota.textContent,lugar=agenda.elements.lugar;
let mapa='';
function ponerMapa(url,nota,boton){
  mapa=url;gpsNota.textContent=nota;ubicar.querySelector('span').textContent=boton;
  gpsLinks.hidden=!url;lugar.required=!url;
  if(url)agenda.querySelector('.gpsver').href=url;
  pedir.textContent='Solicitar visita por WhatsApp';aviso.textContent='';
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
    if(lejos){lugar.required=true;mapa+=` (aproximada, unos ${m} m)`}
  },e=>{
    ubicar.disabled=false;
    gpsNota.textContent=e.code===1?'No hay permiso para ver la ubicación. Actívelo en el navegador o escriba la dirección.':'No pudimos encontrar la ubicación. Encienda el GPS e intente de nuevo, o escriba la dirección.';
  },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
});
agenda.querySelector('.gpsquitar').addEventListener('click',()=>{ponerMapa('',gpsAyuda,'Usar mi ubicación GPS');ubicar.focus()});
agenda.addEventListener('submit',e=>{
  e.preventDefault();
  const d=new FormData(agenda);
  const dia=fecha(new Date(d.get('dia')),{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const texto=['Hola, TODOHIDRAULICOS. Quiero agendar una visita técnica.','',`Día: ${dia}`,`Hora: ${d.get('hora')}`,`Nombre: ${d.get('nombre')}`,`Teléfono: ${d.get('telefono')}`,...(d.get('correo')?[`Correo: ${d.get('correo')}`]:[]),...(d.get('lugar')?[`Lugar: ${d.get('lugar')}`]:[]),...(mapa?[`Ubicación GPS: ${mapa}`]:[]),`Equipo: ${d.get('equipo')}`,'',`Falla: ${d.get('falla')}`,'','Quedo pendiente de la confirmación.'].join('\n');
  window.open(`https://wa.me/573158540467?text=${encodeURIComponent(texto)}`,'_blank','noopener');
  pedir.textContent='Solicitud lista ✓';aviso.textContent='Envíe el mensaje en WhatsApp para que le confirmemos la visita.';
});
pedir.disabled=false;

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
  foto.src=obra.dataset.grande;
  foto.alt=pie;
  marco.querySelector('img')?.remove();
  marco.prepend(foto);
  marco.querySelector('figcaption').textContent=pie;
  visor.showModal();
}));
visor.addEventListener('click',e=>{if(e.target===visor||e.target.closest('.cerrar'))visor.close()});
