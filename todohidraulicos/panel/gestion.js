// Cartera, pagos, cotizaciones, empleados e informes a la medida
// Cada cargo tiene uno de tres niveles de permiso. La base de datos los comprueba: 012_cargos.sql
const LISTA={
  Administración:['administrador',{administrador:'Administrador',gerente:'Gerente'}],
  Oficina:['recepcion',{recepcion:'Recepción',secretaria:'Secretaria',auxiliar_administrativo:'Auxiliar administrativo',jefe_taller:'Jefe de taller',supervisor:'Supervisor',contador:'Contador',auxiliar_contable:'Auxiliar contable',talento_humano:'Talento humano',compras:'Compras',almacenista:'Almacenista',vendedor:'Asesor comercial'}],
  Taller:['tecnico',{tecnico:'Técnico',tecnico_hidraulico:'Técnico hidráulico',mecanico_diesel:'Mecánico diésel',electricista:'Electricista automotriz',soldador:'Soldador',tornero:'Tornero',pintor:'Latonero y pintor',ayudante:'Ayudante de taller',aprendiz:'Aprendiz o practicante',operador:'Operador de maquinaria'}],
  Apoyo:['tecnico',{conductor:'Conductor',mensajero:'Mensajero',sst:'Seguridad y salud en el trabajo',servicios_generales:'Servicios generales',vigilante:'Vigilante'}]};
const CARGOS=Object.assign({},...Object.values(LISTA).map(x=>x[1]));
const nivelDe=c=>Object.values(LISTA).find(x=>c in x[1])?.[0]||'',repara=e=>e.rol in LISTA.Taller[1];
const NIVEL={administrador:'Toda la empresa',recepcion:'Oficina',tecnico:'Solo lo que le asignen'};
const VE={administrador:'Ve la información de todos y puede anular pagos y gastos.',recepcion:'Atiende a los clientes y ve todos los equipos. No ve los informes ni puede anular pagos.',tecnico:'Ve solo los equipos y las visitas que le asignen, sin precios ni pagos.'};
// Módulo: nombre, niveles que lo pueden tener, vistas que abre y el módulo que necesita
const OFICINA=['administrador','recepcion'],TODOS=[...OFICINA,'tecnico'];
const PERMITE={
  visitas:['Agenda y visitas',TODOS,['agenda','todas','ruta']],
  equipos:['Equipos del taller',TODOS,['recepcion','panelhoy','taller','pantalla','mantenimientos','interno','porvencer']],
  clientes:['Clientes y opiniones',OFICINA,['arm','clientes','opiniones','buzon'],'equipos'],
  dinero:['Valores, pagos y cotizaciones',OFICINA,['cuentas','cartera','porpagar'],'equipos'],
  inventario:['Inventario y repuestos',TODOS,['venta','inventario','precios','descuentos','compras','apartados','herramientas']],
  pedidos:['Pedidos y ventas a domicilio',OFICINA,['pedidos'],'inventario'],
  gastos:['Gastos, caja y GPS',TODOS,['gastos','recorridos','caja']],
  cifras:['Tablero, informes y cambios',['administrador'],['resumen','tablero','registros','hacerinforme','metas','analisis','cambios'],'dinero']};
// Lo que se marca de entrada según el cargo. Los que no están aquí empiezan con todo lo de su nivel
const DEFECTO={contador:['equipos','clientes','dinero','inventario','pedidos','gastos'],auxiliar_contable:['equipos','clientes','dinero','gastos'],talento_humano:['gastos'],compras:['inventario','gastos'],almacenista:['inventario','pedidos','gastos'],
  conductor:['visitas','gastos'],mensajero:['visitas','gastos'],sst:['equipos'],servicios_generales:['gastos'],vigilante:['visitas']};
