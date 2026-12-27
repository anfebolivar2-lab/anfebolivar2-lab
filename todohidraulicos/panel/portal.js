// Lo que los clientes piden desde su cuenta en línea y lo que cada persona de la empresa puede aprobar
const PUEDE={aprueba:'Aprobar cotizaciones',revisa:'Solo dar la primera aprobación',nada:'Ver, sin aprobar'};
const textoPuede=x=>x.puede==='aprueba'?'Puede aprobar'+(x.tope?' hasta '+pesos(x.tope):' cualquier valor'):x.puede==='revisa'?'Solo da la primera aprobación':'No aprueba';
const CAMPOSPUEDE=(x={})=>[['puede','Qué puede hacer con las cotizaciones','lista',{de:PUEDE,valor:x.puede||'aprueba'}],['tope','Hasta qué valor aprueba. Vacío es sin tope','numero',{min:1,valor:x.tope}]];
const cambiarPuede=(x,luego)=>formulario('Qué puede aprobar '+x.nombre,CAMPOSPUEDE(x),async d=>{const n=await cambiarFila('portales',x.id,{puede:d.puede,tope:d.puede==='aprueba'&&d.tope?d.tope:null});portales=portales.map(y=>y.id===n.id?n:y);setTimeout(luego)},{nota:'Con un tope o un permiso distinto, la empresa solo puede responder desde su cuenta en línea: el enlace suelto de la cotización ya no sirve para aprobar.'});

// Lo que el cliente anotó: cómo avisarle, dónde facturar y sus máquinas
async function verPortal(t){
  let c,m;try{[[c],m]=await Promise.all([api('GET','/rest/v1/portal_cuentas?select=*&telefono=eq.'+t),api('GET','/rest/v1/portal_maquinas?select=telefono,clave,datos&telefono=eq.'+t)])}catch{return}
  if(!X.open||!X.querySelector('.personas'))return;
  const a=c?.datos||{},s=v=>String(v??'').slice(0,200),l=[['Avisarle',{whatsapp:'Por WhatsApp',llamada:'Con una llamada',correo:'Por correo'}[a.avisar]],['No molestar',a.desde&&`De ${s(a.desde)} a ${s(a.hasta)}`],['Prefiere',[a.aceite&&'aceite '+s(a.aceite),a.color&&'pintura '+s(a.color),a.gusto&&s(a.gusto)].filter(Boolean).join(' · ')],['Facturar a',[a.factnombre,a.factnit,a.factcorreo,a.factdir].filter(Boolean).map(s).join(' · ')],['Aprueban dos personas',c?.dos_pasos&&'Sí'],['Responderle en',c?.respuesta_horas&&`${c.respuesta_horas} ${c.respuesta_horas===1?'hora':'horas'}`]].filter(x=>x[1]);
  $('#dcuerpo').append(el('div',{className:'personas'},el('h3',{textContent:'Lo que anotó el cliente'}),...l.length?l.map(([k,v])=>el('p',{textContent:`${k}: ${v}`})):[vacio('Todavía no ha puesto sus preferencias.')],
    ...m.map(x=>{const d=x.datos||{},h=Array.isArray(d.lecturas)?d.lecturas.at(-1):null;return el('p',{textContent:[s(d.apodo)||x.clave.toUpperCase(),{trabajando:'Trabajando',parada:'Parada'}[d.uso],h&&`${numero(+h.h)} horas`,Array.isArray(d.lugares)&&d.lugares.length&&s(d.lugares.at(-1).obra)].filter(Boolean).join(' · ')})}),
    boton('Tiempo acordado para responderle',()=>formulario('Tiempo de respuesta',[['horas','En cuántas horas se comprometen a responderle','numero',{req:true,min:1,max:240,valor:c?.respuesta_horas}]],async d=>{const h=Math.round(d.horas);if(c)await api('PATCH','/rest/v1/portal_cuentas?telefono=eq.'+t,{respuesta_horas:h});else await api('POST','/rest/v1/portal_cuentas',{telefono:t,respuesta_horas:h});X.close();tostar('Guardado. El cliente ve si se le cumple.')},{nota:'El cliente ve en su cuenta cuántas veces se le cumplió.'}))));
}

