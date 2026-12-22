const $=s=>document.querySelector(s);
const NOMBRES={solicitada:'Por confirmar',confirmada:'Confirmada',terminada:'Terminada',cancelada:'Cancelada'};
const viva=v=>v.estado==='solicitada'||v.estado==='confirmada';
const largo=f=>mayus(fecha(new Date(f),{weekday:'long',day:'numeric',month:'long'}));
const HOY=()=>clave(new Date(Date.now()-5*36e5));
let sesion=null,visitas=[],bloqueos=[],vista='resumen',dia=HOY(),mes=dia.slice(0,7),abierta=null;
try{sesion=JSON.parse(sessionStorage.getItem('th-sesion'))}catch{/* sesión dañada: se pide entrar */}

// Todo el texto entra con textContent: lo que escribe un cliente nunca se ejecuta
function el(tag,datos={},...hijos){
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(datos))k in e&&k!=='role'?e[k]=v:e.setAttribute(k,v);
  e.append(...hijos);
  return e;
}
const boton=(texto,hacer,clase='')=>el('button',{type:'button',textContent:texto,className:clase,onclick:hacer});
const vacio=t=>el('p',{className:'vacio',textContent:t});

function guardar(s){
  sesion=s&&{token:s.access_token,refresco:s.refresh_token};
  if(sesion)sessionStorage.setItem('th-sesion',JSON.stringify(sesion));else sessionStorage.removeItem('th-sesion');
}
async function pedir(metodo,ruta,datos){
  const r=await fetch(BD+ruta,{method:metodo,headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json',Prefer:'return=representation',...(sesion&&{Authorization:'Bearer '+sesion.token})},body:datos&&JSON.stringify(datos),signal:AbortSignal.timeout(15000)});
  const t=await r.text(),j=t?JSON.parse(t):null;
  if(!r.ok)throw Object.assign(new Error(j?.message||j?.msg||''),{estado:r.status,codigo:j?.code||j?.error_code});
  return j;
}
let refrescando=null;
async function api(metodo,ruta,datos){
  try{return await pedir(metodo,ruta,datos)}
  catch(e){
    if(e.estado!==401||!sesion)throw e;
    refrescando??=pedir('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:sesion.refresco}).then(guardar).finally(()=>{refrescando=null});
    try{await refrescando}catch(x){if(x.estado){cerrarSesion('Su sesión venció. Entre de nuevo.')}throw x}
    return pedir(metodo,ruta,datos);
  }
}
const mensaje=e=>e.codigo==='23505'?'Esa hora ya está ocupada.':e.estado?'No se pudo guardar el cambio. Intente de nuevo.':'No hay conexión. Revise internet e intente de nuevo.';

function cerrarSesion(texto=''){
  guardar(null);visitas=[];bloqueos=[];abierta=null;
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  document.querySelectorAll('.lista,.cifras').forEach(x=>x.replaceChildren());
  $('#panel').hidden=true;$('#entrada').hidden=false;verOlvido(false);$('#entrar .error').textContent=texto;
}
async function abrir(){
  if(!await api('POST','/rest/v1/rpc/soy_admin',{})){cerrarSesion('Este correo no tiene permiso para entrar al panel.');return}
  await cargar();
  $('#entrada').hidden=true;$('#panel').hidden=false;ver(vista);
}
async function cargar(){
  const n=await Promise.all([api('GET','/rest/v1/visitas?select=*&order=fecha.desc,hora.asc&limit=1000'),api('GET','/rest/v1/bloqueos?select=*&fecha=gte.'+clave(new Date(Date.now()-40*DIA)))]);
  [visitas,bloqueos]=n;$('#fallo').textContent='';pintar();
}
$('#entrar').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget,b=f.querySelector('button'),err=f.querySelector('.error');
  b.disabled=true;err.textContent='';
  try{
    guardar(null);
    guardar(await pedir('POST','/auth/v1/token?grant_type=password',{email:f.correo.value.trim(),password:f.clave.value}));
    f.clave.value='';verContrasena(false);vista='resumen';await abrir();
  }catch(x){err.textContent=x.estado===400?'El correo o la contraseña no son correctos.':x.estado===429?'Demasiados intentos. Espere unos minutos.':x.estado?'No se pudo entrar. Intente de nuevo.':'No hay conexión. Revise internet e intente de nuevo.'}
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
  }catch(x){err.textContent=x.estado===429?'Ya se pidieron varios enlaces. Espere una hora e intente de nuevo.':x.estado?'No se pudo enviar el correo. Intente más tarde.':'No hay conexión. Revise internet e intente de nuevo.'}
  b.disabled=false;
});

