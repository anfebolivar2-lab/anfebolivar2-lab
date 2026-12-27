// Trabajar sin internet: recepción y ventas se guardan cifradas en este celular y se suben solas.
// La llave sale de la contraseña de la persona: sin ella nadie puede leer lo guardado
const SIN_RED=['recepcion','venta','inventario','ayudas'],DIAS_COPIA=15;
let boveda=null,desconectado=false,porSubir=[],contactos=[],claveCorta=null,subiendo=false,volviendo=false,hayDatos=false;

const abrirBase=()=>new Promise((si,no)=>{const r=indexedDB.open('th-sin-red',1);r.onupgradeneeded=()=>{r.result.createObjectStore('llaves',{keyPath:'de'});r.result.createObjectStore('datos',{keyPath:'de'});r.result.createObjectStore('cola',{keyPath:'id'})};r.onsuccess=()=>si(r.result);r.onerror=()=>no(r.error)});
async function enBase(tienda,modo,hacer){
  const b=await abrirBase();
  try{return await new Promise((si,no)=>{const t=b.transaction(tienda,modo),r=hacer(t.objectStore(tienda));t.oncomplete=()=>si(r.result);t.onerror=t.onabort=()=>no(t.error)})}finally{b.close()}
}
const leerDe=(t,k)=>enBase(t,'readonly',s=>k?s.get(k):s.getAll()),ponerEn=(t,x)=>enBase(t,'readwrite',s=>s.put(x)),quitarDe=(t,k)=>enBase(t,'readwrite',s=>s.delete(k));
const huellaDe=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('th:'+t.trim().toLowerCase())))].map(b=>b.toString(16).padStart(2,'0')).join('');
async function llaveDe(clave,sal){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(clave),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:sal,iterations:600000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const sellar=async(llave,bytes)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,c:await crypto.subtle.encrypt({name:'AES-GCM',iv},llave,bytes)}};
const romper=(llave,s)=>crypto.subtle.decrypt({name:'AES-GCM',iv:s.iv},llave,s.c);
const sellarJson=(llave,x)=>sellar(llave,new TextEncoder().encode(JSON.stringify(x))),romperJson=async(llave,s)=>JSON.parse(new TextDecoder().decode(await romper(llave,s)));

// ---------- La llave ----------
async function fijarLlave(de,cruda){
  sessionStorage.setItem('th-llave',JSON.stringify({de,k:btoa(String.fromCharCode(...new Uint8Array(cruda)))}));
  boveda={de,llave:await crypto.subtle.importKey('raw',cruda,'AES-GCM',false,['encrypt','decrypt'])};
}
const llaveCruda=()=>{try{const x=JSON.parse(sessionStorage.getItem('th-llave'));return x&&{de:x.de,cruda:Uint8Array.from(atob(x.k),c=>c.charCodeAt(0))}}catch{return null}};
async function guardarLlave(de,cruda,clave){const sal=crypto.getRandomValues(new Uint8Array(16));await ponerEn('llaves',{de,sal,...await sellar(await llaveDe(clave,sal),cruda)})}
// Al entrar con internet: abre la llave de esta persona o crea una
async function prepararBoveda(correo,clave){
  const de=await huellaDe(correo),r=await leerDe('llaves',de);
  if(r)try{await fijarLlave(de,await romper(await llaveDe(clave,r.sal),r));return}catch{
    // Cambió la contraseña en otro equipo: lo que falte por subir se abre con la anterior
    if((await leerDe('cola')).some(x=>x.de===de)){pedirAnterior(de,r,clave);return}
  }
  const cruda=crypto.getRandomValues(new Uint8Array(32));await guardarLlave(de,cruda,clave);await fijarLlave(de,cruda);
}
function pedirAnterior(de,r,clave){
  formulario('Hay registros sin subir',[['anterior','Contraseña anterior','texto',{req:true}]],async d=>{
    let cruda;try{cruda=await romper(await llaveDe(d.anterior,r.sal),r)}catch{throw Object.assign(new Error('clave_respaldo'),{codigo:'clave_respaldo'})}
    await guardarLlave(de,cruda,clave);await fijarLlave(de,cruda);await leerCola();subirCola();
  },{boton:'Abrir y subir',nota:'Su contraseña cambió después de guardar registros sin internet en este celular. Escriba la que usaba antes para poder subirlos.'});
  taparClaves('off');
}
// Al cambiar la contraseña aquí, la misma llave queda guardada con la nueva
async function llaveNueva(clave){const x=llaveCruda();if(x)await guardarLlave(x.de,x.cruda,clave);else if(miCorreo)await prepararBoveda(miCorreo,clave)}

