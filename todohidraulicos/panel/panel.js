const $=s=>document.querySelector(s);
const NOMBRES={solicitada:'Por confirmar',confirmada:'Confirmada',terminada:'Terminada',cancelada:'Cancelada'};
const TALLER={recibido:'Recibido',diagnostico:'En diagnóstico',reparacion:'En reparación',listo:'Listo para entregar',entregado:'Entregado',anulado:'Anulado'};
const PASOS=Object.keys(TALLER).slice(0,5);
const enTaller=o=>o.estado!=='entregado'&&o.estado!=='anulado';
const ot=o=>'OT-'+String(o.numero).padStart(4,'0');
const viva=v=>v.estado==='solicitada'||v.estado==='confirmada';
const largo=f=>mayus(fecha(new Date(f),{weekday:'long',day:'numeric',month:'long'}));
const HOY=()=>clave(new Date(Date.now()-5*36e5));
let sesion=null,visitas=[],bloqueos=[],ordenes=[],pagos=[],cotizas=[],equipo=[],productos=[],precios=[],movimientos=[],rol='',cargo='',permisos=null,vista='resumen',dia=HOY(),mes=dia.slice(0,7),abierta=null;
try{sesion=JSON.parse(sessionStorage.getItem('th-sesion'))}catch{/* sesión dañada: se pide entrar */}

// Todo el texto entra con textContent: lo que escribe un cliente nunca se ejecuta
function el(tag,datos={},...hijos){
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(datos))k in e&&k!=='role'?e[k]=v:e.setAttribute(k,v);
  e.append(...hijos);
  return e;
}
const boton=(texto,hacer,clase='')=>el('button',{type:'button',textContent:texto,className:clase,onclick:hacer});
const ir=(t,href)=>el('a',{className:'boton',href,textContent:t,...(href.startsWith('https')&&{target:'_blank',rel:'noopener noreferrer'})});
const vacio=t=>el('p',{className:'vacio',textContent:t});

