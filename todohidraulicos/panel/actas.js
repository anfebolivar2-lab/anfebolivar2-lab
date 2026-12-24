// Lo que se firma, se revisa o se mide en cada orden y visita. Todo queda con fecha, hora y autor
let actas=[],calificaciones=[],portales=[];
const ACTA={recibe:'Firma al recibir',entrega:'Firma al entregar',revision:'Lista de revisión',presion:'Prueba de presión',calidad:'Control de calidad',seguridad:'Lista de seguridad',tiempo:'Tiempo trabajado',externo:'Trabajo en otro taller',garantia:'Garantía',camino:'Aviso «voy en camino»',llegada:'Llegada al sitio',informe:'Informe de visita',mensaje:'Mensaje',pausa:'Trabajo en pausa',desarme:'Permiso para desarmar',medidas:'Medidas del cilindro',paso:'Paso de la guía',acuerdo:'Acuerdo de pago',fecha:'Cambió la fecha prometida'};
const PAUSA={repuesto:'Falta un repuesto',cliente:'El cliente no ha respondido',taller:'Está en otro taller',herramienta:'Falta una herramienta',personal:'Falta personal',otro:'Otro motivo'};
const MAQUINA=['Aceite de motor','Aceite hidráulico','Fugas visibles','Mangueras y acoples','Cilindros','Batería y luces','Frenos','Llantas u orugas','Cabina y mandos','Extintor'];
const REVISION={'Montacargas':[...MAQUINA,'Cadenas y horquillas'],'Bomba o cilindro hidráulico':['Vástago','Camisa','Sellos y empaques','Puertos y roscas','Fugas visibles','Golpes o deformación'],'Equipo neumático':['Mangueras','Válvulas','Filtro y lubricador','Manómetro','Fugas de aire'],'Motor diésel':['Aceite','Refrigerante','Correas','Filtros','Inyección','Arranque','Humo','Ruidos extraños']};
const LISTAS={calidad:['Se corrigió la falla reportada','Sin fugas','Prueba de funcionamiento','Presión dentro de lo indicado','Tornillería ajustada','Equipo limpio','Accesorios completos'],seguridad:['Elementos de protección puestos','Equipo apagado y bloqueado','Presión liberada','Equipo apoyado y calzado','Área señalizada','Extintor cerca','Herramienta en buen estado']};
const RESULTADO={bien:'Bien',falla:'Con falla',na:'No aplica'};

