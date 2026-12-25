// Lo que el panel publica en la página: solicitudes, preguntas, máquinas usadas, equipo, constancias, códigos y el QR
const DATOPQR={cuando:'Hora',empresa:'Empresa',frecuencia:'Compra',recoge:'Pasa por él',sede:'Lo recoge en',nit:'NIT',maquinas:'Máquinas que tiene',ciudad:'Ciudad',trato:'Qué quiere',equipo:'Máquina',marca:'Marca y modelo',ano:'Año',municipio:'Municipio',precio:'Precio',cuantos:'Personas',producto:'Producto',hora:'Llega a las',ayuda:'Necesita grúa o montacargas',ordenv:'Orden',texto:'Texto que sale en la página'};
const datosPqr=q=>[...q.clase==='capacitacion'?['Curso: '+(fichas.find(f=>f.id===q.datos?.curso)?.titulo||'ya no está en la lista')]:[],...Object.entries(q.portal_id?{}:q.datos||{}).filter(([k,v])=>DATOPQR[k]&&v).map(([k,v])=>`${DATOPQR[k]}: ${String(v).slice(0,300)}`),...datosPortal(q)];
const inscritos=id=>pqr.reduce((n,q)=>n+(q.clase==='capacitacion'&&q.datos?.curso===id?+q.datos.cuantos||0:0),0);
const cambiarPqr=async(q,d)=>{const n=await cambiarFila('pqr',q.id,d);pqr=pqr.map(y=>y.id===n.id?n:y);pintarServicio()};
function botonesPqr(q){
  const l=[],d=q.datos||{};
  if(q.clase==='pregunta'||q.clase==='maquina'){
    if(q.publicado)l.push(boton('Quitar de la página',()=>intentar(()=>cambiarPqr(q,{publicado:false}),'Ya no sale en la página.')));
    else if(q.clase==='pregunta'&&q.estado==='cerrada')l.push(boton('Publicar en la página',()=>confirm('¿Publicar esta pregunta con su respuesta? Sale sin el nombre ni el teléfono. Revise que el texto no tenga datos personales.')&&intentar(()=>cambiarPqr(q,{publicado:true}),'Ya sale en «La empresa».')));
    // La base de datos guarda lo que escribió la persona; lo que sale es el texto que se revisa aquí
    else if(q.clase==='maquina'&&q.estado!=='cerrada')l.push(boton('Revisar y publicar',()=>formulario('Publicar máquina',[['equipo','Máquina','texto',{req:true,max:80,valor:d.equipo}],['texto','Texto que ve la gente, sin teléfonos ni nombres','largo',{max:400,valor:d.texto||q.mensaje.slice(0,400)}]],r=>cambiarPqr(q,{datos:{...d,equipo:r.equipo,texto:r.texto},publicado:true}),{nota:'Sale en la bolsa de máquinas durante 90 días desde que llegó la solicitud. Los interesados le escriben a la empresa.'})));
  }
  if(q.clase==='proveedor'&&escribe('proveedor'))l.push(boton('Pasar a proveedores',()=>intentar(async()=>{if(deTipo('proveedor').some(f=>plano(f.titulo)===plano(d.empresa||q.nombre)))throw noVale('Ya está en la lista de proveedores.');await guardarFicha(null,{tipo:'proveedor',titulo:(d.empresa||q.nombre).slice(0,120),datos:{telefono:q.telefono,vende:q.mensaje.slice(0,200)}})},'Quedó en Proveedores.')));
  if(q.clase==='llamada')l.unshift(ir('Llamar','tel:'+q.telefono.replace(/[^\d+]/g,'')));
  if(q.clase==='capacitacion'&&escribe('constancia'))l.push(boton('Hacer constancia',()=>{const c=fichas.find(f=>f.id===d.curso);formulario('Constancia de capacitación',[['titulo','Nombre de quien asistió','texto',{req:true,valor:q.nombre}],['curso','Curso','texto',{req:true,valor:c?.titulo}],['horas','Cuántas horas','numero',{paso:.5}],['fecha','Fecha del curso','fecha',{req:true,valor:c?.hasta||HOY()}]],r=>guardarFicha(null,{tipo:'constancia',titulo:r.titulo,fecha:r.fecha,datos:{curso:r.curso,horas:r.horas}}),{nota:'Queda en Listas, en «Constancias de capacitación». Allá se descarga en PDF.'})}));
  return [...botonesPortal(q),...l];
}
// La foto se achica en el celular antes de subirla
function fotoPersona(f){
  const i=el('input',{type:'file',accept:'image/*'});i.addEventListener('change',()=>i.files[0]&&intentar(async()=>{const n=crypto.randomUUID()+'.jpg';await api('POST','/storage/v1/object/trabajos/'+n,await reducir(i.files[0]));await guardarFicha(f,{datos:{...f.datos,foto:n}})},'La foto ya sale en la página.'));i.click();
}
// Código para confirmar un documento en la página: la letra dice qué es y lo demás sale de su registro
const codigoDoc=(l,id)=>`${l}-${id.replace(/-/g,'').slice(0,10).toUpperCase()}`;
const pieCodigo=(H,l,id)=>H.parrafo(`Código para verificar este documento: ${codigoDoc(l,id)}. Confírmelo en ${location.host}/verificar`,{t:8.5,c:GRIS});
const cuadrosQR=(P,texto,x,y,t)=>{const q=codigoQR(texto),m=t*4;P.caja(x-m,y-m,q.length*t+m*2,q.length*t+m*2,'#ffffff');q.forEach((f,i)=>f.forEach((v,j)=>v&&P.caja(x+j*t,y+i*t,t+.05,t+.05,'#000000')));return q.length*t};
async function pdfConstancia(f){
  const d=f.datos,{P,H,fin}=await documento('Constancia',codigoDoc('K',f.id),[]);
  let y=240;P.texto('CONSTANCIA DE CAPACITACIÓN',297.5,y,{t:22,n:true,a:'c'});P.texto('TODOHIDRAULICOS S.A.S. hace constar que',297.5,y+=50,{t:13,a:'c'});P.texto(f.titulo,297.5,y+=44,{t:f.titulo.length>38?16:26,n:true,a:'c'});P.texto('asistió a la capacitación',297.5,y+=38,{t:13,a:'c'});P.texto(d.curso,297.5,y+=34,{t:d.curso.length>50?12:18,n:true,a:'c'});
  P.texto([fechaDia(f.fecha),d.horas&&`${numero(d.horas)} ${+d.horas===1?'hora':'horas'}`,LUGAR].filter(Boolean).join(' · '),297.5,y+=32,{t:12,a:'c'});H.y=y+30;firmas(P,H,['Firma del instructor','Por TODOHIDRAULICOS']);
  const t=cuadrosQR(P,`https://todohidraulicos.vercel.app/verificar?c=${codigoDoc('K',f.id)}`,258,H.y+30,2.4);P.texto('Lea el código para confirmar que esta constancia es verdadera.',297.5,H.y+30+t+24,{t:9,c:GRIS,a:'c'});
  return fin(`Constancia-${plano(f.titulo).replace(/\W+/g,'-')}-TODOHIDRAULICOS`);
}
$('#qrpagina').addEventListener('click',()=>crearArchivo(async()=>{
  const {P,fin}=await documento('Código QR','Página web',[]);P.texto('Visite nuestra página',297.5,190,{t:30,n:true,a:'c'});
  const n=33*9,t=cuadrosQR(P,'https://todohidraulicos.vercel.app',297.5-n/2,250,9);P.texto('todohidraulicos.vercel.app',297.5,250+t+72,{t:24,n:true,a:'c'});P.texto('Cotice, agende una visita y vea cómo va su equipo.',297.5,250+t+100,{t:13,a:'c'});P.texto('WhatsApp 315 854 0467',297.5,250+t+124,{t:16,n:true,a:'c'});
  return fin('QR-pagina-TODOHIDRAULICOS');
},$('#fallo')));