function guardar(s){
  sesion=s&&{token:s.access_token,refresco:s.refresh_token};
  if(sesion)sessionStorage.setItem('th-sesion',JSON.stringify(sesion));else sessionStorage.removeItem('th-sesion');
}
async function pedir(metodo,ruta,datos){
  datos=await conRobot(ruta,datos);
  const r=await fetch(BD+ruta,{method:metodo,headers:{apikey:CLAVE_PUBLICA,'Content-Type':datos instanceof Blob?datos.type:'application/json',Prefer:'return=representation',...(sesion&&{Authorization:'Bearer '+sesion.token})},body:datos instanceof Blob?datos:datos&&JSON.stringify(datos),signal:AbortSignal.timeout(datos instanceof Blob?60000+Math.round(datos.size/40):15000)});
  if(r.ok&&ruta.startsWith('/storage/v1/object/authenticated/'))return r.blob();
  const t=await r.text(),j=t?JSON.parse(t):null;
  if(!r.ok)throw Object.assign(new Error(j?.message||j?.msg||''),{estado:/jwt/i.test(j?.message)?401:r.status,apagada:j?.error_code==='passkey_disabled'||j?.code==='passkey_disabled',codigo:j?.error_code||j?.code,...(j?.error_code==='captcha_failed'&&{estado:403,texto:FALLO_ROBOT})});
  return j;
}
let refrescando=null;
async function api(metodo,ruta,datos){
  if(practica&&!ruta.startsWith('/auth/'))return responderPractica(metodo,ruta,datos);
  if(viendoComo&&metodo!=='GET'&&!ruta.endsWith('/rpc/mi_nombre'))throw Object.assign(new Error('mirando'),{texto:'Está viendo como otra persona: aquí no se guarda nada.'});
  if(pideCortaPara(metodo,ruta,datos))await pasarPin();
  const previo=guardarPrevio(metodo,ruta,datos),r=await llamar(metodo,ruta,datos);alGuardar(metodo,ruta,previo);return r;
}
async function llamar(metodo,ruta,datos){
  if(desconectado)throw new Error('sin_red');
  datos=conSede(metodo,ruta,datos);
  try{return await pedir(metodo,ruta,datos)}
  catch(e){
    if(e.estado!==401||!sesion)throw e;
    refrescando??=pedir('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:sesion.refresco}).then(guardar).finally(()=>{refrescando=null});
    try{await refrescando}catch(x){if(x.estado){cerrarSesion('Su sesión venció. Entre de nuevo.')}throw x}
    return pedir(metodo,ruta,datos);
  }
}
const AVISOS={falta_aprobar:'Es una compra grande: primero la debe aprobar la administración.',ya_respondio:'Ya respondió este mes.',falta_orden:'Para sacar un producto hay que escoger la orden.',sin_saldo:'El cliente no tiene ese saldo a favor.',tiene_retorno:'Esta venta ya tiene una devolución: no se puede anular.',venta_invalida:'Esa venta ya no existe. Actualice la página.',falta_motivo:'Escriba por qué lo devuelve.',falta_telefono:'Escriba el teléfono del cliente.',cuenta_invalida:'Esa cuenta ya no está activa.',vehiculo_invalido:'Ese vehículo ya no está en la lista.',muchas_fotos:'Son máximo 4 fotos por cotización.',otra_orden:'Esa cotización es de otra orden.',en_otra_bodega:'Lo que queda está en otra bodega. Páselo primero a la Principal.',bodega_con_producto:'Esa bodega todavía tiene productos. Páselos primero a otra.',bodega_cerrada:'Esa bodega está cerrada.',bodega_principal:'«Principal» ya existe: es la bodega de siempre.',bodega_repetida:'Ya hay una bodega con ese nombre.',foto_mala:'No se pudo abrir esa foto. Pruebe con otra.',clave_mala:'La contraseña no es correcta.',persona_repetida:'Esa persona ya tiene enlace.',otra_persona:'El control de calidad lo debe hacer otra persona, no quien hizo el trabajo.',no_existe:'Ya no existe. Actualice la página.',falta_respuesta:'Escriba la respuesta antes de cerrarla.',clave_respaldo:'La contraseña no es correcta o el archivo está dañado.',pago_mayor:'El pago es mayor que lo que falta por pagar.',menor_que_pagos:'El valor no puede ser menor que lo que el cliente ya pagó.',tiene_pagos:'Esta orden tiene pagos. Anule primero los pagos.',orden_anulada:'La orden está anulada.',ya_anulado:'Ya estaba anulado.',ya_termino:'Ese recorrido ya terminó.',pedido_cerrado:'Ese pedido ya está cerrado.',de_pedido:'Esta venta es de un pedido. Anule el pedido.',sin_existencia:'No hay esa cantidad en el inventario.',devuelve_mas:'No puede devolver más de lo que se llevó.',producto_retirado:'Ese producto está retirado del inventario.',usted_mismo:'No puede quitarse a usted mismo el acceso de administrador.',acta_cerrada:'Ya está firmado: no se cambia. Puede quitarlo y hacer otro.',horas:'Revise las horas: la salida va después de la entrada y no puede ser futura.',compra_cerrada:'Esa compra ya se recibió o se anuló.',fechas:'La fecha final no puede ser antes de la inicial.',codigo_malo:'Ese código no es correcto. Escriba el que sale ahora en la aplicación.',cotizacion_cerrada:'Esa cotización ya fue respondida.',sin_permiso:'Su perfil no permite hacer ese cambio.'};
const mensaje=e=>e.texto||AVISOS[e.message]||AVISOS[e.codigo]||(e.codigo==='23505'?'Esa hora ya está ocupada.':e.estado?'No se pudo guardar el cambio. Intente de nuevo.':'No hay conexión. Revise internet e intente de nuevo.');

function cerrarSesion(texto=''){
  borrarTarjeta();quitarDias();quitarCampana();viendoComo=practica=null;$('#cinta').hidden=true;quitarDeshacer();escritos=[];eligiendo=false;elegidas.clear();
  guardar(null);visitas=[];bloqueos=[];ordenes=[];pagos=[];cotizas=[];equipo=[];productos=[];precios=[];movimientos=[];rol=cargo='';permisos=null;abierta=null;tab.informe=null;vistas=null;document.title='Panel · TODOHIDRAULICOS';
  document.querySelectorAll('.alta').forEach(f=>f.reset());limpiarFotos();faltan.clear();
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  document.querySelectorAll('.lista,.cifras,#indicadores,#graficas,.limpia').forEach(x=>x.replaceChildren());
  miCorreo=miId=miNombre=claveDebil='';usuarioActual=null;limpiarModulos();limpiarSinRed();if(MN.matches(':popover-open'))MN.hidePopover();$('#panel').hidden=true;$('#entrada').hidden=false;$('#codigo').hidden=true;verOlvido(false);$('#entrar .error').textContent=texto;
}
async function abrir(){
  // Los datos se piden de una vez con el cargo de la última entrada; la base igual decide qué entrega, y si el cargo cambió se piden de nuevo
  const guardado=localStorage.getItem('th-acceso');let antes=null,adelanto=null;try{antes=JSON.parse(guardado)}catch{/* se piden después */}
  if(antes?.nivel){cargo=antes.cargo;rol=antes.nivel;permisos=antes.permisos;adelanto=pedirDatos().catch(()=>null)}
  let yoPuedo;try{yoPuedo=await api('POST','/rest/v1/rpc/mi_acceso',{})}catch(e){await adelanto;cargo=rol='';permisos=null;throw e}
  cargo=yoPuedo?.cargo||'';sedeCuenta=yoPuedo?.sede||'neiva';rol=yoPuedo?.nivel||'';permisos=yoPuedo?.permisos||null;
  const ahora=JSON.stringify({cargo,nivel:rol,permisos});if(adelanto&&ahora!==guardado){await adelanto;adelanto=null}if(rol)localStorage.setItem('th-acceso',ahora);
  if(!rol&&await faltaCodigo())return;
  if(!rol){const h=await api('POST','/rest/v1/rpc/mi_horario',{}).catch(()=>null);cerrarSesion(h?textoHorario(h):'Este correo no tiene permiso para entrar al panel.');return}
  const puede=menuDe();document.body.dataset.sin=Object.keys(PERMITE).filter(m=>!tiene(m)).join(' ');
  $('#rol').textContent=CARGOS[cargo];document.body.dataset.rol=rol;
  armarMenu();
  if(!puede.includes(vista))vista=puede.find(v=>!['asistente','hacerinforme'].includes(v));
  const yo=api('GET','/auth/v1/user').then(u=>{$('#micorreo').textContent=miCorreo=u.email;miId=u.id;pintarRecorridos();pintarNombre();trasCargar();mirarIngresos();protegerCuenta(u);return u},()=>null);
  api('POST','/rest/v1/rpc/mi_nombre',{}).then(n=>{miNombre=n||'';pintarNombre()},()=>{});
  await cargar(adelanto);
  $('#entrada').hidden=true;$('#panel').hidden=false;ver(vista);abrirDestino();abrirPedida();
  yo.then(u=>{if(sesion&&u?.user_metadata?.temporal&&!C.open)pedirClave('Cree su propia contraseña')});
}
// La base entrega de a 1000 filas: se piden todas
async function traer(ruta){
  const filas=[];
  for(;;){const n=await api('GET',`${ruta}&limit=1000&offset=${filas.length}`);filas.push(...n);if(n.length<1000)return filas}
}
function pedirDatos(){
  const suyo=rol!=='tecnico',si=r=>suyo?r():[];
  return Promise.all([traer('/rest/v1/visitas?select=*&order=fecha.desc,hora.asc,id'),si(()=>api('GET','/rest/v1/bloqueos?select=*&fecha=gte.'+clave(new Date(Date.now()-40*DIA)))),traer('/rest/v1/ordenes?select=*&order=numero.desc'),si(()=>traer('/rest/v1/pagos?select=*&order=creado_en.desc,id')),si(()=>traer('/rest/v1/cotizaciones?select=*&order=numero.desc')),si(()=>api('POST','/rest/v1/rpc/equipo_trabajo',{})),traerInventario(),traerModulos()]);
}
async function cargar(adelanto){
  const n=await adelanto||await pedirDatos();
  [visitas,bloqueos,ordenes,pagos,cotizas,equipo]=n;avisarNuevas();$('#fallo').textContent='';pintar();trasCargar(true);
}
$('#entrar').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget,b=f.querySelector('button'),err=f.querySelector('.error');
  b.disabled=true;err.textContent='';
  const correo=f.correo.value,secreto=f.clave.value;
  try{
    guardar(null);
    guardar(await pedir('POST','/auth/v1/token?grant_type=password',{email:f.correo.value.trim(),password:f.clave.value}));
    f.clave.value='';verContrasena(false);vista='resumen';
    // La llave de la copia sin internet tarda en abrirse: se prepara mientras cargan los datos
    const llave=prepararBoveda(correo,secreto).catch(()=>{});revisarClave(secreto);
    await abrir();llave.then(()=>sesion?trasCargar():limpiarSinRed());
  }catch(x){
    if(!x.estado&&!sesion)try{const no=await entrarSinRed(correo,secreto);if(!no){f.clave.value='';verContrasena(false)}err.textContent=no;b.disabled=false;return}catch{/* este navegador no deja guardar */}
    err.textContent=x.texto||(x.estado===400?'El correo o la contraseña no son correctos.':x.estado===429?'Demasiados intentos. Espere unos minutos.':x.estado?'No se pudo entrar. Intente de nuevo.':'No hay conexión. Revise internet e intente de nuevo.');
  }
  b.disabled=false;
});
function verContrasena(si){
  const v=$('#ver');$('#contrasena').type=si?'text':'password';
  v.setAttribute('aria-pressed',si);v.setAttribute('aria-label',si?'Ocultar contraseña':'Mostrar contraseña');
}
$('#ver').addEventListener('click',()=>verContrasena($('#contrasena').type==='password'));
$('#salir').addEventListener('click',async()=>{try{await pedir('POST','/auth/v1/logout')}catch{/* igual se borra aquí */}cerrarSesion()});