// ---------- Formulario que se arma según lo que se va a guardar ----------
const FMO=$('#formulario'),FF=FMO.querySelector('form'),avisoF=FMO.querySelector('.error');
let guardaF=null,leerF=[];
function campo([k,etiqueta,tipo='texto',x={}]){
  if(tipo==='firma')return campoFirma(k,etiqueta);
  if(tipo==='items')return campoItems(k,etiqueta,x);
  let e;
  if(tipo==='lista'){e=el('select');opciones(e,x.de,...x.vacio?[el('option',{value:'',textContent:x.vacio})]:[])}
  else if(tipo==='largo')e=el('textarea',{rows:3,maxLength:x.max||1000});
  else e=el('input',{type:{numero:'number',fecha:'date',hora:'time',tel:'tel',si:'checkbox'}[tipo]||'text',autocomplete:'off'});
  if(tipo==='texto'||tipo==='tel')e.maxLength=x.max||(tipo==='tel'?30:120);
  if(tipo==='numero'){e.inputMode='decimal';e.min=x.min??0;e.max=x.max??999999999;e.step=x.paso??1}
  if(x.lista)e.setAttribute('list',x.lista);if(x.guia)e.placeholder=x.guia;
  e.required=!!x.req;if(tipo==='si')e.checked=!!x.valor;else if(x.valor!=null)e.value=x.valor;
  leerF.push(()=>[k,tipo==='si'?e.checked:tipo==='numero'?e.value===''?null:+e.value:e.value.trim()||null]);
  return tipo==='si'?el('label',{className:'permiso'},e,el('span',{textContent:etiqueta})):el('label',{},etiqueta+(x.req||tipo==='lista'?'':' (opcional)'),e);
}
// La firma se guarda como un trazo, no como foto: pesa muy poco y no puede llevar nada más
function campoFirma(k,etiqueta){
  let d='',lapizAbajo=false;
  const p=svg('path',{d:''}),s=svg('svg',{class:'firma',viewBox:'0 0 300 130',role:'img','aria-label':etiqueta},p),aqui=e=>{const r=s.getBoundingClientRect();return `${Math.round((e.clientX-r.left)/r.width*300)} ${Math.round((e.clientY-r.top)/r.height*130)}`};
  s.addEventListener('pointerdown',e=>{s.setPointerCapture(e.pointerId);lapizAbajo=true;d+='M'+aqui(e);p.setAttribute('d',d)});
  s.addEventListener('pointermove',e=>{if(!lapizAbajo||d.length>40000)return;const a='L'+aqui(e);if(!d.endsWith(a)){d+=a;p.setAttribute('d',d)}});
  for(const n of ['pointerup','pointercancel'])s.addEventListener(n,()=>{lapizAbajo=false});
  leerF.push(()=>{if((d.match(/L/g)||[]).length<4)throw 'Falta la firma en el recuadro.';return [k,d]});
  return el('div',{},el('p',{className:'nota',textContent:etiqueta}),s,boton('Borrar y firmar de nuevo',()=>{d='';p.setAttribute('d','')}));
}
function campoItems(k,etiqueta,x){
  const caja=el('div'),fila=()=>{const r=el('div',{className:'renglon'},el('label',{},'Producto',el('input',{className:'d',required:true,autocomplete:'off',list:'lproductos',placeholder:'Escriba y elija'})),el('label',{},'Cant.',el('input',{className:'c',type:'number',min:'0.01',max:'99999',step:'0.01',value:'1',required:true})),el('label',{hidden:!!x.sinvalor},'Costo c/u',el('input',{className:'v',type:'number',inputMode:'numeric',min:'0',max:'999999999',step:'1',value:'0',required:true})),boton('×',()=>{if(caja.children.length>1)r.remove()}));r.lastChild.setAttribute('aria-label','Quitar producto');caja.append(r);return r};
  for(const i of x.valor?.length?x.valor:[null]){const r=fila();if(i){r.querySelector('.d').value=rotulo(producto(i.p));r.querySelector('.c').value=i.c;r.querySelector('.v').value=i.v}}
  caja.addEventListener('change',e=>{const p=e.target.matches('.d')&&elegido(e.target.value),c=p&&preciosDe(p.id).costo;if(c!=null&&c!==false)e.target.closest('.renglon').querySelector('.v').value=c});
  leerF.push(()=>[k,[...caja.children].map(r=>{const p=elegido(r.querySelector('.d').value);if(!p)throw 'Elija cada producto de la lista.';return {p:p.id,c:+r.querySelector('.c').value,v:+r.querySelector('.v').value}})]);
  return el('div',{},el('p',{className:'nota',textContent:etiqueta}),caja,boton('Agregar producto',()=>{if(caja.children.length<30)fila().querySelector('input').focus()}));
}
function formulario(titulo,campos,guardar,{boton:t='Guardar',nota=''}={}){
  leerF=[];guardaF=guardar;avisoF.textContent='';$('#fmtitulo').textContent=titulo;$('#fmnota').textContent=nota;$('#fmnota').hidden=!nota;
  $('#campos').replaceChildren(...campos.map(campo));FF.querySelector('.fuerte').textContent=t;if(!FMO.open)FMO.showModal();
}
FF.addEventListener('submit',async e=>{
  e.preventDefault();
  const b=FF.querySelector('.fuerte');if(b.disabled)return;
  let d;try{d=Object.fromEntries(leerF.map(f=>f()))}catch(x){avisoF.textContent=typeof x==='string'?x:'Revise los datos.';return}
  b.disabled=true;const hacer=guardaF;
  if(await intentar(()=>hacer(d),'',avisoF))FMO.close();
  b.disabled=false;
});
FMO.addEventListener('close',()=>{$('#campos').replaceChildren();leerF=[];guardaF=null});

