// La campana: todo lo que pasó o espera respuesta, en una sola ventana. Sale de los datos ya cargados
const CM=$('#campana'),CV=$('#ventanavisos'),CLASEAVISO={todos:'Todos',accion:'Por atender',auto:'Automático'};
let claseAviso='todos',leidosDe='',leidos=new Set(),vistosAviso=null,avisosHoy=[],relojCampana=null;
// En el aparato solo queda un número por aviso leído, nunca el nombre del cliente
const numeroDe=t=>{let n=5381;for(let i=0;i<t.length;i++)n=(n*33^t.charCodeAt(i))>>>0;return n.toString(36)};
const irA1=v=>()=>{ver(v);scrollTo(0,0)};
function juntarAvisos(){
  const l=[],h=HOY(),semana=suma(h,-7),puede=menuDe(),de=(clase,icono,k,en,t,d,...b)=>l.push({clase,icono,k:numeroDe(k),en,t,d,b}),nuevo=t=>t&&enBogota(t)>=semana;
  if(tiene('visitas'))for(const v of visitas)if(rol==='tecnico'){if(v.estado==='confirmada'&&(v.fecha===h||proximoDia(h).includes(v.fecha)))de('novedad','agenda','mia'+v.id+v.fecha,v.fecha,`Visita ${v.fecha===h?'hoy':v.fecha===suma(h,1)?'mañana':'el lunes'}: ${v.nombre}`,`${HORAS[v.hora]} · ${v.lugar||v.equipo}`,boton('Ver la visita',()=>ficha(v.id)))}else if(v.estado==='solicitada'&&v.fecha>=h)de('accion','agenda','vis'+v.id,v.creada_en,`Visita por confirmar: ${v.nombre}`,`${largo(v.fecha)}, ${HORAS[v.hora]} · ${v.equipo}`,boton('Ver la visita',()=>ficha(v.id)));
  if(tiene('equipos'))for(const o of ordenes)if(enTaller(o)&&(rol!=='tecnico'||o.tecnico_id===miId)){
    const abre=()=>boton('Abrir '+ot(o),()=>fichaOrden(o.id));
    if(o.prioridad==='emergencia')de('accion','taller','eme'+o.id,o.creada_en,`Emergencia: ${o.equipo}`,`${ot(o)} · ${o.nombre}`,abre());
    else if(atrasada(o))de('accion','taller','atr'+o.id+o.prometida,o.prometida,`Entrega atrasada: ${o.equipo}`,`${o.nombre} · se prometió para el ${fechaDia(o.prometida)}`,abre());
    else if(o.creada_por!==miId&&nuevo(o.creada_en))de('novedad','recepcion','ent'+o.id,o.creada_en,`${rol==='tecnico'?'Equipo a su cargo':'Entró un equipo'}: ${o.equipo}`,`${ot(o)} · ${o.nombre}`,abre());
  }
  if(rol!=='tecnico'){
    if(puede.includes('buzon'))for(const q of pqr)if(q.estado==='nueva')de('accion','buzon','pqr'+q.id,q.creada_en,`${CLASEPQR[q.clase]}: ${q.nombre}`,q.mensaje,boton('Responder',()=>responderPqr(q)));
    for(const x of porVencer())if(x.f<=suma(h,3))de('accion','porvencer','ven'+x.t+x.f,x.f,x.t,[x.d,cuando(x.f)].filter(Boolean).join(' · '),...x.b.slice(0,2));
    if(tiene('dinero')){
      for(const c of cotizas)if(['aceptada','rechazada'].includes(c.estado)&&nuevo(c.respondida_en)){const o=ordenes.find(x=>x.id===c.orden_id);if(o)de('novedad','cartera','cot'+c.id+c.estado,c.respondida_en,`Cotización ${c.estado}: ${o.nombre}`,`${cz(c)} · ${pesos(c.total)}`,boton('Abrir '+ot(o),()=>fichaOrden(o.id)))}
      for(const p of pagos)if(!p.anulado_en&&p.creado_por!==miId&&nuevo(p.creado_en)){const o=ordenes.find(x=>x.id===p.orden_id);de('novedad','cartera','pag'+p.id,p.creado_en,`Entró un pago de ${pesos(p.valor)}`,[MEDIOS[p.medio],o&&`${ot(o)} · ${o.nombre}`].filter(Boolean).join(' · '),...o?[boton('Abrir '+ot(o),()=>fichaOrden(o.id))]:[])}
    }
    if(tiene('pedidos'))for(const p of pedidos)if(p.estado==='pendiente'&&p.creado_por!==miId&&nuevo(p.creado_en))de('novedad','pedidos','ped'+p.id,p.creado_en,`Pedido nuevo: ${p.cliente}`,`${pd(p)} · ${pesos(p.total)} · para el ${fechaDia(p.fecha)}`,boton('Ver pedidos',irA1('pedidos')));
    if(puede.includes('opiniones'))for(const c of calificaciones)if(nuevo(c.creado_en)){const o=ordenes.find(x=>x.id===c.orden_id);de(c.estrellas<4?'accion':'novedad','opiniones','cal'+c.id,c.creado_en,`${o?.nombre||'Un cliente'} calificó con ${c.estrellas} de 5`,c.comentario||'Sin comentario',boton('Ver opiniones',irA1('opiniones')))}
    if(puede.includes('arm'))for(const p of porLlamar().filter(p=>p.e!=='nuevo'&&p.interes!=='Bajo').slice(0,5))de('accion','arm','arm'+p.clave+p.para,h,`Toca hablarle a ${p.nombre}`,`${p.paso} · ${p.que||''}`,boton('Ver',irA1('arm')));
    if(puede.includes('automatico')){
      const m=mensajesListos().length;if(m)de('auto','automatico','msj'+h,h,`${m===1?'Un mensaje listo':m+' mensajes listos'} para clientes`,'Ya están escritos. Usted solo toca «Enviar».',boton('Ver mensajes',irA1('automatico')));
      for(const f of fichas)if(f.tipo==='bitacora'&&f.fecha>=semana)de('auto','automatico','bit'+f.id,f.creado_en,'Tareas hechas solas',[f.datos.gastos&&`Gastos anotados: ${f.datos.gastos}`,f.datos.compras&&`Productos pedidos: ${f.datos.compras}`,f.datos.extranos&&`Clientes a los que les dijo «lo extrañamos»: ${f.datos.extranos}`,...hizoArm(f.datos)].filter(Boolean).join(' · '),boton('Ver qué hizo',irA1('automatico')));
    }
    if(tiene('inventario')){const n=pedido().length;if(n)de('auto','inventario','inv'+h,h,`${n===1?'Un producto está':n+' productos están'} por acabarse`,pedido().slice(0,3).map(p=>p.nombre).join(', ')+(n>3?' y más':''),boton('Ver cuáles',()=>{$('#estadoinv').value='pedir';irA1('inventario')();pintarInventario()}))}
  }
  // Lo que todavía no llega se cuenta como de hoy; lo que tiene hora va antes de lo que solo tiene día
  const orden=x=>{const d=dias10(x.en);return (x.icono==='taller'&&x.t.startsWith('Emergencia:')?'9':'')+(d>=h?h+(x.en.length>10&&d===h?x.en:''):x.en)};
  return l.sort((a,b)=>orden(a)<orden(b)?1:-1);
}
function cargarLeidos(){
  if(leidosDe===miId)return;leidosDe=miId;vistosAviso=null;
  try{leidos=new Set(JSON.parse(localStorage.getItem('th-leidos:'+miId))||[])}catch{leidos=new Set()}
}
function guardarLeidos(){
  if(!miId||viendoComo||practica)return;
  const hay=new Set(avisosHoy.map(a=>a.k));try{localStorage.setItem('th-leidos:'+miId,JSON.stringify([...leidos].filter(k=>hay.has(k))))}catch{/* sin espacio, se marcan solo por ahora */}
}
function contarAvisos(){
  const n=avisosHoy.filter(a=>!leidos.has(a.k)).length,g=$('#cuantosavisos');
  g.hidden=!n;g.textContent=n>99?'99+':n;CM.setAttribute('aria-label',n?`Avisos: ${n} sin leer`:'Avisos');
  $('#sinleer').textContent=n>99?'99+':n;$('#sinleer').hidden=!n;$('#todoleido').disabled=!n;
}
function pintarCampana(){clearTimeout(relojCampana);relojCampana=setTimeout(()=>{
  if(!rol||!miId)return;
  cargarLeidos();avisosHoy=juntarAvisos();
  const antes=vistosAviso;vistosAviso=new Set(avisosHoy.map(a=>a.k));
  if(antes&&avisosHoy.some(a=>!antes.has(a.k)&&!leidos.has(a.k))&&!matchMedia('(prefers-reduced-motion:reduce)').matches)CM.querySelector('svg').animate([0,16,-13,9,-6,3,0].map(g=>({transform:`rotate(${g}deg)`})),{duration:900,easing:'ease-in-out'});
  contarAvisos();if(CV.matches(':popover-open')&&!CV.contains(document.activeElement))pintarVentana();
},120)}
function pintarVentana(){
  const h=HOY(),ayer=suma(h,-1),grupo=a=>{const d=dias10(a.en);return a.icono==='taller'&&a.t.startsWith('Emergencia:')?'Urgente':d>=h?'Hoy':d===ayer?'Ayer':'Antes'},caja=[];let va='';
  // Se muestran los más recientes de cada clase; el resto sigue en su sección
  const cuantos={},l=avisosHoy.filter(a=>(cuantos[a.clase]=(cuantos[a.clase]||0)+1)<=25);
  l.forEach((a,i)=>{
    const g=grupo(a);if(g!==va){va=g;caja.push(el('div',{className:'av-grupo'},el('div',{},el('h3',{textContent:g}))))}
    const nuevo=!leidos.has(a.k),dib=document.querySelector(`nav [data-vista=${a.icono}] svg`)?.cloneNode(true),d=dias10(a.en);
    const f=el('div',{className:`av av-${a.clase}${nuevo?' nuevo':''}`},el('article',{},el('span',{className:'av-dibujo'},...dib?[dib]:[]),el('div',{className:'av-texto'},el('b',{textContent:a.t}),el('small',{textContent:a.d}),a.en.length>10?el('small',{className:'av-hora',textContent:d===h?hace(a.en):momento(a.en)}):'',...a.b.length?[el('div',{className:'par'},...a.b)]:[]),el('i',{role:'img','aria-label':nuevo?'Sin leer':'Leído'})));
    f.dataset.k=a.k;f.dataset.clase=a.clase;f.style.setProperty('--i',Math.min(i,9));caja.push(f);
  });
  const mas=avisosHoy.length-l.length;if(mas)caja.push(el('p',{className:'nota av-mas',textContent:`Hay ${mas} más. Los encuentra en sus secciones.`}));
  $('#lavisos').replaceChildren(...caja);
  for(const b of $('#clasesaviso').children)b.lastChild.textContent=avisosHoy.filter(a=>b.dataset.clase==='todos'||a.clase===b.dataset.clase).length;
  escogerClase(claseAviso);contarAvisos();
}
// Lo que no es de esa pestaña se encoge y lo demás sube a ocupar su puesto
function escogerClase(c){
  claseAviso=c;let grupo=null,n=0;
  for(const b of $('#clasesaviso').children)b.setAttribute('aria-pressed',b.dataset.clase===c);
  $('#clasesaviso').style.setProperty('--p',Object.keys(CLASEAVISO).indexOf(c));
  for(const f of $('#lavisos').children){
    if(f.matches('.av-mas')){f.hidden=c!=='todos';continue}
    if(f.className.startsWith('av-grupo')){f.classList.add('fuera');grupo=f;continue}
    const si=c==='todos'||f.dataset.clase===c;f.classList.toggle('fuera',!si);if(si){n++;grupo.classList.remove('fuera')}
  }
  $('#sinavisos').hidden=!!n;
}
function leerAviso(k){leidos.add(k);const f=CV.querySelector(`[data-k="${k}"]`);f?.classList.remove('nuevo');f?.querySelector('i').setAttribute('aria-label','Leído');guardarLeidos();contarAvisos()}
function quitarCampana(){clearTimeout(relojCampana);if(CV.matches(':popover-open'))CV.hidePopover();avisosHoy=[];leidos=new Set();leidosDe='';vistosAviso=null;claseAviso='todos';contarAvisos()}
$('#clasesaviso').append(...Object.entries(CLASEAVISO).map(([k,t])=>{const b=boton('',()=>escogerClase(k));b.dataset.clase=k;b.append(t+' ',el('span'));return b}));
CV.addEventListener('beforetoggle',e=>{if(e.newState==='open'){cargarLeidos();avisosHoy=juntarAvisos();claseAviso='todos';CV.classList.add('entra');pintarVentana()}});
CV.addEventListener('toggle',e=>{if(e.newState==='open'){$('#lavisos').scrollTop=0;setTimeout(()=>CV.classList.remove('entra'),900)}});
// Tocar el botón de un aviso lo deja leído y cierra la ventana antes de abrir lo suyo
$('#lavisos').addEventListener('click',e=>{const f=e.target.closest('.av');if(!f)return;leerAviso(f.dataset.k);if(e.target.closest('button,a'))CV.hidePopover()},true);
$('#todoleido').addEventListener('click',()=>{for(const a of avisosHoy)leidos.add(a.k);CV.querySelectorAll('.nuevo').forEach(f=>{f.classList.remove('nuevo');f.querySelector('i').setAttribute('aria-label','Leído')});guardarLeidos();contarAvisos();$('#cerraravisos').focus()});
$('#ajustaravisos').addEventListener('click',()=>{CV.hidePopover();misAvisos()});
$('#cerraravisos').addEventListener('click',()=>CV.hidePopover());
MODULOS.push([pintarCampana,[]]);