// Vistas
function ver(v){
  vista=v;
  for(const s of ['resumen','agenda','todas'])$('#'+s).hidden=s!==v;
  document.querySelectorAll('nav button').forEach(b=>b.dataset.vista===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
}
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>ver(b.dataset.vista)));
function tarjeta(v,conFecha=true){
  return el('button',{type:'button',className:'tarjeta',onclick:()=>ficha(v.id)},
    el('b',{textContent:v.nombre}),el('span',{className:'etiqueta '+v.estado,textContent:NOMBRES[v.estado]}),
    el('small',{textContent:(conFecha?largo(v.fecha)+' · ':'')+HORAS[v.hora]}),el('span'),
    el('small',{textContent:v.equipo+(v.lugar?' · '+v.lugar:' · Ubicación GPS')}));
}
const llenar=(id,lista,nada,conFecha)=>$(id).replaceChildren(...lista.length?lista.map(v=>tarjeta(v,conFecha)):[vacio(nada)]);
const orden=(a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora);
function pintar(){
  const h=HOY(),semana=clave(new Date(+new Date(h)+7*DIA));
  const pend=visitas.filter(v=>v.estado==='solicitada').sort(orden),dehoy=visitas.filter(v=>v.fecha===h&&v.estado!=='cancelada').sort(orden);
  $('.cifras').replaceChildren(...[[pend.length,'Por confirmar'],[dehoy.length,'Visitas de hoy'],[visitas.filter(v=>viva(v)&&v.fecha>h&&v.fecha<=semana).length,'Próximos 7 días'],[visitas.filter(v=>v.estado==='terminada'&&v.fecha.slice(0,7)===h.slice(0,7)).length,'Terminadas este mes']].map(([n,t])=>el('div',{},el('b',{textContent:n}),t)));
  llenar('#pendientes',pend,'No hay solicitudes por confirmar.');
  llenar('#dehoy',dehoy,'Hoy no hay visitas.',false);
  pintarMes();pintarDia();buscar();
}
function pintarMes(){
  const [a,m]=mes.split('-').map(Number),uno=new Date(Date.UTC(a,m-1,1)),cerrados=festivos(a),celdas=[];
  $('#mes').textContent=mayus(fecha(uno,{month:'long'}))+' '+a;
  for(let k=(uno.getUTCDay()+6)%7;k;k--)celdas.push(el('span'));
  for(let f=uno;f.getUTCMonth()===m-1;f=new Date(+f+DIA)){
    const c=clave(f),n=visitas.filter(v=>v.fecha===c&&viva(v)).length,cerrado=!f.getUTCDay()||cerrados.has(c),bloq=bloqueos.some(b=>b.fecha===c&&!b.hora);
    const b=boton(String(f.getUTCDate()),()=>{dia=c;pintarMes();pintarDia();$('#dias [aria-pressed=true]').focus()},[cerrado&&'cerrado',c===HOY()&&'hoy',bloq&&'bloqueado'].filter(Boolean).join(' '));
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
const bloquear=hora=>cambiar(()=>api('POST','/rest/v1/bloqueos',{fecha:dia,hora}));
const desbloquear=id=>cambiar(()=>api('DELETE','/rest/v1/bloqueos?id=eq.'+id));
function pintarDia(){
  $('#diatitulo').textContent=largo(dia);
  const suyas=visitas.filter(v=>v.fecha===dia),todo=bloqueos.find(b=>b.fecha===dia&&!b.hora),futuro=dia>=HOY(),f=new Date(dia),filas=[];
  const fila=(t,s,...x)=>el('div',{className:'turno'},el('div',{},el('b',{textContent:t}),el('br'),el('span',{textContent:s})),...x);
  if(todo)filas.push(fila('Día bloqueado','Nadie puede agendar este día',boton('Desbloquear',()=>desbloquear(todo.id))));
  const turnos=new Set([...(f.getUTCDay()&&!festivos(f.getUTCFullYear()).has(dia)?horasDe(f):[]),...suyas.filter(viva).map(v=>v.hora)]);
  for(const h of [...turnos].sort()){
    const v=suyas.find(x=>x.hora===h&&viva(x)),b=bloqueos.find(x=>x.fecha===dia&&x.hora===h);
    if(v)filas.push(tarjeta(v,false));
    else if(b)filas.push(fila(HORAS[h],'Bloqueada',boton('Desbloquear',()=>desbloquear(b.id))));
    else if(!todo)filas.push(fila(HORAS[h],futuro?'Libre':'Sin visita',...futuro?[boton('Bloquear',()=>bloquear(h))]:[]));
  }
  filas.push(...suyas.filter(v=>!viva(v)).sort(orden).map(v=>tarjeta(v,false)));
  if(!turnos.size)filas.push(vacio('Domingo o festivo: no se agendan visitas.'));
  else if(!todo&&futuro)filas.push(boton('Bloquear todo el día',()=>bloquear(null),'peligro'));
  $('#turnos').replaceChildren(...filas);
}
const plano=t=>String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function buscar(){
  const q=plano($('#buscar').value.trim()),n=q.replace(/\D/g,''),e=$('#estado').value;
  llenar('#resultados',visitas.filter(v=>(!e||v.estado===e)&&(!q||plano([v.nombre,v.equipo,v.codigo,v.lugar,v.correo,v.falla].join(' ')).includes(q)||n.length>3&&v.telefono.replace(/\D/g,'').includes(n))),'No hay visitas con esos datos.');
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
  $('#festado').className='etiqueta '+v.estado;$('#festado').textContent=NOMBRES[v.estado];
  $('#fnombre').textContent=v.nombre;$('#fcuando').textContent=`${largo(v.fecha)} · ${HORAS[v.hora]}`;
  const ir=(t,href)=>el('a',{className:'boton',href,textContent:t,...(href.startsWith('https')&&{target:'_blank',rel:'noopener noreferrer'})});
  const mapa=v.latitud!=null?`https://www.google.com/maps?q=${v.latitud},${v.longitud}`:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(v.lugar);
  F.querySelector('.accesos').replaceChildren(ir('Llamar','tel:+'+celular(v.telefono)),ir('Escribir por WhatsApp',avisar(v)),ir('Ver en el mapa',mapa));
  F.querySelector('dl').replaceChildren(...[['Código',v.codigo],['Teléfono',v.telefono],['Correo',v.correo],['Dirección',v.lugar],['Ubicación GPS',v.latitud!=null&&(v.precision_m>500?`Aproximada (unos ${v.precision_m} m)`:`Exacta (unos ${v.precision_m??'?'} m)`)],['Equipo',v.equipo],['Falla',v.falla],['Pedida el',new Date(v.creada_en).toLocaleString('es-CO',{timeZone:'America/Bogota',dateStyle:'medium',timeStyle:'short'})]].filter(x=>x[1]).map(([t,d])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:d}))));
  const m=$('#mover');m.hidden=!viva(v);m.fecha.min=HOY();m.fecha.value=v.fecha;
  m.hora.replaceChildren(...Object.entries(HORAS).map(([h,t])=>el('option',{value:h,textContent:t})));m.hora.value=v.hora;
  $('#nota').value=v.nota||'';
  const a=[];
  if(v.estado==='solicitada')a.push(boton('Confirmar visita',()=>poner({estado:'confirmada'},'Visita confirmada. Avísele al cliente por WhatsApp.'),'fuerte'));
  if(v.estado==='confirmada')a.push(boton('Marcar terminada',()=>poner({estado:'terminada'},'Visita terminada.'),'fuerte'));
  if(viva(v))a.push(boton('Cancelar visita',()=>confirm('¿Cancelar esta visita? La hora queda libre para otro cliente.')&&poner({estado:'cancelada'},'Visita cancelada. Avísele al cliente por WhatsApp.'),'peligro'));
  else a.push(boton('Volver a abrir',()=>poner({estado:'confirmada'},'La visita volvió a quedar confirmada.')));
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
  if(bloqueos.some(b=>b.fecha===m.fecha.value&&(!b.hora||b.hora===m.hora.value))){aviso.textContent='Ese día u hora está bloqueado. Desbloquéelo primero en la agenda.';return}
  poner({fecha:m.fecha.value,hora:m.hora.value},'Fecha cambiada. Avísele al cliente por WhatsApp.');
});
$('#guardarnota').addEventListener('click',()=>poner({nota:$('#nota').value.trim()||null},'Nota guardada.'));
F.addEventListener('close',()=>{abierta=null});
document.querySelectorAll('dialog .cerrar').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

