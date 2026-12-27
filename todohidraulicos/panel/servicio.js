// Lo que llega de la página: quejas, solicitudes y la tienda de repuestos
let pqr=[];
const CLASEPQR={peticion:'Petición',queja:'Queja',reclamo:'Reclamo',sugerencia:'Sugerencia',trabajo:'Quiere trabajar aquí',llamada:'Pide que lo llamen',pregunta:'Pregunta para la página',volumen:'Precio por volumen',reserva:'Separar un repuesto',capacitacion:'Inscripción a capacitación',convenio:'Convenio para empresa',proveedor:'Quiere ser proveedor',maquina:'Máquina usada',consulta:'Pregunta sobre una orden',recogida:'Recogida de equipo',garantia:'Reporte de garantía',credito:'Solicitud de crédito',referido:'Cliente recomendado',video:'Videollamada',tecnico:'Calificación de una visita',traspaso:'Venta de una máquina',cierre:'Cerró su cuenta',canje:'Cambio de puntos',cancelar:'Cancelar un pedido',falla:'Falla de una máquina',avisame:'Avisar cuando llegue un producto',llegada:'Viene en camino con un equipo',colegio:'Visita de un colegio',foto:'Pide una foto',mirar:'Quiere ver su equipo',recoger:'Viene a recoger',retomar:'Retoma un trabajo aplazado',gracias:'Le agradece a un técnico',datos:'Corregir sus datos'},ESTADOPQR={nueva:'Sin responder',proceso:'En revisión',cerrada:'Respondida'};
const DEPQR=['peticion','queja','reclamo','sugerencia'];
const responderPqr=q=>formulario(`${CLASEPQR[q.clase]} número ${q.numero}`,[['estado','Cómo va','lista',{de:ESTADOPQR,valor:q.estado==='nueva'?'proceso':q.estado}],['respuesta','Respuesta para la persona','largo',{max:2000,valor:q.respuesta||''}]],async d=>{
  if(d.estado==='cerrada'&&!d.respuesta)throw Object.assign(new Error('falta_respuesta'),{estado:400});
  const n=await cambiarFila('pqr',q.id,{estado:d.estado,respuesta:d.respuesta||null,...q.publicado&&d.estado!=='cerrada'&&{publicado:false}});pqr=pqr.map(y=>y.id===n.id?n:y);
},{nota:q.portal_id?'El cliente ve esta respuesta en su cuenta en línea.':'La persona ve esta respuesta en la página con su número y su teléfono.'});
function pintarServicio(){
  if(rol==='tecnico')return;
  const v=$('#verbuzon').value,l=porDias('buzon',pqr,q=>q.creada_en).filter(q=>v==='abiertas'?q.estado!=='cerrada'&&q.clase!=='trabajo':v==='cerrada'?q.estado==='cerrada'&&q.clase!=='trabajo':v==='quejas'?DEPQR.includes(q.clase):v==='cuenta'?!!q.portal_id:q.clase===v),cual=q=>`${CLASEPQR[q.clase]} número ${q.numero}`;
  $('#lbuzon').replaceChildren(...l.length?l.slice(0,100).map(q=>fichita(q.nombre,`N.º ${q.numero}`,[`${CLASEPQR[q.clase]} · ${ESTADOPQR[q.estado]} · ${momento(q.creada_en)}`,[q.telefono,q.correo,q.orden&&'Orden '+q.orden].filter(Boolean).join(' · '),q.mensaje,...datosPqr(q),q.publicado&&'Está a la vista en la página',q.respuesta&&'Respuesta: '+q.respuesta],boton(q.respuesta?'Cambiar respuesta':'Responder',()=>responderPqr(q)),...botonesPqr(q),wa(q.telefono,`Hola, ${q.nombre}. Le escribimos de TODOHIDRAULICOS por su mensaje: ${cual(q)}.${q.respuesta?' '+q.respuesta:''}`))):[nadaPorDias('buzon',v==='cerrada'?'Todavía no hay respuestas.':v==='abiertas'?'No hay mensajes sin responder.':'Nadie ha escrito por esto todavía.')]);
}
$('#verbuzon').addEventListener('input',pintarServicio);

// Tienda: nada sale en la página hasta que alguien lo marque aquí
async function publicarEnTienda(l,si){
  const ids=l.map(p=>p.id);await api('POST','/rest/v1/rpc/publicar_productos',{p_ids:ids,p_si:si});productos=productos.map(p=>ids.includes(p.id)?{...p,publicado:si}:p);
}
let listaTienda=[];
function botonTienda(l,filtro){
  listaTienda=l;const b=$('#todostienda');b.hidden=rol==='tecnico'||!l.length||!['web','noweb'].includes(filtro);
  b.textContent=filtro==='web'?`Quitar ${l.length===1?'este producto':'estos '+l.length} de la tienda`:`Mostrar ${l.length===1?'este producto':'estos '+l.length} en la tienda`;b.dataset.si=filtro==='noweb'?'1':'';
}
$('#todostienda').addEventListener('click',()=>{const l=listaTienda,si=!!$('#todostienda').dataset.si;if(confirm(si?`¿Mostrar ${l.length} en la tienda de la página? Todos podrán ver el nombre y el precio de venta.`:`¿Quitar ${l.length} de la tienda de la página?`))intentar(()=>publicarEnTienda(l,si),si?'Ya salen en la tienda.':'Ya no salen en la tienda.')});
$('#enlatienda').addEventListener('click',()=>{const p=producto(productoAbierto);enG(()=>publicarEnTienda([p],!p.publicado).then(()=>{}),p.publicado?'Ya no sale en la tienda.':'Ya sale en la tienda de la página.')});