// Recuperar la clave: llega un enlace al correo que vuelve aquí con una sesión corta
const O=$('#olvido');
function verOlvido(si){O.hidden=!si;$('#entrar').hidden=si;O.querySelector('.error').textContent=''}
$('#olvide').addEventListener('click',()=>{verOlvido(true);O.correo.value=$('#entrar').correo.value;O.correo.focus()});
$('#volver').addEventListener('click',()=>{verOlvido(false);$('#entrar').correo.focus()});
O.addEventListener('submit',async e=>{
  e.preventDefault();
  const b=O.querySelector('.fuerte'),err=O.querySelector('.error');
  b.disabled=true;err.textContent='Enviando…';
  try{
    await pedir('POST','/auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+'/panel'),{email:O.correo.value.trim()});
    err.textContent='Si ese correo tiene acceso al panel, le llegará un enlace en unos minutos. Revise también el correo no deseado.';
  }catch(x){err.textContent=x.texto||(x.estado===429?'Ya se pidieron varios enlaces. Espere una hora e intente de nuevo.':x.estado?'No se pudo enviar el correo. Intente más tarde.':'No hay conexión. Revise internet e intente de nuevo.')}
  b.disabled=false;
});

// Vistas
function ver(v){
  vista=v;
  for(const s of ['buzon','resumen','agenda','todas','taller','tablero','recepcion','venta','ajustes','cartera','empleados','inventario','panelhoy','registros','pedidos','ruta','arm','clientes','precios','descuentos','gastos','recorridos','cuentas','porvencer','mantenimientos','pantalla','compras','herramientas','caja','metas','analisis','interno','apartados','porpagar','jornada','personal','opiniones','cambios','listas','automatico','mipagina','ayudas'])$('#'+s).hidden=s!==v;
  document.querySelectorAll('nav button').forEach(b=>b.dataset.vista===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  $('#globo').hidden=true;pintarTablero();pintarAnalisis();pintarListas();pintarAuto();pintarArm();pintarComodo();pintarMiPagina();verAyudas1();if(v==='buzon'){pintarCharlas();traerCharlas()}
  // El menú deja abierto solo el grupo donde se está
  MN.querySelectorAll('details').forEach(d=>{d.open=!!d.querySelector(`[data-vista="${v}"]`)});
}
document.querySelectorAll('nav [data-vista]').forEach(b=>b.addEventListener('click',()=>ver(b.dataset.vista)));
function tarjeta(v,conFecha=true){
  return el('button',{type:'button',className:'tarjeta'+colorV(v),'data-cita':v.id,onclick:()=>ficha(v.id)},
    el('b',{textContent:v.nombre}),el('span',{className:'etiqueta '+v.estado,textContent:estadoV(v)}),
    el('small',{textContent:[conFecha&&largo(v.fecha),HORAS[v.hora],duraV(v),nombreDe(v.responsable_id)].filter(Boolean).join(' · ')}),el('span'),
    el('small',{textContent:v.equipo+(v.lugar?' · '+v.lugar:' · Ubicación GPS')}));
}
const llenar=(id,lista,nada,conFecha)=>$(id).replaceChildren(...lista.length?lista.map(v=>tarjeta(v,conFecha)):[vacio(nada)]);
const orden=(a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora);
function pintar(){
  const h=HOY();
  const pend=visitas.filter(v=>v.estado==='solicitada').sort(orden),dehoy=visitas.filter(v=>v.fecha===h&&v.estado!=='cancelada').sort(orden);
  pintarInicio();
  llenar('#pendientes',pend,'No hay solicitudes por confirmar.');
  llenar('#dehoy',dehoy,'Hoy no hay visitas.',false);
  pintarMes();pintarDia();buscar();buscarOrden();pintarTablero();pintarRecepcion();pintarCartera();pintarEmpleados();pintarInventario();pintarModulos();
}
function pintarMes(){
  const [a,m]=mes.split('-').map(Number),uno=new Date(Date.UTC(a,m-1,1)),cerrados=festivos(a),celdas=[];
  $('#mes').textContent=mayus(fecha(uno,{month:'long'}))+' '+a;
  for(let k=(uno.getUTCDay()+6)%7;k;k--)celdas.push(el('span'));
  for(let f=uno;f.getUTCMonth()===m-1;f=new Date(+f+DIA)){
    const c=clave(f),n=visitas.filter(v=>v.fecha===c&&viva(v)).length,cerrado=!f.getUTCDay()||cerrados.has(c),bloq=bloqueos.some(b=>b.fecha===c&&!b.hora);
    const b=boton(String(f.getUTCDate()),()=>{dia=c;lunes=lunesDe(c);pintarMes();pintarDia();pintarSemana();$('#dias [aria-pressed=true]').focus()},[cerrado&&'cerrado',c===HOY()&&'hoy',bloq&&'bloqueado'].filter(Boolean).join(' '));
    b.setAttribute('aria-pressed',c===dia);
    b.setAttribute('aria-label',`${largo(c)}${n?`, ${n} ${n>1?'visitas':'visita'}`:''}${bloq?', bloqueado':''}${cerrado?', domingo o festivo':''}`);
    if(n)b.append(el('i',{textContent:n}));
    celdas.push(b);
  }
  $('#dias').replaceChildren(...celdas);
}
function moverMes(n){const [a,m]=mes.split('-').map(Number);mes=clave(new Date(Date.UTC(a,m-1+n,1))).slice(0,7);pintarMes()}
$('#antes').addEventListener('click',()=>moverMes(-1));
$('#despues').addEventListener('click',()=>moverMes(1));
async function cambiar(hacer){
  try{await hacer();await cargar()}catch(e){$('#fallo').textContent=mensaje(e);scrollTo(0,0)}
}
const desbloquear=id=>cambiar(()=>api('DELETE','/rest/v1/bloqueos?id=eq.'+id));
function pintarDia(){
  $('#diatitulo').textContent=largo(dia);
  const suyas=visitas.filter(v=>v.fecha===dia),todo=bloqueos.find(b=>b.fecha===dia&&!b.hora),futuro=dia>=HOY(),f=new Date(dia),filas=[];
  const fila=(t,s,...x)=>el('div',{className:'turno'},el('div',{},el('b',{textContent:t}),el('br'),el('span',{textContent:s})),...x);
  if(todo)filas.push(fila('Día bloqueado',todo.motivo||'Nadie puede agendar este día',boton('Desbloquear',()=>desbloquear(todo.id))));
  const turnos=new Set([...(f.getUTCDay()&&!festivos(f.getUTCFullYear()).has(dia)?horasDe(f):[]),...suyas.filter(viva).flatMap(ocupaV)]);
  for(const h of [...turnos].sort()){
    const v=visitaEn(dia,h),b=bloqueos.find(x=>x.fecha===dia&&x.hora===h);
    if(v)filas.push(...v.hora===h?[...notaViaje(v),tarjeta(v,false)]:[fila(HORAS[h],'Sigue la visita de '+v.nombre)]);
    else if(b)filas.push(fila(HORAS[h],b.motivo||'Bloqueada',boton('Desbloquear',()=>desbloquear(b.id))));
    else if(!todo)filas.push(fila(HORAS[h],futuro?'Libre':'Sin visita',...futuro?[el('div',{className:'par'},boton('Agendar',()=>altaVisita(dia,h)),boton('Bloquear',()=>bloquear(h)))]:[]));
  }
  filas.push(...suyas.filter(v=>!viva(v)).sort(orden).map(v=>tarjeta(v,false)));
  if(!turnos.size)filas.push(vacio('Domingo o festivo: no se agendan visitas.'));
  else if(!todo&&futuro)filas.push(boton('Bloquear todo el día',()=>bloquear(null),'peligro'));
  $('#turnos').replaceChildren(...filas);
}
const plano=t=>String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function buscar(){
  const q=plano($('#buscar').value.trim()),n=q.replace(/\D/g,''),e=$('#estado').value;
  llenar('#resultados',porDias('todas',visitas,v=>v.fecha).filter(v=>(!e||v.estado===e)&&(!q||plano([v.nombre,v.equipo,v.codigo,v.lugar,v.correo,v.falla].join(' ')).includes(q)||n.length>3&&v.telefono.replace(/\D/g,'').includes(n))),diasDe.todas?'No hay visitas en esas fechas.':'No hay visitas con esos datos.');
}
$('#buscar').addEventListener('input',buscar);
$('#estado').addEventListener('change',buscar);

// Ficha de la visita
const F=$('#ficha'),aviso=F.querySelector('.error');
const celular=t=>{const n=t.replace(/\D/g,'');return n.length===10?'57'+n:n};
function avisar(v){
  const cuando=`${largo(v.fecha).toLowerCase()} a las ${HORAS[v.hora]}`;
  const t={solicitada:`recibimos su solicitud de visita técnica para el ${cuando}.`,confirmada:`su visita técnica quedó confirmada para el ${cuando}.`,terminada:'gracias por confiar en nosotros. ¿Cómo quedó su equipo después de la visita?',cancelada:`su visita del ${cuando} fue cancelada. ¿Quiere que busquemos otra fecha?`}[v.estado];
  return `https://wa.me/${celular(v.telefono)}?text=`+encodeURIComponent(`Hola, ${v.nombre}. Le escribimos de TODOHIDRAULICOS: ${t} Código: ${v.codigo}.`);
}
function ficha(id,texto=''){
  const v=visitas.find(x=>x.id===id);
  if(!v)return;
  abierta=id;
  $('#festado').className='etiqueta '+v.estado;$('#festado').textContent=estadoV(v);
  $('#fnombre').textContent=v.nombre;$('#fcuando').textContent=`${largo(v.fecha)} · ${HORAS[v.hora]}`;
  const lugar=v.latitud!=null?`${v.latitud},${v.longitud}`:v.lugar+', Huila, Colombia';
  F.querySelector('.accesos').replaceChildren(ir('Llamar','tel:+'+celular(v.telefono)),ir('Escribir por WhatsApp',avisar(v)),boton('Ver en el mapa',()=>verMapa(v.nombre,lugar,[['Lugar',v.lugar]])));
  F.querySelector('dl').replaceChildren(...[['Código',v.codigo],['Duración',DURAV[v.turnos||1]],['Viaje',viva(v)&&viajeA(v)?.texto],['Otras veces que no estuvo',faltasDe(v.telefono).filter(x=>x.id!==v.id).length||''],['Sede',SEDE[enSede(v)]],['Teléfono',v.telefono],['Correo',v.correo],['Dirección',v.lugar],['Ubicación GPS',v.latitud!=null&&(v.precision_m>500?`Aproximada (unos ${v.precision_m} m)`:`Exacta (unos ${v.precision_m??'?'} m)`)],['Equipo',v.equipo],['Falla',v.falla],['Pedida el',new Date(v.creada_en).toLocaleString('es-CO',{timeZone:'America/Bogota',dateStyle:'medium',timeStyle:'short'})]].filter(x=>x[1]).map(([t,d])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:d}))));
  const m=$('#mover');m.hidden=!viva(v);m.fecha.min=HOY();m.fecha.value=v.fecha;
  m.hora.replaceChildren(...Object.entries(HORAS).map(([h,t])=>el('option',{value:h,textContent:t})));m.hora.value=v.hora;m.turnos.value=v.turnos||1;
  $('#nota').value=v.nota||'';
  opciones($('#fresponsable'),gente(),el('option',{value:'',textContent:'Sin asignar'}));$('#fresponsable').value=v.responsable_id||'';
  const a=[];
  if(v.estado==='solicitada')a.push(boton('Confirmar visita',()=>poner({estado:'confirmada'},'Visita confirmada. Avísele al cliente por WhatsApp.'),'fuerte'));
  if(v.estado==='confirmada')a.push(boton('Marcar terminada',()=>poner({estado:'terminada'},'Visita terminada.'),'fuerte'));
  if(v.estado==='confirmada'&&v.fecha<=HOY())a.push(boton('El cliente no estuvo',()=>confirm('¿Marcar que el cliente no estuvo? La visita se cierra y queda en la lista para buscarle otra fecha.')&&poner({estado:'cancelada',falto_en:new Date().toISOString()},'Anotado. Escríbale para buscar otra fecha.')));
  if(viva(v))a.push(boton('Cancelar visita',()=>confirm('¿Cancelar esta visita? La hora queda libre para otro cliente.')&&poner({estado:'cancelada'},'Visita cancelada. Avísele al cliente por WhatsApp.'+(deTipo('espera').length?' Hay personas en la lista de espera: véala en Agenda.':'')),'peligro'));
  else a.push(boton('Volver a abrir',()=>poner({estado:'confirmada'},'La visita volvió a quedar confirmada.')));
  const suya=ordenes.find(o=>o.visita_id===v.id);
  if(suya)a.push(boton('Ver orden '+ot(suya),()=>{F.close();fichaOrden(suya.id)}));
  else if(v.estado!=='cancelada')a.push(boton('Recibir equipo en el taller',()=>{F.close();altaOrden(v)}));
  F.querySelector('.acciones').replaceChildren(...a);
  aviso.textContent=texto;
  if(!F.open)F.showModal();
}
async function poner(datos,texto){
  const id=abierta;
  F.querySelectorAll('.acciones button,#guardarnota,#mover button').forEach(b=>{b.disabled=true});
  try{
    const r=await api('PATCH','/rest/v1/visitas?id=eq.'+id,datos);
    if(!r.length)throw Object.assign(new Error(),{estado:403});
    visitas=visitas.map(v=>v.id===id?r[0]:v);pintar();ficha(id,texto);
  }catch(e){aviso.textContent=mensaje(e)}
  F.querySelectorAll('.acciones button,#guardarnota,#mover button').forEach(b=>{b.disabled=false});
}
$('#mover').addEventListener('submit',e=>{
  e.preventDefault();
  const m=e.currentTarget;
  const v=visitas.find(x=>x.id===abierta),n=+m.turnos.value,f=m.fecha.value,h=m.hora.value;
  if(ocupa(h,n).some(x=>bloqueoDe(f,x))){aviso.textContent='Ese día u hora está bloqueado. Desbloquéelo primero en la agenda.';return}
  if(!cabe(f,h,n,v.id)){aviso.textContent=n>1?'No cabe: se cruza con otra visita o se pasa de la hora de cerrar.':'Esa hora ya está ocupada.';return}
  poner({fecha:f,hora:h,turnos:n},f===v.fecha&&h===v.hora?'Duración guardada.':'Fecha cambiada. Avísele al cliente por WhatsApp.');
});
$('#guardarnota').addEventListener('click',()=>poner({nota:$('#nota').value.trim()||null},'Nota guardada.'));
F.addEventListener('close',()=>{abierta=null});
document.querySelectorAll('dialog .cerrar').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