const modulosDe=n=>Object.keys(PERMITE).filter(m=>PERMITE[m][1].includes(n));
const tiene=m=>!permisos||permisos.includes(m);
const menuDe=()=>PERMISOS[rol].filter(v=>(!desconectado||SIN_RED.includes(v))&&(v!=='empleados'||cargo==='administrador')&&!Object.entries(PERMITE).some(([m,x])=>x[2].includes(v)&&!tiene(m)));
const PERMISOS={administrador:['resumen','automatico','listas','ayudas','mipagina','panelhoy','tablero','registros','recepcion','taller','agenda','todas','venta','pedidos','ruta','arm','clientes','cartera','precios','inventario','descuentos','gastos','empleados','recorridos','hacerinforme','asistente','cuentas','ajustes','porvencer','mantenimientos','interno','apartados','porpagar','jornada','pantalla','compras','herramientas','caja','metas','analisis','personal','opiniones','buzon','cambios'],recepcion:['recepcion','panelhoy','automatico','listas','ayudas','taller','agenda','todas','venta','pedidos','ruta','arm','clientes','precios','inventario','gastos','recorridos','asistente','cuentas','ajustes','porvencer','mantenimientos','interno','apartados','porpagar','jornada','pantalla','compras','herramientas','caja','personal','opiniones','buzon'],tecnico:['taller','listas','ayudas','ruta','inventario','gastos','recorridos','asistente','ajustes','pantalla','herramientas','personal','interno','apartados','jornada']};
const PRIORIDAD={normal:'Normal',urgente:'Urgente',emergencia:'Emergencia'};
const MEDIOS={efectivo:'Efectivo',transferencia:'Transferencia',nequi:'Nequi',tarjeta:'Tarjeta',otro:'Otro'};
// Estos dos solo se muestran: no salen en las listas para escoger, porque no son dinero que entra por un solo lado
Object.defineProperties(MEDIOS,{mixto:{value:'Varios medios'},saldo:{value:'Saldo a favor'}});
const COTIZA={enviada:'Enviada',aceptada:'Aceptada',rechazada:'Rechazada',reemplazada:'Ya no vale'};
const fechaDia=f=>f?f.split('-').reverse().join('/'):'';
const atrasada=o=>enTaller(o)&&!!o.prometida&&o.prometida<HOY();
const nombreDe=id=>{const e=id&&equipo.find(x=>x.id===id);return e?e.nombre||e.correo:''};
const senales=o=>[o.prioridad!=='normal'&&enTaller(o)&&PRIORIDAD[o.prioridad],atrasada(o)&&'Atrasada',enTaller(o)&&pausaDe(o)&&'En pausa: '+PAUSA[pausaDe(o).datos.motivo].toLowerCase()].filter(Boolean).map(t=>el('i',{className:'senal',textContent:t}));
const suyosPagos=id=>pagos.filter(p=>p.orden_id===id&&!p.anulado_en);
const abonado=id=>suyosPagos(id).reduce((a,p)=>a+p.valor,0);
// Cartera: equipos entregados con saldo. Vence el día acordado o, si no hay, el día de la entrega
function deudas(){
  if(!tiene('dinero'))return [];
  const suma=new Map();
  for(const p of pagos)if(!p.anulado_en)suma.set(p.orden_id,(suma.get(p.orden_id)||0)+p.valor);
  return ordenes.filter(o=>o.estado==='entregado'&&o.valor>(suma.get(o.id)||0)).map(o=>{
    const pagado=suma.get(o.id)||0,vence=o.vence||enBogota(o.entregada_en),atraso=Math.max(0,Math.round((new Date(HOY())-new Date(vence))/DIA));
    return {o,pagado,saldo:o.valor-pagado,vence,atraso};
  }).sort((a,b)=>b.atraso-a.atraso);
}
function porCliente(l){
  const m=new Map();
  for(const x of l){const k=quien(x.o),c=m.get(k)||{nombre:x.o.nombre,telefono:x.o.telefono,saldo:0,atraso:0,lista:[]};c.saldo+=x.saldo;c.atraso=Math.max(c.atraso,x.atraso);c.lista.push(x);m.set(k,c)}
  return [...m.values()].sort((a,b)=>b.saldo-a.saldo);
}
function rendimiento(r,s){
  return equipo.filter(e=>e.id&&repara(e)).map(e=>{
    const hechos=s.filter(o=>o.tecnico_id===e.id),dias=hechos.map(o=>(new Date(o.entregada_en)-new Date(o.creada_en))/DIA);
    return {nombre:e.nombre||e.correo,recibidos:r.filter(o=>o.tecnico_id===e.id).length,entregados:hechos.length,dias:dias.length?dias.reduce((a,b)=>a+b,0)/dias.length:null,valor:hechos.reduce((a,o)=>a+(o.valor||0),0)};
  });
}
const plazo=x=>x.atraso?`${x.atraso} ${x.atraso===1?'día':'días'} de atraso`:'Al día';
const cobrar=c=>`https://wa.me/${celular(c.telefono)}?text=`+encodeURIComponent(`Hola, ${c.nombre}. Le escribimos de TODOHIDRAULICOS. Le recordamos el saldo pendiente de ${pesos(c.saldo)} (${c.lista.map(x=>ot(x.o)).join(', ')}). ¿Nos confirma cuándo puede hacer el pago? Si ya pagó, envíenos el comprobante. Gracias.`);
function fichita(titulo,monto,detalle,...botones){
  // Lo que sirve para quitar va siempre en el mismo sitio: una × en la esquina
  const x=botones.find(b=>b.tagName==='BUTTON'&&ES_QUITAR.test(b.textContent)),l=botones.filter(b=>b!==x);
  if(x){x.className='equis';x.title=x.textContent;x.setAttribute('aria-label',`${x.textContent}: ${titulo}`)}
  return el('div',{className:x?'fichita conequis':'fichita'},el('div',{className:'cabeza'},el('b',{textContent:titulo}),el('span',{className:'monto',textContent:monto})),...[].concat(detalle).filter(Boolean).map(t=>el('small',{textContent:t})),...l.length?[el('div',{className:'par'},...l)]:[],...x?[x]:[]);
}
function pintarCartera(){
  if(rol!=='administrador')return;
  const l=deudas(),c=porCliente(l),mes=HOY().slice(0,7),suma=x=>x.reduce((a,y)=>a+(y.saldo??y.valor),0);
  $('#cifrascartera').replaceChildren(...[[corto(suma(l)),'Por cobrar'],[corto(suma(l.filter(x=>x.atraso))),'Vencido'],[c.length,'Clientes que deben'],[corto(suma(ingresos().filter(p=>enBogota(p.creado_en).slice(0,7)===mes))),'Recibido este mes']].map(([n,t])=>el('div',{},el('b',{textContent:n}),t)));
  $('#deudores').replaceChildren(...c.length?c.map(x=>fichita(x.nombre,pesos(x.saldo),plazo(x),...x.lista.map(y=>boton(ot(y.o),()=>fichaOrden(y.o.id))),ir('Cobrar por WhatsApp',cobrar(x)),boton('Estado de cuenta',()=>crearArchivo(()=>pdfCuenta(x))),boton('Recibir un pago',()=>pagarVarias(x.telefono)))):[vacio('Nadie debe nada.')]);
  $('#ultimospagos').replaceChildren(...porDias('cartera',pagos,p=>p.creado_en).slice(0,diasDe.cartera?100:8).map(pagoFila),...porDias('cartera',pagos,p=>p.creado_en).length?[]:[nadaPorDias('cartera','Todavía no hay pagos.')]);
}
function pagoFila(p){
  const o=ordenes.find(x=>x.id===p.orden_id),f=fichita(MEDIOS[p.medio]+(p.anulado_en?' (anulado)':''),pesos(p.valor),[(o?`${ot(o)} · ${o.nombre} · `:'')+momento(p.creado_en),p.referencia&&'Comprobante '+p.referencia,p.nota],...o&&!p.anulado_en?[boton('Recibo PDF',()=>crearArchivo(()=>pdfPago(p)))]:[],...rol==='administrador'&&!p.anulado_en?[boton('Anular pago',()=>confirm('¿Anular este pago? No se borra: queda guardado como anulado.')&&anularPago(p.id),'peligro')]:[]);
  if(p.anulado_en)f.classList.add('anulado');
  return f;
}
const dice=t=>{(T.open?T.querySelector('.error'):$('#fallo')).textContent=t};
async function anularPago(id){
  try{const [p]=await api('PATCH','/rest/v1/pagos?id=eq.'+id,{anulado_en:new Date().toISOString()});if(p.medio==='saldo')await traerSaldos();pagos=pagos.map(x=>x.id===id?p:x);pintar();if(T.open)pintarDinero();dice('Pago anulado.')}catch(e){dice(mensaje(e))}
}