// ---------- Actas ----------
const suyas=(o,v)=>actas.filter(a=>o?a.orden_id===o.id:a.visita_id===v.id);
async function nuevaActa(tipo,o,v,datos){const [a]=await api('POST','/rest/v1/actas',{tipo,datos,...(o?{orden_id:o.id}:{visita_id:v.id})});actas.unshift(a);repintarActas(o,v);return a}
async function cambiarFila(tabla,id,d){const [n]=await api('PATCH',`/rest/v1/${tabla}?id=eq.${id}`,d);if(!n)throw Object.assign(new Error('sin_permiso'),{estado:403});return n}
async function cambiarActa(a,d){const n=await cambiarFila('actas',a.id,d);actas=actas.map(x=>x.id===a.id?n:x);const o=ordenes.find(x=>x.id===n.orden_id);repintarActas(o,visitas.find(x=>x.id===n.visita_id))}
function repintarActas(o,v){if(o&&ordenAbierta===o.id)fichaActas(o);if(v&&atendiendo===v.id&&X.open)atender(v)}
const horas=a=>(new Date(a.datos.fin||Date.now())-new Date(a.datos.inicio))/36e5;
const duracion=h=>{const m=Math.round(h*60);return m<60?m+' min':`${Math.floor(m/60)} h ${m%60} min`};
function masMeses(f,n){const [a,m,d]=f.split('-').map(Number),ult=new Date(Date.UTC(a,m-1+n+1,0)).getUTCDate();return clave(new Date(Date.UTC(a,m-1+n,Math.min(d,ult))))}
const finGarantia=a=>{const o=ordenes.find(x=>x.id===a.orden_id);return masMeses(enBogota(o?.entregada_en||a.creado_en),a.datos.meses)};
const garantiaDe=o=>actas.find(a=>a.tipo==='garantia'&&a.orden_id===o.id&&!a.anulado_en&&finGarantia(a)>=HOY());
function resumenActa(a){
  const d=a.datos;
  if(d.r){const l=Object.entries(d.r),m=l.filter(x=>x[1]==='falla').map(x=>x[0]);return [`${l.filter(x=>x[1]==='bien').length} bien, ${m.length} con falla`,m.length&&'Con falla: '+m.join(', '),d.nota]}
  return {acuerdo:()=>[`${pesos(d.valor)} en ${d.cuotas===1?'1 cuota':d.cuotas+' cuotas'}. Firmó ${d.nombre}`],desarme:()=>['Autorizó desarmar el equipo: '+d.nombre],medidas:()=>[...desgaste(d),d.nota],paso:()=>[d.paso],fecha:()=>[`De ${fechaDia(d.antes)} a ${d.ahora?fechaDia(d.ahora):'sin fecha'}`],recibe:()=>['Firmó '+d.nombre],entrega:()=>['Firmó '+d.nombre],presion:()=>[`${d.punto}: ${numero(d.medida)} ${d.unidad}${d.esperada!=null?` (esperada: ${numero(d.esperada)} ${d.unidad})`:''}`,d.nota],
    tiempo:()=>[GUIA_TAREA[d.tarea],d.fin?`${duracion(horas(a))} · hasta ${momento(d.fin)}`:'En curso desde '+momento(d.inicio),d.nota],externo:()=>[`${d.taller}: ${d.trabajo}`,d.valor!=null&&'Costo '+pesos(d.valor),d.volvio?'Volvió el '+momento(d.volvio):d.regresa&&'Debe volver el '+fechaDia(d.regresa)],
    garantia:()=>[`${d.meses} ${d.meses===1?'mes':'meses'}, hasta el ${fechaDia(finGarantia(a))}${finGarantia(a)>=HOY()?' · vigente':' · vencida'}`,d.cubre],camino:()=>[`Llega en unos ${d.minutos} minutos`],llegada:()=>[d.latitud!=null?`Con ubicación (±${d.precision_m} m)`:'Sin ubicación GPS'],
    mensaje:()=>[d.texto],pausa:()=>[PAUSA[d.motivo],d.fin?`Paró ${duracion(horas(a))} · hasta ${momento(d.fin)}`:`Parado hace ${duracion(horas(a))}`,d.nota],
    informe:()=>['Encontró: '+d.hallazgos,'Hizo: '+d.trabajo,d.recomienda&&'Recomienda: '+d.recomienda]}[a.tipo]();
}
function filaActa(a,o,v){
  const f=fichita((a.tipo==='mensaje'&&nombreDe(a.creado_por)||ACTA[a.tipo])+(a.anulado_en?' (anulada)':''),'',[...resumenActa(a),[momento(a.creado_en),a.tipo!=='mensaje'&&nombreDe(a.creado_por)].filter(Boolean).join(' · ')],
    ...a.datos.trazo?[boton('Ver firma',()=>verFirma(a))]:[],...a.anulado_en?[]:[
      ...a.tipo==='tiempo'&&!a.datos.fin?[boton('Terminar',()=>intentar(()=>cambiarActa(a,{datos:{}}),'Tiempo guardado.'),'fuerte')]:[],...a.tipo==='pausa'&&!a.datos.fin?[boton('Seguir trabajando',()=>intentar(()=>cambiarActa(a,{datos:{}}),'El trabajo sigue.'),'fuerte')]:[],...a.tipo==='externo'&&!a.datos.volvio?[boton('Ya volvió',()=>intentar(()=>cambiarActa(a,{datos:{}}),'Guardado.'))]:[],
      ...a.tipo==='llegada'&&a.datos.latitud!=null?[boton('Ver en el mapa',()=>verMapa('Llegada',`${a.datos.latitud},${a.datos.longitud}`))]:[],
      ...a.tipo==='camino'&&v?[ir('Avisar por WhatsApp',`https://wa.me/${celular(v.telefono)}?text=`+encodeURIComponent(`Hola, ${v.nombre}. Le escribimos de TODOHIDRAULICOS: ya vamos en camino. Llegamos en unos ${a.datos.minutos} minutos.`))]:[],
      ...a.tipo!=='fecha'&&(rol!=='tecnico'||a.creado_por===miId)?[boton('Anular',()=>confirm('¿Anular este registro? No se borra: queda guardado como anulado.')&&intentar(()=>cambiarActa(a,{anulado_en:new Date().toISOString()}),'Registro anulado.'),'peligro')]:[]]);
  if(a.anulado_en)f.classList.add('anulado');return f;
}
const verFirma=a=>detalle(ACTA[a.tipo],[['Firmó',a.datos.nombre],['Fecha',momento(a.creado_en)]],[],svg('svg',{class:'firma',viewBox:'0 0 300 130',role:'img','aria-label':'Firma de '+a.datos.nombre},svg('path',{d:a.datos.trazo})));
function pedirActa(tipo,o,v){
  const x=o||v,guardar=(limpia=d=>d)=>async d=>{await nuevaActa(tipo,o,v,limpia(d))},lista=l=>[[...l.map((t,i)=>['r'+i,t,'lista',{de:RESULTADO,vacio:'Sin revisar',req:true}]),['nota','Nota','largo',{max:500}]],guardar(d=>({r:Object.fromEntries(l.map((t,i)=>[t,d['r'+i]])),nota:d.nota}))];
  const F1={desarme:()=>[[['nombre','Quién autoriza','texto',{req:true,valor:x.nombre}],['trazo','Autorizo desarmar el equipo para revisarlo. Firme con el dedo','firma']],guardar()],
    medidas:()=>[[['camisan','Camisa, medida de fábrica (mm)','numero',{max:9999,paso:.001}],['camisa','Camisa, medida de hoy (mm)','numero',{max:9999,paso:.001}],['vastagon','Vástago, medida de fábrica (mm)','numero',{max:9999,paso:.001}],['vastago','Vástago, medida de hoy (mm)','numero',{max:9999,paso:.001}],['nota','Nota','texto',{max:200}]],async d=>{if(d.camisa==null&&d.vastago==null)throw noVale('Escriba la medida de hoy de la camisa o del vástago.');await nuevaActa('medidas',o,v,d)}],
    recibe:()=>[[['nombre','Quién entrega el equipo','texto',{req:true,valor:x.nombre}],['trazo','Firme con el dedo dentro del recuadro','firma']],guardar()],entrega:()=>[[['nombre','Nombre de quien firma','texto',{req:true,valor:x.nombre}],['trazo','Firme con el dedo dentro del recuadro','firma']],guardar()],
    revision:()=>lista(REVISION[x.equipo]||MAQUINA),calidad:()=>lista(LISTAS.calidad),seguridad:()=>lista(LISTAS.seguridad),
    presion:()=>[[['punto','Dónde se midió','texto',{req:true,guia:'Bomba principal'}],['medida','Presión medida','numero',{req:true,max:99999,paso:.1}],['esperada','Presión esperada','numero',{max:99999,paso:.1}],['unidad','Unidad','lista',{de:{psi:'psi',bar:'bar'}}],['nota','Nota','texto',{max:200}]],guardar()],
    tiempo:()=>[[['tarea','Qué tarea empieza','lista',{de:GUIA_TAREA}],['nota','En qué va a trabajar','texto',{max:200}]],guardar()],externo:()=>[[['taller','Taller o empresa','texto',{req:true}],['trabajo','Qué le van a hacer','texto',{req:true,max:200}],['valor','Costo','numero'],['regresa','Cuándo vuelve','fecha']],guardar()],
    garantia:()=>[[['meses','Meses de garantía','numero',{req:true,min:1,max:60,valor:3}],['cubre','Qué cubre','largo',{max:400}]],guardar()],pausa:()=>[[['motivo','Por qué se para','lista',{de:PAUSA}],['nota','Nota','texto',{max:200}]],guardar()],camino:()=>[[['minutos','En cuántos minutos llega','numero',{req:true,min:1,max:600,valor:30}]],guardar()],
    informe:()=>[[['hallazgos','Qué encontró','largo',{req:true}],['trabajo','Qué hizo','largo',{req:true}],['recomienda','Qué recomienda','largo']],guardar()]}[tipo]();
  formulario(ACTA[tipo],...F1,{boton:tipo==='tiempo'?'Empezar a contar':'Guardar',nota:tipo==='entrega'&&x.accesorios?'Entregue también: '+x.accesorios+'.':tipo==='garantia'?'Se cuenta desde el día de la entrega.':tipo==='camino'?'Al guardar sale el botón para avisarle al cliente.':''});
}
async function traerFirmas(filtro){const l=await api('GET',`/rest/v1/actas?select=*&tipo=in.(recibe,entrega,desarme,acuerdo)&${filtro}`);actas=[...l,...actas.filter(a=>!l.some(x=>x.id===a.id))]}
let firmasDe=null;
function fichaActas(o){
  const l=suyas(o).filter(a=>a.tipo!=='mensaje').sort((a,b)=>a.creado_en<b.creado_en?1:-1),viva=l.filter(a=>!a.anulado_en),t=viva.filter(a=>a.tipo==='tiempo').reduce((s,a)=>s+horas(a),0),mia=viva.some(a=>a.tipo==='tiempo'&&!a.datos.fin&&a.creado_por===miId);
  if(firmasDe!==o.id){firmasDe=o.id;traerFirmas('orden_id=eq.'+o.id).then(()=>{if(ordenAbierta===o.id){fichaActas(o);if(rol!=='tecnico')pintarDinero()}},()=>{firmasDe=null})}
  $('#botonesacta').replaceChildren(...['recibe','desarme','revision','seguridad','medidas',...mia?[]:['tiempo'],...pausaDe(o)||!enTaller(o)?[]:['pausa'],'presion','calidad','entrega',...rol==='tecnico'?[]:['externo','garantia']].map(k=>boton(k==='tiempo'?'Empezar a contar tiempo':k==='pausa'?'Poner en pausa':ACTA[k],()=>pedirActa(k,o))));
  $('#lactas').replaceChildren(...l.length?[...graficaPresion(o),...t?[el('p',{textContent:'Tiempo total trabajado: '+duracion(t)+Object.entries(GUIA_TAREA).map(([k,n])=>[n,tiempoDe(o,k)]).filter(y=>y[1]).map(([n,h])=>`. ${n}: ${duracion(h)}`).join('')})]:[],...l.map(a=>filaActa(a,o))]:[vacio('Todavía no hay registros en esta orden.')]);
  // Avisa si la misma máquina volvió con la garantía de otro trabajo todavía vigente
  const serie=plano(o.serie),otra=serie&&ordenes.find(y=>y.id!==o.id&&plano(y.serie)===serie&&garantiaDe(y)),g=garantiaDe(o);
  $('#ogarantia').textContent=otra?`Esta máquina tiene garantía vigente por la orden ${ot(otra)}, hasta el ${fechaDia(finGarantia(garantiaDe(otra)))}.`:g?`Garantía vigente hasta el ${fechaDia(finGarantia(g))}.`:'';
  if(o.recoge&&o.estado!=='entregado')$('#ogarantia').textContent+=` El cliente autorizó a ${o.recoge} para recoger el equipo. Pídale la cédula.`;
  const c=calificaciones.find(y=>y.orden_id===o.id);$('#ocalifica').textContent=c?`El cliente calificó con ${c.estrellas} de 5${c.comentario?': '+c.comentario:'.'}`:'';
  pintarMensajes(o);pintarMas(o);pintarGanancia(o);verCarga();
}
// Ganancia real: lo que se cobró menos repuestos, gastos y trabajos en otros talleres
function pintarGanancia(o){
  const caja=$('#oganancia');caja.replaceChildren();if(!jefe())return;
  const {r,g,e,sin}=costosDe(o),q=(o.valor||0)-r-g-e;
  caja.append(fichita(o.valor==null?'Costos hasta hoy':q>=0?'Ganancia de este trabajo':'Pérdida en este trabajo',pesos(Math.abs(o.valor==null?r+g+e:q)),[`Valor ${o.valor==null?'sin definir':pesos(o.valor)} · Repuestos ${pesos(r)} · Gastos ${pesos(g)} · Otros talleres ${pesos(e)}`,sin&&`${sin} ${sin===1?'producto no tiene':'productos no tienen'} costo: la cuenta está incompleta.`,'No incluye el salario de los técnicos.']));
}

