// Lo que solo tiene la aplicación instalada: fotos que llegan con «Compartir» y la tarjeta de la pantalla del celular

// ---------- Fotos que llegan desde la galería o WhatsApp ----------
// copia-sw.js las guarda en el celular por un momento; aquí se leen y se quitan de una vez
async function abrirCompartido(){
  let l=[];
  try{const c=await caches.open('th-compartido');for(const k of await c.keys()){const r=await c.match(k),b=await r.blob();l.push(new File([b],'foto',{type:r.headers.get('Content-Type')||b.type}));await c.delete(k)}}catch{/* este navegador no guarda copias */}
  if(!l.length){tostar('No llegó ninguna foto. Compártala otra vez.');return}
  const caja=el('div',{className:'fotos'}),puede=menuDe().includes('taller')||menuDe().includes('recepcion');
  const enOrden=()=>{X.close();setTimeout(()=>conOrden('¿En cuál orden la guarda?',async o=>{
    const f=(await Promise.all(l.map(x=>sellarFoto(x).catch(()=>null)))).filter(Boolean).map(foto=>({foto,lado:9}));
    if(!f.length){tostar('No se pudieron leer esas fotos. Use JPG o PNG.');return}
    tostar('Guardando…');await subirFotos(o.id,[...(faltan.get(o.id)||[]),...f]);tostar(faltan.get(o.id)?.length?'No subieron todas. Abra la orden y toque «Reintentar».':`Quedó en la orden ${ot(o)}.`);
  }),50)};
  const nuevo=()=>{X.close();ver('recepcion');scrollTo(0,0);recibirFotos(l)};
  if(!puede){tostar('Su perfil no guarda fotos en las órdenes.');return}
  detalle(l.length===1?'Llegó una foto':`Llegaron ${l.length} fotos`,[],[boton('Guardar en una orden',enOrden,'fuerte'),...menuDe().includes('recepcion')?[boton('Recibir un equipo nuevo',nuevo)]:[]],caja);
  for(const x of l)dibujar(x,500).then(c=>{c.setAttribute('role','img');c.setAttribute('aria-label','Foto compartida');caja.append(c)}).catch(()=>{});
}

// ---------- Tarjeta en la pantalla del celular ----------
// La aplicación 1.3 abre el panel con ?app=4. Se le mandan tres renglones como un aviso que ella no muestra: los escribe en la tarjeta
const APP=(()=>{try{const v=+new URLSearchParams(location.search).get('app');if(v>=4)sessionStorage.setItem('th-app',v);return +sessionStorage.getItem('th-app')||0}catch{return 0}})();
let tarjetaPuesta='',esperaTarjeta=0;
function renglonesTarjeta(){
  const l=[],h=HOY();
  if(menuDe().includes('taller')){const t=ordenes.filter(o=>!['entregado','anulado'].includes(o.estado));l.push(`Equipos en el taller: ${t.length}`,`Listos para entregar: ${t.filter(o=>o.estado==='listo').length}`)}
  if(menuDe().includes('agenda'))l.push(`Visitas de hoy: ${visitas.filter(v=>v.fecha===h&&v.estado==='confirmada').length}`);
  if(APARATO.tarjetaventas&&oficina())l.unshift(`Ventas de hoy: ${pesos(total(ventas().filter(v=>enBogota(v.creado_en)===h)))}`);
  return l.slice(0,4);
}
async function ponerTarjeta(l){
  if(APP<4||!('Notification' in window)||Notification.permission!=='granted')return;
  const t=l.join('\n');if(t===tarjetaPuesta)return;
  try{const r=await navigator.serviceWorker.getRegistration('/panel');if(!r?.active)return;tarjetaPuesta=t;await r.showNotification('Tarjeta',{body:t||'-',tag:'th-tarjeta',silent:true});for(const n of await r.getNotifications({tag:'th-tarjeta'}))n.close()}catch{tarjetaPuesta=''}
}
function pintarTarjeta(){if(APP<4||!rol||viendoComo||practica)return;clearTimeout(esperaTarjeta);esperaTarjeta=setTimeout(()=>rol&&ponerTarjeta(renglonesTarjeta()),1500)}
const borrarTarjeta=()=>{clearTimeout(esperaTarjeta);ponerTarjeta([])};
MODULOS.push([pintarTarjeta,[]]);
function ajustesTarjeta(){
  formulario('Tarjeta del celular',[...oficina()?[['ventas','Mostrar las ventas de hoy','si',{valor:!!APARATO.tarjetaventas}]]:[]],async d=>{
    if(await Notification.requestPermission()!=='granted')throw noVale('Dé permiso de avisos a la aplicación: sin eso no se puede escribir en la tarjeta.');
    guardarGusto({tarjetaventas:!!d.ventas});tarjetaPuesta='';pintarTarjeta();
  },{boton:'Usar la tarjeta',nota:'Para ponerla: deje el dedo en la pantalla de inicio del celular, toque «Widgets» y busque Todohidraulicos. Se actualiza cada vez que abre la aplicación. Cualquiera que vea su celular la puede leer.'});
}