// Lo que se agrega a la ficha de cada orden
const orden1=()=>ordenes.find(o=>o.id===ordenAbierta);
function fichaTrabajo(o){
  const t=$('#otecnico');
  t.replaceChildren(el('option',{value:'',textContent:'Sin asignar'}),...equipo.filter(e=>e.id&&(e.activo&&repara(e)||e.id===o.tecnico_id)).map(e=>el('option',{value:e.id,textContent:e.nombre||e.correo})));
  t.value=o.tecnico_id||'';
  for(const k of ['prioridad','prometida','horometro','diagnostico','solucion','valor','vence','factura'])$('#o'+k).value=o[k]??'';
  $('#pagar').reset();$('#usar').reset();pintarDinero();pintarUsados(o);fichaActas(o);
  const serie=plano(o.serie),otras=ordenes.filter(x=>x.id!==o.id&&x.estado!=='anulado'),misma=x=>serie&&plano(x.serie)===serie;
  const l=[...otras.filter(misma).map(x=>[x,'Esta misma máquina']),...otras.filter(x=>!misma(x)&&quien(x)===quien(o)).map(x=>[x,'Otro equipo de este cliente'])];
  $('#ohistorial').replaceChildren(...l.length?l.map(([x,t])=>fichita(`${ot(x)} · ${x.equipo}`,TALLER[x.estado],[t+' · '+momento(x.creada_en),'Falla: '+x.falla,x.solucion&&'Solución: '+x.solucion],boton('Abrir',()=>{T.scrollTop=0;T.querySelectorAll('details').forEach(d=>{d.open=false});fichaOrden(x.id)}))):[vacio('No hay trabajos anteriores.')]);
}
function leerTrabajo(){
  for(const k of ['#ohorometro','#ovalor'])if(!$(k).checkValidity()){$(k).closest('details').open=true;$(k).reportValidity();return null}
  const v=k=>$('#o'+k).value.trim()||null,n=k=>v(k)===null?null:+v(k),d={nota:v('nota'),horometro:n('horometro'),diagnostico:v('diagnostico'),solucion:v('solucion')};
  return rol==='tecnico'?d:{...d,ubicacion:v('ubicacion'),tecnico_id:v('tecnico'),prioridad:v('prioridad'),prometida:v('prometida'),valor:n('valor'),vence:v('vence'),factura:v('factura')};
}
function pintarDinero(){
  const o=orden1();if(!o||rol==='tecnico')return;
  const p=abonado(o.id);
  $('#odinero').replaceChildren(el('p',{textContent:o.valor==null?`Sin valor todavía. Abonado: ${pesos(p)}.`:`Valor ${pesos(o.valor)} · Abonado ${pesos(p)} · Falta ${pesos(o.valor-p)}`}));
  $('#pagar').hidden=o.estado==='anulado'||o.valor!=null&&p>=o.valor;
  trasDinero(o,p);
  $('#opagos').replaceChildren(...pagos.filter(x=>x.orden_id===o.id).map(pagoFila));
  $('#ocotizas').replaceChildren(...cotizas.filter(c=>c.orden_id===o.id).map(c=>fichita(nombreCz(c),pesos(c.total),[`${COTIZA[c.estado]} · ${momento(c.creada_en)}`,vistaCz(c),c.motivo&&'Motivo: '+PERDIDA[c.motivo],c.respondida_por&&`Respondió ${c.respondida_por} desde el enlace, ${momento(c.respondida_en)}`],boton('Ver PDF',()=>crearArchivo(()=>pdfCotizacion(c,o))),...c.estado==='enviada'?[boton('Enviar enlace',()=>enviarCotiza(c,o),'fuerte'),boton('El cliente aceptó',()=>ponerCotiza(c.id,'aceptada')),boton('No aceptó',()=>perderCotiza(c))]:[],...botonesCz(c,o))));
}
const cz=c=>'COT-'+String(c.numero).padStart(4,'0');
async function ponerCotiza(id,estado,motivo){
  try{
    const [c]=await api('PATCH','/rest/v1/cotizaciones?id=eq.'+id,motivo?{estado,motivo}:{estado});
    cotizas=cotizas.map(x=>x.id===id?c:x.orden_id===c.orden_id&&estado==='aceptada'&&x.estado==='aceptada'?{...x,estado:'rechazada'}:x);
    if(estado==='aceptada'){cotizas=cotizas.map(x=>c.grupo&&x.grupo===c.grupo&&x.id!==c.id&&x.estado==='enviada'?{...x,estado:'reemplazada'}:x);ordenes=ordenes.map(o=>o.id===c.orden_id?{...o,valor:c.total}:o);$('#ovalor').value=c.total}
    pintar();pintarDinero();dice(estado==='aceptada'?'Aceptada. El total quedó como valor del trabajo.':'Guardado.');
  }catch(e){dice(mensaje(e))}
}
$('#pagar').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget,b=f.querySelector('button'),id=ordenAbierta;b.disabled=true;
  try{
    if(!sinRepetir(f.referencia.value))throw noVale('No se guardó el pago.');
    const [p]=await api('POST','/rest/v1/pagos',{orden_id:id,valor:+f.valor.value,medio:f.medio.value,nota:f.nota.value.trim()||null,...otrosDelPago(f)});
    pagos.unshift(p);if(p.medio==='saldo')await traerSaldos();f.reset();pintar();if(ordenAbierta===id)pintarDinero();dice('Pago registrado. Abajo puede sacar el recibo en PDF.');
  }catch(x){dice(mensaje(x))}
  b.disabled=false;
});

