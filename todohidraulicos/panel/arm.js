// Agentes de venta (ARM): cada cliente queda en su etapa según lo último que pasó con él. Nadie mueve tarjetas ni escribe nada dos veces
const ETAPA={nuevo:'Nuevos',contacto:'Contactados',propuesta:'Con propuesta',ganado:'Ganados',perdido:'No se dio'};
const PQR_VENTA=['llamada','volumen','convenio','reserva','avisame','capacitacion','referido','credito','falla','recogida','video'];
const URGE=/urgent|emergencia|parad[ao]|varad[ao]|no prende|no arranca|hoy mismo|lo antes posible/;
const ETAPA_FICHA={Interesado:'contacto',Cotizado:'propuesta',Negociando:'propuesta',Ganada:'ganado',Perdida:'perdido'};
const marcaArm=(k,t)=>fichas.filter(f=>f.tipo==='enviado'&&f.estado==='activa'&&f.titulo===`${k}:${t}`).sort((a,b)=>a.creado_en<b.creado_en?1:-1)[0];
const habil=(f,n)=>{let d=f;while(n>0){d=suma(d,1);if(!cierraDia(d))n--}return d};
// Un producto pedido en la página se busca en el inventario
function hayDe(t){
  if(!tiene('inventario'))return '';
  const q=plano(t).trim();if(q.length<3)return '';
  const p=productos.find(x=>x.activo!==false&&(plano(rotulo(x))===q||x.codigo&&plano(x.codigo)===q))||productos.find(x=>x.activo!==false&&plano(rotulo(x)).includes(q));
  return p?p.existencia>0?`En inventario: ${cuanto(p.existencia,p)} de ${p.nombre}`:`Agotado: ${p.nombre}`:'';
}
function losProspectos(){
  const h=HOY(),m=new Map(),plata=tiene('dinero');
  const pon=(tel,nombre,s)=>{const t=celular(tel||'');if(t.length<7||!s.en)return;if(!m.has(t))m.set(t,{t,tel,nombre,s:[]});m.get(t).s.push({nombre,tel,...s})};
  for(const q of pqr)if(PQR_VENTA.includes(q.clase)){
    const d=q.datos||{},ref=q.clase==='referido'&&d.telefono;
    pon(ref?d.telefono:q.telefono,ref?d.nombre||'Recomendado':q.nombre,{e:q.estado==='nueva'?'nuevo':'contacto',en:q.creada_en,que:CLASEPQR[q.clase],mas:q.mensaje,grande:['volumen','convenio'].includes(q.clase),hay:d.producto&&hayDe(d.producto),paso:q.estado==='nueva'?'Responder':q.estado==='proceso'?'Terminar de responder':'Volver a preguntarle',para:q.estado==='nueva'?enBogota(q.creada_en):habil(enBogota(q.creada_en),2),abre:['Responder',()=>responderPqr(q)]});
  }
  if(tiene('visitas'))for(const v of visitas)if(v.estado!=='cancelada'&&(v.estado==='terminada'||v.fecha>=suma(h,-7)))pon(v.telefono,v.nombre,{e:v.estado==='solicitada'?'nuevo':'contacto',en:v.estado==='terminada'?v.fecha+'T17:00:00Z':v.creada_en,que:`Visita: ${v.equipo}`,mas:v.falla,paso:v.estado==='solicitada'?'Confirmar la visita':v.estado==='confirmada'?`Hacer la visita del ${fechaDia(v.fecha)}`:'Enviarle la cotización',para:v.estado==='solicitada'?enBogota(v.creada_en):v.estado==='confirmada'?v.fecha:habil(v.fecha,1),abre:['Ver la visita',()=>ficha(v.id)]});
  for(const o of ordenes){
    if(o.estado==='anulado')continue;
    const abre=['Abrir '+ot(o),()=>fichaOrden(o.id)],base={que:`${o.equipo} · ${ot(o)}`,mas:o.falla,abre,urge:o.prioridad!=='normal'&&!!o.prioridad};
    // De varias propuestas para la misma orden cuenta la que el cliente respondió; si no, la última
    const l=plata?cotizas.filter(c=>c.orden_id===o.id&&c.estado!=='reemplazada'):[],c=l.find(x=>x.estado==='aceptada')||l.sort((a,b)=>a.creada_en<b.creada_en?1:-1)[0];
    if(o.estado==='entregado')pon(o.telefono,o.nombre,{...base,e:c?.estado==='rechazada'?'perdido':'ganado',en:o.entregada_en||o.creada_en,valor:plata&&+o.valor||0});
    else if(!c)pon(o.telefono,o.nombre,{...base,e:'contacto',en:o.creada_en,paso:o.estado==='listo'?'Entregar el equipo':'Hacerle la cotización',para:habil(enBogota(o.creada_en),2)});
    else if(c.estado==='enviada'){const vence=suma(enBogota(c.creada_en),c.dias);pon(o.telefono,o.nombre,{...base,e:'propuesta',en:c.creada_en,valor:+c.total,vistas:c.vistas||0,cotiza:c,paso:vence<h?'Ya venció: hacerle otra':'Preguntarle qué decidió',para:vence<h?vence:habil(enBogota(c.creada_en),2)})}
    else pon(o.telefono,o.nombre,{...base,e:c.estado==='aceptada'?'ganado':'perdido',en:c.respondida_en||c.creada_en,valor:+c.total});
  }
  if(tiene('pedidos'))for(const p of pedidos)if(p.estado!=='anulado')pon(p.telefono,p.cliente,{e:'ganado',en:p.creado_en,que:pd(p),valor:+p.total||0,abre:['Ver pedidos',irA1('pedidos')]});
  for(const f of fichas)if(f.tipo==='oportunidad'&&f.estado!=='anulada'){const d=f.datos;pon(d.telefono,f.titulo,{e:ETAPA_FICHA[d.etapa]||(f.estado==='cerrada'?'perdido':'contacto'),en:f.creado_en,que:d.interes,valor:+d.valor||0,paso:d.paso||'Llamar',para:f.hasta||habil(enBogota(f.creado_en),2),abre:['Abrir lista',()=>abrirLista('oportunidad')]})}
  const antes=suma(h,-60),mes=suma(h,-30),r=[];
  for(const c of m.values()){
    c.s.sort((a,b)=>Date.parse(b.en)-Date.parse(a.en));
    // Manda lo último que pasó. Una solicitud sin responder va primero, aunque después haya comprado otra cosa
    const x=c.s.find(s=>s.e==='nuevo')||c.s[0],fin=x.e==='ganado'||x.e==='perdido';
    if(enBogota(x.en)<(fin?mes:antes))continue;
    const p={...x,clave:c.t,nombre:x.nombre,tel:x.tel,viene:c.s.filter(s=>s.e==='ganado').length,solo:true},toco=marcaArm('arm',c.t),no=marcaArm('armno',c.t);
    const tras=f=>f&&Date.parse(f.creado_en)>=Date.parse(x.en);
    if(!fin&&tras(no)){p.e='perdido';p.marca=no;p.en=no.creado_en;p.solo=false}
    else if(!fin&&tras(toco)){if(p.e==='nuevo')p.e='contacto';p.hablo=toco.creado_en;const d=habil(enBogota(toco.creado_en),2);if(!(p.para>d)){p.para=d;if(x.e==='nuevo')p.paso='Volver a escribirle'}}
    r.push(calificar(p,c));
  }
  return r;
}
// Qué tan cerca está de comprar. Son reglas a la vista, no una opinión: la tarjeta dice por qué
function calificar(p,c){
  let n=0;const por=[],mas=(k,t)=>{n+=k;por.push(t)},dias=diasEntre(enBogota(p.en),HOY());
  if(p.urge||URGE.test(plano(p.mas)))mas(2,'es urgente');
  if(p.grande)mas(2,'compra para empresa');
  if(p.valor>=5e6)mas(2,'valor alto');else if(p.valor>=1e6)mas(1,'buen valor');
  if(p.vistas>1)mas(2,`abrió la cotización ${p.vistas} veces`);else if(p.vistas)mas(1,'ya abrió la cotización');
  if(p.viene)mas(1,'ya ha comprado');
  if(c.s.filter(s=>diasEntre(enBogota(s.en),HOY())<=30).length>2)mas(1,'ha escrito varias veces');
  if(dias<=2)mas(1,'es reciente');else if(dias>20)mas(-1,'lleva más de 20 días');
  p.puntos=n;p.nivel=Math.max(1,Math.min(4,n+1));p.interes=p.nivel>=4?'Alto':p.nivel>=3?'Medio':'Bajo';p.por=por;return p;
}
const hizoArm=d=>[d.seguimientos&&`Cotizaciones recordadas al cliente: ${d.seguimientos}`,d.recordados&&`Clientes sin respuesta que le recordó al equipo: ${d.recordados}`];
const abierta1=p=>!['ganado','perdido'].includes(p.e),tocaYa=p=>abierta1(p)&&p.para<=HOY();
const porInteres=(a,b)=>b.puntos-a.puntos||(a.para<b.para?-1:1);
const porLlamar=(l=losProspectos())=>l.filter(tocaYa).sort((a,b)=>b.nivel-a.nivel||(b.e==='nuevo')-(a.e==='nuevo')||porInteres(a,b));
function textoArm(p){
  const T=`Hola, ${p.nombre}. Le escribimos de TODOHIDRAULICOS`;
  if(p.cotiza)return `${T}. ¿Pudo revisar la cotización ${cz(p.cotiza)} por ${pesos(p.valor)}? Si tiene alguna duda, se la resolvemos.`;
  return p.e==='nuevo'?`${T} por su solicitud. ¿Nos cuenta un poco más para ayudarle?`:`${T}. ¿En qué más le podemos ayudar con su equipo?`;
}
const anotarArm=(k,p)=>guardarFicha(null,{tipo:'enviado',titulo:`${k}:${p.clave}`,fecha:HOY(),datos:{}});
function tarjetaArm(p,corta){
  const b=[];
  if(abierta1(p)){
    const w=wa(p.tel,textoArm(p)),l=ir('Llamar','tel:+'+celular(p.tel));
    for(const x of [w,l])x.addEventListener('click',()=>{intentar(()=>anotarArm('arm',p),'Quedó anotado que ya le hablaron.')});
    w.classList.add('fuerte');b.push(w,l);
  }
  if(p.abre)b.push(boton(...p.abre));
  if(!corta&&abierta1(p))b.push(boton('Ya no le interesa',()=>intentar(()=>anotarArm('armno',p),'Pasó a «No se dio». Si vuelve a escribir, regresa solo.')));
  if(p.marca)b.push(boton('Volver a seguirlo',()=>intentar(()=>guardarFicha(p.marca,{estado:'cerrada'}),'Volvió a la lista.')));
  const f=fichita(p.nombre,p.valor&&tiene('dinero')?corto(p.valor):'',[p.que,p.hay,p.hablo&&`Le hablaron ${momento(p.hablo)}`],...b),nota=el('div',{className:'arm-interes'});
  if(abierta1(p)){
    const barras=el('i',{ariaHidden:'true'},...[1,2,3,4].map(k=>el('i',{className:k<=p.nivel?'si':''})));
    nota.append(el('span',{textContent:'Interés'}),barras,el('b',{textContent:p.interes}));
    f.querySelector('.cabeza').after(nota);
    const paso=el('p',{className:'arm-paso'+(p.para<HOY()?' tarde':'')},el('b',{textContent:p.paso}),el('span',{textContent:p.para<HOY()?`Debió ser el ${fechaDia(p.para)}`:p.para===HOY()?'Hoy':fechaDia(p.para)}));
    const donde=f.querySelector('.par');donde?donde.before(paso):f.append(paso);
    if(p.por.length)paso.before(el('small',{textContent:'Por qué: '+p.por.join(', ')+'.'}));
  }
  f.dataset.interes=p.interes;return f;
}
let verEtapa='nuevo',prospectosHoy=[];
function pintarArm(){
  if(vista!=='arm'||!rol||rol==='tecnico')return;
  const l=prospectosHoy=losProspectos(),h=HOY(),semana=suma(h,-7),abre=l.filter(abierta1),llamar=porLlamar(l),gan=l.filter(p=>p.e==='ganado'),per=l.filter(p=>p.e==='perdido');
  const valor=x=>total(x,p=>p.valor||0),plata=tiene('dinero'),cierra=gan.length+per.length?Math.round(gan.length/(gan.length+per.length)*100)+' %':'–';
  $('#cifrasarm').replaceChildren(...[[abre.length,'Oportunidades abiertas'],...plata?[[corto(valor(l.filter(p=>p.e==='propuesta'))),'En propuestas'],[corto(valor(gan)),'Ganado en 30 días']]:[[llamar.length,'Para hablarles hoy'],[gan.length,'Ganados en 30 días']],[cierra,'De los que decidieron, compraron']].map(([n,t])=>el('div',{},el('b',{textContent:n}),t)));
  $('#esc-crm').textContent=`${abre.length} ${abre.length===1?'cliente':'clientes'}`;
  $('#esc-arm').textContent=apagadaAuto('arm')?'En pausa':'Trabajando';
  $('#esc-erp').textContent=tiene('inventario')?`${numero(productos.filter(p=>p.activo!==false).length)} productos`:'Ventas';
  const bit=fichas.filter(f=>f.tipo==='bitacora'&&f.fecha>=semana),hizo=k=>total(bit,f=>+f.datos[k]||0),n=(k,u,v)=>`${numero(k)} ${k===1?u:v}`,va=v=>boton('Ver',irA1(v)),menu=menuDe();
  const llego=pqr.filter(q=>enBogota(q.creada_en)>=semana).length+(tiene('visitas')?visitas.filter(v=>v.creada_en&&enBogota(v.creada_en)>=semana).length:0),sin=pqr.filter(q=>q.estado==='nueva'&&q.clase!=='trabajo').length,msj=mensajesListos().length,bajos=tiene('inventario')?pedido().length:0;
  const agentes=[
    ['Atención','Recibe a los clientes en la página a toda hora, resuelve dudas y agenda citas.',`${n(llego,'solicitud','solicitudes')} esta semana. ${sin?n(sin,'espera','esperan')+' respuesta.':'Todo está respondido.'}`,menu.includes('buzon')&&va('buzon')],
    ['Calificación','Mira la urgencia, el valor y si abrió la cotización, y dice quién va primero.',`${n(abre.filter(p=>p.interes==='Alto').length,'cliente','clientes')} con interés alto.`,llamar.length&&boton('Ver',()=>$('#llamararm').scrollIntoView({block:'start'}))],
    ['Seguimiento','Le recuerda la cotización al cliente que prendió los avisos y le avisa al equipo si alguien no ha recibido respuesta.',apagadaAuto('arm')?'Está en pausa.':`${n(hizo('seguimientos'),'aviso enviado','avisos enviados')} esta semana. ${n(msj,'mensaje de WhatsApp listo','mensajes de WhatsApp listos')}.`,menu.includes('automatico')&&va('automatico')],
    ['Actualización','Mueve a cada cliente de etapa cuando agenda, recibe una cotización, la acepta o compra.',`${n(l.filter(p=>p.solo&&enBogota(p.en)>=semana).length,'cliente al día sin escribir nada','clientes al día sin escribir nada')} esta semana.`,boton('Ver',()=>$('#etapasarm').scrollIntoView({block:'start'}))],
    ...tiene('inventario')?[['Inventario','Pide solo lo que se está acabando y dice si hay lo que el cliente busca.',`${bajos===1?'1 producto por acabarse':numero(bajos)+' productos por acabarse'}. ${n(hizo('compras'),'pedido solo','pedidos solos')} esta semana.`,va('inventario')]]:[],
    ['Informes','Arma el informe de sus oportunidades con los datos de este momento.',`${n(l.length,'cliente','clientes')} en el informe.`,boton('Bajar PDF',()=>crearArchivo(()=>sacarPdf(SACA.arm()),$('#fallo')))]];
  $('#agentesarm').replaceChildren(...agentes.map(([t,d,x,b])=>{const pausa=t==='Seguimiento'&&apagadaAuto('arm');return el('article',{className:pausa?'pausa':''},el('div',{},el('h3',{textContent:t}),el('span',{textContent:pausa?'En pausa':'Trabajando'})),el('p',{textContent:d}),el('b',{textContent:x}),...b?[b]:[])}));
  const jefeB=$('#pausararm');jefeB.hidden=!jefe();jefeB.textContent=apagadaAuto('arm')?'Prender el seguimiento':'Pausar el seguimiento';
  $('#llamararm h2 span').textContent=llamar.length||'';
  $('#lllamar').replaceChildren(...llamar.length?llamar.slice(0,6).map(p=>tarjetaArm(p,true)):[vacio('No hay nadie esperando. Todo está al día.')]);
  $('#masllamar').textContent=llamar.length>6?`Hay ${llamar.length-6} más en las etapas de abajo.`:'';
  $('#filtroetapas').replaceChildren(...Object.entries(ETAPA).map(([k,t])=>{const b=boton(`${t} ${l.filter(p=>p.e===k).length}`,()=>{verEtapa=k;pintarArm();$('#filtroetapas [aria-pressed=true]').focus()});b.setAttribute('aria-pressed',k===verEtapa);return b}));
  const q=plano($('#buscararm').value.trim());
  $('#embudo').replaceChildren(...Object.entries(ETAPA).map(([k,t])=>{
    const x=l.filter(p=>p.e===k&&(!q||plano(`${p.nombre} ${p.que} ${p.tel}`).includes(q))).sort(abierta1({e:k})?porInteres:(a,b)=>Date.parse(b.en)-Date.parse(a.en)),v=plata?valor(x):0;
    return el('div',{'data-etapa':k,className:k===verEtapa?'viendo':''},el('h3',{},t,el('span',{textContent:x.length})),...v?[el('small',{textContent:pesos(v)})]:[],el('div',{className:'lista'},...x.length?x.slice(0,20).map(p=>tarjetaArm(p)):[vacio(q?'Nadie con esos datos.':'Nadie por ahora.')]),...x.length>20?[el('p',{className:'nota',textContent:`Hay ${x.length-20} más. Búsquelos por nombre.`})]:[]);
  }));
}
SACA.arm=()=>({titulo:'Oportunidades de venta',cols:[['Cliente',115],['Teléfono',75],['Etapa',72],['Interés',45],['Qué quiere',110],['Próximo paso',98]],filas:losProspectos().sort((a,b)=>Object.keys(ETAPA).indexOf(a.e)-Object.keys(ETAPA).indexOf(b.e)||porInteres(a,b)).map(p=>[p.nombre,p.tel,ETAPA[p.e],abierta1(p)?p.interes:'',[p.que,p.valor&&tiene('dinero')?pesos(p.valor):''].filter(Boolean).join(' · '),abierta1(p)?`${p.paso} (${fechaDia(p.para)})`:''])});
$('#excelarm').addEventListener('click',()=>crearArchivo(async()=>sacarExcel(SACA.arm()),$('#fallo')));
$('#pausararm').addEventListener('click',()=>{const f=apagadaAuto('arm');intentar(()=>f?guardarFicha(f,{estado:'cerrada'}):guardarFicha(null,{tipo:'regla',titulo:'arm',datos:{activa:false}}),f?'El seguimiento quedó prendido.':'El seguimiento quedó en pausa.')});
$('#nuevaarm').addEventListener('click',()=>{pedirFicha('oportunidad')});
MODULOS.push([pintarArm,[]]);$('#buscararm').addEventListener('input',pintarArm);
// Las tres preguntas de todos los días, también habladas: a quién llamar, quién pidió cotización y a quién hacerle seguimiento
function armHablado(q){
  if(rol==='tecnico'||!menuDe().includes('arm'))return null;
  const ver=boton('Ver todos',()=>{cerrarA();irA1('arm')()});
  if(/\b(quien|quienes|clientes?)\b.*\b(llamo|llamar|escribo|escribir|seguimiento)\b|oportunidades/.test(q)&&!/^recuerd/.test(q)){const l=porLlamar();return [l.length?`Hoy hay que hablarle a ${l.length===1?'un cliente':l.length+' clientes'}. ${l.slice(0,3).map(p=>`${p.nombre}: ${p.paso.toLowerCase()}`).join('. ')}.`:'No hay nadie esperando. Todo está al día.',...l.slice(0,3).map(p=>tarjetaArm(p,true)),ver]}
  if(tiene('dinero')&&/\bquien(es)?\b.*\bcotiza/.test(q)){const l=losProspectos().filter(p=>p.e==='propuesta').sort(porInteres);return [l.length?`${l.length===1?'Un cliente tiene':l.length+' clientes tienen'} una cotización por decidir, por ${pesos(total(l,p=>p.valor||0))}.`:'No hay cotizaciones por decidir.',...l.slice(0,3).map(p=>tarjetaArm(p,true)),ver]}
  return null;
}