// ---------- Visita: atención en el sitio ----------
let atendiendo=null;
X.addEventListener('close',()=>{atendiendo=null});
function atender(v){
  if(atendiendo!==v.id)traerFirmas('visita_id=eq.'+v.id).then(()=>{if(atendiendo===v.id)atender(v)},()=>{});
  const l=suyas(null,v).sort((a,b)=>a.creado_en<b.creado_en?1:-1);
  detalle(v.nombre,[['Cuándo',`${largo(v.fecha)} · ${HORAS[v.hora]}`],['Equipo',v.equipo],['Falla',v.falla]],[boton('Voy en camino',()=>pedirActa('camino',null,v)),boton('Ya llegué',e=>marcarLlegada(v,e.currentTarget)),...['seguridad','informe','entrega'].map(k=>boton(k==='entrega'?'Firma del cliente':ACTA[k],()=>pedirActa(k,null,v))),boton('PDF del informe',()=>crearArchivo(()=>pdfVisita(v)))],el('div',{className:'lista'},...l.length?l.map(a=>filaActa(a,null,v)):[vacio('Todavía no hay registros de esta visita.')]));
  atendiendo=v.id;
}
async function marcarLlegada(v,b){
  b.disabled=true;b.textContent='Buscando ubicación…';let g={};
  try{g=await leerGps()}catch{if(!confirm(SINGPS+' ¿Guardar la llegada sin ubicación?')){atender(v);return}}
  if(!await intentar(()=>nuevaActa('llegada',null,v,g),'Llegada guardada.'))atender(v);
}
const seccionActas=(H,l)=>{for(const a of l){H.titulo(ACTA[a.tipo],50);if(a.datos.r)H.tabla([{t:'Punto',w:375},{t:'Resultado',w:140,n:true}],Object.entries(a.datos.r).map(([k,r])=>[k,RESULTADO[r]]));else H.parrafo(resumenActa(a).filter(Boolean).join('\n'));if(a.datos.r&&a.datos.nota)H.parrafo(a.datos.nota)}};
const firmaDe=(l,tipo)=>l.filter(a=>a.tipo===tipo&&!a.anulado_en).sort((a,b)=>a.creado_en<b.creado_en?1:-1)[0];
async function pdfVisita(v){
  await traerFirmas('visita_id=eq.'+v.id);
  const l=suyas(null,v).filter(a=>!a.anulado_en),lle=l.find(a=>a.tipo==='llegada'),{P,H,fin}=await documento('Informe de visita',v.codigo,[['Cliente',v.nombre],['Teléfono',v.telefono],['Lugar',v.lugar||'Ubicación GPS'],['Equipo',v.equipo],['Visita',`${fechaDia(v.fecha)} · ${HORAS[v.hora]}`],['Llegada',lle&&momento(lle.creado_en)],['Técnico',nombreDe(v.responsable_id)||miNombre]]);
  H.titulo('Falla reportada');H.parrafo(v.falla);
  const i=l.filter(a=>a.tipo==='informe').reverse();if(!i.length){H.titulo('Trabajo realizado');H.parrafo('Pendiente.')}
  for(const a of i){H.titulo('Qué se encontró');H.parrafo(a.datos.hallazgos);H.titulo('Qué se hizo');H.parrafo(a.datos.trabajo);if(a.datos.recomienda){H.titulo('Recomendaciones');H.parrafo(a.datos.recomienda)}}
  seccionActas(H,l.filter(a=>a.tipo==='seguridad'));
  firmas(P,H,['Técnico responsable','Cliente'],[null,firmaDe(l,'entrega')]);
  return fin(`${v.codigo}-informe-visita-TODOHIDRAULICOS`);
}