// Cotización por renglones
const Z=$('#cotizacion'),FZ=Z.querySelector('form');
function renglon(){
  const r=el('div',{className:'renglon'},el('label',{},'Descripción',el('input',{className:'d',maxLength:160,required:true,autocomplete:'off',list:'lproductos'})),el('label',{},'Cant.',el('input',{className:'c',type:'number',min:'0.01',max:'9999',step:'0.01',value:'1',required:true})),el('label',{},'Valor c/u',el('input',{className:'v',type:'number',inputMode:'numeric',min:'0',max:'999999999',step:'1',required:true})),boton('×',()=>quitarRenglon(r,totalZ)));
  r.lastChild.setAttribute('aria-label','Quitar renglón');$('#renglones').append(r);return r;
}
const itemsZ=()=>[...$('#renglones').children].map(r=>({d:r.querySelector('.d').value.trim(),c:+r.querySelector('.c').value,v:+r.querySelector('.v').value}));
const cuentaZ=(items,iva)=>{const sub=items.reduce((a,i)=>a+Math.round(i.c*i.v),0),imp=Math.round(sub*iva/100);return {sub,imp,total:sub+imp}};
function totalZ(){$('#cztotal').textContent='Total: '+pesos(cuentaZ(itemsZ(),+FZ.iva.value).total)}
FZ.addEventListener('input',totalZ);
$('#otrorenglon').addEventListener('click',()=>{if($('#renglones').children.length<30)renglon().querySelector('input').focus()});
$('#cotizar').addEventListener('click',()=>abrirCotiza());
FZ.addEventListener('submit',e=>{
  e.preventDefault();
  const o=orden1(),items=itemsZ();
  if(!cuentaZ(items,0).total||items.some(i=>!i.d)){FZ.querySelector('.error').textContent='Escriba la descripción y el valor de cada renglón.';return}
  guardarCotiza(o,items);
});