// Registrar una visita por teléfono
const V=$('#altavisita'),FV=V.querySelector('form');
function horasLibres(elegida){
  const f=FV.fecha.value,d=f&&new Date(f),abierto=d&&d.getUTCDay()&&!festivos(d.getUTCFullYear()).has(f);
  const libres=abierto?horasDe(d).filter(h=>cabe(f,h,+FV.turnos.value||1)):[];
  FV.hora.replaceChildren(...libres.length?libres.map(h=>el('option',{value:h,textContent:HORAS[h]})):[el('option',{value:'',textContent:!f?'Elija el día':abierto?'Sin horas libres':'Domingo o festivo'})]);
  if(libres.includes(elegida))FV.hora.value=elegida;
}
function altaVisita(f='',h='',de=null){
  FV.reset();if(de)for(const k of ['nombre','telefono','correo','lugar','equipo','falla','turnos'])FV[k].value=de[k]??'';if(!FV.turnos.value)FV.turnos.value=1;
  FV.querySelector('.error').textContent='';
  FV.fecha.min=HOY();FV.fecha.value=f;horasLibres(h);V.showModal();FV.telefono.dispatchEvent(new Event('input'));
}
FV.fecha.addEventListener('input',()=>horasLibres(FV.hora.value));
$('#nuevavisita').addEventListener('click',()=>altaVisita());
// Lee un formulario: recorta espacios y deja vacío como nulo
function leer(f){
  const d={};
  for(const [k,v] of new FormData(f))if(k!=='autorizo')d[k]=v.trim()||null;
  return {...d,autorizo_datos_en:new Date().toISOString()};
}
async function crear(f,ruta,datos,luego,sinInternet){
  const b=f.querySelector('.fuerte'),err=f.querySelector('.error');
  if(b.disabled)return;
  b.disabled=true;err.textContent='Guardando…';
  try{
    const [nuevo]=await api('POST',ruta,datos);
    yaGuardado(f);f.reset();err.textContent='';luego(nuevo);
  }catch(e){
    if(!e.estado&&sinInternet)try{await sinInternet();yaGuardado(f);f.reset();err.textContent='';b.disabled=false;return}catch(x){err.textContent=x.message==='sin_llave'?SIN_LLAVE:'No se pudo guardar en este celular. Revise si tiene espacio libre.';b.disabled=false;return}
    err.textContent=e.codigo==='23514'||e.codigo==='23502'?'Revise los datos: el teléfono debe tener al menos 7 números y el correo debe estar completo.':mensaje(e);
  }
  b.disabled=false;
}
FV.addEventListener('submit',e=>{
  e.preventDefault();
  crear(FV,'/rest/v1/visitas',{...leer(FV),estado:'confirmada'},v=>{visitas.push(v);pintar();V.close();ficha(v.id,'Visita guardada. Avísele al cliente por WhatsApp.')});
});