// Cambiar clave
const C=$('#clave');
function pedirClave(titulo){C.querySelector('form').reset();C.querySelector('.error').textContent='';$('#ctitulo').textContent=titulo;C.showModal()}
$('#cambiar').addEventListener('click',()=>pedirClave('Cambiar contraseña'));
C.querySelector('form').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget,err=f.querySelector('.error');
  if(f.nueva.value!==f.otra.value){err.textContent='Las dos contraseñas no son iguales.';return}
  try{await api('PUT','/auth/v1/user',{password:f.nueva.value});f.reset();err.textContent='Contraseña cambiada ✓'}
  catch(x){err.textContent=x.codigo==='same_password'?'Esa es la contraseña actual. Escriba una distinta.':x.codigo==='weak_password'?'Esa contraseña es muy fácil. Escriba una más larga.':x.estado?'No se pudo cambiar la contraseña. Salga, entre de nuevo e intente otra vez.':mensaje(x)}
});

// Se actualiza sola cada minuto mientras se está viendo
setInterval(()=>{if(sesion&&!document.hidden&&!$('#panel').hidden&&!abierta)cargar().catch(e=>{if(sesion)$('#fallo').textContent=e.estado?'No se pudieron actualizar las visitas.':'Sin conexión: puede haber visitas nuevas que no se ven.'})},60000);
// Si se llega desde el enlace del correo, los datos se leen y se quitan de la dirección
const vuelta=new URLSearchParams(location.hash.slice(1));
if(vuelta.has('access_token')||vuelta.has('error'))history.replaceState(null,'',location.pathname);
if(vuelta.has('error'))cerrarSesion('El enlace venció o ya se usó. Pida uno nuevo.');
else if(vuelta.get('type')==='recovery'&&vuelta.has('access_token')){
  guardar({access_token:vuelta.get('access_token'),refresh_token:vuelta.get('refresh_token')});
  abrir().then(()=>{if(sesion)pedirClave('Cree su contraseña nueva')},()=>cerrarSesion('No se pudo abrir el enlace. Pida uno nuevo.'));
}else if(sesion)abrir().catch(()=>{if(sesion)cerrarSesion('No se pudo abrir el panel. Entre de nuevo.')});else cerrarSesion();
