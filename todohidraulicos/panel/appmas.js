// La aplicación y la seguridad: aparatos, segunda aprobación, registro de consultas, cambios cruzados, escáner único, llenar hablando, idioma y recorrido por cargo
Object.assign(AVISOS,{falta_segunda:'Esto necesita que otra persona de administración lo apruebe.',otra_persona_aprueba:'La debe aprobar otra persona, no quien la pidió.'});

// ---------- Celular perdido ----------
const miAparato=()=>{let k=localStorage.getItem('th-aparato');if(!k){k=crypto.randomUUID();localStorage.setItem('th-aparato',k)}return k};
let aparatoListo='';
async function borrarDeAqui(){
  const k=miAparato();sessionStorage.clear();for(const x of Object.keys(localStorage))if(x.startsWith('th-'))localStorage.removeItem(x);localStorage.setItem('th-aparato',k);
  for(const n of ['th-sin-red','th-aviso'])indexedDB.deleteDatabase(n);try{const r=await navigator.serviceWorker?.getRegistration('/todohidraulicos/panel/');await (await r?.pushManager?.getSubscription())?.unsubscribe()}catch{/* no tenía avisos */}
}
const APAGADO='Este aparato fue bloqueado. Se quitó lo que tenía guardado. Hable con la administración.';
async function revisarAparato(){
  if(!sesion||!rol||desconectado||viendoComo||practica||aparatoListo===miId)return;aparatoListo=miId;
  try{
    if(await api('POST','/rest/v1/rpc/mi_aparato',{p_id:miAparato(),p_nombre:aparato(navigator.userAgent)})===true){await borrarDeAqui();cerrarSesion(APAGADO);return}
    if(await verPush()&&rol!=='tecnico'&&tiene('agenda')){const l=await api('POST','/rest/v1/rpc/llave_aviso',{p_id:miAparato()});if(l)guardarLlaveAviso(l)}
  }catch{aparatoListo=''}
}
const guardarLlaveAviso=l=>{const r=indexedDB.open('th-aviso',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>{const t=r.result.transaction('k','readwrite');t.objectStore('k').put(l,'llave');t.oncomplete=()=>r.result.close()}};
// Antes de entrar: si lo bloquearon mientras estaba apagado, lo guardado se quita al abrir
if(localStorage.getItem('th-aparato'))fetch(BD+'/rest/v1/rpc/aparato_bloqueado',{method:'POST',headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json'},body:JSON.stringify({p_id:miAparato()})}).then(r=>r.ok?r.json():false).then(async si=>{if(si===true){await borrarDeAqui();cerrarSesion(APAGADO)}}).catch(()=>{});
async function verAparatos(){
  let l;try{l=await api('POST','/rest/v1/rpc/ver_aparatos',{})}catch(e){tostar(mensaje(e));return}
  detalle('Celular perdido',[],[],el('p',{className:'nota',textContent:'Al bloquear un aparato se cierra su sesión, no puede volver a entrar y se quita lo que tenía guardado apenas tenga internet. Si tenía registros sin subir, se pierden.'}),el('div',{className:'lista'},...l.length?l.map(a=>fichita(a.nombre,a.bloqueado_en?'Bloqueado':a.id===miAparato()?'Este aparato':'',[nombreDe(a.persona_id),a.bloqueado_en?'Bloqueado el '+momento(a.bloqueado_en):'Último uso: '+momento(a.visto_en)],...a.id===miAparato()?[]:a.bloqueado_en?jefe()?[boton('Volver a permitirlo',()=>pon(a,false))]:[]:[boton('Bloquear',()=>confirm(`¿Bloquear ${a.nombre}${nombreDe(a.persona_id)?' de '+nombreDe(a.persona_id):''}? Se cierra su sesión y se quita lo guardado allá.`)&&pon(a,true),'peligro')])):[vacio('Todavía no hay aparatos registrados. Salen cuando cada persona entra.')]));
  const pon=(a,si)=>intentar(()=>api('POST','/rest/v1/rpc/bloquear_aparato',{p_id:a.id,p_si:si}),si?'Aparato bloqueado. Si se lo robaron, cambie también la contraseña.':'Ya puede volver a entrar.').then(ok=>ok&&verAparatos());
}
// ---------- Ingresos que fallan ----------
{const antes=pedir;pedir=async function(m,r,d){try{return await antes(m,r,d)}catch(e){if(e.estado===400&&r.includes('grant_type=password')&&d?.email)antes('POST','/rest/v1/rpc/anotar_fallo',{p_correo:d.email}).catch(()=>{});throw e}}}

// ---------- Quién miró un dato ----------
const mirada=(que,cual)=>{if(sesion&&rol&&!desconectado&&!practica&&!viendoComo&&cual)api('POST','/rest/v1/rpc/anotar_mirada',{p_que:que,p_cual:String(cual).slice(0,120)}).catch(()=>{})};
{const a=verHoja,b=verCliente,c=crearArchivo;verHoja=function(id){mirada('Hoja de vida',nombreDe(id));return a(id)};verCliente=function(x,...y){mirada('Ficha de cliente',x?.nombre);return b(x,...y)};crearArchivo=async function(...x){await c(...x);if(D.open&&listo)mirada('Archivo descargado',listo.name)}}
async function verMiradas(){
  let l;try{l=await api('POST','/rest/v1/rpc/ver_miradas',{p_desde:suma(HOY(),-30)})}catch(e){tostar(mensaje(e));return}
  const q=el('input',{type:'search',autocomplete:'off'}),c=el('div',{className:'lista'}),pinta=()=>{const z=plano(q.value),v=l.filter(m=>plano([nombreDe(m.persona_id),m.que,m.cual].join(' ')).includes(z)).slice(0,100);c.replaceChildren(...v.length?v.map(m=>fichita(nombreDe(m.persona_id)||'Usuario retirado',m.que,[m.cual,momento(m.en)])):[vacio('No hay consultas en estos 30 días.')])};
  q.addEventListener('input',pinta);pinta();detalle('Quién miró un dato',[['Consultas en 30 días',String(l.length)]],[],campoL('Buscar persona o dato',q),c,el('p',{className:'nota',textContent:'Se anotan las hojas de vida, las fichas de clientes y los archivos descargados. Se guardan un año.'}));
}

// ---------- Dos personas para lo delicado y cambios cruzados ----------
let segundas1=[],segundasEn=0;
const quienCambia=(t,id)=>t==='pagos'?(p=>p&&`Anular pago de ${pesos(p.valor)} · ${(o=>o?ot(o):'')(ordenes.find(o=>o.id===p.orden_id))}`)(pagos.find(x=>x.id===id)):t==='gastos'?(g=>g&&`Anular gasto de ${pesos(g.valor)} del ${fechaDia(g.fecha)}`)(gastos.find(x=>x.id===id)):(c=>c&&`Cambiar la cuenta ${c.banco} ${c.numero}`)(cuentasPago.find(x=>x.id===id));
function pedirSegunda(tabla,fila){
  formulario('Pedir la segunda aprobación',[['motivo','Por qué hay que hacerlo','largo',{req:true,max:300}]],async d=>{await api('POST','/rest/v1/segundas',{tabla,fila,que:quienCambia(tabla,fila)||'Cambio delicado',motivo:d.motivo});segundasEn=0;tostar('Pedida. Cuando otra persona la apruebe, repita la acción antes de 24 horas.');traerSegundas()},{boton:'Pedir aprobación',nota:'La administración activó la doble aprobación para anular pagos y gastos, y para cambiar las cuentas donde pagan los clientes.'});
}
async function traerSegundas(){
  if(!sesion||rol==='tecnico'||desconectado||practica||Date.now()-segundasEn<6e4)return;segundasEn=Date.now();
  try{const l=await api('GET','/rest/v1/segundas?usada_en=is.null&order=creada_en.desc&limit=30');segundas1=Array.isArray(l)?l.filter(s=>s.que&&s.pide):[];pintarCartelera()}catch{/* sin conexión */}
}
{const antes=pintarCartelera;pintarCartelera=function(){
  antes();const c=$('#porleer');if(!c||!rol)return;const un=864e5,pon=f=>{c.prepend(f);c.hidden=false};
  for(const s of segundas1){
    if(jefe()&&s.pide!==miId&&!s.respondida_en&&Date.now()-new Date(s.creada_en)<7*un){const r=si=>intentar(()=>api('POST','/rest/v1/rpc/responder_segunda',{p_id:s.id,p_si:si}),si?'Aprobada.':'No aprobada.').then(ok=>{if(ok){segundas1=segundas1.filter(x=>x!==s);pintarCartelera()}});pon(fichita('Necesita su aprobación','',[s.que,`${nombreDe(s.pide)||'Alguien del equipo'}: ${s.motivo}`],boton('Aprobar',()=>r(true),'fuerte'),boton('No aprobar',()=>r(false))))}
    else if(s.pide===miId&&s.respondida_en&&Date.now()-new Date(s.respondida_en)<un)pon(fichita(s.aprobada?'Aprobada: ya puede hacerlo':'No la aprobaron','',[s.que,nombreDe(s.aprueba)]));
  }
  if(!localStorage.getItem('th-tutorial-'+miId)&&miId&&!viendoComo)pon(fichita('¿Primera vez aquí?','',['Un recorrido corto con lo que usted usa.'],boton('Empezar',()=>tutorial(),'fuerte'),boton('Ahora no',()=>{localStorage.setItem('th-tutorial-'+miId,'1');pintarCartelera()})));
}}
const igualJ=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null),CAMPOX={nombre:'Nombre',telefono:'Teléfono',correo:'Correo',equipo:'Equipo',falla:'Falla',diagnostico:'Diagnóstico',solucion:'Solución',nota:'Nota',valor:'Valor',estado:'Estado',prometida:'Fecha prometida',ubicacion:'Ubicación',tecnico_id:'Técnico',responsable_id:'Responsable',fecha:'Fecha',hasta:'Hasta',hora:'Hora',lugar:'Lugar',titulo:'Título',persona_id:'Persona',marca:'Marca',modelo:'Modelo',serie:'Serie'};
const muestraX=(k,v)=>v==null||v===''?'Vacío':/_id$/.test(k)?nombreDe(v)||'Otra persona':k==='estado'?TALLER[v]||NOMBRES[v]||v:k==='valor'?pesos(v):typeof v==='object'?Object.entries(v).slice(0,8).map(([a,b])=>`${a}: ${typeof b==='object'?'…':b}`).join(' · '):typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)?fechaDia(v):String(v);
// Pregunta con cuál se queda. Devuelve los campos que ganan los suyos
function escogerCambio(l){
  return new Promise(si=>{
    const d=el('dialog',{className:'ap-cruce'}),f=el('form',{method:'dialog'}),g=l.map(([k,mio,otro],i)=>el('fieldset',{},el('legend',{textContent:CAMPOX[k]||k}),...[['otro','Lo que guardó la otra persona',otro],['mio','Lo que usted escribió',mio]].map(([v,t,x])=>el('label',{className:'am-op'},el('input',{type:'radio',name:'x'+i,value:v,checked:v==='mio'}),el('span',{},el('b',{textContent:t+': '}),muestraX(k,x))))));
    d.setAttribute('aria-labelledby','titcruce');f.append(el('h2',{id:'titcruce',textContent:'Otra persona cambió lo mismo'}),el('p',{className:'nota',textContent:'Escoja con cuál se queda. Lo demás que escribió se guarda igual.'}),...g,el('div',{className:'am-botones'},el('button',{type:'submit',value:'ok',className:'fuerte',textContent:'Guardar así'}),el('button',{type:'submit',value:'no',textContent:'Cancelar',formNoValidate:true})));
    d.append(f);document.body.append(d);d.addEventListener('close',()=>{const r=d.returnValue==='ok'?l.filter((_,i)=>f.elements['x'+i].value==='mio').map(x=>x[0]):null;d.remove();si(r)});d.showModal();
  });
}
async function sinPisar(ruta,datos){
  const m=ruta.match(/^\/rest\/v1\/(ordenes|visitas|fichas)\?id=eq\.([\w-]+)$/);if(!m||!datos||datos instanceof Blob)return datos;
  const local={ordenes,visitas,fichas}[m[1]].find(x=>x.id===m[2]),k=local?.tipo==='amedias'?[]:Object.keys(datos).filter(x=>local&&x in local);if(!k.length)return datos;
  let s;try{const r=await llamar('GET',`/rest/v1/${m[1]}?select=id,${k.join()}&id=eq.${m[2]}`);s=Array.isArray(r)&&r.find(x=>x.id===m[2])}catch{return datos}if(!s)return datos;
  const d={...datos},cruce=[];
  for(const c of k){if(!(c in s)||igualJ(s[c],local[c])||igualJ(s[c],d[c]))continue;
    if(igualJ(d[c],local[c])){delete d[c];continue}
    if(c==='datos'&&s.datos&&d.datos&&!Array.isArray(d.datos)){const n={...s.datos},l=local.datos||{};let choca=false;for(const q of new Set([...Object.keys(d.datos),...Object.keys(l)])){if(igualJ(d.datos[q],l[q]))continue;if(!igualJ(s.datos[q],l[q])&&!igualJ(s.datos[q],d.datos[q]))choca=true;if(d.datos[q]===undefined)delete n[q];else n[q]=d.datos[q]}if(!choca){d.datos=n;continue}}
    cruce.push([c,d[c],s[c]])}
  if(cruce.length){const mios=await escogerCambio(cruce);if(!mios)throw Object.assign(new Error('cancelado'),{estado:409,texto:'No se guardó. Actualice para ver lo que cambió la otra persona.'});for(const [c] of cruce)if(!mios.includes(c))delete d[c]}
  return d;
}
{const antes=api;api=async function(m,r,d){
  if(m==='PATCH'&&!practica&&!viendoComo&&!desconectado&&sesion){d=await sinPisar(r,d);if(d&&!(d instanceof Blob)&&!Object.keys(d).length)return antes('GET',r)}
  try{return await antes(m,r,d)}catch(e){const x=e.message==='falta_segunda'&&r.match(/^\/rest\/v1\/(pagos|gastos|cuentas_pago)\?id=eq\.([\w-]+)$/);if(x)setTimeout(()=>pedirSegunda(x[1],x[2]),300);throw e}
}}
MODULOS.push([()=>{revisarAparato();traerSegundas()},[]]);

// ---------- Informe mensual de seguridad ----------
function informeSeguridad(){
  formulario('Informe de seguridad',[['mes','Mes (año y mes, así: 2026-12)','texto',{req:true,max:7,valor:HOY().slice(0,7)}]],async d=>{
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.mes))throw noVale('Escriba el mes así: 2026-12.');const x=await api('POST','/rest/v1/rpc/informe_seguridad',{p_mes:d.mes+'-01'});setTimeout(()=>verSeguridad(x,d.mes),0);
  },{boton:'Ver el informe'});
}
function verSeguridad(x,mes){
  const t=fecha(new Date(mes+'-01'),{month:'long',year:'numeric',timeZone:'UTC'}),act=x.equipo.filter(e=>e.activo),sin=act.filter(e=>!e.doble&&e.rol==='administrador'),fal=total(x.equipo,e=>e.fallos),nom=k=>({ordenes:'Órdenes',visitas:'Visitas',pagos:'Pagos',gastos:'Gastos',fichas:'Listas',productos:'Productos',productos_precios:'Precios',administradores:'Empleados y permisos',cotizaciones:'Cotizaciones',pedidos:'Pedidos',cuentas_pago:'Cuentas de pago',pqr:'Buzón'})[k]||k;
  const ojo=[sin.length&&`${sin.map(e=>e.nombre).join(', ')}: ${sin.length===1?'le falta':'les falta'} la doble verificación.`,...x.equipo.filter(e=>e.fallos>=5).map(e=>`${e.nombre} tuvo ${e.fallos} intentos fallidos.`),...act.filter(e=>e.ultimo&&Date.now()-new Date(e.ultimo)>90*DIA).map(e=>`${e.nombre} no entra hace más de tres meses. Apague su perfil si ya no trabaja aquí.`)].filter(Boolean);
  detalle('Seguridad · '+t,[['Personas con acceso',String(act.length)],['Ingresos fallidos',String(fal)],['Aparatos nuevos',String(x.nuevos)],['Aparatos bloqueados',String(x.bloqueados)],['Segundas aprobaciones',String(x.segundas)]],[boton('PDF',()=>crearArchivo(async()=>{const {H,fin}=await documento('Informe de seguridad',t,[['Personas con acceso',String(act.length)],['Ingresos fallidos',String(fal)],['Aparatos bloqueados',String(x.bloqueados)]]);H.titulo('Qué revisar');H.parrafo(ojo.length?ojo.map(o=>'• '+o).join('\n'):'No hay alertas este mes.');H.titulo('Personas');H.tabla([{t:'Nombre',w:165},{t:'Último ingreso',w:150},{t:'Fallidos',w:80},{t:'Doble verificación',w:120}],x.equipo.map(e=>[e.nombre+(e.activo?'':' (apagado)'),e.ultimo?momento(e.ultimo):'Nunca',String(e.fallos),e.doble?'Sí':'No']));if(x.cambios.length){H.titulo('Cambios en los datos');H.tabla([{t:'Dónde',w:320},{t:'Cambios',w:195}],x.cambios.map(c=>[nom(c.tabla),numero(c.n)]))}if(x.miradas.length){H.titulo('Consultas a datos sensibles');H.tabla([{t:'Qué',w:320},{t:'Veces',w:195}],x.miradas.map(c=>[c.que,numero(c.n)]))}return fin('Seguridad-'+mes)}),'fuerte'),boton('Quién miró un dato',verMiradas)],
    el('h3',{textContent:'Qué revisar'}),...ojo.length?[el('ul',{},...ojo.map(o=>el('li',{textContent:o})))]:[vacio('No hay alertas este mes.')],el('h3',{textContent:'Personas'}),el('div',{className:'lista'},...x.equipo.map(e=>fichita(e.nombre,e.activo?'':'Apagado',[e.ultimo?'Último ingreso: '+momento(e.ultimo):'Nunca ha entrado',`${plural(e.abiertas,'sesión abierta','sesiones abiertas')} · ${plural(e.fallos,'intento fallido','intentos fallidos')}`,e.doble?'Con doble verificación':'Sin doble verificación']))),el('h3',{textContent:'Cambios en los datos'}),el('div',{className:'lista'},...x.cambios.length?x.cambios.map(c=>fichita(nom(c.tabla),plural(c.n,'cambio','cambios'),[])):[vacio('Sin cambios este mes.')]));
}
// ---------- Las visitas en Google Calendar ----------
async function conectarCalendario(nuevo=false){
  let k;try{k=await api('POST','/rest/v1/rpc/mi_calendario',{p_nuevo:nuevo===true})}catch(e){tostar(mensaje(e));return}
  const u=`${location.origin}/api/calendario?k=${k}`,w=u.replace(/^https?:/,'webcal:');
  detalle('Sus visitas en el calendario',[],[ir('Agregar a Google Calendar','https://calendar.google.com/calendar/render?cid='+encodeURIComponent(w)),el('a',{className:'boton',href:w,textContent:'Calendario del iPhone'}),boton('Copiar enlace',()=>navigator.clipboard.writeText(u).then(()=>tostar('Enlace copiado.'),()=>tostar('No se pudo copiar.'))),boton('Cambiar el enlace',()=>confirm('El enlace de antes deja de servir y tendrá que agregarlo otra vez. ¿Cambiarlo?')&&conectarCalendario(true))],el('p',{textContent:'Salen las visitas confirmadas que usted atiende, con el cliente, el equipo y el lugar. No lleva teléfonos.'}),el('p',{className:'nota',textContent:'Google revisa los cambios cada varias horas: lo del día mírelo siempre en el panel. No comparta el enlace: quien lo tenga ve sus visitas.'}));
}
// ---------- Datos que ya se pueden archivar ----------
ANALISIS.vencidos=['Datos que ya se pueden archivar','Órdenes terminadas hace más de dos años. Archivar no borra: salen de las listas y se pueden buscar.',()=>{
  const l=ordenes.filter(o=>!enTaller(o)&&!o.archivada&&(o.entregada_en||o.creada_en)<masMeses(HOY(),-24)).sort((a,b)=>a.numero-b.numero),con=l.filter(garantiaDe).length;
  return {cifras:[[l.length,'Se pueden archivar'],[con,'Con garantía vigente']],botones:l.length&&jefe()?[boton('Escoger y archivar',()=>archivarViejas(l.filter(o=>!garantiaDe(o))),'fuerte')]:[],lista:l.slice(0,60).map(o=>fichita(`${ot(o)} · ${o.nombre}`,garantiaDe(o)?'Con garantía':'',[o.equipo,'Terminó el '+fechaDia(enBogota(o.entregada_en||o.creada_en))],abrirOrden(o))),tabla:[['Orden','Cliente','Terminó'],l.map(o=>[ot(o),o.nombre,fechaDia(enBogota(o.entregada_en||o.creada_en))])],nada:'Todavía no hay órdenes tan antiguas.',fijo:true};
}];
function archivarViejas(l){const e=elegirDe(l.slice(0,100),o=>`${ot(o)} · ${o.nombre} · ${o.equipo}`,()=>true);detalle('Archivar órdenes antiguas',[],[boton('Archivar las marcadas',async()=>{const v=e.van();if(!v.length||!confirm(`¿Archivar ${plural(v.length,'orden','órdenes')}? No se borran.`))return;if(await intentar(async()=>{const r=await api('PATCH',`/rest/v1/ordenes?id=in.(${v.map(o=>o.id).join(',')})`,{archivada:true}),m=new Map(r.map(o=>[o.id,o]));ordenes=ordenes.map(o=>m.get(o.id)||o)},'Archivadas. Véalas en Taller, estado «Archivadas».')){X.close();pintar();pintarAnalisis()}},'fuerte')],e.caja)}
{const t=Object.keys(TEMAS_ANALISIS);TEMAS_ANALISIS[t.includes('Control')?'Control':t[0]].push('vencidos')}