// ---------- La copia para trabajar sin internet: productos, precios y teléfonos de clientes ----------
const diez=t=>String(t||'').replace(/\D/g,'').slice(-10);
function juntarContactos(){
  const m=new Map();
  for(const x of [...ordenes,...visitas,...pedidos.map(p=>({nombre:p.cliente,telefono:p.telefono,creada_en:p.creado_en}))].sort((a,b)=>a.creada_en<b.creada_en?1:-1)){const k=diez(x.telefono),y=m.get(k);if(!y)m.set(k,{nombre:x.nombre,telefono:x.telefono,correo:x.correo||''});else if(!y.correo&&x.correo)y.correo=x.correo}
  return [...m.values()];
}
async function guardarCopia(){
  if(!boveda||!miId||!hayDatos||desconectado||practica)return;
  // La existencia va sin las ventas que faltan por subir: esas se descuentan al abrir
  const act=productos.filter(p=>p.activo).map(p=>({...p,existencia:p.existencia+pendienteDe(p.id)}));
  await ponerEn('datos',{de:boveda.de,...await sellarJson(boveda.llave,{en:Date.now(),cargo,rol,permisos,miId,miNombre,miCorreo,productos:act,precios,descuentos,contactos:menuDe().includes('recepcion')?contactos.slice(0,3000):[]})});
}
async function trasCargar(datos=false){
  hayDatos||=datos;if(desconectado||!hayDatos)return;
  contactos=juntarContactos();pintarSinRed();
  try{
    if(!boveda){const x=llaveCruda();if(x)await fijarLlave(x.de,x.cruda)}
    if(boveda&&!porSubir.length)await leerCola();if(boveda&&datos&&!escritos.length)await leerEscritos();
    await guardarCopia();
  }catch{/* sin espacio o navegación privada: el panel sigue igual */}
  await subirCola();
}
async function entrarConCopia(){
  if(!boveda){const x=llaveCruda();if(!x)return 'nada';await fijarLlave(x.de,x.cruda)}
  const s=await leerDe('datos',boveda.de);if(!s)return 'nada';
  const d=await romperJson(boveda.llave,s);if(Date.now()-d.en>DIAS_COPIA*DIA)return 'vieja';
  cargo=d.cargo;rol=d.rol;permisos=d.permisos;miId=d.miId;miNombre=d.miNombre;miCorreo=d.miCorreo;productos=d.productos;precios=d.precios;descuentos=d.descuentos;contactos=d.contactos;movimientos=[];
  desconectado=true;const puede=menuDe();if(!puede.length){desconectado=false;return 'nada'}
  $('#rol').textContent=CARGOS[cargo];document.body.dataset.rol=rol;document.body.dataset.sin=Object.keys(PERMITE).filter(m=>!tiene(m)).join(' ');document.body.classList.add('desconectado');
  if(!puede.includes(vista))vista=puede[0];
  await leerCola();porSubir.forEach(aplicarVenta);armarMenu();pintarNombre();pintar();
  $('#lnombres').replaceChildren(...contactos.map(c=>el('option',{value:c.nombre})));
  $('#fallo').textContent='';$('#entrada').hidden=true;$('#panel').hidden=false;ver(vista);pintarSinRed();return '';
}
// Entrar sin internet con el mismo correo y contraseña. Devuelve el motivo si no se puede
async function entrarSinRed(correo,clave){
  const de=await huellaDe(correo),r=await leerDe('llaves',de);
  if(!r)return 'No hay internet. Para poder trabajar sin internet, primero entre una vez con internet en este celular.';
  let cruda;try{cruda=await romper(await llaveDe(clave,r.sal),r)}catch{return 'No hay internet y la contraseña no es la última que usó en este celular.'}
  await fijarLlave(de,cruda);const no=await entrarConCopia();
  if(no){boveda=null;sessionStorage.removeItem('th-llave');return no==='vieja'?`Lleva más de ${DIAS_COPIA} días sin entrar con internet. Conéctese una vez para seguir.`:'No hay internet y este celular todavía no tiene la copia. Entre una vez con internet.'}
  claveCorta={correo,clave};return '';
}
const hayRed=()=>fetch('/todohidraulicos/panel/version.json',{cache:'no-store',signal:AbortSignal.timeout(5000)}).then(r=>r.ok,()=>false);
// Recargó la página estando sin internet: si sigue sin él, no se le pide la contraseña otra vez
const seguirSinRed=async()=>!!llaveCruda()&&!await hayRed()&&await entrarConCopia()==='';
function salirDeCopia(){desconectado=false;document.body.classList.remove('desconectado')}
async function volverAInternet(avisa=false){
  if(!desconectado||volviendo)return;
  volviendo=true;
  try{
    if(!sesion){
      if(!claveCorta){
        const hay=await hayRed();
        if(hay&&avisa)cerrarSesion('Volvió el internet. Entre de nuevo para subir lo que guardó.');else if(hay||avisa)tostar(hay?'Volvió el internet. Toque «Reintentar» para entrar y subir lo guardado.':'Todavía no hay internet.');
        return;
      }
      guardar(await pedir('POST','/auth/v1/token?grant_type=password',{email:claveCorta.correo.trim(),password:claveCorta.clave}));
    }
    salirDeCopia();await abrir();claveCorta=null;
    if(sesion&&rol)tostar('Volvió el internet.');
  }catch(x){
    if(x.estado===400){claveCorta=null;tostar('Su contraseña cambió. Salga y entre con la nueva para subir lo guardado.')}
    else if(avisa)tostar('Todavía no hay internet.');
    if(!$('#panel').hidden&&!desconectado)await entrarConCopia();
  }finally{volviendo=false;pintarSinRed()}
}
function limpiarSinRed(){boveda=claveCorta=null;porSubir=[];contactos=[];hayDatos=false;salirDeCopia();sessionStorage.removeItem('th-llave');pintarSinRed();contarGuardados()}
async function contarGuardados(){
  const p=$('#guardados');
  try{const n=(await leerDe('cola')).length;p.textContent=n?`En este celular hay ${n} ${n===1?'registro':'registros'} sin subir. Entre con la misma cuenta que los guardó.`:''}catch{p.textContent=''}
}