// Taller: equipos recibidos y su orden
const FA=$('#recibir'),T=$('#orden');
let deVisita=null,ordenAbierta=null;
function altaOrden(v=null){
  FA.reset();FA.querySelector('.error').textContent='';deVisita=v?.id||null;
  if(v)for(const k of ['nombre','telefono','correo','equipo','falla'])FA[k].value=v[k]||'';
  $('#viene').textContent=v?`Viene de la visita ${v.codigo}.`:'';
  limpiarFotos();ver('recepcion');scrollTo(0,0);
}
$('#nuevaorden').addEventListener('click',()=>altaOrden());
FA.addEventListener('submit',e=>{
  e.preventDefault();
  if(preparando){FA.querySelector('.error').textContent='Espere a que el video termine de prepararse.';return}
  if(cupoLleno()&&!confirm(`Ya se recibieron ${recibidosHoy()} equipos hoy, que es el límite del taller. ¿Recibir este de todas formas?`))return;
  if(fotosFaltan()){FA.querySelector('.error').textContent='Faltan fotos: tome las 5 antes de guardar.';return}
  const f=[...tomadas(),...clips.map(video=>({video}))],fila={...armarFila(leer(FA)),visita_id:deVisita,id:crypto.randomUUID()};
  crear(FA,'/rest/v1/ordenes',fila,o=>{
    ordenes.unshift(o);deVisita=null;$('#viene').textContent='';limpiarFotos();pintar();
    fichaOrden(o.id,`Orden ${ot(o)} creada. Mándele el número al cliente por WhatsApp.`);
    if(f.length)subirFotos(o.id,f);
  },async()=>{await recibirSinRed(fila,f);deVisita=null;$('#viene').textContent='';limpiarFotos();pintar()});
});
const tarjetaOrden=o=>el('button',{type:'button',className:'tarjeta','data-orden':o.id,onclick:()=>fichaOrden(o.id)},
    el('b',{textContent:o.nombre}),el('span',{className:'etiqueta '+o.estado,textContent:TALLER[o.estado]}),
    el('small',{textContent:ot(o)+' · '+o.equipo+(o.marca?' '+o.marca:'')+(enSede(o)==='sur'?' · '+SEDE.sur:'')}),el('span'),
    el('small',{textContent:['Llegó el '+momento(o.creada_en),nombreDe(o.tecnico_id)].filter(Boolean).join(' · ')}),el('span'),...o.datos?.fijada?[el('i',{className:'senal',textContent:'Fijada'})]:[],...etiquetaColor(o),...senales(o));
