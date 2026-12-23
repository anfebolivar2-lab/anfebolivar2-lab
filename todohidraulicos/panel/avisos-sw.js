// Muestra el aviso de visita nueva aunque el panel esté cerrado. No guarda páginas ni datos
addEventListener('push',e=>e.waitUntil(registration.showNotification('TODOHIDRAULICOS',{body:'Hay una visita nueva por confirmar',icon:'/todohidraulicos/img/app-192.png',tag:'visita',renotify:true})));
addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const v=l.find(x=>x.url.includes('/panel'));return v?v.focus():clients.openWindow('/panel')}))});
