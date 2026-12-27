// Muestra los avisos aunque el panel esté cerrado. No guarda páginas ni datos
const TEXTO={visita:'Hay una visita nueva por confirmar',pendientes:'Hay pendientes: recuérdeles a los clientes desde «Pendientes y recordatorios»',informe:'Ya está listo el informe del mes pasado',actualizacion:'Hay una versión nueva. Toque aquí: se actualiza sola'};
// La llave de este aparato solo sirve para ver y confirmar la visita más nueva. Se apaga si bloquean el aparato
const BD='https://wpmeaytoaelkgdtlgcfn.supabase.co/rest/v1/rpc/',CLAVE='sb_publishable_JrctF5ci2UYOga_jSbCL0w_4CBglUec';
const llave=()=>new Promise(si=>{const r=indexedDB.open('th-aviso',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onerror=()=>si(null);r.onsuccess=()=>{const g=r.result.transaction('k').objectStore('k').get('llave');g.onsuccess=()=>{r.result.close();si(g.result||null)};g.onerror=()=>si(null)}});
const pide=async(f,d)=>{const r=await fetch(BD+f,{method:'POST',headers:{apikey:CLAVE,'Content-Type':'application/json'},body:JSON.stringify(d),signal:AbortSignal.timeout(6000)});return r.ok?r.json():null};
async function visita(){try{const k=await llave();return k&&await pide('aviso_visita',{p_llave:k})}catch{return null}}
async function confirmar(id){
  let ok=false;try{const k=await llave();ok=!!k&&await pide('confirmar_aviso',{p_llave:k,p_visita:id})===true}catch{/* sin internet */}
  return registration.showNotification(ok?'Visita confirmada':'No se pudo confirmar',{body:ok?'Quedó confirmada en la agenda.':'Ábrala en el panel: puede que ya la hayan atendido.',icon:'/todohidraulicos/img/app-192.png',tag:'respuesta'});
}
async function avisar(){
  let clase='';
  try{const r=await fetch('https://wpmeaytoaelkgdtlgcfn.supabase.co/functions/v1/avisos?ultimo',{signal:AbortSignal.timeout(5000)});clase=(await r.json()).clase}catch{/* sin respuesta se muestra un aviso general */}
  // Uno por tema: el nuevo reemplaza al anterior y dice cuántos van
  const tag=clase||'aviso',antes=(await registration.getNotifications({tag}).catch(()=>[]))[0],n=(antes?.data?.n||0)+1,v=clase==='visita'?await visita():null;
  const body=v?`${v.nombre}: ${new Date(v.fecha+'T12:00:00Z').toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'})}, ${v.hora}.${v.faltan>1?` Hay ${v.faltan} visitas por confirmar.`:''}`:(TEXTO[clase]||'Hay algo nuevo en el panel')+(n>1?` (${n} avisos)`:'');
  return registration.showNotification(v?'Visita nueva por confirmar':'TODOHIDRAULICOS',{body,icon:'/todohidraulicos/img/app-192.png',tag,renotify:true,data:{n,id:v?.id},actions:v?[{action:'confirmar',title:'Confirmar'},{action:'ver',title:'Ver'}]:[]});
}
addEventListener('push',e=>e.waitUntil(avisar()));
addEventListener('notificationclick',e=>{e.notification.close();if(e.action==='confirmar'&&e.notification.data?.id){e.waitUntil(confirmar(e.notification.data.id));return}e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const v=l.find(x=>x.url.includes('/panel'));return v?v.focus():clients.openWindow('/panel')}))});
