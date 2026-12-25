// Guarda las pantallas del panel para que abran sin internet. Con internet siempre se usa la versión publicada.
// Aquí no se guardan datos de clientes ni ventas: solo las páginas, los programas y las fotos del panel
const PRE='th-panel-',conCopia=new Map();
async function copiar(v){
  const n=PRE+v;
  if(await (await caches.open(n)).match('/listo'))return;
  const baja=async u=>{const r=await fetch(u,{cache:'no-cache'});if(!r.ok||r.redirected)throw new Error(u);return r};
  const pagina=await baja('/panel'),html=await pagina.clone().text();
  if(!html.includes(`name="version" content="${v}"`))return;
  const rutas=new Set([...html.matchAll(/(?:src|href)="(\/todohidraulicos\/[^"#?]+\.(?:js|css|webp|png|webmanifest))"/g)].map(x=>x[1]));
  for(const u of [...rutas].filter(x=>x.endsWith('.css')))for(const x of (await (await baja(u)).text()).matchAll(/url\(['"]?([^'")]+)/g)){const f=new URL(x[1],location.origin+u);if(f.origin===location.origin)rutas.add(f.pathname)}
  // Primero baja todo y después lo guarda: nunca queda una copia a medias
  const todo=await Promise.all([...rutas].map(async u=>[u,await baja(u)])),c=await caches.open(n);
  for(const [u,r] of [['/panel',pagina],...todo])await c.put(u,r);
  await c.put('/listo',new Response(''));
  for(const k of await caches.keys())if(k.startsWith(PRE)&&k!==n)await caches.delete(k);
}
async function guardado(ruta,v){
  if(v){const c=await caches.has(PRE+v)&&await caches.open(PRE+v);return c&&await c.match('/listo')?c.match(ruta):undefined}
  for(const k of await caches.keys())if(k.startsWith(PRE)){const c=await caches.open(k);if(await c.match('/listo'))return c.match(ruta)}
}
async function navegar(e){
  try{const r=await fetch(e.request,{signal:AbortSignal.timeout(6000)});if(r.status<500){
    // Si la versión publicada es la misma que ya está guardada, los archivos salen del celular y no se vuelven a pedir
    if(r.ok&&!r.redirected){const v=(await r.clone().text()).match(/name="version" content="([\d.]+)"/)?.[1];if(v&&await guardado('/panel',v))conCopia.set(e.resultingClientId,v)}
    return r}}catch{/* sin internet */}
  const c=await guardado('/panel');
  if(c)conCopia.set(e.resultingClientId,'');
  return c||Response.error();
}
async function archivo(e,ruta){
  // Si la página salió de la copia, sus archivos también: no se mezclan versiones
  if(conCopia.has(e.clientId)){const c=await guardado(ruta,conCopia.get(e.clientId));if(c)return c}
  try{return await fetch(e.request,{signal:AbortSignal.timeout(20000)})}catch{return await guardado(ruta)||Response.error()}
}
// Fotos que llegan con «Compartir»: esperan aquí hasta que la persona escoja dónde guardarlas
async function compartido(e){
  try{
    const l=(await e.request.formData()).getAll('fotos').filter(f=>f instanceof File&&/^image\/[\w.+-]+$/.test(f.type)&&f.size<=3e7).slice(0,10);await caches.delete('th-compartido');const c=await caches.open('th-compartido');
    for(const [i,f] of l.entries())await c.put('/compartido/'+i,new Response(f,{headers:{'Content-Type':f.type}}));
  }catch{/* el panel avisa que no llegó nada */}
  return Response.redirect('/panel?ir=compartido',303);
}
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(clients.claim()));
addEventListener('message',e=>{if(/^[\d.]+$/.test(e.data?.copiar))e.waitUntil(copiar(e.data.copiar).catch(()=>{}))});
addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method==='POST'&&e.request.mode==='navigate'&&u.origin===location.origin&&u.pathname==='/panel'){e.respondWith(compartido(e));return}
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(e.request.mode==='navigate'){if(/^\/panel\/?$/.test(u.pathname))e.respondWith(navegar(e));return}
  if(u.pathname.startsWith('/todohidraulicos/')&&!/\/ocr\/|\/docs\/|version\.json$|\.apk$/.test(u.pathname))e.respondWith(archivo(e,u.pathname));
});
