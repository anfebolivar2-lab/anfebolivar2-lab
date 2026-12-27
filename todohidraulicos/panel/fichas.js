// Compras, proveedores, herramientas, mantenimientos, contratos, personal, metas, caja, pendientes, opiniones, cambios y seguridad de la cuenta
let fichas=[],cambios=[];
const deTipo=t=>fichas.filter(f=>f.tipo===t&&f.estado==='activa');
const porFecha=(a,b)=>(a.fecha||a.hasta||'9')<(b.fecha||b.hasta||'9')?-1:1;
const wa=(tel,t)=>ir('WhatsApp',`https://wa.me/${celular(tel)}?text=`+encodeURIComponent(t));
const faltanDias=f=>Math.round((new Date(f)-new Date(HOY()))/DIA);
const cuando=f=>{const n=faltanDias(f);return n<0?`Venció hace ${-n} ${n===-1?'día':'días'}`:n===0?'Es hoy':n===1?'Falta 1 día':`Faltan ${n} días`};
const TURNO={turno:'Turno',descanso:'Descanso',permiso:'Permiso',vacaciones:'Vacaciones',incapacidad:'Incapacidad'};
const mesDicho=f=>mayus(fecha(new Date(f),{month:'long',year:'numeric'}));
const CADA={1:'Cada mes',2:'Cada 2 meses',3:'Cada 3 meses',6:'Cada 6 meses',12:'Cada año'};
// Cada tipo dice qué se pregunta (campos), qué se guarda (columnas; lo demás va en datos) y cómo se ve
const FICHA={
  compra:{uno:'Compra',otros:'Órdenes de compra',nueva:'Nueva compra',campos:(f,items)=>[['titulo','Proveedor','texto',{req:true,lista:'lproveedores',valor:f?.titulo}],['items','Productos','items',{valor:f?.datos.items||items}],['fecha','Cuándo llega','fecha',{valor:f?.fecha}],['nota','Nota','texto',{max:300,valor:f?.datos.nota}]],
    ver:f=>[pesos(total(f.datos.items,i=>Math.round(i.c*i.v))),[f.datos.items.map(i=>producto(i.p)&&`${cuanto(i.c,producto(i.p))} de ${producto(i.p).nombre}`).filter(Boolean).join(', '),f.fecha&&'Llega el '+fechaDia(f.fecha),f.datos.nota]],
    mas:f=>[boton('Ya llegó',()=>confirm('¿Recibir esta compra? Los productos entran al inventario y se actualiza el costo.')&&intentar(async()=>{await guardarFicha(f,{estado:'cerrada'});await traerInventario()},'Compra recibida. Ya está en el inventario.'),'fuerte'),boton('PDF',()=>crearArchivo(()=>pdfCompra(f),$('#fallo'))),...(p=>p?.datos.telefono?[wa(p.datos.telefono,`Hola, ${p.titulo}. Le escribimos de TODOHIDRAULICOS. Necesitamos: ${f.datos.items.map(i=>producto(i.p)&&`${cuanto(i.c,producto(i.p))} de ${rotulo(producto(i.p))}`).filter(Boolean).join('; ')}. ¿Nos confirma precio y entrega?`)]:[])(deTipo('proveedor').find(p=>plano(p.titulo)===plano(f.titulo)))]},
  proveedor:{uno:'Proveedor',otros:'Proveedores',nueva:'Nuevo proveedor',campos:f=>[['titulo','Nombre','texto',{req:true,valor:f?.titulo}],['telefono','Teléfono','tel',{req:true,valor:f?.datos.telefono}],['vende','Qué vende','texto',{max:200,valor:f?.datos.vende}],['precios','Precios o condiciones','largo',{max:600,valor:f?.datos.precios}]],
    ver:f=>['',[f.datos.telefono,f.datos.vende,f.datos.precios]],mas:f=>[wa(f.datos.telefono,`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS.`)]},
  compatible:{uno:'Repuesto compatible',otros:'Repuestos compatibles',nueva:'Agregar compatible',busca:true,campos:f=>[['titulo','Máquina','texto',{req:true,guia:'Retroexcavadora CAT 416E',valor:f?.titulo}],['producto','Repuesto que le sirve','texto',{req:true,lista:'lproductos',valor:f?.datos.producto}],['nota','Nota','texto',{max:200,valor:f?.datos.nota}]],
    ver:f=>{const p=productos.find(x=>rotulo(x)===f.datos.producto);return [p?`Hay ${cuanto(p.existencia,p)}`:'',[f.datos.producto,f.datos.nota]]}},
  herramienta:{uno:'Herramienta',otros:'Herramientas',nueva:'Nueva herramienta',campos:f=>[['titulo','Herramienta','texto',{req:true,valor:f?.titulo}],['codigo','Código o serie','texto',{max:60,valor:f?.datos.codigo}],['nota','Nota','texto',{max:200,valor:f?.datos.nota}]],
    ver:f=>[f.datos.tiene?'Prestada':'Disponible',[f.datos.codigo,f.datos.tiene&&`La tiene ${f.datos.tiene} desde el ${fechaDia(f.fecha)}`,f.datos.tiene&&f.hasta&&`Debe devolverla el ${fechaDia(f.hasta)}. ${cuando(f.hasta)}`,f.datos.nota]],
    mas:f=>[f.datos.tiene?boton('Ya la devolvió',()=>intentar(()=>guardarFicha(f,{persona_id:null,fecha:null,hasta:null,datos:{...f.datos,tiene:null}}),'Herramienta devuelta.'),'fuerte'):boton('Prestar',()=>formulario('Prestar '+f.titulo,[['persona','A quién','lista',{de:gente(),req:true}],['hasta','Cuándo la devuelve','fecha']],d=>guardarFicha(f,{persona_id:d.persona,fecha:HOY(),hasta:d.hasta,datos:{...f.datos,tiene:gente()[d.persona]}})),'fuerte')]},
  preventivo:{uno:'Mantenimiento',otros:'Mantenimientos programados',nueva:'Programar mantenimiento',campos:(f,o)=>[['titulo','Máquina','texto',{req:true,valor:f?.titulo||o&&[o.equipo,o.marca,o.modelo,o.serie].filter(Boolean).join(' ').slice(0,120)}],['cliente','Cliente','texto',{req:true,lista:'lnombres',valor:f?.datos.cliente||o?.nombre}],['telefono','Teléfono','tel',{req:true,valor:f?.datos.telefono||o?.telefono}],['fecha','Próximo mantenimiento','fecha',{req:true,valor:f?.fecha||masMeses(HOY(),3)}],['cada','Se repite','lista',{de:CADA,valor:f?.datos.cada||'3'}],['horometro','También al llegar a estas horas','numero',{max:9999999,valor:f?.datos.horometro}],['nota','Qué se le hace','largo',{max:400,valor:f?.datos.nota}]],
    ver:f=>[fechaDia(f.fecha),[f.datos.cliente+' · '+f.datos.telefono,`${cuando(f.fecha)} · ${CADA[f.datos.cada]}${f.datos.horometro?` · o a las ${numero(f.datos.horometro)} horas`:''}`,f.datos.nota,f.datos.ultimo&&'Último: '+fechaDia(f.datos.ultimo)]],
    mas:f=>[boton('Ya se hizo',()=>intentar(()=>guardarFicha(f,{fecha:masMeses(HOY(),+f.datos.cada),datos:{...f.datos,ultimo:HOY()}}),'Guardado. Quedó programado el siguiente.'),'fuerte'),wa(f.datos.telefono,`Hola, ${f.datos.cliente}. Le escribimos de TODOHIDRAULICOS. El ${fechaDia(f.fecha)} le toca mantenimiento a su máquina: ${f.titulo}. ¿Le agendamos la visita? ${location.origin}/#visita`)]},
  contrato:{uno:'Contrato',otros:'Contratos de mantenimiento',nueva:'Nuevo contrato',campos:f=>[['titulo','Cliente','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['telefono','Teléfono','tel',{req:true,valor:f?.datos.telefono}],['fecha','Empieza','fecha',{req:true,valor:f?.fecha||HOY()}],['hasta','Vence','fecha',{req:true,valor:f?.hasta||masMeses(HOY(),12)}],['valor','Valor al mes','numero',{valor:f?.datos.valor}],['visitas','Visitas incluidas al mes','numero',{min:0,max:60,valor:f?.datos.visitas}],['cubre','Qué incluye','largo',{max:800,valor:f?.datos.cubre}]],
    ver:f=>[f.datos.valor?pesos(f.datos.valor)+' al mes':'',[`Del ${fechaDia(f.fecha)} al ${fechaDia(f.hasta)}. ${cuando(f.hasta)}`,f.datos.visitas&&`Este mes van ${visitasContrato(f)} de ${f.datos.visitas} visitas`,f.datos.cobrado&&'Cobro enviado: '+mesContrato(f.datos.cobrado),f.datos.cubre]],mas:f=>[...f.datos.valor&&f.estado==='activa'&&f.datos.cobrado!==HOY().slice(0,7)?[boton('Cobrar este mes',()=>cobrarContrato(f))]:[],wa(f.datos.telefono,`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS. Su contrato de mantenimiento vence el ${fechaDia(f.hasta)}. ¿Lo renovamos?`)]},
  turno:{uno:'Turno',otros:'Turnos y permisos',nueva:'Nuevo turno o permiso',campos:f=>[['persona_id','Empleado','lista',{de:gente(),req:true,valor:f?.persona_id}],['clase','Qué es','lista',{de:TURNO,valor:f?.datos.clase}],['fecha','Desde','fecha',{req:true,valor:f?.fecha||HOY()}],['hasta','Hasta','fecha',{valor:f?.hasta}],['entra','Hora de entrada','hora',{valor:f?.datos.entra}],['sale','Hora de salida','hora',{valor:f?.datos.sale}],['nota','Nota','texto',{max:200,valor:f?.datos.nota}]],titulo:d=>TURNO[d.clase],
    ver:f=>[TURNO[f.datos.clase],[nombreDe(f.persona_id),fechaDia(f.fecha)+(f.hasta?' al '+fechaDia(f.hasta):''),f.datos.entra&&`${f.datos.entra} a ${f.datos.sale||'…'}`,f.datos.nota]],oculta:f=>(f.hasta||f.fecha)<suma(HOY(),-7)},
  curso:{uno:'Curso',otros:'Cursos y certificados',nueva:'Nuevo curso o certificado',campos:f=>[['persona_id','Empleado','lista',{de:gente(),req:true,valor:f?.persona_id}],['titulo','Curso o certificado','texto',{req:true,guia:'Trabajo en alturas',valor:f?.titulo}],['fecha','Lo hizo el','fecha',{valor:f?.fecha}],['hasta','Vence','fecha',{req:true,valor:f?.hasta}]],
    ver:f=>[fechaDia(f.hasta),[nombreDe(f.persona_id),cuando(f.hasta)]]},
  espera:{uno:'Persona en espera',otros:'Lista de espera',nueva:'Agregar a la espera',campos:f=>[['titulo','Cliente','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['telefono','Teléfono','tel',{req:true,valor:f?.datos.telefono}],['equipo','Equipo','texto',{req:true,max:60,lista:'equipos',valor:f?.datos.equipo}],['falla','Qué necesita','largo',{max:400,valor:f?.datos.falla}],['fecha','Para cuándo la quiere','fecha',{valor:f?.fecha}]],
    ver:f=>['',[f.datos.telefono,f.datos.equipo,f.datos.falla,f.fecha&&'La quiere para el '+fechaDia(f.fecha)]],mas:f=>[boton('Agendar',()=>{altaVisita();for(const [k,v] of Object.entries({nombre:f.titulo,telefono:f.datos.telefono,equipo:f.datos.equipo,falla:f.datos.falla}))if(FV[k])FV[k].value=v||''},'fuerte'),wa(f.datos.telefono,`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS: se abrió un espacio para su visita técnica. ¿Todavía la necesita?`)]},
  meta:{uno:'Meta',otros:'Metas del mes',nueva:'Poner metas del mes',campos:f=>[['mes','Mes (cualquier día)','fecha',{req:true,valor:f?.fecha||HOY()}],['dinero','Dinero por recibir','numero',{max:999999999999,valor:f?.datos.dinero}],['equipos','Equipos por entregar','numero',{max:9999,valor:f?.datos.equipos}],['visitas','Visitas por hacer','numero',{max:9999,valor:f?.datos.visitas}]],titulo:d=>'Metas de '+mesDicho(d.mes).toLowerCase(),arma:({mes,...d})=>({...d,fecha:mes.slice(0,8)+'01'}),
    ver:f=>['',[]],dibuja:f=>avanceMeta(f)},
  caja:{fija:true,uno:'Cierre de caja',otros:'Cierres de caja',nueva:'Cerrar la caja de hoy',campos:()=>[['base','Con cuánto empezó','numero',{req:true,valor:ultimoCierre($('#sedecaja').value||miSede())?.datos.contado||0}],['contado','Cuánto efectivo hay ahora','numero',{req:true}],['nota','Nota','texto',{max:300}]],titulo:()=>`Caja de ${SEDE[$('#sedecaja').value||miSede()]} del ${fechaDia($('#fechacaja').value||HOY())}`,arma:d=>{const f=$('#fechacaja').value||HOY(),s=$('#sedecaja').value||miSede(),c=cajaDe(f,s);return {...d,sede:s,fecha:f,entro:c.entro,salio:c.salio}},
    ver:f=>{const x=f.datos.contado-(f.datos.base+f.datos.entro-f.datos.salio);return [x===0?'Cuadró':(x>0?'Sobran ':'Faltan ')+pesos(Math.abs(x)),[`Empezó con ${pesos(f.datos.base)}, entró ${pesos(f.datos.entro)}, salió ${pesos(f.datos.salio)}, se contó ${pesos(f.datos.contado)}`,nombreDe(f.creado_por),f.datos.nota]]}}
};
const COLUMNAS=['titulo','persona_id','fecha','hasta'];
// Contratos de mantenimiento: visitas hechas en el mes y cobro mensual
const mesContrato=m=>fecha(new Date(m+'-01'),{month:'long',year:'numeric'}),visitasContrato=f=>visitas.filter(v=>v.estado==='terminada'&&v.fecha.slice(0,7)===HOY().slice(0,7)&&celular(v.telefono)===celular(f.datos.telefono)).length;
function cobrarContrato(f){
  const m=mesContrato(HOY().slice(0,7)),a=wa(f.datos.telefono,`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS. Le enviamos el cobro de su contrato de mantenimiento de ${m}: ${pesos(f.datos.valor)}. Puede pagar en la oficina o preguntar por los medios de pago. Gracias.`);
  detalle('Cobro del contrato',[['Cliente',f.titulo],['Mes',mayus(m)],['Valor',pesos(f.datos.valor)]],[a,boton('Marcar como cobrado',()=>intentar(()=>guardarFicha(f,{datos:{...f.datos,cobrado:HOY().slice(0,7)}}),'Anotado.').then(()=>X.close()),'fuerte')]);
}
async function guardarFicha(f,d){const n=f?await cambiarFila('fichas',f.id,d):(await api('POST','/rest/v1/fichas',d))[0];fichas=f?fichas.map(x=>x.id===n.id?n:x):[n,...fichas];return n}
function pedirFicha(tipo,f=null,extra){
  const c=FICHA[tipo];
  if(['turno','curso','tarea','anticipo','dotacion'].includes(tipo)&&!Object.keys(gente()).length){tostar('Primero cree los perfiles en Equipo.');return}
  formulario(f?'Cambiar: '+f.titulo:c.nueva,c.campos(f,extra),d=>{
    const t=c.titulo?.(d)||d.titulo,x=c.arma?c.arma(d,f):d,fila={titulo:t},datos={...f?.datos};
    for(const [k,v] of Object.entries(x))if(COLUMNAS.includes(k))fila[k]=v;else datos[k]=v;
    if(fila.fecha&&fila.hasta&&fila.hasta<fila.fecha)throw Object.assign(new Error('fechas'),{estado:400});
    return guardarFicha(f,{...fila,datos,...!f&&{tipo}});
  });
}
const escribe=t=>REGLA[t]?libroEscribe(t):jefe()||rol==='recepcion'&&!['tarifa','turno','curso','meta','anticipo','dotacion','accidente','jornada'].includes(t)||rol==='tecnico'&&t==='pieza';
const crea=t=>escribe(t)||t==='accidente';
function filaFicha(f){
  const c=FICHA[f.tipo],[m,d]=c.ver(f),x=fichita(f.titulo,m,d,...escribe(f.tipo)?[...c.mas?.(f)||[],...c.fija?[]:[boton('Cambiar',()=>pedirFicha(f.tipo,f))],...f.estado==='anulada'?[]:[boton('Quitar',()=>confirm(`¿Quitar «${f.titulo}» de la lista? No se borra: queda guardado como anulado.`)&&intentar(()=>guardarFicha(f,{estado:'anulada'}),'Quitado de la lista.'),'peligro')]]:f.persona_id===miId?c.propia?.(f)||[]:c.lee?.(f)||[]);
  if(c.dibuja)x.querySelector('.cabeza').after(...c.dibuja(f));return x;
}
function pintarFichas(){
  document.querySelectorAll('[data-fichas]').forEach(caja=>{
    const t=caja.dataset.fichas,c=FICHA[t],q=c.busca?plano($('#buscarcompatible').value.trim()):'',l=porDias(caja.closest('section').id,deTipo(t),fechasFicha,t).filter(f=>!c.oculta?.(f)&&(!q||plano(f.titulo+' '+f.datos.producto).includes(q)));
    l.sort(t==='caja'||t==='meta'?(a,b)=>a.creado_en<b.creado_en?1:-1:porFecha);caja.replaceChildren(...l.length?l.slice(0,60).map(filaFicha):[nadaPorDias(caja.closest('section').id,'No hay nada en esta lista.')]);
  });
  document.querySelectorAll('[data-crea]').forEach(b=>{b.hidden=!crea(b.dataset.crea)});
  $('#lproveedores').replaceChildren(...deTipo('proveedor').map(p=>el('option',{value:p.titulo})));
}
document.querySelectorAll('[data-crea]').forEach(b=>b.addEventListener('click',()=>pedirFicha(b.dataset.crea)));
$('#buscarcompatible').addEventListener('input',pintarFichas);
$('#programar').addEventListener('click',()=>pedirFicha('preventivo',null,orden1()));
const barraDe=k=>svg('svg',{class:'barra',viewBox:'0 0 100 8',width:'100%',preserveAspectRatio:'none','aria-hidden':'true'},svg('rect',{width:Math.min(100,Math.max(k?1:0,k*100)),height:8}));
function avanceMeta(f){
  const en=d=>d?.slice(0,7)===f.fecha.slice(0,7),v={dinero:total(ingresos().filter(p=>en(enBogota(p.creado_en)))),equipos:ordenes.filter(o=>o.estado==='entregado'&&en(enBogota(o.entregada_en))).length,visitas:visitas.filter(x=>x.estado==='terminada'&&en(x.fecha)).length};
  return [['dinero','Dinero recibido',pesos],['equipos','Equipos entregados',String],['visitas','Visitas terminadas',String]].filter(([k])=>f.datos[k]).map(([k,t,ver])=>el('div',{},el('small',{textContent:`${t}: ${ver(v[k])} de ${ver(f.datos[k])}. ${v[k]>=f.datos[k]?'Meta cumplida':'Falta '+ver(f.datos[k]-v[k])}`}),barraDe(v[k]/f.datos[k])));
}
async function pdfCompra(f){
  const {P,H,fin}=await documento('Orden de compra',fechaDia(enBogota(f.creado_en)),[['Proveedor',f.titulo],['Teléfono',deTipo('proveedor').find(p=>plano(p.titulo)===plano(f.titulo))?.datos.telefono],['Fecha esperada',fechaDia(f.fecha)]]),l=f.datos.items.map(i=>[producto(i.p),i.c,i.v]).filter(x=>x[0]);
  H.titulo('Productos');H.tabla([{t:'Producto',w:265},{t:'Cantidad',w:80,a:'d'},{t:'Costo unitario',w:85,a:'d'},{t:'Total',w:85,a:'d',n:true}],[...l.map(([p,c,v])=>[rotulo(p),cuanto(c,p),pesos(v),pesos(Math.round(c*v))]),{total:['Total','','',pesos(total(l,([,c,v])=>Math.round(c*v)))]}]);
  if(f.datos.nota){H.titulo('Nota');H.parrafo(f.datos.nota)}
  if(f.datos.aprobada||jefe())firmas(P,H,['Autoriza por TODOHIDRAULICOS'],[miFirma()]);
  return fin(`TODOHIDRAULICOS-compra-${enBogota(f.creado_en)}`);
}

// ---------- Caja diaria ----------
function cajaDe(f,sede=''){
  const e=ingresos().filter(p=>enBogota(p.creado_en)===f&&(!sede||enSede(p)===sede)),s=gastos.filter(g=>!g.anulado_en&&g.fecha===f&&(!sede||enSede(g)===sede)),ef=l=>total(l.filter(x=>x.medio==='efectivo'));
  // Lo que se pasa al banco o a la caja menor también sale de esta caja. Lo que se paga desde otra cuenta no
  const t=deTipo('trasladodinero').filter(x=>x.fecha===f&&(!sede||enSede(x.datos)===sede)),pasa=k=>total(t.filter(x=>x.datos[k]==='caja'),x=>x.datos.valor);
  return {e,s,t,entro:ef(e)+pasa('a'),salio:ef(s.filter(g=>!g.cuenta_id))+pasa('de'),otros:total(e)-ef(e)};
}
function pintarCaja(){
  if(rol==='tecnico')return;
  if(!$('#fechacaja').value)$('#fechacaja').value=HOY();
  const f=$('#fechacaja').value,c=cajaDe(f,$('#sedecaja').value);
  cifras('#cifrascaja',[[corto(c.entro),'Entró en efectivo'],[corto(c.salio),'Salió en efectivo'],[corto(c.otros),'Entró por otros medios'],[(c.entro<c.salio?'−':'')+corto(Math.abs(c.entro-c.salio)),'Queda en efectivo']]);
  const l=[...c.e.map(p=>fichita((p.valor<0?'Devolución · ':'Entró · ')+MEDIOS[p.medio],conSigno(p.valor),p.orden_id?ot(ordenes.find(o=>o.id===p.orden_id)||{numero:0}):p.nota)),...c.s.map(g=>fichita('Salió · '+nombreGasto(g),pesos(g.valor),[g.cuenta_id?'De la cuenta '+nombreCuenta(g.cuenta_id):MEDIOS[g.medio],g.nota])),...c.t.map(f=>fichita('Se pasó dinero',pesos(f.datos.valor),`De ${nombreCuenta(f.datos.de)} a ${nombreCuenta(f.datos.a)}`))];
  $('#lcaja').replaceChildren(...l.length?l:[vacio('No hubo movimientos ese día.')]);
  $('#notacaja').textContent=jefe()?'':'En los gastos solo se cuentan los que usted registró.';
}
$('#fechacaja').addEventListener('input',pintarCaja);

// ---------- Pendientes: lo que está por vencer y a quién llamar ----------
function porVencer(){
  const l=[],h=HOY(),pon=(f,t,d,...b)=>l.push({f,t,d,b}),mana=suma(h,1);
  for(const v of visitas.filter(v=>v.estado==='confirmada'&&proximoDia(h).includes(v.fecha)))pon(v.fecha,`Visita ${v.fecha===mana?'mañana':'el lunes'}: ${v.nombre}`,`${HORAS[v.hora]} · ${v.equipo}`,wa(v.telefono,`Hola, ${v.nombre}. Le recordamos su visita técnica de TODOHIDRAULICOS ${v.fecha===mana?'mañana':'el lunes'} a las ${HORAS[v.hora]}. Si necesita cambiarla: ${location.origin}/#cambiar`));
  for(const f of deTipo('preventivo'))if(f.fecha<=suma(h,15))pon(f.fecha,'Mantenimiento: '+f.titulo,f.datos.cliente,...FICHA.preventivo.mas(f));
  if(oficina())for(const f of deTipo('contrato'))if(f.datos.valor&&f.fecha<=h&&f.hasta>=h&&f.datos.cobrado!==h.slice(0,7)&&+h.slice(8)>=5)pon(h,'Cobrar contrato: '+f.titulo,`${pesos(f.datos.valor)} de ${mesContrato(h.slice(0,7))}`,boton('Cobrar',()=>cobrarContrato(f)));
  for(const f of deTipo('contrato'))if(f.hasta<=suma(h,30))pon(f.hasta,'Contrato: '+f.titulo,'Vence el '+fechaDia(f.hasta),...FICHA.contrato.mas(f));
  for(const f of deTipo('curso'))if(f.hasta<=suma(h,30))pon(f.hasta,`${f.titulo}: ${nombreDe(f.persona_id)}`,'Certificado, vence el '+fechaDia(f.hasta));
  for(const f of deTipo('herramienta'))if(f.datos.tiene&&f.hasta&&f.hasta<h)pon(f.hasta,'Herramienta sin devolver: '+f.titulo,'La tiene '+f.datos.tiene);
  for(const a of actas)if(a.tipo==='externo'&&!a.anulado_en&&!a.datos.volvio&&a.datos.regresa&&a.datos.regresa<=h){const o=ordenes.find(x=>x.id===a.orden_id);if(o)pon(a.datos.regresa,`${ot(o)} en otro taller: ${a.datos.taller}`,a.datos.trabajo,boton('Abrir',()=>fichaOrden(o.id)))}
  for(const c of cotizas)if(c.estado==='enviada'){const o=ordenes.find(x=>x.id===c.orden_id),f=suma(enBogota(c.creada_en),c.dias);if(o&&enTaller(o)&&f>=h&&f<=suma(h,3))pon(f,`${cz(c)} sin respuesta: ${o.nombre}`,`${pesos(c.total)} · vence el ${fechaDia(f)}`,boton('Enviar enlace',()=>enviarCotiza(c,o)))}
  otrosPorVencer(pon,h);librosPorVencer(pon,h);masPorVencer(pon,h);nuevosPorVencer(pon,h);
  return l.sort((a,b)=>a.f<b.f?-1:1);
}
function pintarPendientes(){
  if(rol==='tecnico')return;
  const l=porDias('porvencer',porVencer(),x=>x.f,'vence'),lim=suma(HOY(),-180),n=losClientesTodos().filter(c=>enBogota(c.ultimo)<lim&&!c.ordenes.some(enTaller));
  $('#lvencer').replaceChildren(...l.length?[...l.slice(0,200).map(x=>fichita(x.t,cuando(x.f),x.d,...x.b)),...l.length>200?[vacio(`Hay ${l.length-200} más. Resuelva estos primero.`)]:[]]:[nadaPorDias('porvencer','No hay nada por vencer.')]);
  $('#lvolver').replaceChildren(...n.length?n.slice(0,30).map(c=>fichita(c.nombre,'',[c.telefono,'Última vez: '+fechaDia(enBogota(c.ultimo))],wa(c.telefono,`Hola, ${c.nombre}. Le escribimos de TODOHIDRAULICOS. Hace un tiempo no revisamos sus equipos. ¿Quiere que le agendemos un mantenimiento? ${location.origin}/#visita`))):[vacio('Todos los clientes han vuelto en los últimos 6 meses.')]);
}
function losClientesTodos(){const b=$('#buscarcliente'),v=b.value;b.value='';const l=losClientes();b.value=v;return l}

// ---------- Opiniones y cambios ----------
function pintarOpiniones(){
  if(rol==='tecnico')return;
  const n=calificaciones.length,p=n?calificaciones.reduce((a,c)=>a+c.estrellas,0)/n:0;
  const l=porDias('opiniones',calificaciones,c=>c.creado_en);
  const barras=[5,4,3,2,1].map(k=>{const v=calificaciones.filter(c=>c.estrellas===k).length,b=el('i',{},el('i'));b.firstChild.style.setProperty('--lleva',n?v/n:0);return el('li',{ariaLabel:`${k} estrellas: ${v}`},el('span',{textContent:k+' ★'}),b,el('span',{textContent:n?Math.round(v/n*100)+' %':''}))});
  $('#promedio').hidden=!n;$('#promedio').replaceChildren(...n?[el('p',{},el('b',{textContent:p.toLocaleString('es-CO',{minimumFractionDigits:1,maximumFractionDigits:1})}),el('span',{textContent:`de 5, con ${n} ${n===1?'calificación':'calificaciones'}`})),el('ul',{},...barras)]:[]);
  $('#lopiniones').replaceChildren(...l.length?l.map(c=>{const o=ordenes.find(x=>x.id===c.orden_id);return fichita(o?.nombre||'Cliente',c.estrellas+' de 5',[c.comentario,o&&`${ot(o)} · ${o.equipo}`,c.autoriza?c.visible?'Sale en la página':'El cliente permite publicarla':'El cliente no autorizó publicarla'],...jefe()&&c.autoriza&&c.comentario?[boton(c.visible?'Quitar de la página':'Publicar en la página',()=>intentar(async()=>{const x=await cambiarFila('calificaciones',c.id,{visible:!c.visible});calificaciones=calificaciones.map(y=>y.id===x.id?x:y)},c.visible?'Ya no sale en la página.':'Publicada en la página.'))]:[])}):[nadaPorDias('opiniones','Todavía no hay opiniones. El cliente califica en la página, en «Mi orden», cuando ya recibió su equipo.')]);
}
const TABLA={ordenes:'Orden',visitas:'Visita',cotizaciones:'Cotización',pagos:'Pago',pedidos:'Pedido',productos:'Producto',productos_precios:'Precio',gastos:'Gasto',cuentas_pago:'Cuenta de pago',fichas:'Ficha',pqr:'Queja o solicitud',administradores:'Empleado'};
const PALABRA={tecnico_id:'técnico',responsable_id:'responsable',persona_id:'empleado',anulado_en:'anulado',entregada_en:'entregada',entregado_en:'entregado',prometida:'entrega prometida',vence:'plazo de pago',ubicacion:'ubicación',diagnostico:'diagnóstico',solucion:'solución',horometro:'horómetro',respondida_en:'respondida',respondida_por:'respondió',minimo:'mínimo',activo:'activo',rol:'perfil'};
const valorDe=(k,v)=>v==null||v===''?'nada':typeof v==='boolean'?v?'sí':'no':/_id$/.test(k)?nombreDe(v)||'otro':/_en$/.test(k)?momento(v):['valor','total','costo','precio'].includes(k)?pesos(v):typeof v==='object'?'datos nuevos':(TALLER[v]||NOMBRES[v]||String(v)).slice(0,80);
function pintarCambios(){
  if(!jefe())return;
  const q=plano($('#buscarcambio').value.trim()),l=porDias('cambios',cambios,c=>c.en).map(c=>({c,q:nombreDe(c.quien)||(c.quien?'Usuario retirado':'El cliente o el sistema'),t:`${TABLA[c.tabla]||c.tabla} ${c.cual||''}`})).filter(x=>!q||plano(x.t+' '+x.q).includes(q));
  $('#lcambios').replaceChildren(...l.length?l.slice(0,80).map(({c,q,t})=>fichita(t,q,[momento(c.en),...Object.entries(c.despues).map(([k,v])=>`${mayus(PALABRA[k]||k.replace(/_/g,' '))}: de ${valorDe(k,c.antes?.[k])} a ${valorDe(k,v)}`)])):[nadaPorDias('cambios','No hay cambios para mostrar.')]);
}
$('#buscarcambio').addEventListener('input',pintarCambios);

// ---------- Pantalla grande para el taller: sin teléfonos ni valores ----------
function pintarPantalla(){
  const l=ordenes.filter(enTaller).sort((a,b)=>['emergencia','urgente','normal'].indexOf(a.prioridad)-['emergencia','urgente','normal'].indexOf(b.prioridad)||a.numero-b.numero);
  $('#horapantalla').textContent=`${largo(HOY())} · ${l.length} ${l.length===1?'equipo':'equipos'} en el taller`;
  $('#lpantalla').replaceChildren(...l.length?l.slice(0,24).map(o=>el('div',{className:'grande '+(atrasada(o)?'tarde':'')},el('b',{textContent:ot(o)}),el('span',{className:'etiqueta '+o.estado,textContent:TALLER[o.estado]}),el('strong',{textContent:[o.equipo,o.marca].filter(Boolean).join(' ')}),el('small',{textContent:[nombreDe(o.tecnico_id)||'Sin técnico',o.prometida&&'Entrega '+fechaDia(o.prometida),o.ubicacion].filter(Boolean).join(' · ')}),...senales(o))):[vacio('No hay equipos en el taller.')]);
}
$('#completa').addEventListener('click',()=>{const s=$('#pantalla');if(document.fullscreenElement)document.exitFullscreen();else if(s.requestFullscreen)s.requestFullscreen().catch(()=>{});else tostar('Este equipo no permite pantalla completa.')});

// ---------- Panel: arrastrar una tarjeta a otra etapa (en el celular se cambia desde la orden) ----------
$('#kanban').addEventListener('dragstart',e=>{const t=e.target.closest?.('[data-orden]');if(t)e.dataTransfer.setData('text/plain',t.dataset.orden)});
$('#kanban').addEventListener('dragover',e=>{if(e.target.closest('[data-paso]'))e.preventDefault()});
$('#kanban').addEventListener('drop',e=>{
  const c=e.target.closest('[data-paso]'),o=ordenes.find(x=>x.id===e.dataTransfer.getData('text/plain'));if(!c)return;e.preventDefault();
  if(o&&o.estado!==c.dataset.paso)intentar(async()=>{const n=await cambiarFila('ordenes',o.id,{estado:c.dataset.paso});ordenes=ordenes.map(x=>x.id===n.id?n:x)},`${ot(o)} pasó a: ${TALLER[c.dataset.paso]}.`);
});

// ---------- Doble verificación: contraseña más un código del celular ----------
const DC=$('#codigo');let factor=null,anteriores=null;
async function comprobar(id,codigo){const c=await api('POST',`/auth/v1/factors/${id}/challenge`,{});return api('POST',`/auth/v1/factors/${id}/verify`,{challenge_id:c.id,code:codigo})}
const malCodigo=x=>x.estado===422||x.estado===400?/ip/.test(x.codigo)?'Cambió de red mientras entraba. Intente de nuevo.':'Ese código no es correcto o ya venció. Escriba el que sale ahora.':x.estado===429?'Demasiados intentos. Espere unos minutos.':mensaje(x);
// Si la cuenta la tiene activa, la base no deja ver nada hasta que se escriba el código
async function faltaCodigo(){
  const u=await api('GET','/auth/v1/user').catch(()=>null);factor=u?.factors?.find(f=>f.status==='verified');if(!factor)return false;
  $('#entrada').hidden=false;$('#panel').hidden=true;$('#entrar').hidden=O.hidden=true;DC.hidden=false;DC.reset();DC.querySelector('.error').textContent='';DC.numero.focus();return true;
}
DC.addEventListener('submit',async e=>{
  e.preventDefault();const b=DC.querySelector('.fuerte'),err=DC.querySelector('.error');b.disabled=true;err.textContent='';
  try{guardar(await comprobar(factor.id,DC.numero.value.trim()));DC.hidden=true;$('#entrar').hidden=false;await abrir()}catch(x){if(sesion){DC.hidden=false;$('#entrar').hidden=true;err.textContent=malCodigo(x)}}
  b.disabled=false;
});
$('#volver2').addEventListener('click',()=>{DC.hidden=true;cerrarSesion()});
$('#doble').addEventListener('click',async()=>{
  try{
    const u=await api('GET','/auth/v1/user'),activo=u.factors?.find(f=>f.status==='verified');
    if(activo){detalle('Doble verificación',[['Estado','Activa: al entrar se pide un código del celular.']],[boton('Desactivar',()=>confirm('¿Desactivar la doble verificación? La cuenta queda protegida solo con la contraseña.')&&intentar(async()=>{await api('DELETE','/auth/v1/factors/'+activo.id);X.close()},'Doble verificación desactivada.').then(()=>api('GET','/auth/v1/user')).then(protegerCuenta,()=>{}),'peligro')]);return}
    for(const f of u.factors||[])await api('DELETE','/auth/v1/factors/'+f.id);
    const f=await api('POST','/auth/v1/factors',{factor_type:'totp',friendly_name:'Celular',issuer:'TODOHIDRAULICOS'});
    formulario('Activar doble verificación',[['codigo','Código de 6 números que muestra la aplicación','texto',{req:true,max:6}]],async d=>{
      try{guardar(await comprobar(f.id,d.codigo))}catch(x){throw Object.assign(new Error('codigo_malo'),{estado:x.estado,codigo:x.codigo})}
      tostar('Doble verificación activa.');
    },{boton:'Activar',nota:'1. Instale Google Authenticator en su celular. 2. Lea este código con la aplicación, o escriba la clave a mano. 3. Escriba aquí el número que aparece. Guarde la clave en un lugar seguro: si pierde el celular, la necesita para entrar.'});
    const q=new DOMParser().parseFromString(f.totp.qr_code,'image/svg+xml').documentElement,s=svg('svg',{class:'qr',viewBox:q.getAttribute('viewBox')||`0 0 ${parseInt(q.getAttribute('width'))} ${parseInt(q.getAttribute('height'))}`,role:'img','aria-label':'Código QR para la aplicación'});
    for(const n of q.querySelectorAll('path,rect')){const c=svg(n.localName);for(const k of ['d','x','y','width','height','transform'])if(n.hasAttribute(k))c.setAttribute(k,n.getAttribute(k));c.setAttribute('fill',/#?(fff|white)/i.test((n.getAttribute('fill')||'')+(n.getAttribute('style')||''))?'#fff':'#000');s.append(c)}
    $('#campos').prepend(s,el('p',{className:'claveqr',textContent:f.totp.secret.replace(/(.{4})(?=.)/g,'$1 ')}));
  }catch(x){tostar(mensaje(x))}
});

// ---------- Avisos al celular, aunque el panel esté cerrado ----------
const deB64=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
let conPush=false;
function pintarAvisos(){$('#avisos').setAttribute('aria-checked',conPush)}
async function verPush(){try{const r=await navigator.serviceWorker?.getRegistration('/todohidraulicos/panel/'),s=await r?.pushManager?.getSubscription();conPush=!!s;pintarAvisos();return s}catch{return null}}
$('#avisos').addEventListener('click',async e=>{
  const b=e.currentTarget;sonido??=new AudioContext();b.disabled=true;
  try{
    const ya=await verPush();
    if(ya){await api('DELETE','/rest/v1/suscripciones?destino=eq.'+encodeURIComponent(ya.endpoint));await ya.unsubscribe();conPush=false;pintarAvisos();tostar('Este celular ya no recibe avisos.')}
    else if(!('serviceWorker' in navigator)||!('PushManager' in window))tostar('Aquí solo suena mientras el panel esté abierto. En iPhone, primero agregue el panel a la pantalla de inicio.');
    else if(await Notification.requestPermission()!=='granted')tostar('No dio permiso. Actívelo en los ajustes del navegador.');
    else{
      const {publica}=await api('GET','/functions/v1/avisos');await navigator.serviceWorker.register('/todohidraulicos/panel/avisos-sw.js');
      const r=await navigator.serviceWorker.getRegistration('/todohidraulicos/panel/');
      if(!r.active)await new Promise(s=>{const w=r.installing||r.waiting;w.addEventListener('statechange',()=>w.state==='activated'&&s())});
      const s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:deB64(publica)});
      try{await api('POST','/rest/v1/suscripciones',{destino:s.endpoint})}catch(x){if(x.codigo!=='23505'){await s.unsubscribe();throw x}}
      conPush=true;pintarAvisos();tostar('Listo: le llegará un aviso cuando entre una visita.');
    }
  }catch(x){tostar(x.estado?mensaje(x):'No se pudieron activar los avisos en este equipo.')}
  b.disabled=false;
});
verPush();

// ---------- Copia de respaldo ----------
async function todosLosDatos(){
  const t={visitas,bloqueos,ordenes,pagos,cotizaciones:cotizas,productos,precios,movimientos,pedidos,descuentos,gastos,recorridos,cuentas_pago:cuentasPago,actas:await traer('/rest/v1/actas?select=*&order=creado_en,id'),fichas,calificaciones,pqr,cambios:await traer('/rest/v1/cambios?select=*&order=id'),equipo};
  return JSON.stringify({empresa:'TODOHIDRAULICOS',fecha:new Date().toISOString(),datos:t});
}
const copiaHoy=()=>crearArchivo(async()=>new File([await todosLosDatos()],`TODOHIDRAULICOS-respaldo-${HOY()}.json`,{type:'application/json'}),$('#fallo'));
$('#respaldo').addEventListener('click',copiaHoy);

MODULOS.push([pintarFichas,[]],[pintarCaja,[]],[pintarPendientes,[]],[pintarOpiniones,[]],[pintarCambios,[]],[pintarPantalla,[]]);
