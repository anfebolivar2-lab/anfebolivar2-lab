// Avisos de la cuenta del cliente. El aviso no trae datos: al tocarlo se abre la cuenta que se guardó en este celular
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(clients.claim()));
addEventListener('push',e=>e.waitUntil(registration.showNotification('TODOHIDRAULICOS',{body:'Hay novedades en su cuenta. Toque para verlas.',icon:'/todohidraulicos/img/app-192.png',tag:'cuenta',renotify:true})));
addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{
  const g=await(await caches.open('th-cuenta')).match('/enlace'),x=g?await g.text():'';
  await clients.openWindow('/cliente'+(/^[0-9a-f-]{36}$/i.test(x)?'#cuenta='+x:''));
})())});