function buscarOrden(){
  const q=plano($('#buscarorden').value.trim()),n=q.replace(/\D/g,''),e=$('#estadoorden').value;
  const s=$('#sedetaller').value,mia=o=>enSede(o)===miSede()?0:1,fija=o=>o.datos?.fijada&&enTaller(o)?0:1,peso=o=>enTaller(o)?['emergencia','urgente'].indexOf(o.prioridad)>>>0:9;
  const l=porDias('taller',ordenes,o=>o.creada_en).filter(o=>(e==='archivada'?o.archivada:!o.archivada||q)&&(!s||enSede(o)===s)&&(e==='todos'||e==='archivada'||(e==='atrasada'?atrasada(o):e==='cortos'?esCorto(o):e?o.estado===e:enTaller(o)))&&(!q||plano([ot(o),o.nombre,o.equipo,o.marca,o.modelo,o.ubicacion,o.serie,o.falla,o.datos?.ref,o.datos?.etiqueta].join(' ')).includes(q)||n.length>3&&o.telefono.replace(/\D/g,'').includes(n))).sort((a,b)=>fija(a)-fija(b)||Math.min(peso(a),8)-Math.min(peso(b),8)||mia(a)-mia(b));
  $('#ordenes').replaceChildren(...l.length?l.map(tarjetaOrden):[nadaPorDias('taller',ordenes.length?'No hay equipos para mostrar.':'Todavía no hay equipos en el taller.')]);
}
const momento=t=>new Date(t).toLocaleString('es-CO',{timeZone:'America/Bogota',dateStyle:'medium',timeStyle:'short'});
$('#buscarorden').addEventListener('input',buscarOrden);
$('#estadoorden').addEventListener('change',buscarOrden);
function avisarOrden(o){
  const t={recibido:'recibimos su equipo en el taller.',diagnostico:'su equipo está en diagnóstico.',reparacion:'su equipo está en reparación.',listo:`su equipo está listo. Lo puede recoger en ${dondeEs(seRecogeEn(o))}.`,entregado:'gracias por confiar en nosotros. ¿Cómo le ha funcionado el equipo?',anulado:'su orden fue anulada.'}[o.estado];
  return `https://wa.me/${celular(o.telefono)}?text=`+encodeURIComponent(`Hola, ${o.nombre}. Le escribimos de TODOHIDRAULICOS: ${t} Equipo: ${o.equipo}. Orden: ${ot(o)}.${enTaller(o)?` Consulte cómo va en ${location.origin}/#orden`:''}`);
}
function fichaOrden(id,texto=''){
  const o=ordenes.find(x=>x.id===id);
  if(!o)return;
  ordenAbierta=id;
  $('#oestado').className='etiqueta '+o.estado;$('#oestado').textContent=TALLER[o.estado];
  $('#onombre').textContent=o.nombre;$('#onumero').textContent=`Orden ${ot(o)} · ${o.equipo}`;
  T.querySelector('.accesos').replaceChildren(ir('Llamar','tel:+'+celular(o.telefono)),ir('Escribir por WhatsApp',avisarOrden(o)));
  const a=[],i=PASOS.indexOf(o.estado);
  const pasar=(e,t,c)=>boton(t,async()=>{if(['listo','entregado'].includes(e)&&!desconectado&&!practica&&!await avisarSinFotos(o)&&!confirm('Esta orden no tiene fotos nuevas de cómo quedó el equipo. ¿Seguir sin fotos?'))return;ponerOrden({estado:e},'Estado cambiado. Avísele al cliente por WhatsApp.')},c);
  if(o.estado==='anulado')a.push(pasar('recibido','Volver a abrir'));
  else{
    const tec=rol==='tecnico';
    if(i<(tec?3:4))a.push(pasar(PASOS[i+1],i===3?'Entregar al cliente':'Pasar a: '+TALLER[PASOS[i+1]],'fuerte'));
    if(i>(tec?1:0)&&!(tec&&i===4))a.push(pasar(PASOS[i-1],'Devolver a: '+TALLER[PASOS[i-1]]));
    if(i<4&&!tec)a.push(boton('Anular orden',()=>confirm('¿Anular esta orden? No se borra: queda guardada como anulada.')&&ponerOrden({estado:'anulado'},'Orden anulada.'),'peligro'));
  }
  T.querySelector('.acciones').replaceChildren(...a);
  T.querySelector('dl').replaceChildren(...[['Teléfono',o.telefono],['Correo',o.correo],['Marca',o.marca],['Modelo',o.modelo],['Ubicación',o.ubicacion],['Serie o placa',o.serie],['Falla',o.falla],['Cómo llegó',o.llegada],['Dejó con el equipo',o.accesorios],['Recibido el',momento(o.creada_en)],['Entregado el',o.entregada_en&&momento(o.entregada_en)],['Prioridad',PRIORIDAD[o.prioridad]],['Entrega prometida',o.prometida&&largo(o.prometida)+(atrasada(o)?' (atrasada)':'')],['Horómetro',o.horometro!=null&&o.horometro+' horas']].filter(x=>x[1]).map(([t,d])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:d}))));
  if(enTaller(o)&&rol!=='tecnico'&&!desconectado)T.querySelector('.acciones').append(boton('Recibir otro equipo de este cliente',()=>otroEquipo(o)));
  $('#onota').value=o.nota||'';$('#oubicacion').value=o.ubicacion||'';fichaTrabajo(o);portalOrden();
  T.querySelector('.error').textContent=texto;
  if(!T.open){T.querySelectorAll('details').forEach(x=>{x.open=false});document.body.classList.contains('allado')?T.show():T.showModal()}
  verFotos(id);verVideos(id);
}
async function ponerOrden(datos,texto){
  const id=ordenAbierta,botones=v=>T.querySelectorAll('.acciones button,#guardaronota').forEach(b=>{b.disabled=v});
  botones(true);
  try{
    const r=await api('PATCH','/rest/v1/ordenes?id=eq.'+id,datos);
    if(!r.length)throw Object.assign(new Error(),{estado:403});
    ordenes=ordenes.map(o=>o.id===id?r[0]:o);pintar();fichaOrden(id,texto);
  }catch(e){T.querySelector('.error').textContent=mensaje(e)}
  botones(false);
}
$('#guardaronota').addEventListener('click',()=>{
  const d=leerTrabajo();if(d)ponerOrden(d,'Guardado.');
});
$('#vertablas').addEventListener('click',()=>{tab.tablas=!tab.tablas;pintarTablero()});