// ---------- En el buzón ----------
function datosPortal(q){
  if(!q.portal_id)return [];const d=q.datos||{},s=v=>String(v).slice(0,200),o=q.clave&&ordenes.find(x=>(plano(x.serie)||plano([x.equipo,x.marca,x.modelo].filter(Boolean).join(' '))).replace(/[^a-z0-9]/g,'')===plano(q.clave).replace(/[^a-z0-9]/g,''));
  return [q.clave&&'Máquina: '+(o?[o.equipo,o.marca,o.modelo,o.serie&&'serie '+o.serie].filter(Boolean).join(' '):q.clave),d.fecha&&`Para el ${fechaDia(d.fecha)}${d.hora?' a las '+s(d.hora):''}`,q.clase!=='datos'&&d.direccion&&'Dirección: '+s(d.direccion),d.contacto&&'Entrega: '+s(d.contacto),d.valor&&`Pide ${pesos(+d.valor)} a ${s(d.plazo)} días`,d.nombre&&`${q.clase==='traspaso'?'Nuevo dueño':'Persona'}: ${s(d.nombre)} · ${s(d.telefono)}`,d.puntos&&`${s(d.puntos)} puntos, que son ${pesos(+d.descuento||0)} de descuento`,d.pedido&&'Pedido PD-'+s(d.pedido).padStart(4,'0'),d.renglon&&'Sobre el renglón: '+s(d.renglon),d.oc&&'Orden de la empresa: '+s(d.oc),d.quien&&'Va: '+s(d.quien),q.clase==='datos'&&['Pide cambiar',d.telefono&&'teléfono a '+s(d.telefono),d.correo&&'correo a '+s(d.correo),d.direccion&&'dirección a '+s(d.direccion)].filter(Boolean).join(' · '),d.visita&&`Visita ${s(d.visita)}: ${s(d.estrellas)} de 5 estrellas`,d.parada&&'La máquina está parada',d.aprobado&&(d.aprobado==='si'?'Aprobado':'No aprobado')].filter(Boolean);
}
async function fotosPortal(q){
  await intentar(async()=>{
    const l=await api('GET','/rest/v1/portal_fotos?select=imagen&pqr_id=eq.'+q.id);
    if(!l.length)throw noVale(q.clase==='credito'&&!tiene('dinero')?'Los documentos del crédito solo los abre quien maneja dinero.':'No envió fotos.');
    const c=await Promise.all(l.map(async(f,i)=>{const x=await dibujar(new Blob([Uint8Array.from(atob(f.imagen),y=>y.charCodeAt(0))],{type:'image/jpeg'}),1100);x.setAttribute('role','img');x.setAttribute('aria-label',`Foto ${i+1}`);x.className='fotoportal';return x}));
    detalle(`${CLASEPQR[q.clase]} número ${q.numero}`,[['Cliente',q.nombre]],[],...c);
  },'');
}
const decidir=(q,si,respuesta)=>cambiarPqr(q,{estado:'cerrada',respuesta,datos:{...q.datos,aprobado:si?'si':'no'}});
function botonesPortal(q){
  if(!q.portal_id)return [];const l=[],d=q.datos||{};
  if(['recogida','garantia','credito','falla','consulta'].includes(q.clase))l.push(boton('Ver fotos',()=>fotosPortal(q)));
  l.push(...botonesCuentaMas(q));
  if((q.clase==='traspaso'||q.clase==='canje')&&!d.aprobado){
    l.push(boton('Aprobar',()=>confirm(q.clase==='traspaso'?`¿Pasar el historial de esta máquina a ${d.nombre}, teléfono ${d.telefono}? Confirme antes con las dos personas. El nuevo dueño ve los trabajos, sin valores.`:`¿Aprobar el descuento de ${pesos(+d.descuento||0)}? Aplíquelo en el próximo trabajo del cliente.`)&&intentar(()=>decidir(q,true,q.clase==='traspaso'?'Listo. El nuevo dueño ya puede ver los trabajos de esta máquina en su cuenta.':`Aprobado. Tiene ${pesos(+d.descuento||0)} de descuento en su próximo trabajo.`),'Aprobado. Ya se le avisó en su cuenta.'),'fuerte'),
      boton('No aprobar',()=>formulario('No aprobar',[['motivo','Qué le decimos al cliente','largo',{req:true,max:600}]],r=>decidir(q,false,r.motivo))));
    if(q.clase==='traspaso')l.push(boton('Cuenta del nuevo dueño',()=>portalDe(d.nombre,d.telefono)));
  }
  return l;
}

// ---------- En la orden ----------
function portalOrden(){
  const o=orden1();if(!o)return;const t=o.telefono.replace(/\D/g,'').slice(-10),n=pqr.filter(q=>q.portal_id&&q.orden===ot(o)),b=$('#opreguntas');
  $('#ocodigo').hidden=o.estado!=='listo'||!portales.some(p=>p.telefono===t&&!p.nombre&&p.activo);b.hidden=!n.length;b.textContent=`Preguntas del cliente (${n.length})`;
}
$('#ocodigo').addEventListener('click',()=>{const o=orden1();formulario('Código para recoger',[['codigo','Código que muestra quien recoge','texto',{req:true,max:12}]],async d=>{if(await api('POST','/rest/v1/rpc/revisar_codigo',{p_orden:o.id,p_codigo:d.codigo})!==true)throw noVale('Ese código no es de esta orden. No entregue el equipo hasta confirmar con el cliente.');setTimeout(()=>tostar('Código correcto. Puede entregar el equipo.'))},{boton:'Comprobar',nota:'El cliente lo ve en su cuenta en línea.'})});
$('#opreguntas').addEventListener('click',()=>{const o=orden1();detalle('Preguntas de '+ot(o),[['Cliente',o.nombre]],[],...pqr.filter(q=>q.portal_id&&q.orden===ot(o)).map(q=>fichita(CLASEPQR[q.clase],ESTADOPQR[q.estado],[momento(q.creada_en),q.mensaje,q.respuesta&&'Respuesta: '+q.respuesta],boton(q.respuesta?'Cambiar respuesta':'Responder',()=>{X.close();responderPqr(q)}))))});
