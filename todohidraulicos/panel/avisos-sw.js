// Muestra los avisos aunque el panel esté cerrado. No guarda páginas ni datos
const TEXTO={visita:'Hay una visita nueva por confirmar',pendientes:'Hay pendientes: recuérdeles a los clientes desde «Pendientes y recordatorios»',informe:'Ya está listo el informe del mes pasado',actualizacion:'Hay una versión nueva. Toque aquí: se actualiza sola'};
async function avisar(){
  let clase='';
  try{const r=await fetch('https://wpmeaytoaelkgdtlgcfn.supabase.co/functions/v1/avisos?ultimo',{signal:AbortSignal.timeout(5000)});clase=(await r.json()).clase}catch{/* sin respuesta se muestra un aviso general */}
  return registration.showNotification('TODOHIDRAULICOS',{body:TEXTO[clase]||'Hay algo nuevo en el panel',icon:'/todohidraulicos/img/app-192.png',tag:clase||'aviso',renotify:true});
}
addEventListener('push',e=>e.waitUntil(avisar()));
addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const v=l.find(x=>x.url.includes('/panel'));return v?v.focus():clients.openWindow('/panel')}))});