// Cambiar clave
const C=$('#clave');
// Mira si la contraseña salió en robos de datos. Solo se envían las 5 primeras letras de su huella, nunca la contraseña.
// Si el servicio no responde, no se le impide cambiarla.
async function filtrada(clave){
  try{
    const h=[...new Uint8Array(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(clave)))].map(b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
    const r=await fetch('https://api.pwnedpasswords.com/range/'+h.slice(0,5),{referrerPolicy:'no-referrer',credentials:'omit',signal:AbortSignal.timeout(5000)});
    return r.ok&&(await r.text()).split('\n').some(l=>{const [f,n]=l.trim().split(':');return f===h.slice(5)&&+n>0});
  }catch{return false}
}
function pedirClave(titulo){C.querySelector('form').reset();C.querySelector('.error').textContent='';$('#ctitulo').textContent=titulo;C.showModal()}
$('#cambiar').addEventListener('click',()=>pedirClave('Cambiar contraseña'));
C.querySelector('form').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget,err=f.querySelector('.error');
  if(f.nueva.value!==f.otra.value){err.textContent='Las dos contraseñas no son iguales.';return}
  if(await filtrada(f.nueva.value)){err.textContent='Esa contraseña ya apareció en robos de datos de otras páginas. Escriba una distinta.';return}
  try{await api('PUT','/auth/v1/user',{password:f.nueva.value,data:{temporal:false,clave_en:HOY()}});await llaveNueva(f.nueva.value).catch(()=>{});f.reset();claveDebil='';const fuera=await cerrarOtras();protegerCuenta();err.textContent='Contraseña cambiada ✓'+(fuera?' Se cerraron las demás sesiones.':'')}
  catch(x){err.textContent=x.codigo==='same_password'?'Esa es la contraseña actual. Escriba una distinta.':x.codigo==='weak_password'?'Esa contraseña es muy fácil. Escriba una más larga.':x.estado?'No se pudo cambiar la contraseña. Salga, entre de nuevo e intente otra vez.':mensaje(x)}
});