// ---------- Interruptores: los de sí o no, y uno que prende o apaga todo el grupo ----------
const conInterruptor=(input,texto)=>{input.classList.add('sw');return el('label',{className:'suiche'},el('span',{textContent:texto}),input)};
function encenderTodo(caja){
  const t=el('input',{type:'checkbox',className:'sw'}),l=el('label',{className:'suiche todos'},el('span',{textContent:'Todos'}),t);
  const hijos=()=>[...caja.querySelectorAll('input.sw')].filter(x=>x!==t&&!x.closest('label').hidden);
  l.revisa=()=>{const h=hijos(),n=h.filter(x=>x.checked).length;l.hidden=h.length<3;t.checked=n>0&&n===h.length;t.indeterminate=n>0&&n<h.length};
  // Quedan marcados de una vez; solo el movimiento sale uno detrás de otro
  t.addEventListener('change',()=>{const h=hijos(),si=t.checked;h.forEach((x,i)=>{x.style.setProperty('--espera',Math.min(i*45,450)+'ms');x.checked=si});setTimeout(()=>h.forEach(x=>x.style.removeProperty('--espera')),900);h[0]?.dispatchEvent(new Event('change',{bubbles:true}))});
  // Espera a que las demás reglas del formulario terminen de marcar
  caja.addEventListener('change',e=>{if(e.target!==t)setTimeout(l.revisa)});
  return l;
}