// ---------- La fila de lo que falta por subir ----------
const provisional=id=>'P-'+id.slice(0,4).toUpperCase();
async function leerCola(){
  const l=[];
  for(const x of await leerDe('cola'))if(x.de===boveda.de)try{l.push({...await romperJson(boveda.llave,x.dato),id:x.id,en:x.en,guardado:x.guardado,fallo:x.fallo,archivos:x.archivos.length})}catch{/* de otra llave */}
  porSubir=l.sort((a,b)=>a.en-b.en);pintarSinRed();
}
const cambiarCola=async(id,d)=>{const x=await leerDe('cola',id);if(x)await ponerEn('cola',{...x,...d})};
async function encolar(clase,filas,archivos=[]){
  if(practica)throw noVale('En el modo de práctica no se guarda nada.');
  if(!boveda){const x=llaveCruda();if(x)await fijarLlave(x.de,x.cruda);else throw new Error('sin_llave')}
  const id=clase==='orden'?filas[0].id:filas[0].grupo,en=Date.now(),sellos=[];
  for(const f of archivos){const b=f.video||f.foto;sellos.push({nombre:crypto.randomUUID(),lado:f.lado||0,tipo:b.type,...await sellar(boveda.llave,await b.arrayBuffer())})}
  await ponerEn('cola',{id,de:boveda.de,en,dato:await sellarJson(boveda.llave,{clase,filas}),archivos:sellos});
  navigator.storage?.persist?.().catch(()=>{});
  const n={id,en,clase,filas,archivos:sellos.length};porSubir.push(n);aplicarVenta(n);pintarSinRed();return n;
}
// Las ventas sin subir ya se ven y ya descuentan en este celular
const pendienteDe=p=>movimientos.filter(m=>m.porsubir&&m.producto_id===p).reduce((a,m)=>a+m.cantidad,0);
function aplicarVenta(x){
  if(x.clase!=='venta'||x.guardado)return;
  for(const f of x.filas){
    if(movimientos.some(m=>m.id===f.id))continue;
    const p=producto(f.producto_id),queda=(p?.existencia||0)-f.cantidad;
    productos=productos.map(y=>y.id===f.producto_id?{...y,existencia:queda}:y);
    movimientos.unshift({orden_id:null,pedido_id:null,nota:null,anulado_en:null,...f,queda,creado_en:new Date(x.en).toISOString(),creado_por:miId,porsubir:true});
  }
}
async function subirUno(x){
  const orden=x.clase==='orden',tabla=orden?'ordenes':'movimientos';let nueva=null;
  if(!x.guardado){
    // Si ya había subido y solo se perdió la respuesta, no se repite
    const ya=await api('GET',`/rest/v1/${tabla}?select=*&id=in.(${x.filas.map(f=>f.id).join()})`),en=new Date(x.en).toISOString();
    const n=ya.length?ya:await api('POST','/rest/v1/'+tabla,x.filas.map(f=>({...f,[orden?'creada_en':'creado_en']:en})));
    x.guardado=true;await cambiarCola(x.id,{guardado:true,fallo:null});
    if(orden){nueva=n[0];ordenes=[nueva,...ordenes.filter(o=>o.id!==nueva.id)]}
  }
  const r=await leerDe('cola',x.id);
  if(r?.archivos?.length&&sinWifi()&&!subeYa)return nueva; // las fotos esperan el wifi
  for(const a of r?.archivos||[]){
    const video=a.tipo.startsWith('video/'),b=new Blob([await romper(boveda.llave,a)],{type:a.tipo});
    try{await api('POST',video?`/storage/v1/object/videos/${x.id}/${a.nombre}.${FINES[a.tipo]}`:`/storage/v1/object/equipos/${x.id}/${a.lado}-${a.nombre}.jpg`,b)}catch(e){if(!/already exists/i.test(e.message))throw e}
    r.archivos=r.archivos.filter(y=>y.nombre!==a.nombre);await cambiarCola(x.id,{archivos:r.archivos});
  }
  await quitarDe('cola',x.id);return nueva;
}
let subeYa=false;
// Fotos de una orden que ya existe: quedan cifradas en la misma fila
async function fotosAEspera(id,o,lista){
  const x=await leerDe('cola',id),sellos=x?.archivos||[];
  for(const f of lista){const b=f.video||f.foto;sellos.push({nombre:crypto.randomUUID(),lado:f.lado||0,tipo:b.type,...await sellar(boveda.llave,await b.arrayBuffer())})}
  await ponerEn('cola',x?{...x,archivos:sellos}:{id,de:boveda.de,en:Date.now(),guardado:true,dato:await sellarJson(boveda.llave,{clase:'orden',filas:[{id,equipo:o?.equipo||'',nombre:o?.nombre||'',telefono:o?.telefono||''}]}),archivos:sellos});
  await leerCola();
}
async function subirCola(todos=false){
  if(practica||subiendo||desconectado||!sesion||!boveda||!porSubir.length)return;
  subiendo=true;subeYa=todos;pintarSinRed();const hechas=[];let n=0;
  const recorrer=async()=>{
    await leerCola();
    for(const x of [...porSubir]){
      if(x.fallo&&!todos)continue;
      try{const o=await subirUno(x);if(!await leerDe('cola',x.id))n++;if(o)hechas.push(`${provisional(o.id)} quedó como ${ot(o)}`)}
      catch(e){
        if(!e.estado||e.estado===401||e.estado===429||e.estado>=500)break;
        await cambiarCola(x.id,{fallo:e.message==='sin_existencia'?'El inventario ya no tiene esa cantidad. Corrija la existencia del producto (Entrada o Conteo) y reintente.':mensaje(e)});
      }
    }
  };
  try{
    if(navigator.locks)await navigator.locks.request('th-cola',{ifAvailable:true},l=>l&&recorrer());else await recorrer();
    if(sesion){await leerCola();if(n){await traerInventario();pintar();guardarCopia().catch(()=>{});tostar(hechas.length?`Subido. ${hechas.join('. ')}.`:n===1?'Se subió 1 registro.':`Se subieron ${n} registros.`)}}
  }catch{/* se intenta en un minuto */}
  subiendo=subeYa=false;pintarSinRed();
}
function verCola(){
  const cual=x=>x.clase==='orden'?`${provisional(x.id)} · ${x.filas[0].equipo}`:'Venta · '+pesos(total(x.filas));
  detalle('Guardado en este celular',[],porSubir.length&&!desconectado?[boton('Subir ahora',()=>{X.close();subirCola(true)},'fuerte')]:[],el('div',{className:'lista'},...porSubir.length?porSubir.map(x=>fichita(cual(x),x.fallo?'Revisar':'Por subir',[
    x.clase==='orden'?x.filas[0].nombre+' · '+x.filas[0].telefono:x.filas.map(f=>producto(f.producto_id)&&`${cuanto(f.cantidad,producto(f.producto_id))} de ${producto(f.producto_id).nombre}`).filter(Boolean).join(', '),
    momento(x.en),x.archivos&&`${x.archivos} ${x.archivos===1?'foto o video':'fotos o videos'}`,x.fallo],
    ...x.fallo?[boton('Quitar',()=>confirm('¿Quitar este registro de este celular? No se sube y no se puede recuperar.')&&descartar(x),'peligro')]:[])):[vacio('Todo está subido.')]));
}
async function descartar(x){await quitarDe('cola',x.id);await leerCola();X.close();try{await traerInventario()}catch{/* se corrige al volver internet */}pintar();tostar('Quitado de este celular.')}
function pintarSinRed(){
  const c=$('#sinred'),n=porSubir.length,mal=porSubir.filter(x=>x.fallo).length;c.hidden=!desconectado&&!n;if(c.hidden){c.replaceChildren();return}
  c.replaceChildren(el('p',{},el('b',{textContent:desconectado?'Sin internet. ':subiendo?'Subiendo… ':''}),[desconectado&&'Puede recibir equipos y vender. Todo queda en este celular y se sube solo.',n&&`${n} ${n===1?'registro':'registros'} por subir${mal?`, ${mal} por revisar`:''}.`].filter(Boolean).join(' ')),
    el('div',{className:'par'},...n?[boton('Ver',verCola)]:[],...desconectado?[boton('Reintentar',()=>volverAInternet(true))]:subiendo?[]:[boton('Subir ahora',()=>subirCola(true))]));
}
addEventListener('online',()=>{if(desconectado)volverAInternet();else if(sesion&&rol)cargar().catch(()=>{})});
setInterval(()=>{if(desconectado&&navigator.onLine)volverAInternet()},30000);