// ---------- Código QR para pegar en el equipo ----------
// Tamaño fijo (versión 4, corrección media): alcanza para una dirección de hasta 62 letras
function codigoQR(texto){
  const b=new TextEncoder().encode(texto),N=33;if(b.length>62)throw new Error('largo');
  const bits=[],pon=(v,n)=>{while(n--)bits.push(v>>n&1)};
  pon(4,4);pon(b.length,8);b.forEach(x=>pon(x,8));pon(0,Math.min(4,512-bits.length));while(bits.length%8)bits.push(0);
  const datos=[];for(let i=0;i<bits.length;i+=8)datos.push(parseInt(bits.slice(i,i+8).join(''),2));for(let i=0;datos.length<64;i++)datos.push(i%2?17:236);
  const ex=[],lg=[];for(let i=0,x=1;i<255;i++){ex[i]=x;lg[x]=i;x=x<<1^(x>127?285:0)}
  const por=(a,c)=>a&&c?ex[(lg[a]+lg[c])%255]:0;let gen=[1];for(let i=0;i<18;i++){const s=Array(gen.length+1).fill(0);gen.forEach((c,j)=>{s[j]^=c;s[j+1]^=por(c,ex[i])});gen=s}
  const bloque=d=>{const r=[...d,...Array(18).fill(0)];for(let i=0;i<32;i++){const c=r[i];if(c)gen.forEach((g,j)=>{r[i+j]^=por(g,c)})}return r.slice(32)};
  const p=[datos.slice(0,32),datos.slice(32)],c=p.map(bloque),todo=[];for(let i=0;i<32;i++)todo.push(p[0][i],p[1][i]);for(let i=0;i<18;i++)todo.push(c[0][i],c[1][i]);
  const m=Array.from({length:N},()=>Array(N).fill(null)),cuadro=(y,x,r,f)=>{for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(m[y+i]?.[x+j]!==undefined)m[y+i][x+j]=f(Math.max(Math.abs(i),Math.abs(j)))};
  for(let i=8;i<N-8;i++)m[6][i]=m[i][6]=+(i%2===0);
  for(const [y,x] of [[3,3],[3,N-4],[N-4,3]])cuadro(y,x,4,d=>+(d!==2&&d!==4));cuadro(26,26,2,d=>+(d!==1));m[N-8][8]=1;
  // Formato: corrección media con máscara 0
  const f=0b101010000010010;for(let i=0;i<15;i++){const v=f>>i&1;if(i<6)m[i][8]=v;else if(i<8)m[i+1][8]=v;else m[N-15+i][8]=v;if(i<8)m[8][N-1-i]=v;else if(i===8)m[8][7]=v;else m[8][14-i]=v}
  let k=0;for(let x=N-1,sube=true;x>0;x-=2,sube=!sube){if(x===6)x--;for(let i=0;i<N;i++){const y=sube?N-1-i:i;for(const z of [x,x-1])if(m[y][z]===null){const v=k<800?todo[k>>3]>>(7-k%8)&1:0;k++;m[y][z]=v^+((y+z)%2===0)}}}
  return m;
}
async function pdfEtiqueta(o){
  const {P,H,fin}=await documento('Etiqueta del equipo',ot(o),[['Cliente',o.nombre],['Equipo',[o.equipo,o.marca,o.modelo].filter(Boolean).join(' ')],['Serie o placa',o.serie],['Recibido el',momento(o.creada_en)]]),q=codigoQR(`${location.origin}/panel#${ot(o)}`),t=7,x=297.5-q.length*t/2,y=H.y+30;
  P.caja(x-28,y-28,q.length*t+56,q.length*t+56,'#ffffff');q.forEach((f,i)=>f.forEach((v,j)=>v&&P.caja(x+j*t,y+i*t,t+.05,t+.05,'#000000')));
  P.texto(ot(o),297.5,y+q.length*t+72,{t:44,n:true,a:'c'});P.texto('Recórtela y péguela en el equipo. Al leer el código con el celular se abre la orden en el panel.',297.5,y+q.length*t+100,{t:9,c:GRIS,a:'c'});
  return fin(`${ot(o)}-etiqueta-TODOHIDRAULICOS`);
}
let ordenPedida=(location.hash.match(/^#OT-(\d{1,9})$/)||[])[1];
function abrirPedida(){if(!ordenPedida)return;const o=ordenes.find(x=>x.numero===+ordenPedida);ordenPedida=null;history.replaceState(null,'',location.pathname);if(o)fichaOrden(o.id);else tostar('No encuentro esa orden o no la tiene asignada.')}
addEventListener('hashchange',()=>{ordenPedida=(location.hash.match(/^#OT-(\d{1,9})$/)||[])[1];if(rol)abrirPedida()});
$('#petiqueta').addEventListener('click',()=>crearArchivo(()=>pdfEtiqueta(orden1())));

// ---------- Videos de la falla ----------
let enlacesVideo=[];
let videosDe=null;
async function verVideos(id){
  if(videosDe===id)return;videosDe=id;
  enlacesVideo.forEach(u=>URL.revokeObjectURL(u));enlacesVideo=[];$('#videos').replaceChildren();
  try{
    const l=await api('POST','/storage/v1/object/list/videos',{prefix:id+'/',limit:20});if(ordenAbierta!==id)return;
    $('#videos').replaceChildren(...l.map((f,i)=>{const b=boton('Ver video '+(i+1),async()=>{b.disabled=true;b.textContent='Cargando…';try{const u=URL.createObjectURL(await api('GET',`/storage/v1/object/authenticated/videos/${id}/${f.name}`));enlacesVideo.push(u);b.replaceWith(el('video',{src:u,controls:true,autoplay:true,playsInline:true}))}catch{b.disabled=false;b.textContent='No cargó. Reintentar'}});return b}));
  }catch{/* sin conexión: las fotos ya avisan */}
}
T.addEventListener('close',()=>{firmasDe=null;enlacesVideo.forEach(u=>URL.revokeObjectURL(u));enlacesVideo=[];videosDe=null;$('#videos').replaceChildren()});

// ---------- Leer el código de barras del producto ----------
$('#escanear').addEventListener('click',async()=>{
  if(!('BarcodeDetector' in window)||!navigator.mediaDevices){tostar('Este celular no puede leer códigos aquí. Escriba el código en el buscador.');return}
  let c;try{c=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch{tostar('No hay permiso para usar la cámara.');return}
  const v=el('video',{srcObject:c,autoplay:true,muted:true,playsInline:true}),lector=new BarcodeDetector();let sigue=true;
  detalle('Apunte al código de barras',[],[],v);X.addEventListener('close',()=>{sigue=false;c.getTracks().forEach(t=>t.stop())},{once:true});
  while(sigue){
    await new Promise(s=>setTimeout(s,250));
    const [h]=await lector.detect(v).catch(()=>[]);if(!h||!sigue)continue;
    X.close();$('#buscarinv').value=h.rawValue;pintarInventario();
    const p=productos.find(y=>plano(y.codigo)===plano(h.rawValue));if(p)fichaProducto(p.id);else tostar(`Código ${h.rawValue}: no hay un producto con ese código.`);
  }
});

// ---------- Enlaces que se le mandan al cliente ----------
const enlaceCliente=x=>`${location.origin}/cliente#${x}`;
function mandarEnlace(titulo,nombre,telefono,url,texto){
  detalle(titulo,[['Cliente',nombre],['Enlace',url]],[ir('Enviar por WhatsApp',`https://wa.me/${celular(telefono)}?text=`+encodeURIComponent(`Hola, ${nombre}. Le escribimos de TODOHIDRAULICOS. ${texto} ${url}`)),boton('Copiar enlace',async()=>{try{await navigator.clipboard.writeText(url);tostar('Enlace copiado.')}catch{tostar('No se pudo copiar.')}})],el('p',{className:'nota',textContent:'Quien tenga este enlace puede ver la información. Envíelo solo al cliente.'}));
}
const enviarCotiza=(c,o)=>mandarEnlace(cz(c),o.nombre,o.telefono,enlaceCliente('cotizacion='+c.enlace),`Aquí puede ver su cotización ${cz(c)} por ${pesos(c.total)} y aceptarla desde el celular:`);
async function portalDe(nombre,telefono){
  const t=telefono.replace(/\D/g,'').slice(-10);
  await intentar(async()=>{
    let p=portales.find(x=>x.telefono===t&&!x.nombre);
    if(!p){[p]=await api('POST','/rest/v1/portales',{telefono:t});portales.push(p)}
    if(!p.activo){if(!confirm('Este enlace está apagado. ¿Encenderlo de nuevo?'))return;p=await cambiarFila('portales',p.id,{activo:true});portales=portales.map(x=>x.id===p.id?p:x)}
    mandarEnlace('Cuenta del cliente',nombre,telefono,enlaceCliente('cuenta='+p.id),'Aquí puede ver todos sus equipos, cómo van y lo que tiene pendiente:');
    X.querySelector('.par').append(boton('Apagar enlace',()=>confirm('¿Apagar este enlace? El cliente ya no podrá abrirlo.')&&intentar(async()=>{const n=await cambiarFila('portales',p.id,{activo:false});portales=portales.map(x=>x.id===n.id?n:x.telefono===t?{...x,activo:false}:x);X.close()},'Enlace apagado.'),'peligro'));
    personasDe(nombre,telefono,t);
  },'');
}
// Otras personas de la misma empresa: cada una con su enlace, que se apaga sin tocar los demás
function personasDe(empresa,telefono,t){
  const l=portales.filter(x=>x.telefono===t&&x.nombre).sort((a,b)=>a.nombre.localeCompare(b.nombre)),poner=n=>{portales=portales.map(x=>x.id===n.id?n:x)};
  const mandar=x=>detalle('Enlace de '+x.nombre,[['Empresa',empresa],['Ve los valores',x.ve_dinero?'Sí':'No'],['Enlace',enlaceCliente('cuenta='+x.id)]],[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(`Hola, ${x.nombre}. Le escribimos de TODOHIDRAULICOS. Aquí puede ver los equipos de ${empresa} y cómo van: ${enlaceCliente('cuenta='+x.id)}`)),boton('Copiar enlace',async()=>{try{await navigator.clipboard.writeText(enlaceCliente('cuenta='+x.id));tostar('Enlace copiado.')}catch{tostar('No se pudo copiar.')}}),boton('Volver',()=>portalDe(empresa,telefono))],el('p',{className:'nota',textContent:'WhatsApp le deja escoger a quién enviarlo. Este enlace es solo para '+x.nombre+'.'}));
  $('#dcuerpo').append(el('div',{className:'personas'},el('h3',{textContent:'Otras personas de esta empresa'}),el('div',{className:'lista'},...l.length?l.map(x=>fichita(x.nombre,x.activo?'':'Apagado',[x.ve_dinero?'Ve equipos y valores':'Ve los equipos, sin valores'],...x.activo?[boton('Enviar enlace',()=>mandar(x)),boton('Apagar',()=>confirm(`¿Apagar el enlace de ${x.nombre}?`)&&intentar(async()=>{poner(await cambiarFila('portales',x.id,{activo:false}));portalDe(empresa,telefono)},'Enlace apagado.'),'peligro')]:[boton('Encender',()=>intentar(async()=>{poner(await cambiarFila('portales',x.id,{activo:true}));portalDe(empresa,telefono)},'Enlace encendido.'))])):[vacio('Nadie más tiene enlace.')]),
    boton('Agregar persona',()=>formulario('Agregar persona',[['nombre','Nombre o cargo','texto',{req:true,max:80,guia:'Operador, contadora…'}],['dinero','Puede ver valores, pagos y cotizaciones','si']],async d=>{
      let n;try{[n]=await api('POST','/rest/v1/portales',{telefono:t,nombre:d.nombre,ve_dinero:d.dinero})}catch(e){throw e.codigo==='23505'?Object.assign(new Error('persona_repetida'),{estado:400}):e}
      portales.push(n);mandar(n);
    },{nota:'Va a tener su propio enlace para ver los equipos de '+empresa+'.'}))));
}
$('#oportal').addEventListener('click',()=>{const o=orden1();portalDe(o.nombre,o.telefono)});

// Visitas que se repiten cada tanto: se agendan en la misma hora o en el siguiente día libre
$('#repetir').addEventListener('click',()=>{
  const v=visitas.find(x=>x.id===abierta);
  formulario('Repetir la visita',[['cada','Cada cuánto','lista',{de:{1:'Cada mes',2:'Cada 2 meses',3:'Cada 3 meses',6:'Cada 6 meses'}}],['veces','Cuántas visitas más','numero',{req:true,min:1,max:12,valor:3}]],async d=>{
    const hechas=[];
    for(let i=1;i<=d.veces;i++){
      let f=masMeses(v.fecha,d.cada*i),n=0;
      while(n++<14&&!(f>HOY()&&new Date(f).getUTCDay()&&!festivos(+f.slice(0,4)).has(f)&&horasDe(new Date(f)).includes(v.hora)&&libre(f,v.hora)))f=suma(f,1);
      if(n>14)continue;
      const [x]=await api('POST','/rest/v1/visitas',{nombre:v.nombre,telefono:v.telefono,correo:v.correo,lugar:v.lugar||`${v.latitud},${v.longitud}`,equipo:v.equipo,falla:v.falla,fecha:f,hora:v.hora,estado:'confirmada',autorizo_datos_en:v.autorizo_datos_en});
      visitas.push(x);hechas.push(f);
    }
    ficha(v.id,hechas.length?'Quedaron agendadas: '+hechas.map(fechaDia).join(', ')+'.':'No se encontraron días libres.');
  },{boton:'Agendar'});
});
$('#atendervisita').addEventListener('click',()=>{const v=visitas.find(x=>x.id===abierta);F.close();atender(v)});