// Empleados: solo administración. La cuenta la crea una función del servidor que vuelve a revisar el permiso
const Q=$('#empleado'),FQ=Q.querySelector('form'),avisoQ=Q.querySelector('.error');
let editando=null;
function claveNueva(){const a='abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789',n=crypto.getRandomValues(new Uint32Array(12));return [...n].map(x=>a[x%a.length]).join('').replace(/(.{4})(?=.)/g,'$1-')}
function pintarEmpleados(){
  if(cargo!=='administrador')return;
  $('#listaempleados').replaceChildren(...equipo.map(e=>fichita(e.nombre||e.correo,CARGOS[e.rol],[e.correo+' · '+SEDE[enSede(e)],e.rol!=='administrador'&&(NIVEL[e.nivel||nivelDe(e.rol)]+': '+((e.permisos||modulosDe(e.nivel||nivelDe(e.rol))).map(m=>PERMITE[m][0].toLowerCase()).join(', ')||'solo sus ajustes')),!e.activo?'Acceso suspendido':!e.id&&'Falta crearle la contraseña'],boton('Cambiar',()=>fichaEmpleado(e)))));
}
FQ.rol.replaceChildren(...Object.entries(LISTA).map(([g,[,l]])=>el('optgroup',{label:g},...Object.entries(l).map(([value,textContent])=>el('option',{value,textContent})))));
FQ.nivel.replaceChildren(...Object.entries(NIVEL).map(([value,textContent])=>el('option',{value,textContent})));
$('#empermisos').append(...Object.entries(PERMITE).map(([value,[nombre]])=>conInterruptor(el('input',{type:'checkbox',name:'permiso',value,className:'sino'}),nombre)));
const todosPermisos=encenderTodo($('#empermisos'));$('#empermisos').prepend(todosPermisos);
const casillas=()=>[...FQ.querySelectorAll('[name=permiso]')];
// Muestra solo los módulos que ese nivel puede tener y marca los que correspondan
function ponerAcceso(n,marcados){
  const van=modulosDe(n),jefe=FQ.rol.value==='administrador';
  FQ.nivel.value=n;FQ.nivel.disabled=jefe;$('#emveces').hidden=jefe;$('#emve').textContent=jefe?'Ve y maneja todo, y es el único que crea perfiles.':VE[n];
  casillas().forEach(c=>{const si=van.includes(c.value);c.closest('label').hidden=!si;c.checked=si&&(!marcados||marcados.includes(c.value))});todosPermisos.revisa();
}
const porCargo=()=>ponerAcceso(nivelDe(FQ.rol.value),DEFECTO[FQ.rol.value]);
FQ.rol.addEventListener('change',porCargo);
FQ.nivel.addEventListener('change',()=>ponerAcceso(FQ.nivel.value,null));
// Unos módulos necesitan otro: al marcar pagos se marca equipos, y al quitar equipos se quita pagos
FQ.addEventListener('change',e=>{
  if(e.target.name!=='permiso')return;
  const c=Object.fromEntries(casillas().map(x=>[x.value,x]));
  for(let i=0;i<3;i++)for(const [m,x] of Object.entries(PERMITE))if(x[3]&&c[m].checked&&!c[x[3]].checked)(e.target.checked?c[x[3]]:c[m]).checked=e.target.checked;
});
function leerAcceso(){
  if(FQ.rol.value==='administrador')return {nivel:null,permisos:null};
  const n=FQ.nivel.value,l=casillas().filter(c=>c.checked).map(c=>c.value);
  return {nivel:n===nivelDe(FQ.rol.value)?null:n,permisos:l.length===modulosDe(n).length?null:l};
}
$('#emsugerir').addEventListener('click',()=>{FQ.clave.value=claveNueva()});
function fichaEmpleado(e=null){
  editando=e;FQ.reset();avisoQ.textContent='';$('#emdatos').hidden=true;$('#emdatos').replaceChildren();FQ.hidden=false;
  $('#emtitulo').textContent=e?e.nombre||e.correo:'Crear perfil de empleado';
  FQ.correo.disabled=!!e;FQ.nombre.value=e?.nombre||'';FQ.correo.value=e?.correo||'';FQ.rol.value=e?.rol||'recepcion';FQ.sede.value=e?.sede||'neiva';if(e)ponerAcceso(e.nivel||nivelDe(e.rol),e.permisos);else porCargo();
  FQ.clave.disabled=!!e;$('#emclave').hidden=!!e;
  FQ.querySelector('.fuerte').textContent=e?'Guardar cambios':'Crear perfil';
  const yo=e?.correo===$('#micorreo').textContent;FQ.rol.disabled=yo;
  $('#emacciones').replaceChildren(...e&&!yo?[...e.rol!=='administrador'||!e.id?[boton('Poner contraseña nueva',()=>darClave({correo:e.correo,clave:claveNueva()}))]:[],boton(e.activo?'Suspender acceso':'Devolver acceso',()=>confirm(e.activo?'¿Suspender el acceso? No se borra nada y puede devolverlo cuando quiera.':'¿Devolverle el acceso?')&&guardarEmpleado({...e,activo:!e.activo}),e.activo?'peligro':'')]:[]);
  if(!Q.open)Q.showModal();
}
async function ocupado(hacer){
  const b=Q.querySelectorAll('form button,.acciones button');b.forEach(x=>{x.disabled=true});avisoQ.textContent='Guardando…';
  try{await hacer()}catch(e){avisoQ.textContent=e.codigo==='23505'?'Ya hay un perfil con ese correo.':e.codigo==='23514'?'Revise el nombre y el correo.':e.codigo==='filtrada'?'Esa contraseña ya apareció en robos de datos de otras páginas. Escriba una distinta.':e.codigo==='weak_password'?'Esa contraseña es muy fácil. Escriba una más larga.':e.codigo==='es_administrador'?'La contraseña de un administrador solo la cambia él mismo.':mensaje(e)}
  b.forEach(x=>{x.disabled=false});
}
const verEquipo=async()=>{equipo=await api('POST','/rest/v1/rpc/equipo_trabajo',{});pintar()};
const enviarEmpleado=(e,p_nuevo=false)=>api('POST','/rest/v1/rpc/guardar_empleado',{p_correo:e.correo,p_nombre:e.nombre||e.correo.split('@')[0].padEnd(2,'-'),p_rol:e.rol,p_activo:e.activo,p_nivel:e.nivel??null,p_permisos:e.permisos??null,p_nuevo}).then(async()=>{const s=e.sede||'neiva';if(s!==(equipo.find(x=>x.correo===e.correo)?.sede||'neiva'))await api('POST','/rest/v1/rpc/sede_empleado',{p_correo:e.correo,p_sede:s})});
const guardarEmpleado=e=>ocupado(async()=>{
  await enviarEmpleado(e);
  await verEquipo();fichaEmpleado(equipo.find(x=>x.correo===e.correo));avisoQ.textContent='Guardado.';
});
// Primero queda el perfil con sus permisos y después la cuenta, para que nadie entre con más de lo que se eligió.
// Si la contraseña no se acepta, el perfil ya existe sin cuenta: al intentar de nuevo se corrige ese mismo
const darClave=(d,nuevo)=>ocupado(async()=>{
  const {correo,clave}=d;
  if(await filtrada(clave))throw Object.assign(new Error('filtrada'),{codigo:'filtrada'});
  try{
    if(nuevo)await enviarEmpleado({...d,activo:true},!equipo.some(x=>x.correo===correo&&!x.id));
    await api('POST','/functions/v1/empleados',{correo,clave});
  }finally{await verEquipo().catch(()=>{})}
  FQ.hidden=true;$('#emacciones').replaceChildren();avisoQ.textContent='';
  const texto=`Acceso al panel de TODOHIDRAULICOS\n${location.origin}/panel\nCorreo: ${d.correo}\nContraseña: ${clave}\nAl entrar por primera vez, cree su propia contraseña.`;
  $('#emdatos').replaceChildren(el('p',{textContent:'Listo. Entréguele estos datos ahora: la contraseña no se vuelve a mostrar.'}),el('dl',{},...[['Correo',d.correo],['Contraseña',clave]].map(([t,x])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:x})))),boton('Copiar datos de ingreso',async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(texto);b.textContent='Copiado ✓'}catch{b.textContent='No se pudo copiar'}},'fuerte'));
  $('#emdatos').hidden=false;
});
FQ.addEventListener('submit',e=>{
  e.preventDefault();
  const d={nombre:FQ.nombre.value.trim(),correo:FQ.correo.value.trim().toLowerCase(),rol:FQ.rol.value,sede:FQ.sede.value,...leerAcceso()};
  if(editando)guardarEmpleado({...editando,...d,correo:editando.correo});else darClave({...d,clave:FQ.clave.value},true);
});
Q.addEventListener('close',()=>{$('#emdatos').replaceChildren()});
$('#nuevoempleado').addEventListener('click',()=>fichaEmpleado());