// Se actualiza sola cada minuto mientras se está viendo
setInterval(()=>{if(sesion&&!desconectado&&!viendoComo&&!practica&&!$('#panel').hidden&&!$('dialog[open]'))cargar().catch(e=>{if(sesion)$('#fallo').textContent=e.estado?'No se pudieron actualizar los datos.':'Sin conexión: puede haber visitas nuevas que no se ven.'})},60000);
// Si se llega desde el enlace del correo, los datos se leen y se quitan de la dirección
addEventListener('DOMContentLoaded',()=>{
  const vuelta=new URLSearchParams(location.hash.slice(1));
  if(vuelta.has('access_token')||vuelta.has('error'))history.replaceState(null,'',location.pathname);
  if(vuelta.has('error'))cerrarSesion('El enlace venció o ya se usó. Pida uno nuevo.');
  else if(vuelta.get('type')==='recovery'&&vuelta.has('access_token')){
    guardar({access_token:vuelta.get('access_token'),refresh_token:vuelta.get('refresh_token')});
    abrir().then(()=>{if(sesion)pedirClave('Cree su contraseña nueva')},()=>cerrarSesion('No se pudo abrir el enlace. Pida uno nuevo.'));
  }else if(sesion)abrir().catch(async x=>{
    if(!x.estado&&await entrarConCopia().catch(()=>'nada')==='')return;
    if(sesion)cerrarSesion('No se pudo abrir el panel. Entre de nuevo.');
  });
  else seguirSinRed().catch(()=>false).then(si=>{if(!si)cerrarSesion()});
});