// ---------- Recepción sin internet ----------
async function recibirSinRed(fila,archivos){
  const x=await encolar('orden',[fila],archivos);
  detalle('Equipo guardado en este celular',[['Código provisional',provisional(x.id)],['Cliente',fila.nombre],['Equipo',fila.equipo],['Qué sigue','Escriba este código en el equipo. Cuando vuelva el internet se sube solo, con sus fotos, y sale el número de orden.']],[]);
}
// Cliente frecuente: con el teléfono o el nombre se llena lo demás
const buscarContacto=(k,v)=>contactos.find(c=>k==='telefono'?diez(v).length>6&&diez(c.telefono)===diez(v):plano(c.nombre)===plano(v.trim()));
for(const k of ['telefono','nombre'])FA[k].addEventListener('change',()=>{
  const c=buscarContacto(k,FA[k].value),a=$('#frecuente');a.textContent='';if(!c)return;
  for(const y of ['nombre','telefono','correo'])if(!FA[y].value.trim())FA[y].value=c[y];
  a.textContent='Cliente frecuente: '+c.nombre+'. Revise que los datos estén bien.';
});
FA.addEventListener('reset',()=>{$('#frecuente').textContent=''});

// ---------- Venta rápida de mostrador ----------
const FVR=$('#fventa');opciones(FVR.medio,{...MEDIOS,mixto:MEDIOS.mixto,saldo:MEDIOS.saldo});
async function registrarVenta(l,medio,cliente,mas={}){
  const grupo=crypto.randomUUID(),partes=repartir(l.map(i=>i.v),mas.reparto),filas=l.map((i,k)=>({id:crypto.randomUUID(),producto_id:i.p,sede:miSede(),tipo:'venta',cantidad:i.c,valor:i.v,medio,cliente,grupo,...mas,...partes&&{reparto:partes[k]}}));
  try{
    const n=await api('POST','/rest/v1/movimientos',filas);
    for(const m of n){movimientos.unshift(m);productos=productos.map(p=>p.id===m.producto_id?{...p,existencia:m.queda}:p)}
    guardarCopia().catch(()=>{});return {filas:n,subida:true};
  }catch(e){
    if(e.estado)throw e;
    if(medio==='saldo')throw noVale('Sin internet no se puede usar el saldo a favor.');
    for(const p of new Set(l.map(i=>i.p)))if(total(l.filter(i=>i.p===p),i=>i.c)>producto(p).existencia)throw Object.assign(new Error('sin_existencia'),{estado:400});
    const x=await encolar('venta',filas);return {filas:movimientos.filter(m=>m.grupo===x.id),subida:false};
  }
}
const itemsV=()=>itemsP($('#itemsv')),valorV=()=>total(itemsV(),i=>Math.round(i.c*i.v));
function totalV(){const t=valorV(),p=+FVR.paga.value;faltaMixto(t);$('#totalv').textContent='Total: '+pesos(t);$('#cambio').textContent=!p||!t?'':p>=t?'Cambio: '+pesos(p-t):'Faltan '+pesos(t-p)}
const otraV=()=>filaP($('#itemsv'),totalV);
$('#otrov').addEventListener('click',()=>{if($('#itemsv').children.length<30)otraV().querySelector('input').focus()});
FVR.addEventListener('input',totalV);
FVR.medio.addEventListener('change',()=>{const e=FVR.medio.value==='efectivo';FVR.paga.closest('label').hidden=!e;if(!e)FVR.paga.value='';verMedio()});
FVR.addEventListener('reset',()=>setTimeout(()=>{$('#itemsv').replaceChildren();otraV();FVR.paga.closest('label').hidden=false;verMedio();FVR.querySelector('.error').textContent='';totalV()}));
FVR.addEventListener('submit',async e=>{
  e.preventDefault();
  const l=itemsV(),b=FVR.querySelector('.fuerte'),a=FVR.querySelector('.error');if(b.disabled)return;
  if(l.some(i=>!i.p)){a.textContent='Elija cada producto de la lista.';return}
  let mas;try{mas=pagoVenta(valorV())}catch(x){a.textContent=mensaje(x);return}
  if(!mas)return;
  b.disabled=true;a.textContent='Guardando…';
  try{
    const r=await registrarVenta(l.map(i=>({p:i.p,c:i.c,v:Math.round(i.c*i.v)})),FVR.medio.value,FVR.cliente.value.trim()||null,mas);
    if(mas.telefono)await traerSaldos();
    FVR.reset();a.textContent='';pintar();tostar(r.subida?'Venta guardada.':'Venta guardada en este celular. Se sube sola cuando vuelva el internet.');
  }catch(x){a.textContent=x.message==='sin_llave'?SIN_LLAVE:mensaje(x);if(x.message==='sin_existencia'&&conInv()&&!desconectado)ofrecerConteo(l)}
  b.disabled=false;
});
const SIN_LLAVE='No hay internet. Para guardar sin internet, salga y entre una vez con internet en este celular.';
function pintarVentas(){
  if(rol==='tecnico')return;
  const m=new Map(),r=diasDe.venta;$('#titulolventas').textContent=r?'Ventas':'Ventas de hoy';
  for(const x of porDias('venta',ventas().filter(x=>!x.pedido_id),x=>x.creado_en))if(r||enBogota(x.creado_en)===HOY()){const k=x.grupo||x.id;m.set(k,[...m.get(k)||[],x])}
  const l=[...m.values()];$('#totalhoy').textContent=l.length?`${l.length} ${l.length===1?'venta':'ventas'} · ${pesos(total(l.flat()))}`:'';
  $('#lventas').replaceChildren(...l.length?l.slice(0,100).map(v=>fichita(v[0].cliente||'Venta de mostrador',pesos(total(v)),[v.map(detalleVenta).filter(Boolean).join(' · '),`${momento(v[0].creado_en)} · ${medioDicho(v)}`,devueltoDe(v)&&'Devuelto: '+pesos(devueltoDe(v)),v[0].porsubir&&'Por subir: está guardada en este celular'],boton('Comprobante PDF',()=>crearArchivo(()=>pdfVenta(v),$('#fallo'))),...v[0].porsubir||!v.some(x=>porDevolver(x)>0)?[]:[boton('Devolver o cambiar',()=>devolverVenta(v))],...rol==='administrador'&&!v[0].porsubir&&!devueltoDe(v)?[boton('Anular venta',()=>anularTodaVenta(v))]:[])):[nadaPorDias('venta','Hoy no hay ventas de mostrador.')]);
}
MODULOS.push([pintarVentas,[]]);otraV();totalV();

// La copia de las pantallas. Solo en la dirección publicada
if('serviceWorker' in navigator&&/^\/panel\/?$/.test(location.pathname))navigator.serviceWorker.register('/todohidraulicos/panel/copia-sw.js',{scope:'/panel'}).then(()=>navigator.serviceWorker.ready).then(r=>{if(navigator.onLine)r.active.postMessage({copiar:MIA})}).catch(()=>{});
contarGuardados();