// Informe a la medida
const I=$('#hacerinforme'),FI=I.querySelector('form');
const PARTES={resumen:'Resumen explicado',cifras:'Cifras clave',graficas:'Gráficas',tipos:'Tipos de equipo',valor:'Trabajos de mayor valor',cartera:'Cartera',pagos:'Dinero recibido',tecnicos:'Trabajo por técnico',inventario:'Inventario y ventas',equipos:'Lista de equipos',visitas:'Lista de visitas'};
const MODELOS={Completo:Object.keys(PARTES),Gerencia:['resumen','cifras','graficas','valor','cartera'],Dinero:['resumen','cifras','valor','cartera','pagos','inventario'],Taller:['resumen','tipos','tecnicos','inventario','equipos'],Visitas:['resumen','visitas']};
$('#partes').append(...Object.entries(PARTES).map(([k,t])=>conInterruptor(el('input',{type:'checkbox',name:'parte',value:k,checked:true}),t)));
const todasPartes=encenderTodo($('#partes'));$('#partes').querySelector('legend').after(todasPartes);
const marcadas=()=>[...FI.querySelectorAll('[name=parte]:checked')].map(x=>x.value);
function verModelo(){const m=marcadas().join();for(const b of $('#tiposinforme').children)b.setAttribute('aria-pressed',MODELOS[b.textContent].join()===m);todasPartes.revisa()}
$('#tiposinforme').append(...Object.keys(MODELOS).map(t=>boton(t,()=>{FI.querySelectorAll('[name=parte]').forEach(x=>{x.checked=MODELOS[t].includes(x.value)});verModelo()})));
FI.addEventListener('change',verModelo);verModelo();
function informeDe(){
  const a=tab.anio,m=tab.mes,v=vista;
  tab.anio=FI.anio.value;tab.mes=+FI.mes.value;vista='tablero';pintarTablero();
  const d=tab.informe;tab.anio=a;tab.mes=m;pintarTablero();vista=v;
  return {...d,partes:marcadas(),para:FI.para.value.trim(),...FI.portada.value.trim()&&{nombre:FI.portada.value.trim()},obs:FI.obs.value.trim()};
}
function abrirInforme(){
  const v=vista;vista='tablero';pintarTablero();vista=v;
  FI.anio.replaceChildren(...[...$('#anios').children].map(b=>el('option',{textContent:b.textContent,value:b.textContent})));FI.anio.value=tab.anio;
  FI.mes.replaceChildren(...['Todo el año',...MESES_LARGOS.map(mayus)].map((t,i)=>el('option',{textContent:t,value:i-1})));FI.mes.value=tab.mes;
  FI.querySelector('.error').textContent='';I.showModal();
}
$('#sugerir').addEventListener('click',()=>{
  const d=informeDe(),h=resumen(d),n=d.cartera.filter(x=>x.atraso).length;
  if(FI.obs.value.trim()&&!confirm('¿Cambiar lo que ya escribió por un borrador nuevo?'))return;
  FI.obs.value=[`Durante el periodo ${d.periodo} se registraron ${d.visitas.length} visitas y se recibieron ${d.recibidos.length} equipos en el taller.`,...h.slice(1).map(([,t,x])=>`${t}. ${x}`),n&&`Se recomienda hacer seguimiento a ${n} ${n===1?'orden vencida':'órdenes vencidas'} de cartera.`].filter(Boolean).join('\n').slice(0,1500);
});
FI.addEventListener('submit',e=>{
  e.preventDefault();
  const x=FI.querySelector('.error'),pdf=e.submitter?.value!=='excel';
  if(!marcadas().length){x.textContent='Marque al menos una parte.';return}
  x.textContent='';const d=informeDe();
  crearArchivo(()=>pdf?hacerPdf(d):hacerExcel(d),x);
});
$('#carterapdf').addEventListener('click',()=>{const v=vista;vista='tablero';pintarTablero();vista=v;crearArchivo(()=>hacerPdf({...tab.informe,archivo:'TODOHIDRAULICOS-cartera-'+HOY(),nombre:'Informe de cartera',periodo:'Cartera a hoy',desde:null,partes:['cartera']}))});
$('#precibo').addEventListener('click',()=>crearArchivo(()=>pdfRecibo(orden1())));
$('#ptecnico').addEventListener('click',()=>crearArchivo(()=>pdfTecnico(orden1())));

