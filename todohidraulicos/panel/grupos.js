// Trabajo interno, kits, cuentas por pagar, créditos, vehículos, personal y jornada. Usa las mismas fichas de «Compras» y «Mantenimientos»
const LABOR={altura:'Trabajo en alturas',caliente:'Soldadura o corte',confinado:'Espacio confinado',electrico:'Trabajo eléctrico',izaje:'Izaje de cargas'};
const REVISA_LABOR={sitio:'Sitio revisado y señalizado',epp:'Elementos de protección completos',energia:'Energía y presión bloqueadas',extintor:'Extintor cerca',capacitado:'Personal con certificado vigente'};
const SUCESO={casi:'Casi accidente o riesgo',leve:'Accidente sin incapacidad',grave:'Accidente que necesitó atención'};
const hecha=t=>f=>[boton(t,()=>intentar(()=>guardarFicha(f,{estado:'cerrada'}),'Listo. Quedó como terminado.'),'fuerte')];
const ordenesDe=()=>Object.fromEntries(ordenes.filter(enTaller).map(o=>[o.id,`${ot(o)} · ${o.nombre} · ${o.equipo}`]));
const deCualOrden=f=>{const o=ordenes.find(x=>x.id===f.datos.orden);return o&&`${ot(o)} · ${o.nombre}`};
const debeDe=n=>deudas().filter(x=>plano(x.o.nombre)===plano(n)).reduce((a,x)=>a+x.saldo,0);
const apartadoDe=p=>deTipo('apartado').filter(f=>f.datos.producto===rotulo(p)).reduce((a,f)=>a+f.datos.cantidad,0);
const productoDe=f=>productos.find(x=>rotulo(x)===f.datos.producto);
const cerca=(...l)=>l.filter(Boolean).sort()[0]||null;
Object.assign(FICHA,{
  torno:{uno:'Orden de torno',otros:'Órdenes de torno',nueva:'Nueva orden de torno',nota:'Lo que el taller le pide al torno. Quien la tiene asignada la da por terminada.',campos:f=>[['titulo','Pieza o trabajo','texto',{req:true,guia:'Rectificar vástago',valor:f?.titulo}],['orden','Para qué orden','lista',{de:ordenesDe(),vacio:'Ninguna',valor:f?.datos.orden||''}],['persona_id','Quién la hace','lista',{de:gente(),vacio:'Sin asignar',valor:f?.persona_id||''}],['hasta','Para cuándo','fecha',{valor:f?.hasta}],['material','Material','texto',{max:100,valor:f?.datos.material}],['medidas','Medidas y tolerancias','largo',{max:800,valor:f?.datos.medidas}]],
    ver:f=>[f.hasta?cuando(f.hasta):'',[deCualOrden(f),nombreDe(f.persona_id)||'Sin asignar',f.datos.material&&'Material: '+f.datos.material,f.datos.medidas]],mas:hecha('Ya está hecha'),propia:hecha('Ya está hecha')},
  pieza:{uno:'Pieza desarmada',otros:'Piezas desarmadas',nueva:'Anotar pieza',nota:'Para que no se pierda nada al desarmar un equipo.',campos:f=>[['orden','De qué orden','lista',{de:ordenesDe(),vacio:'Ninguna',valor:f?.datos.orden||''}],['titulo','Pieza','texto',{req:true,valor:f?.titulo}],['cantidad','Cantidad','numero',{min:1,max:9999,valor:f?.datos.cantidad??1}],['donde','Dónde quedó','texto',{req:true,max:100,guia:'Caja 3, estante B',valor:f?.datos.donde}]],
    ver:f=>[f.datos.cantidad>1?numero(f.datos.cantidad)+' piezas':'',[deCualOrden(f),'Está en: '+f.datos.donde,'Anotó '+(nombreDe(f.creado_por)||'el equipo')]],mas:hecha('Ya se montó')},
  labor:{uno:'Permiso de trabajo',otros:'Permisos de trabajo',nueva:'Nuevo permiso de trabajo',nota:'Se llena antes de empezar un trabajo de alto riesgo. No reemplaza el formato que exija la ley o el cliente.',campos:f=>[['titulo','Trabajo y sitio','texto',{req:true,valor:f?.titulo}],['clase','Clase de trabajo','lista',{de:LABOR,valor:f?.datos.clase}],['persona_id','Responsable','lista',{de:gente(),vacio:'Sin asignar',valor:f?.persona_id||''}],['fecha','Fecha','fecha',{req:true,valor:f?.fecha||HOY()}],...Object.entries(REVISA_LABOR).map(([k,t])=>[k,t,'si',{valor:f?.datos[k]}]),['nota','Nota','texto',{max:300,valor:f?.datos.nota}]],
    ver:f=>{const n=Object.keys(REVISA_LABOR).filter(k=>!f.datos[k]);return [n.length?'Falta revisar':'Todo revisado',[`${LABOR[f.datos.clase]} · ${fechaDia(f.fecha)}`,nombreDe(f.persona_id),...n.map(k=>'Falta: '+REVISA_LABOR[k]),f.datos.nota]]},mas:hecha('Terminó el trabajo')},
  plantilla:{uno:'Plantilla',otros:'Plantillas de trabajo',nueva:'Nueva plantilla',nota:'Textos listos para los trabajos que se repiten. Se escogen dentro de la orden, en «Trabajo y diagnóstico».',campos:f=>[['titulo','Nombre','texto',{req:true,guia:'Cambio de sellos de cilindro',valor:f?.titulo}],['diagnostico','Diagnóstico','largo',{max:1500,valor:f?.datos.diagnostico}],['solucion','Solución','largo',{max:1500,valor:f?.datos.solucion}]],
    ver:f=>['',[f.datos.diagnostico,f.datos.solucion]]},
  plano:{uno:'Plano o manual',otros:'Planos y manuales',nueva:'Agregar plano o manual',nota:'Guarde el enlace del archivo en Drive o de la página del fabricante.',campos:f=>[['titulo','Nombre','texto',{req:true,valor:f?.titulo}],['maquina','Máquina','texto',{max:100,valor:f?.datos.maquina}],['enlace','Enlace (empieza por https://)','texto',{req:true,max:500,guia:'https://',valor:f?.datos.enlace}]],
    ver:f=>['',[f.datos.maquina]],abre:f=>/^https:\/\//.test(f.datos.enlace)?[ir('Abrir',f.datos.enlace)]:[]},
  kit:{uno:'Kit',otros:'Kits de productos',nueva:'Nuevo kit',nota:'Productos que se venden juntos. En «Venta rápida» se agregan de una sola vez.',campos:f=>[['titulo','Nombre del kit','texto',{req:true,guia:'Kit cambio de aceite',valor:f?.titulo}],['items','Productos','items',{sinvalor:true,valor:f?.datos.items}]],
    ver:f=>{const l=f.datos.items.map(i=>[producto(i.p),i.c]).filter(x=>x[0]),n=Math.min(...l.map(([p,c])=>Math.floor(p.existencia/c)));return [l.length?`Alcanza para ${numero(Math.max(0,n))}`:'',l.map(([p,c])=>`${cuanto(c,p)} de ${rotulo(p)}`)]}},
  apartado:{uno:'Apartado',otros:'Productos apartados',nueva:'Apartar producto',nota:'Apartar no descuenta del inventario: solo avisa cuánto queda libre.',campos:f=>[['titulo','Para quién','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['producto','Producto','texto',{req:true,lista:'lproductos',valor:f?.datos.producto}],['cantidad','Cantidad','numero',{req:true,min:.01,paso:.01,max:99999,valor:f?.datos.cantidad??1}],['hasta','Se guarda hasta','fecha',{valor:f?.hasta}]],
    ver:f=>{const p=productoDe(f),q=p&&p.existencia-apartadoDe(p);return [p?cuanto(f.datos.cantidad,p):numero(f.datos.cantidad),[f.datos.producto,p&&(q<0?`Hay ${cuanto(p.existencia,p)}: no alcanza para todo lo apartado`:`Quedan libres ${cuanto(q,p)}`),f.hasta&&`Hasta el ${fechaDia(f.hasta)}. ${cuando(f.hasta)}`]]},mas:hecha('Ya se entregó')},
  lote:{uno:'Lote',otros:'Lotes con vencimiento',nueva:'Agregar lote',nota:'Para aceites, sellantes y químicos que se vencen.',campos:f=>[['producto','Producto','texto',{req:true,lista:'lproductos',valor:f?.datos.producto}],['lote','Número de lote','texto',{req:true,max:60,valor:f?.datos.lote}],['cantidad','Cantidad','numero',{min:.01,paso:.01,max:99999,valor:f?.datos.cantidad}],['hasta','Vence','fecha',{req:true,valor:f?.hasta}]],titulo:d=>('Lote '+d.lote+': '+d.producto).slice(0,120),
    ver:f=>[fechaDia(f.hasta),[f.datos.cantidad&&'Cantidad: '+numero(f.datos.cantidad),cuando(f.hasta)]],mas:hecha('Ya se acabó')},
  porpagar:{uno:'Cuenta por pagar',otros:'Cuentas por pagar',nueva:'Nueva cuenta por pagar',nota:'Lo que la empresa debe a proveedores y servicios. Si sale de la caja, anótelo también en Gastos.',campos:f=>[['titulo','A quién','texto',{req:true,lista:'lproveedores',valor:f?.titulo}],['valor','Valor','numero',{req:true,min:1,valor:f?.datos.valor}],['factura','Factura o recibo','texto',{max:60,valor:f?.datos.factura}],['hasta','Pagar antes del','fecha',{req:true,valor:f?.hasta}],['nota','Nota','texto',{max:300,valor:f?.datos.nota}]],
    ver:f=>[pesos(f.datos.valor),[f.datos.factura&&'Factura '+f.datos.factura,`${fechaDia(f.hasta)}. ${cuando(f.hasta)}`,f.datos.nota]],mas:hecha('Ya se pagó')},
  plan:{uno:'Plan de pagos',otros:'Planes de pago',nueva:'Nuevo plan de pagos',nota:'Recuerda las cuotas acordadas. El dinero recibido se anota en la orden, como siempre.',campos:f=>[['titulo','Cliente','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['telefono','Teléfono','tel',{req:true,valor:f?.datos.telefono}],['valor','Valor de cada cuota','numero',{req:true,min:1,valor:f?.datos.valor}],['cuotas','Cuotas que faltan','numero',{req:true,min:1,max:60,valor:f?.datos.cuotas}],['hasta','Próxima cuota','fecha',{req:true,valor:f?.hasta||masMeses(HOY(),1)}],['nota','Nota','texto',{max:300,valor:f?.datos.nota}]],
    ver:f=>[pesos(f.datos.valor),[`Faltan ${f.datos.cuotas} ${f.datos.cuotas===1?'cuota':'cuotas'}: ${pesos(f.datos.valor*f.datos.cuotas)}`,`Próxima: ${fechaDia(f.hasta)}. ${cuando(f.hasta)}`,f.datos.nota]],
    mas:f=>[boton('Pagó la cuota',()=>intentar(()=>guardarFicha(f,f.datos.cuotas>1?{hasta:masMeses(f.hasta,1),datos:{...f.datos,cuotas:f.datos.cuotas-1}}:{estado:'cerrada',datos:{...f.datos,cuotas:0}}),'Cuota anotada. No olvide registrar el pago en la orden.'),'fuerte'),wa(f.datos.telefono,`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS. Su próxima cuota es de ${pesos(f.datos.valor)} para el ${fechaDia(f.hasta)}.`)]},
  credito:{uno:'Límite de crédito',otros:'Límites de crédito',nueva:'Poner límite de crédito',nota:'Avisa en Pendientes cuando un cliente debe más de lo permitido.',campos:f=>[['titulo','Cliente','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['valor','Puede deber hasta','numero',{req:true,min:1,valor:f?.datos.valor}]],
    ver:f=>{const d=debeDe(f.titulo);return [pesos(f.datos.valor),[`Debe ${pesos(d)}`,d>f.datos.valor?'Pasó el límite por '+pesos(d-f.datos.valor):'Le quedan '+pesos(f.datos.valor-d)]]},dibuja:f=>[barraDe(debeDe(f.titulo)/f.datos.valor)]},
  vehiculo:{uno:'Vehículo',otros:'Vehículos',nueva:'Agregar vehículo',campos:f=>[['titulo','Placa','texto',{req:true,max:20,valor:f?.titulo}],['marca','Marca y modelo','texto',{max:80,valor:f?.datos.marca}],['soat','Vence el SOAT','fecha',{valor:f?.datos.soat}],['tecno','Vence la tecnomecánica','fecha',{valor:f?.datos.tecno}],['km','Kilómetros hoy','numero',{max:9999999,valor:f?.datos.km}],['aceite','Cambiar aceite a los (km)','numero',{max:9999999,valor:f?.datos.aceite}]],arma:d=>({...d,hasta:cerca(d.soat,d.tecno)}),
    ver:f=>[f.datos.km!=null?numero(f.datos.km)+' km':'',[f.datos.marca,f.datos.soat&&`SOAT: ${fechaDia(f.datos.soat)}. ${cuando(f.datos.soat)}`,f.datos.tecno&&`Tecnomecánica: ${fechaDia(f.datos.tecno)}. ${cuando(f.datos.tecno)}`,f.datos.aceite&&(f.datos.km>=f.datos.aceite?'Ya le toca cambio de aceite':`Aceite a los ${numero(f.datos.aceite)} km`)]]},
  tarea:{uno:'Tarea',otros:'Tareas del equipo',nueva:'Nueva tarea',nota:'Cada persona ve las suyas en «Jornada y tareas».',campos:f=>[['titulo','Qué hay que hacer','texto',{req:true,valor:f?.titulo}],['persona_id','Quién','lista',{de:gente(),req:true,valor:f?.persona_id}],['hasta','Para cuándo','fecha',{valor:f?.hasta||HOY()}],['nota','Detalle','largo',{max:600,valor:f?.datos.nota}]],
    ver:f=>[f.hasta?cuando(f.hasta):'',[nombreDe(f.persona_id),f.datos.nota]],mas:hecha('Ya está hecha'),propia:hecha('Ya la hice')},
  anticipo:{uno:'Anticipo',otros:'Anticipos y préstamos',nueva:'Nuevo anticipo o préstamo',nota:'Solo lo ven la administración y el empleado.',campos:f=>[['persona_id','Empleado','lista',{de:gente(),req:true,valor:f?.persona_id}],['valor','Valor','numero',{req:true,min:1,valor:f?.datos.valor}],['fecha','Fecha','fecha',{req:true,valor:f?.fecha||HOY()}],['nota','Cómo se descuenta','texto',{max:300,valor:f?.datos.nota}]],titulo:()=>'Anticipo',
    ver:f=>[pesos(f.datos.valor),[nombreDe(f.persona_id),fechaDia(f.fecha),f.datos.nota]],mas:hecha('Ya se descontó')},
  dotacion:{fija:true,uno:'Entrega de dotación',otros:'Dotación entregada',nueva:'Entregar dotación',nota:'El empleado firma en esta pantalla. Lo firmado no se puede cambiar.',campos:()=>[['persona_id','Empleado','lista',{de:gente(),req:true}],['titulo','Qué se entrega','texto',{req:true,guia:'Botas, guantes y casco'}],['fecha','Fecha','fecha',{req:true,valor:HOY()}],['trazo','Firma de quien recibe','firma']],
    ver:f=>[fechaDia(f.fecha),[nombreDe(f.persona_id)]],dibuja:f=>[svg('svg',{class:'firma',viewBox:'0 0 300 130',role:'img','aria-label':'Firma de quien recibió'},svg('path',{d:f.datos.trazo}))]},
  charla:{uno:'Charla',otros:'Charlas de seguridad',nueva:'Nueva charla de seguridad',campos:f=>[['titulo','Tema','texto',{req:true,valor:f?.titulo}],['fecha','Fecha','fecha',{req:true,valor:f?.fecha||HOY()}],['dicta','Quién la dio','texto',{max:100,valor:f?.datos.dicta??miNombre}],['asisten','Quiénes asistieron','largo',{max:1500,valor:f?.datos.asisten??Object.values(gente()).join(', ')}],['nota','Qué se dijo','largo',{max:1000,valor:f?.datos.nota}]],
    ver:f=>[fechaDia(f.fecha),[f.datos.dicta&&'La dio '+f.datos.dicta,f.datos.asisten&&'Asistieron: '+f.datos.asisten,f.datos.nota]]},
  accidente:{uno:'Reporte',otros:'Accidentes y riesgos',nueva:'Reportar un accidente o riesgo',nota:'Si hay alguien herido, primero llame al 123 y a la ARL. Este reporte solo lo ven la administración y quien lo hace.',campos:f=>[['titulo','Qué pasó','texto',{req:true,valor:f?.titulo}],['clase','Qué fue','lista',{de:SUCESO,valor:f?.datos.clase}],['fecha','Fecha','fecha',{req:true,valor:f?.fecha||HOY()}],['lugar','Dónde','texto',{req:true,max:120,valor:f?.datos.lugar}],['detalle','Cómo pasó y qué se hizo','largo',{max:1500,valor:f?.datos.detalle}]],arma:d=>({...d,persona_id:miId}),
    ver:f=>[SUCESO[f.datos.clase],[`${fechaDia(f.fecha)} · ${f.datos.lugar}`,'Reportó '+(nombreDe(f.creado_por)||'el equipo'),f.datos.detalle]],mas:hecha('Ya se atendió')}
});

// ---------- Una lista con selector para no llenar la pantalla de botones ----------
const LEE_TECNICO=['torno','pieza','labor','plantilla','plano','kit','anticipo','dotacion','charla','accidente','tarea'];
function pintarGrupo(g){
  const s=g.querySelector('select'),l=g.dataset.grupo.split(',').filter(t=>(t!=='vehiculo'||tiene('gastos'))&&(jefe()||(rol==='recepcion'?escribe(t)||['anticipo','dotacion','accidente'].includes(t):LEE_TECNICO.includes(t)))),t=l.includes(s.value)?s.value:l[0];
  g.hidden=!t;if(!t)return;
  opciones(s,Object.fromEntries(l.map(k=>[k,`${FICHA[k].otros} (${deTipo(k).length})`])));s.value=t;
  const c=FICHA[t],b=g.querySelector('.fuerte');b.textContent=c.nueva;b.hidden=!crea(t);
  g.querySelector('.nota').textContent=c.nota||'';g.querySelector('.nota').hidden=!c.nota;
  const f=[...porDias(g.closest('section').id,deTipo(t),fechasFicha,'grupo')].sort(['charla','accidente','dotacion','anticipo'].includes(t)?(a,b)=>a.fecha<b.fecha?1:-1:(a,b)=>(a.hasta||a.fecha||'9')<(b.hasta||b.fecha||'9')?-1:1);
  g.querySelector('.lista').replaceChildren(...f.length?f.slice(0,80).map(x=>{const y=filaFicha(x),a=c.abre?.(x)||[];if(a.length){let p=y.querySelector('.par');if(!p)y.append(p=el('div',{className:'par'}));p.prepend(...a)}return y}):[nadaPorDias(g.closest('section').id,'No hay nada en esta lista.')]);
}
document.querySelectorAll('.grupo').forEach(g=>{
  g.querySelector('select').addEventListener('change',()=>pintarGrupo(g));
  g.querySelector('.fuerte').addEventListener('click',()=>pedirFicha(g.querySelector('select').value));
});
function otrosPorVencer(pon,h){
  for(const f of deTipo('porpagar'))if(f.hasta<=suma(h,7))pon(f.hasta,'Por pagar: '+f.titulo,pesos(f.datos.valor),...FICHA.porpagar.mas(f));
  for(const f of deTipo('plan'))if(f.hasta<=suma(h,5))pon(f.hasta,'Cuota de '+f.titulo,pesos(f.datos.valor),...FICHA.plan.mas(f));
  for(const f of deTipo('lote'))if(f.hasta<=suma(h,30))pon(f.hasta,f.titulo,'Se vence el '+fechaDia(f.hasta));
  for(const f of deTipo('vehiculo'))for(const [k,t] of [['soat','SOAT'],['tecno','Tecnomecánica']])if(f.datos[k]&&f.datos[k]<=suma(h,30))pon(f.datos[k],`${t} de ${f.titulo}`,'Vence el '+fechaDia(f.datos[k]));
  for(const f of deTipo('torno'))if(f.hasta&&f.hasta<=suma(h,1))pon(f.hasta,'Torno: '+f.titulo,deCualOrden(f)||nombreDe(f.persona_id));
  for(const f of deTipo('credito')){const d=debeDe(f.titulo);if(d>f.datos.valor)pon(h,`${f.titulo} pasó su límite de crédito`,`Debe ${pesos(d)} y puede deber ${pesos(f.datos.valor)}`)}
}
function pintarPorPagar(){
  if(rol==='tecnico'||!tiene('dinero'))return;
  const l=deTipo('porpagar'),v=x=>total(x,f=>f.datos.valor),h=HOY();
  cifras('#cifrasporpagar',[[corto(v(l)),'Por pagar'],[corto(v(l.filter(f=>f.hasta<h))),'Vencido'],[corto(v(l.filter(f=>f.hasta>=h&&f.hasta<=suma(h,7)))),'Esta semana'],[corto(total(deTipo('plan'),f=>f.datos.valor*f.datos.cuotas)),'Cuotas por recibir']]);
}

// ---------- Jornada: la hora la pone el servidor, no el celular ----------
const hora=t=>new Date(t).toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour:'numeric',minute:'2-digit'});
const jornadas=()=>fichas.filter(f=>f.tipo==='jornada'&&f.estado!=='anulada');
const mapa=l=>ir('Ver lugar',`https://www.google.com/maps?q=${l.a},${l.o}`);
async function marcar(f,b){
  b.disabled=true;b.textContent='Buscando ubicación…';let lugar=null;
  try{const g=await leerGps();lugar={a:g.latitud,o:g.longitud,m:g.precision_m}}catch{/* se marca sin ubicación */}
  if(await intentar(()=>guardarFicha(f,f?{estado:'cerrada',datos:{lugar}}:{tipo:'jornada',titulo:'Jornada',persona_id:miId,datos:{lugar}}),(f?'Salida marcada.':'Entrada marcada.')+(lugar?'':' No se pudo guardar la ubicación.')))return;
  b.disabled=false;b.textContent=f?'Marcar salida':'Marcar entrada';
}
function pintarJornada(){
  const a=jornadas().find(f=>f.persona_id===miId&&f.estado==='activa'),u=jornadas().filter(f=>f.persona_id===miId&&f.datos.sale).slice(0,5),b=boton(a?'Marcar salida':'Marcar entrada',()=>marcar(a,b),'fuerte');
  $('#mijornada').replaceChildren(el('p',{textContent:a?`Entró el ${fechaDia(a.fecha)} a las ${hora(a.datos.entra)}.`:'No tiene una jornada abierta.'}),b,el('p',{className:'nota',textContent:'Al marcar se guardan la hora y el lugar donde está. Los ve la administración.'}),...u.map(f=>el('small',{className:'renglonhora',textContent:`${fechaDia(f.fecha)}: ${hora(f.datos.entra)} a ${hora(f.datos.sale)} · ${duracion(dura(f,0))}`})));
  const t=[...deTipo('tarea'),...deTipo('torno')].filter(f=>f.persona_id===miId).sort((x,y)=>(x.hasta||'9')<(y.hasta||'9')?-1:1);
  $('#mistareas').replaceChildren(...t.length?t.map(filaFicha):[vacio('No tiene tareas pendientes.')]);
  if(jefe())pintarHoras();
}
const dura=(f,almuerzo)=>{const h=(new Date(f.datos.sale)-new Date(f.datos.entra))/36e5;return h>6?Math.max(0,h-almuerzo/60):h};
const lunesDe=f=>suma(f,-((new Date(f).getUTCDay()+6)%7));
// Horas del periodo por persona. Las extra salen de semanas completas (lunes a domingo) que terminan dentro del periodo
function horasEquipo(){
  const d=$('#horasdesde').value,z=$('#horashasta').value,lim=+$('#horassemana').value||42,al=+$('#horasalmuerzo').value||0;if(!d||!z||z<d)return [];
  const m=new Map();for(const f of jornadas()){const p=m.get(f.persona_id)||{id:f.persona_id,lista:[],semanas:new Map()};m.set(f.persona_id,p);
    if(f.fecha>=d&&f.fecha<=z)p.lista.push(f);const s=lunesDe(f.fecha),fin=suma(s,6);if(f.datos.sale&&fin>=d&&fin<=z)p.semanas.set(s,(p.semanas.get(s)||0)+dura(f,al))}
  return [...m.values()].map(p=>({...p,dias:new Set(p.lista.map(f=>f.fecha)).size,horas:p.lista.filter(f=>f.datos.sale).reduce((a,f)=>a+dura(f,al),0),extra:[...p.semanas.values()].reduce((a,h)=>a+Math.max(0,h-lim),0),abiertas:p.lista.filter(f=>!f.datos.sale).length,anticipos:total(deTipo('anticipo').filter(f=>f.persona_id===p.id),f=>f.datos.valor)})).filter(p=>p.lista.length||p.extra).sort((a,b)=>(nombreDe(a.id)||'').localeCompare(nombreDe(b.id)||'','es'));
}
function pintarHoras(){
  const h=HOY();if(!$('#horasdesde').value){const q=+h.slice(8)>15;$('#horasdesde').value=h.slice(0,8)+(q?'16':'01');$('#horashasta').value=q?tramo('mes',h)[1]:h.slice(0,8)+'15'}
  const l=horasEquipo();
  $('#lhoras').replaceChildren(...l.length?l.map(p=>fichita(nombreDe(p.id)||'Usuario retirado',duracion(p.horas),[`${p.dias} ${p.dias===1?'día':'días'} · extra: ${duracion(p.extra)}`,p.abiertas&&`${p.abiertas} sin marcar salida: no ${p.abiertas===1?'suma':'suman'}`,p.anticipos&&'Anticipos por descontar: '+pesos(p.anticipos)],boton('Ver días',()=>verDias(p.id)))):[vacio('Nadie ha marcado jornada en estas fechas.')]);
}
function verDias(id){
  const p=horasEquipo().find(x=>x.id===id);if(!p)return;
  detalle(nombreDe(id)||'Usuario retirado',[['Días',String(p.dias)],['Horas',duracion(p.horas)],['Extra',duracion(p.extra)]],[],el('div',{className:'lista'},...p.lista.sort((a,b)=>a.datos.entra<b.datos.entra?1:-1).map(f=>fichita(fechaDia(f.fecha),f.datos.sale?duracion(dura(f,+$('#horasalmuerzo').value||0)):'Sin salida',[`${hora(f.datos.entra)} a ${f.datos.sale?hora(f.datos.sale):'…'}`,f.datos.corrigio&&'Corrigió '+(nombreDe(f.datos.corrigio)||'la administración'),!f.datos.lugar&&'Sin ubicación al entrar'],...f.datos.lugar?[mapa(f.datos.lugar)]:[],boton('Corregir horas',()=>corregirHoras(f)),boton('Quitar',()=>confirm('¿Quitar esta jornada? Queda guardada como anulada.')&&intentar(async()=>{await guardarFicha(f,{estado:'anulada'});X.close()},'Jornada quitada.'),'peligro')))));
}
const aHora=t=>new Date(new Date(t)-5*36e5).toISOString().slice(11,16);
function corregirHoras(f){
  formulario('Corregir: '+fechaDia(f.fecha),[['entra','Entrada','hora',{req:true,valor:aHora(f.datos.entra)}],['sale','Salida','hora',{req:true,valor:f.datos.sale?aHora(f.datos.sale):''}]],async d=>{
    const e=f.fecha+'T'+d.entra+':00-05:00',s=(d.sale<=d.entra?suma(f.fecha,1):f.fecha)+'T'+d.sale+':00-05:00';
    await guardarFicha(f,{datos:{corrige:'si',entra:e,sale:s}});X.close();
  },{nota:'Queda guardado quién corrigió. Si salió después de medianoche, escriba la hora normal.'});
}
for(const s of ['#horasdesde','#horashasta','#horassemana','#horasalmuerzo'])$(s).addEventListener('change',pintarHoras);
$('#pdfhoras').addEventListener('click',()=>crearArchivo(async()=>{
  const l=horasEquipo(),{H,fin}=await documento('Horas trabajadas',`${fechaDia($('#horasdesde').value)} al ${fechaDia($('#horashasta').value)}`,[['Horas por semana',$('#horassemana').value],['Almuerzo',$('#horasalmuerzo').value+' minutos']]);
  H.titulo('Resumen');if(l.length)H.tabla([{t:'Empleado',w:175},{t:'Días',w:55,a:'d'},{t:'Horas',w:95,a:'d'},{t:'Extra',w:95,a:'d'},{t:'Anticipos',w:95,a:'d',n:true}],l.map(p=>[nombreDe(p.id)||'Usuario retirado',String(p.dias),duracion(p.horas),duracion(p.extra),pesos(p.anticipos)]));else H.parrafo('Nadie marcó jornada en estas fechas.');
  H.parrafo('Es un resumen de lo marcado. No es una liquidación de nómina: falta confirmar recargos, festivos y descuentos.',{t:8.5,c:GRIS});
  return fin(`TODOHIDRAULICOS-horas-${$('#horasdesde').value}`);
},$('#fallo')));

// ---------- Plantillas en la orden y kits en la venta ----------
$('#oplantilla').addEventListener('change',e=>{
  const f=deTipo('plantilla').find(x=>x.id===e.target.value);e.target.value='';if(!f)return;
  for(const [s,t] of [['#odiagnostico',f.datos.diagnostico],['#osolucion',f.datos.solucion]])if(t){const c=$(s);c.value=[c.value.trim(),t].filter(Boolean).join('\n').slice(0,c.maxLength);c.dispatchEvent(new Event('input',{bubbles:true}))}
  tostar('Plantilla agregada. Revise el texto y guarde.');
});
$('#vkit').addEventListener('change',e=>{
  const f=deTipo('kit').find(x=>x.id===e.target.value),caja=$('#itemsv');e.target.value='';if(!f)return;
  for(const i of f.datos.items){const p=producto(i.p);if(!p?.activo||caja.children.length>=30)continue;const libre=[...caja.children].find(r=>!r.querySelector('.d').value.trim()),r=libre||otraV();r.querySelector('.d').value=rotulo(p);r.querySelector('.c').value=i.c;r.querySelector('.v').value=precioHoy(p)??''}
  totalV();
});
function pintarGrupos(){
  document.querySelectorAll('.grupo').forEach(pintarGrupo);pintarPorPagar();pintarJornada();
  for(const [s,caja,t] of [['#oplantilla','#dplantilla','plantilla'],['#vkit','#dkit','kit']]){const l=deTipo(t);$(caja).hidden=!l.length;opciones($(s),Object.fromEntries(l.map(f=>[f.id,f.titulo])),el('option',{value:'',textContent:'Escoja'}))}
}