// ---------- Un solo lector para todo ----------
function escanearTodo(){
  const av=el('p',{className:'nota',role:'status',textContent:'Apunte al código de una orden, un producto o una herramienta.'}),m=el('input',{autocomplete:'off',maxLength:80}),abre=t=>{const r=reconocer(t);if(!r){av.textContent=`«${String(t).slice(0,60)}» no es de una orden, un producto ni una herramienta de aquí.`;return}X.close();setTimeout(r,60)};
  const mano=el('form',{method:'post',action:'#',onsubmit:e=>{e.preventDefault();if(m.value.trim())abre(m.value.trim())}},campoL('O escriba el código',m),el('button',{type:'submit',textContent:'Buscar'}));
  if(!('BarcodeDetector' in window)||!navigator.mediaDevices){av.textContent='Este aparato no lee códigos con la cámara. Escríbalo o use un lector de mano.';detalle('Leer un código',[],[],av,mano);m.focus();return}
  lectorCodigos('Leer un código',[av,mano],abre);
}
function reconocer(t){
  const q=plano(t).trim(),o=t.match(/(?:#|\b)OT-?0*(\d{1,9})\b/i),l=t.match(/#lista-([a-z0-9]+)/);
  if(o){const x=ordenes.find(z=>z.numero===+o[1]);return x?()=>fichaOrden(x.id):null}if(l&&FICHA[l[1]])return ()=>abrirLista(l[1]);
  const p=productos.find(z=>z.codigo&&plano(z.codigo)===q);if(p)return ()=>fichaProducto(p.id);
  const h=fichas.find(f=>f.tipo==='herramienta'&&f.estado!=='anulada'&&f.datos.codigo&&plano(f.datos.codigo)===q);if(h)return ()=>detalle(h.titulo,[],[],el('div',{className:'lista'},filaFicha(h)));
  const v=visitas.find(z=>plano(z.codigo)===q);if(v)return ()=>{ver('agenda');tostar(`Visita ${v.codigo} de ${v.nombre}, ${fechaDia(v.fecha)}.`)};
  const s=ordenes.find(z=>z.serie&&plano(z.serie)===q);return s?()=>fichaOrden(s.id):null;
}
// ---------- Llenar un formulario hablando ----------
const MESES1='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' '),NUMP={un:1,uno:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,quince:15,veinte:20,treinta:30,cuarenta:40,cincuenta:50,cien:100,ciento:100,doscientos:200,trescientos:300,cuatrocientos:400,quinientos:500,seiscientos:600,setecientos:700,ochocientos:800,novecientos:900};
function oirNumero(t){let q=plano(t);for(const [k,v] of Object.entries(NUMP))q=q.replace(new RegExp('\\b'+k+'\\b','g'),v);const m=q.match(/(\d[\d.,]*)\s*(mil(?:lon(?:es)?)?\b)?/);if(!m)return /\bmil\b/.test(q)?1000:null;let n=m[1];n=/^\d{1,3}([.,]\d{3})+$/.test(n)?n.replace(/[.,]/g,''):n.replace(',','.');n=parseFloat(n);return m[2]?n*(m[2]==='mil'?1e3:1e6):n}
function oirFecha(t){const q=plano(t),h=HOY();if(/pasado manana/.test(q))return suma(h,2);if(/\bmanana\b/.test(q))return suma(h,1);if(/\bhoy\b/.test(q))return h;if(/\bayer\b/.test(q))return suma(h,-1);
  const m=q.match(/(\d{1,2})(?: de)? ([a-z]+)(?:.*?(\d{4}))?/),i=m?MESES1.indexOf(m[2]):-1;if(i>=0){let a=+(m[3]||h.slice(0,4)),f=clave(new Date(Date.UTC(a,i,+m[1])));if(!m[3]&&f<suma(h,-60))f=clave(new Date(Date.UTC(a+1,i,+m[1])));return f}
  const d=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'].findIndex(x=>q.includes(x));if(d>=0){let f=suma(h,1);while(new Date(f).getUTCDay()!==d)f=suma(f,1);return f}return null}
function oirHora(t){const q=plano(t),m=q.match(/(\d{1,2})(?::(\d{2}))?/)||(n=>n&&[0,n])(oirNumero(t));if(!m)return null;let h=+m[1];const n=m[2]||(/media/.test(q)?'30':'00');if(h<12&&/tarde|noche|p\.? ?m/.test(q))h+=12;if(h===12&&/a\.? ?m/.test(q))h=0;return h<24?String(h).padStart(2,'0')+':'+n:null}
function ponerOido(e,t){
  let v=t.trim();if(e.tagName==='SELECT'){const q=plano(t),o=[...e.options].filter(x=>x.value).sort((a,b)=>b.textContent.length-a.textContent.length).find(x=>q.includes(plano(x.textContent))||plano(x.textContent).includes(q));if(!o)return false;v=o.value}
  else if(e.type==='number'){v=oirNumero(t);if(v==null)return false}else if(e.type==='date'){v=oirFecha(t);if(!v)return false}else if(e.type==='time'){v=oirHora(t);if(!v)return false}
  else if(e.type==='tel')v=t.replace(/[^\d+]/g,'');else{v=v[0].toUpperCase()+v.slice(1);if(e.maxLength>0)v=v.slice(0,e.maxLength)}
  e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return true;
}
let hablaForma=null;
function llenarHablando(caja,b){
  if(hablaForma){hablaForma();return}
  const l=[...caja.querySelectorAll('input,select,textarea')].filter(e=>!['checkbox','radio','file','hidden','password','search'].includes(e.type)&&!e.disabled&&e.offsetParent&&!e.list?.id.startsWith('lproductos'));let i=0,v=null,sigue=true,mal=0;if(!l.length)return;
  const texto=b.textContent,nombre=e=>[...e.closest('label')?.childNodes||[]].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').replace(/\(opcional\)|\*/g,'').trim(),fin=()=>{sigue=false;hablaForma=null;v?.abort?.();speechSynthesis?.cancel();b.textContent=texto;b.setAttribute('aria-pressed','false');l.forEach(e=>e.classList.remove('ap-oye'))};hablaForma=fin;b.setAttribute('aria-pressed','true');
  const dice=(t,k)=>{if(!window.speechSynthesis){k();return}const u=new SpeechSynthesisUtterance(t);u.lang='es-CO';let ya=false;const s=()=>{if(!ya){ya=true;if(sigue)k()}};u.onend=u.onerror=s;setTimeout(s,Math.max(2500,t.length*110));speechSynthesis.cancel();speechSynthesis.speak(u)};
  const paso=()=>{
    if(!sigue||!b.isConnected||b.closest('dialog')&&!b.closest('dialog').open){fin();return}l.forEach(e=>e.classList.remove('ap-oye'));if(i>=l.length){fin();dice('Listo. Revise y toque guardar.',()=>{});sigue=false;tostar('Revise lo que se escribió y guarde.');return}
    const e=l[i];e.classList.add('ap-oye');e.scrollIntoView({block:'center'});b.textContent='Terminar de hablar';dice(nombre(e)||'Siguiente',()=>{
      v=new Voz();v.lang='es-CO';v.interimResults=false;let dijo='';v.onresult=r=>{dijo=r.results[0][0].transcript};v.onerror=x=>{if(x.error==='not-allowed'){tostar('No hay permiso para usar el micrófono.');fin()}else if(x.error==='network'){tostar('Para hablar se necesita internet.');fin()}};
      v.onend=()=>{if(!sigue)return;const q=plano(dijo).trim();if(/^(terminar|parar|ya no mas)$/.test(q)){fin();return}if(/^(siguiente|saltar|pasar|ninguno|nada)$/.test(q)){i++;mal=0;paso();return}if(q&&ponerOido(e,dijo)){i++;mal=0;paso();return}if(++mal>=2){mal=0;i++}paso()};try{v.start()}catch{fin()}});
  };paso();
}
if(Voz){
  const b=boton('Llenar hablando',()=>llenarHablando($('#campos'),b),'ap-hablar');b.setAttribute('aria-pressed','false');$('#campos').before(b);FMO.addEventListener('close',()=>hablaForma?.());
  const antes=formulario;formulario=function(...x){hablaForma?.();const r=antes(...x);b.hidden=$('#campos').querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=password]),select,textarea').length<2||/contraseña|clave|código/i.test($('#fmtitulo').textContent);return r};
  for(const f of document.querySelectorAll('#recibir,#nuevavisita form,form#nuevavisita')){const h=boton('Llenar hablando',()=>llenarHablando(f,h),'ap-hablar');h.setAttribute('aria-pressed','false');f.prepend(h)}
}
// ---------- Pista de qué escribir ----------
const PISTAS=[[/tel[eé]fono|celular|whatsapp/i,'315 854 0467'],[/correo/i,'compras@empresa.com'],[/placa/i,'ABC 123'],[/serie/i,'0MXB12345'],[/modelo/i,'416E'],[/marca/i,'Caterpillar'],[/direcci[oó]n|lugar|d[oó]nde/i,'Vereda El Triunfo, Gigante'],[/hor[oó]metro/i,'4520'],[/kilometraje/i,'85300'],[/cliente|nombre|persona|qui[eé]n/i,'Ana Pérez'],[/falla|da[nñ]o|problema/i,'El brazo baja solo y bota aceite por el cilindro'],[/diagn[oó]stico/i,'Sellos gastados y vástago con rayones'],[/orden/i,'OT-0012'],[/equipo|m[aá]quina/i,'Retroexcavadora CAT 416E'],[/valor|precio|costo|anticipo|cu[aá]nto/i,'150000'],[/cantidad/i,'2'],[/presi[oó]n/i,'3000'],[/repuesto|producto|pieza/i,'Sello de vástago 50 mm'],[/motivo|por qu[eé]/i,'Llegó una factura repetida'],[/nota|observaci/i,'Llamar antes de ir']];
document.addEventListener('focusin',e=>{const f=e.target.closest?.('form');if(!f||f.id==='entrar'||f.dataset.pistas===String(f.elements.length))return;f.dataset.pistas=f.elements.length;for(const x of f.elements){if(!/^(text|tel|email|number|textarea)$/.test(x.type)||x.placeholder||x.value||x.readOnly)continue;const t=x.closest('label')?.firstChild?.textContent||'',p=t&&PISTAS.find(z=>z[0].test(t));if(p&&!(x.type==='number'&&!/^\d+$/.test(p[1])))x.placeholder='Ej.: '+p[1]}});
// ---------- Seguir en otro aparato ----------
let guardaMedias=0;
const aMediasDe=k=>fichas.find(f=>f.tipo==='amedias'&&f.estado==='activa'&&f.persona_id===miId&&f.datos.k===k);
for(const f of formasLargas)f.addEventListener('input',e=>{if(!e.isTrusted||e.target.type==='file'||practica||viendoComo||desconectado)return;clearTimeout(guardaMedias);guardaMedias=setTimeout(async()=>{
  const k=claveForma(f),campos=llenoDe(f);if(!sesion||!['nombre','telefono','equipo','falla'].some(n=>campos[n]?.length>2)||JSON.stringify(campos).length>6000)return;const y=aMediasDe(k),d={k,campos,aparato:miAparato(),en:new Date().toISOString()};
  try{await guardarFicha(y||null,{...!y&&{tipo:'amedias',persona_id:miId},titulo:[campos.nombre,campos.equipo].filter(Boolean).join(' · ').slice(0,120).padEnd(2,'.'),datos:d})}catch{/* queda guardado solo aquí */}},12000)});
{const a=yaGuardado,b=pintarEscrito;yaGuardado=function(f){clearTimeout(guardaMedias);const y=aMediasDe(claveForma(f));if(y&&!desconectado)guardarFicha(y,{estado:'cerrada',datos:{k:y.datos.k}}).catch(()=>{});return a(f)};
pintarEscrito=function(f){b(f);const c=f.querySelector('.escrito'),y=aMediasDe(claveForma(f));if(!c.hidden||!y||y.datos.aparato===miAparato()||!y.datos.campos)return;c.hidden=false;
  c.replaceChildren(el('p',{},el('b',{textContent:'Dejó esto a medias en otro aparato'}),el('br'),y.titulo,' · '+momento(y.datos.en)),el('div',{className:'par'},boton('Seguir aquí',()=>{for(const [k,v] of Object.entries(y.datos.campos)){const e=f.elements[k];if(e&&'value' in e)e.value=v}guardarFicha(y,{datos:{...y.datos,aparato:miAparato()}}).catch(()=>{});c.hidden=true;tostar('Datos puestos. Falta marcar la autorización del cliente.')},'fuerte'),boton('No lo necesito',()=>{guardarFicha(y,{estado:'cerrada',datos:{k:y.datos.k}}).catch(()=>{});c.hidden=true})))}}
MODULOS.push([()=>formasLargas.forEach(f=>{if(f.querySelector('.escrito')?.hidden)pintarEscrito(f)}),[]]);
// ---------- Fotos solo con wifi, y botones abajo ----------
const sinWifi=()=>localStorage.getItem('th-wifi')==='1'&&navigator.connection?.type==='cellular';
{const antes=subirFotos;subirFotos=async function(id,lista){
  if(!sinWifi()||!boveda||practica)return antes(id,lista);
  const o=ordenes.find(x=>x.id===id);faltan.delete(id);await fotosAEspera(id,o,lista);if(T.open&&ordenAbierta===id)T.querySelector('.error').textContent='Guardadas en este celular. Suben solas cuando haya wifi.';tostar('Las fotos esperan el wifi. Para subirlas ya, toque «Subir ahora».')};
}
navigator.connection?.addEventListener?.('change',()=>{if(sesion&&!sinWifi())subirCola()});
{
  const otros={unamano:['Botones abajo, para una mano','M12 3v14M6 11l6 6 6-6M5 21h14'],wifi:['Fotos solo con wifi','M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0M12 19h.01']};let antes=$('#modocompacta')||$('#letragrande');
  for(const [k,[t,d]] of Object.entries(otros)){const b=antes.cloneNode(true);b.id='modo'+k;b.querySelector('b').textContent=t;b.querySelector('svg').replaceChildren(svg('path',{d}));antes.after(b);antes=b;APARIENCIA[k]=['#'+b.id,t];b.addEventListener('click',()=>{const si=localStorage.getItem('th-'+k)!=='1';localStorage.setItem('th-'+k,si?'1':'0');verApariencia();if(k==='wifi'){if(si&&!navigator.connection?.type)tostar('Este aparato no dice si está con wifi o con datos: aquí las fotos suben de una vez.');else if(!si)subirCola()}})}
  verApariencia();
}
// ---------- Recorrido por cargo ----------
const PASOS1={tecnico:[['Su inicio','Aquí salen sus trabajos, avisos y lo que falta por leer.','resumen'],['Las órdenes','Abra una orden para ver la falla, tomar fotos y contar el tiempo.','taller'],['Su agenda','Las visitas que le tocan. Toque «Voy en camino» para avisar.','agenda'],['Su ruta','Las paradas del día en orden, con el mapa.','ruta'],['Las ayudas','Busque la falla paso a paso, roscas, sellos y calculadoras.','ayudas']],recepcion:[['Su inicio','Lo que hay que atender hoy.','resumen'],['Recibir un equipo','Llene los datos, tome las fotos y pida la firma. También sirve sin internet.','recepcion'],['La agenda','Confirme las visitas nuevas y asigne quién va.','agenda'],['Vender','Escoja el producto, cobre y entregue el comprobante.','venta'],['El buzón','Preguntas, quejas y el chat de la página.','buzon'],['Las listas','Todo lo demás que se anota en la oficina.','listas']],administrador:[['Su inicio','Cómo va la empresa y qué decidir hoy.','resumen'],['El taller','Todas las órdenes y en qué van.','taller'],['Los análisis','Ganancia, costos y resultados.','analisis'],['El equipo','Cree los perfiles y escoja qué puede hacer cada persona.','equipo'],['Mi página','Cambie textos y fotos de la página.','mipagina'],['Las listas','Controles, permisos y límites.','listas'],['Los ajustes','Seguridad, avisos y apariencia.','ajustes']]};
function tutorial(i=0){
  const l=PASOS1[rol].filter(p=>menuDe().includes(p[2])||p[2]==='ajustes'),p=l[i];if(!p){localStorage.setItem('th-tutorial-'+miId,'1');X.close();pintarCartelera();tostar('Listo. Puede repetirlo en Ayudas, «Recorrido para su cargo».');return}
  if($('#'+p[2]))ver(p[2]);scrollTo(0,0);detalle(`${i+1} de ${l.length} · ${p[0]}`,[],[...i?[boton('Atrás',()=>tutorial(i-1))]:[],boton(i+1<l.length?'Siguiente':'Terminar',()=>tutorial(i+1),'fuerte')],el('p',{className:'ap-paso',textContent:p[1]}),el('p',{className:'nota',textContent:'Detrás de esta ventana ya está abierta esa pantalla. Ciérrela con la × para mirarla.'}));
}
// ---------- Idioma del panel ----------
const DICE=`Inicio|Home|Início;Menú|Menu|Menu;Salir|Exit|Sair;Resumen|Overview|Resumo;Taller|Workshop|Oficina;Clientes|Customers|Clientes;Ventas|Sales|Vendas;Productos|Products|Produtos;Dinero|Money|Dinheiro;Equipo|Team|Equipe;Administración|Administration|Administração;Ajustes|Settings|Configurações;Trabajos en curso|Work in progress|Trabalhos em andamento;Recepción|Check-in|Recepção;Agenda|Schedule|Agenda;Mi ruta|My route|Minha rota;Buzón|Inbox|Caixa de entrada;Inventario|Inventory|Estoque;Pedidos|Orders|Pedidos;Compras|Purchases|Compras;Gastos|Expenses|Despesas;Cartera|Receivables|Contas a receber;Cotizaciones|Quotes|Orçamentos;Análisis|Analysis|Análises;Registros|Records|Registros;Listas|Lists|Listas;Ayudas|Tools|Ajudas;Tablero|Dashboard|Painel;Venta rápida|Quick sale|Venda rápida;Descuentos|Discounts|Descontos;Mi página|My website|Minha página;Calendario|Calendar|Calendário;Avisos|Alerts|Avisos;Asistente|Assistant|Assistente;Gestión|Management|Gestão;Guardar|Save|Salvar;Cancelar|Cancel|Cancelar;Cerrar|Close|Fechar;Abrir|Open|Abrir;Ver|View|Ver;Cambiar|Change|Alterar;Quitar|Remove|Remover;Agregar|Add|Adicionar;Buscar|Search|Buscar;Confirmar|Confirm|Confirmar;Imprimir|Print|Imprimir;Descargar|Download|Baixar;Compartir|Share|Compartilhar;Copiar|Copy|Copiar;Enviar|Send|Enviar;Anular|Void|Anular;Siguiente|Next|Próximo;Atrás|Back|Voltar;Terminar|Finish|Terminar;Actualizar|Refresh|Atualizar;Reintentar|Try again|Tentar de novo;Aprobar|Approve|Aprovar;No aprobar|Reject|Não aprovar;Nombre|Name|Nome;Teléfono|Phone|Telefone;Correo|Email|E-mail;Fecha|Date|Data;Hora|Time|Hora;Estado|Status|Estado;Cliente|Customer|Cliente;Marca|Brand|Marca;Modelo|Model|Modelo;Serie|Serial number|Número de série;Falla|Problem|Falha;Diagnóstico|Diagnosis|Diagnóstico;Solución|Solution|Solução;Técnico|Technician|Técnico;Valor|Amount|Valor;Cantidad|Quantity|Quantidade;Precio|Price|Preço;Costo|Cost|Custo;Nota|Note|Nota;Motivo|Reason|Motivo;Orden|Work order|Ordem;Recibido|Received|Recebido;En diagnóstico|In diagnosis|Em diagnóstico;En reparación|In repair|Em reparo;Listo para entregar|Ready for delivery|Pronto para entregar;Entregado|Delivered|Entregue;Anulado|Voided|Anulado;Todos|All|Todos;Hoy|Today|Hoje;Mañana|Tomorrow|Amanhã;Semana|Week|Semana;Mes|Month|Mês;Año|Year|Ano;Desde|From|De;Hasta|To|Até;Periodo|Period|Período;Sede|Branch|Filial;Órdenes|Work orders|Ordens;Visitas|Visits|Visitas;Visitas hoy|Visits today|Visitas hoje;Equipos en el taller|Machines in the shop|Equipamentos na oficina;Atrasados|Overdue|Atrasados;Entró este mes|Received this month|Entrou este mês;Vencido por cobrar|Overdue receivables|Vencido a receber;Para decidir hoy|Decide today|Para decidir hoje;Cierre del día|Daily close|Fechamento do dia;Excel con gráficas|Excel with charts|Excel com gráficos;Así va la empresa hoy|How the company is doing today|Como vai a empresa hoje;Ver atrasados|View overdue|Ver atrasados;+ Nuevo pedido|+ New order|+ Novo pedido;Producto nuevo|New product|Novo produto;Ver mi ubicación|Show my location|Ver minha localização;Marcar entrada|Clock in|Marcar entrada;Marcar salida|Clock out|Marcar saída;Dictar|Dictate|Ditar;Llenar hablando|Fill by voice|Preencher falando;¿Qué necesita?|What do you need?|Do que precisa?;Empleados|Employees|Funcionários;Precios|Prices|Preços;Pagos|Payments|Pagamentos;Fotos|Photos|Fotos;Taller en vivo|Live workshop|Oficina ao vivo;Escoger|Choose|Escolher;Apariencia|Appearance|Aparência;Modo claro|Light mode|Modo claro;Letra grande|Large text|Letra grande;Encendido|On|Ligado;Apagado|Off|Desligado;Idioma|Language|Idioma;Atender|Attend|Atender;Leer|Read|Ler;Responder|Reply|Responder;Buenos días|Good morning|Bom dia;Efectivo|Cash|Dinheiro;Transferencia|Bank transfer|Transferência;Tarjeta|Card|Cartão;Garantía|Warranty|Garantia;Herramientas|Tools|Ferramentas;Proveedores|Suppliers|Fornecedores;Pendientes|Pending|Pendências;Ganancia|Profit|Lucro;Total|Total|Total;Sí|Yes|Sim;No|No|Não`.split(';').map(x=>x.split('|'));
const IDIOMAS={es:'Español',en:'English',pt:'Português'};
function traducir(){
  const i={en:1,pt:2}[localStorage.getItem('th-idioma')];if(!i)return;document.documentElement.lang=localStorage.getItem('th-idioma');const m=new Map(DICE.map(x=>[x[0],x[i]]).filter(([a,b])=>a!==b)),nunca='.hilo,#charla,script,style,textarea,#fmtitulo,[data-original]';
  const uno=n=>{const t=n.nodeValue.trim(),v=m.get(t);if(v&&!n.parentElement?.closest(nunca))n.nodeValue=n.nodeValue.replace(t,v)},todo=r=>{if(r.nodeType===3){uno(r);return}if(r.nodeType!==1)return;const w=document.createTreeWalker(r,NodeFilter.SHOW_TEXT);while(w.nextNode())uno(w.currentNode)};
  todo(document.body);new MutationObserver(l=>{for(const x of l)x.addedNodes.forEach(todo)}).observe(document.body,{childList:true,subtree:true});
}
function escogerIdioma(){const a=localStorage.getItem('th-idioma')||'es';detalle('Idioma del panel',[],[],el('div',{className:'ay-lista'},...Object.entries(IDIOMAS).map(([k,t])=>{const b=boton(t,()=>{if(k==='es')localStorage.removeItem('th-idioma');else localStorage.setItem('th-idioma',k);location.reload()},k===a?'fuerte':'');b.lang=k;return b})),el('p',{className:'nota',textContent:'Cambia los menús, los botones y los datos más usados. Lo que escriben las personas y las explicaciones largas siguen en español.'}))}
{const b=boton('Idioma: '+IDIOMAS[localStorage.getItem('th-idioma')]||'',escogerIdioma);b.id='idiomapanel';b.textContent='Idioma · Language: '+(IDIOMAS[localStorage.getItem('th-idioma')]||'Español');($('#modowifi')||$('#letragrande')).parentElement.after(b)}
traducir();
{const b=boton('Leer un código',escanearTodo);b.id='leertodo';$('#porleer')?.before(b)}
AYUDAS.push(
  ['Taller','Leer cualquier código','Reconoce solo si es una orden, un producto, una herramienta o una serie.',escanearTodo],
  ['Aprender','Recorrido para su cargo','Un paseo por las pantallas que usted usa.',()=>tutorial()],
  ['Agenda','Visitas en Google Calendar','Sus visitas confirmadas salen en su calendario.',()=>conectarCalendario()],
  ['Administración','Celular perdido','Bloquea un aparato y quita lo que tenía guardado.',verAparatos],
  ['Administración','Informe mensual de seguridad','Ingresos, intentos fallidos y cambios importantes.',informeSeguridad,jefe],
  ['Administración','Quién miró un dato','Hojas de vida, clientes y archivos descargados.',verMiradas,jefe],
);