// Botones que abren una sección o una ventana
document.querySelectorAll('[data-ir]').forEach(b=>b.addEventListener('click',()=>{ver(b.dataset.ir);scrollTo(0,0)}));
document.querySelectorAll('[data-abre]').forEach(b=>b.addEventListener('click',()=>b.dataset.abre==='hacerinforme'?abrirInforme():abrirAsistente()));

// Aviso de visita nueva mientras el panel esté abierto
let vistas=null,sonido=null,urgentes=null;
function pitar(tono=880,veces=1){if(sonido)for(let i=0;i<veces;i++){const o=sonido.createOscillator(),g=sonido.createGain(),t=sonido.currentTime+i*.45;g.gain.value=.15;o.frequency.value=tono;o.connect(g).connect(sonido.destination);o.start(t);o.stop(t+.35)}}
// Una emergencia que recibió otra persona suena tres veces
function avisarUrgentes(){
  const l=ordenes.filter(o=>o.prioridad==='emergencia'&&enTaller(o)),n=urgentes?l.filter(o=>!urgentes.has(o.id)&&o.creada_por!==miId):[];urgentes=new Set(l.map(o=>o.id));
  if(n.length){tostar(`Emergencia: ${ot(n[0])}, ${n[0].equipo} de ${n[0].nombre}.`);pitar(1200,3)}
}
function avisarNuevas(){
  avisarUrgentes();
  const pend=visitas.filter(v=>v.estado==='solicitada'),nuevas=vistas?pend.filter(v=>!v.creada_por&&!vistas.has(v.id)):[];
  vistas=new Set(visitas.map(v=>v.id));
  document.title=(pend.length?`(${pend.length}) `:'')+'Panel · TODOHIDRAULICOS';
  if(!nuevas.length)return;
  const t=nuevas.length===1?`Visita nueva: ${nuevas[0].nombre}, ${largo(nuevas[0].fecha).toLowerCase()} a las ${HORAS[nuevas[0].hora]}`:`Llegaron ${nuevas.length} visitas nuevas`;
  $('#llego').textContent=t;
  pitar();
  try{if(!conPush&&window.Notification?.permission==='granted')new Notification('TODOHIDRAULICOS',{body:'Llegó una visita nueva'})}catch{/* en algunos celulares solo suena */}
}
