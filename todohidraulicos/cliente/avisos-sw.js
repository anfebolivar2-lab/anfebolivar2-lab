// Avisos de la cuenta del cliente. El aviso no trae datos: al tocarlo se abre la cuenta que se guardó en este celular
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(clients.claim()));
// Pregunta de qué era el aviso. Si no hay respuesta en 4 segundos, sale el de siempre
async function clase(){
  try{const s=await registration.pushManager.getSubscription();if(!s)return null;
    const r=await fetch('https://wpmeaytoaelkgdtlgcfn.supabase.co/rest/v1/rpc/clase_aviso',{method:'POST',headers:{apikey:'sb_publishable_JrctF5ci2UYOga_jSbCL0w_4CBglUec','Content-Type':'application/json'},body:JSON.stringify({p_destino:s.endpoint}),signal:AbortSignal.timeout(4000)});return r.ok?await r.json():null}catch{return null}
}
addEventListener('push',e=>e.waitUntil((async()=>{
  const x=await clase()==='extrano',base={icon:'/todohidraulicos/img/app-192.png',renotify:true};
  await registration.showNotification(x?'Lo extrañamos en TODOHIDRAULICOS':'TODOHIDRAULICOS',x?{...base,body:'Hace tiempo no revisamos sus máquinas. Toque para agendar una visita.',tag:'extrano',data:'/#visita'}:{...base,body:'Hay novedades en su cuenta. Toque para verlas.',tag:'cuenta'});
})()));
addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{
  if(e.notification.data)return clients.openWindow(e.notification.data);
  const g=await(await caches.open('th-cuenta')).match('/enlace'),x=g?await g.text():'';
  await clients.openWindow('/cliente'+(/^[0-9a-f-]{36}$/i.test(x)?'#cuenta='+x:''));
})())});
