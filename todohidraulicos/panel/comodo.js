// Comodidad: deshacer, guardar mientras escribe, gestos, atajos, favoritos, avisos a su gusto, cambios a varias órdenes, ver como otro cargo y estado del sistema
const APARATO=(()=>{try{return JSON.parse(leeLocal('th-gusto'))||{}}catch{return {}}})();
const guardarGusto=d=>{Object.assign(APARATO,d);guardaLocal('th-gusto',JSON.stringify(APARATO))};
const vibrar=n=>{if(!APARATO.quieto&&navigator.userActivation?.hasBeenActive!==false)navigator.vibrate?.(n)};

// ---------- Deshacer lo último: se guarda cómo estaba cada fila antes de cambiarla ----------
const SIN_DESHACER=['jornada','accidente','gastofijo','fallaapp','turno'],BANDEJA_FILAS={ordenes:()=>ordenes,visitas:()=>visitas,fichas:()=>fichas};
let ultimoCambio=null,deshaciendo=false,relojDeshacer=0;
const CD=el('div',{id:'deshacer',hidden:true},el('span',{textContent:'Cambio guardado'}),boton('Deshacer',()=>deshacer()));
document.body.append(CD);
function guardarPrevio(metodo,ruta,datos){
  if(metodo!=='PATCH'||deshaciendo||navigator.userActivation&&!navigator.userActivation.isActive)return null;
  const m=ruta.match(/^\/rest\/v1\/(ordenes|visitas|fichas)\?id=(?:eq\.([\w-]+)|in\.\(([\w,-]+)\))$/);if(!m)return null;
  const ids=(m[2]||m[3]).split(','),antes=BANDEJA_FILAS[m[1]]().filter(x=>ids.includes(x.id)&&!SIN_DESHACER.includes(x.tipo)).map(x=>({id:x.id,d:Object.fromEntries(Object.keys(datos).map(k=>[k,structuredClone(x[k]??null)]))})).filter(x=>JSON.stringify(x.d)!==JSON.stringify(datos));
  return antes.length?{tabla:m[1],antes}:null;
}
function alGuardar(metodo,ruta,previo){
  if(metodo==='GET'||!/^\/rest\/v1\/(?!rpc)/.test(ruta))return;
  if(!navigator.userActivation||navigator.userActivation.hasBeenActive)vibrar(25);
  if(!previo)return;
  ultimoCambio=previo;(document.querySelector('dialog[open]:last-of-type')||[...document.querySelectorAll('dialog[open]')].at(-1)||document.body).append(CD);
  CD.hidden=false;clearTimeout(relojDeshacer);relojDeshacer=setTimeout(quitarDeshacer,9000);
}
function quitarDeshacer(){clearTimeout(relojDeshacer);CD.hidden=true;document.body.append(CD);ultimoCambio=null}
for(const d of document.querySelectorAll('dialog'))d.addEventListener('close',()=>{if(d.contains(CD))document.body.append(CD)});
async function deshacer(){
  const u=ultimoCambio;if(!u||deshaciendo)return;
  quitarDeshacer();deshaciendo=true;
  try{
    for(const {id,d} of u.antes){
      const n=await cambiarFila(u.tabla,id,d),pone=l=>l.map(x=>x.id===id?n:x);
      if(u.tabla==='ordenes')ordenes=pone(ordenes);else if(u.tabla==='visitas')visitas=pone(visitas);else fichas=pone(fichas);
    }
    tostar('Listo: quedó como estaba antes.');
  }catch(x){tostar('No se pudo deshacer. '+mensaje(x))}
  deshaciendo=false;pintar();
  if(T.open&&ordenAbierta)fichaOrden(ordenAbierta,'Quedó como estaba antes.');if(F.open&&abierta)ficha(abierta,'Quedó como estaba antes.');
}

// ---------- Guardar mientras escribe: queda cifrado en este celular con la contraseña de la persona ----------
const formasLargas=[...document.querySelectorAll('form.alta')],claveForma=f=>f.id||f.closest('[id]').id,vezDe=new Map();
let escritos=[],guardaEscrito=0;
const llenoDe=f=>Object.fromEntries([...new FormData(f)].filter(([k,v])=>typeof v==='string'&&v.trim()&&k!=='autorizo'&&f.elements[k]?.type!=='password').map(([k,v])=>[k,v.slice(0,2000)]));
async function guardarEscritos(){if(boveda)try{await ponerEn('datos',{de:boveda.de+':escrito',...await sellarJson(boveda.llave,escritos)})}catch{/* sin espacio: no se guarda */}}
async function leerEscritos(){
  if(!boveda)return;
  try{const s=await leerDe('datos',boveda.de+':escrito');escritos=s?(await romperJson(boveda.llave,s)).filter(x=>Date.now()-x.en<7*DIA):[]}catch{escritos=[]}
  formasLargas.forEach(pintarEscrito);
}
for(const f of formasLargas){
  f.prepend(el('div',{className:'escrito',hidden:true}));vezDe.set(f,crypto.randomUUID());
  f.addEventListener('input',e=>{
    if(!e.isTrusted||e.target.type==='file')return;
    clearTimeout(guardaEscrito);guardaEscrito=setTimeout(()=>{
      const id=vezDe.get(f),campos=llenoDe(f),resto=escritos.filter(x=>x.id!==id),k=claveForma(f);
      escritos=[{id,k,en:Date.now(),campos},...resto.filter(x=>x.k!==k),...resto.filter(x=>x.k===k).slice(0,2)];if(['nombre','telefono','equipo','falla'].some(n=>campos[n]?.length>2))guardarEscritos();else escritos=resto;
    },900);
  });
  f.addEventListener('reset',()=>{clearTimeout(guardaEscrito);vezDe.set(f,crypto.randomUUID());setTimeout(()=>pintarEscrito(f))});
}
// Lo llama «crear» cuando el registro sí quedó guardado
function yaGuardado(f){clearTimeout(guardaEscrito);const id=vezDe.get(f);escritos=escritos.filter(x=>x.id!==id);guardarEscritos()}
function pintarEscrito(f){
  const c=f.querySelector('.escrito'),x=escritos.find(y=>y.k===claveForma(f)&&y.id!==vezDe.get(f));c.hidden=!x;if(!x){c.replaceChildren();return}
  c.replaceChildren(el('p',{},el('b',{textContent:'Quedó algo sin guardar'}),el('br'),[x.campos.nombre,x.campos.equipo].filter(Boolean).join(' · ')||'Sin nombre',' · '+momento(x.en)),el('div',{className:'par'},
    boton('Seguir con este',()=>{vezDe.set(f,x.id);for(const [k,v] of Object.entries(x.campos)){const e=f.elements[k];if(e&&'value' in e){e.value=v;if(k==='fecha')horasLibres(x.campos.hora)}}f.telefono?.dispatchEvent(new Event('input'));pintarEscrito(f);tostar('Datos puestos. Falta marcar la autorización del cliente.')},'fuerte'),
    boton('No lo necesito',()=>{escritos=escritos.filter(y=>y.id!==x.id);guardarEscritos();pintarEscrito(f)})));
}

// ---------- Buscar dentro de una orden ----------
const BO=$('#enorden');
function buscarEnOrden(){
  const q=plano(BO.value.trim()),valores=x=>plano(x.textContent+' '+[...x.querySelectorAll('input:not([type=checkbox]):not([type=file]),textarea,select')].map(i=>i.selectedOptions?i.selectedOptions[0]?.textContent:i.value).join(' '));let n=0;
  T.querySelectorAll('.noesta').forEach(x=>x.classList.remove('noesta'));
  if(q.length<2){$('#enordenn').textContent='';if(BO.dataset.uso){T.querySelectorAll('details').forEach(d=>{d.open=false});delete BO.dataset.uso}return}
  BO.dataset.uso='1';
  for(const x of T.querySelectorAll(':scope>dl>div,details .fichita,details dl>div'))if(valores(x).includes(q))n++;else x.classList.add('noesta');
  for(const d of T.querySelectorAll('details')){const si=valores(d).includes(q);d.open=si;d.classList.toggle('noesta',!si);if(si&&!d.querySelector('.fichita:not(.noesta),dl>div:not(.noesta)'))n++}
  $('#enordenn').textContent=n?`${n} ${n===1?'resultado':'resultados'}`:'No hay nada con esas palabras en esta orden.';
}
BO.addEventListener('input',buscarEnOrden);T.addEventListener('close',()=>{if(T.open)return;BO.value='';buscarEnOrden();if(document.body.classList.contains('allado'))alLado(false)});

// ---------- Dejar oprimida una tarjeta: opciones rápidas. Deslizarla: llamar o escribir ----------
const tarjetaDe=e=>{const t=e.target.closest?.('.tarjeta[data-orden],.tarjeta[data-cita]');if(!t)return null;const o=ordenes.find(x=>x.id===t.dataset.orden),v=visitas.find(x=>x.id===t.dataset.cita);return o||v?{t,o,v,x:o||v}:null};
function opcionesRapidas({o,v,x}){
  const cerrar=f=>()=>{X.close();f()},copiar=()=>navigator.clipboard.writeText(o?ot(o):v.codigo).then(()=>tostar('Número copiado.'),()=>tostar('No se pudo copiar.')),i=o?PASOS.indexOf(o.estado):-1,tec=rol==='tecnico';
  const pasa=e=>cerrar(()=>intentar(async()=>{const n=await cambiarFila('ordenes',o.id,{estado:e});ordenes=ordenes.map(y=>y.id===n.id?n:y)},`${ot(o)} pasó a: ${TALLER[e]}.`));
  detalle(o?`${ot(o)} · ${o.nombre}`:v.nombre,[],[boton('Abrir',cerrar(()=>o?fichaOrden(o.id):ficha(v.id)),'fuerte'),ir('Llamar','tel:+'+celular(x.telefono)),ir('Escribir por WhatsApp',o?avisarOrden(o):avisar(v)),
    ...o&&i>=0&&i<3?[boton('Pasar a: '+TALLER[PASOS[i+1]],pasa(PASOS[i+1]))]:[],...o&&!tec&&enTaller(o)?[boton(o.datos?.fijada?'Quitar de primera':'Fijar de primera',cerrar(()=>ponerDatos(o,{fijada:o.datos?.fijada?null:true}))),boton('Escoger varias',cerrar(()=>escogerVarias(true,o.id)))]:[],
    boton('Copiar número',copiar)],el('p',{className:'nota',textContent:o?o.equipo:v.equipo}));
}
let toqueT=null,noClic=-1e4;
// Al soltar el dedo el celular manda un clic: se ignora para que la tarjeta no se abra sola
for(const e of ['pointerup','pointercancel'])addEventListener(e,()=>{if(noClic===Infinity)noClic=performance.now()},true);
function soltarTarjeta(){if(!toqueT)return;clearTimeout(toqueT.reloj);toqueT.d.t.classList.remove('desliza','aderecha','lista');toqueT.d.t.style.removeProperty('--dx');toqueT=null}
document.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'||e.button||eligiendo)return;const d=tarjetaDe(e);if(!d||d.t.closest('#semanario'))return;
  soltarTarjeta();toqueT={d,x:e.clientX,y:e.clientY,dx:0,id:e.pointerId,quieta:!!d.t.closest('#kanban')};toqueT.reloj=setTimeout(()=>{const y=toqueT?.d;soltarTarjeta();if(y){noClic=Infinity;vibrar(15);opcionesRapidas(y)}},550);
});
document.addEventListener('pointermove',e=>{
  const q=toqueT;if(!q||e.pointerId!==q.id)return;const dx=e.clientX-q.x,dy=e.clientY-q.y;
  if(Math.hypot(dx,dy)>10)clearTimeout(q.reloj);
  if(q.quieta||!q.va&&(Math.abs(dy)>12||Math.abs(dx)<14)){if(Math.abs(dy)>12&&!q.va)soltarTarjeta();return}
  q.va=true;q.dx=Math.max(-130,Math.min(130,dx));const t=q.d.t;t.classList.add('desliza');t.classList.toggle('aderecha',dx>0);t.classList.toggle('lista',Math.abs(q.dx)>=95);t.style.setProperty('--dx',q.dx+'px');
});
document.addEventListener('pointerup',e=>{
  const q=toqueT;if(!q||e.pointerId!==q.id)return;soltarTarjeta();if(!q.va)return;noClic=performance.now();
  if(Math.abs(q.dx)>=95)ir('',q.dx>0?'tel:+'+celular(q.d.x.telefono):q.d.o?avisarOrden(q.d.o):avisar(q.d.v)).click();
});
document.addEventListener('pointercancel',soltarTarjeta);
document.addEventListener('contextmenu',e=>{const d=tarjetaDe(e);if(!d||d.t.closest('#semanario'))return;e.preventDefault();if(e.pointerType==='mouse'&&!eligiendo)opcionesRapidas(d)});
document.addEventListener('click',e=>{
  if(e.target.closest?.('.tarjeta')&&performance.now()-noClic<600){e.preventDefault();e.stopPropagation();return}
  if(!eligiendo)return;const t=e.target.closest?.('#ordenes .tarjeta[data-orden]');if(!t)return;
  e.preventDefault();e.stopPropagation();const id=t.dataset.orden;elegidas[elegidas.has(id)?'delete':'add'](id);pintarElegidas();
},true);

// ---------- Cambiar varias órdenes a la vez ----------
let eligiendo=false;const elegidas=new Set();
function escogerVarias(si,id){eligiendo=si;elegidas.clear();if(id){elegidas.add(id);ver('taller')}pintarElegidas()}
function pintarElegidas(){
  const l=ordenes.filter(o=>elegidas.has(o.id));document.body.classList.toggle('eligiendo',eligiendo);$('#varias').hidden=!eligiendo;$('#escogervarias').hidden=rol==='tecnico'||eligiendo;$('#archivarviejo').hidden=rol==='tecnico'||eligiendo;
  document.querySelectorAll('#ordenes .tarjeta[data-orden]').forEach(t=>{if(eligiendo)t.setAttribute('aria-pressed',elegidas.has(t.dataset.orden));else t.removeAttribute('aria-pressed')});
  if(!eligiendo)return;
  const n=l.length,cambia=(titulo,campo,nota)=>formulario(titulo,[campo],d=>cambiarVarias(l,d),{boton:`Cambiar ${n}`,nota}),b=(t,f)=>{const x=boton(t,f);x.disabled=!n;return x};
  $('#varias').replaceChildren(el('b',{role:'status',textContent:n?`${n} ${n===1?'orden escogida':'órdenes escogidas'}`:'Toque las órdenes que quiere cambiar'}),el('div',{className:'par ajusta'},
    b('Etapa',()=>l.some(o=>!enTaller(o))?tostar('Hay órdenes entregadas o anuladas. Quítelas para cambiar la etapa.'):cambia('Cambiar la etapa',['estado','Nueva etapa','lista',{de:Object.fromEntries(PASOS.slice(0,4).map(p=>[p,TALLER[p]])),valor:l[0].estado}],'A los clientes que activaron los avisos les llega uno.')),
    b('Técnico',()=>cambia('Cambiar el técnico',['tecnico_id','Técnico responsable','lista',{de:gente(),vacio:'Sin asignar',valor:''}])),b('Prioridad',()=>cambia('Cambiar la prioridad',['prioridad','Prioridad','lista',{de:PRIORIDAD,valor:'normal'}])),
    b(l.some(o=>o.archivada)?'Sacar del archivo':'Archivar',()=>{const saca=l.some(o=>o.archivada);if(!saca&&l.some(enTaller))return tostar('Solo se archivan órdenes entregadas o anuladas.');intentar(()=>cambiarVarias(l,{archivada:!saca}),saca?'Volvieron a la lista.':'Archivadas. No se borró nada.')}),
    boton('Terminar',()=>escogerVarias(false))));
}
async function cambiarVarias(l,d){
  const van=l.filter(o=>Object.entries(d).some(([k,v])=>o[k]!==v));if(!van.length)throw noVale('Ya estaban así.');if(van.length>100)throw noVale('Escoja máximo 100 a la vez.');
  const r=await api('PATCH',`/rest/v1/ordenes?id=in.(${van.map(o=>o.id).join(',')})`,d);if(!r.length)throw Object.assign(new Error('sin_permiso'),{estado:403});
  const m=new Map(r.map(o=>[o.id,o]));ordenes=ordenes.map(o=>m.get(o.id)||o);elegidas.clear();tostar(`${r.length} ${r.length===1?'orden cambiada':'órdenes cambiadas'}.`);
}
$('#escogervarias').addEventListener('click',()=>escogerVarias(true));
$('#archivarviejo').addEventListener('click',()=>{
  const viejas=m=>ordenes.filter(o=>!enTaller(o)&&!o.archivada&&(o.entregada_en||o.creada_en)<masMeses(HOY(),-m));
  formulario('Archivar lo antiguo',[['meses','Órdenes cerradas hace más de','lista',{de:Object.fromEntries([3,6,12,24].map(m=>[m,`${m} meses (${viejas(m).length})`])),valor:12}]],async d=>{
    const l=viejas(+d.meses).filter(o=>!(o.valor>0&&o.estado!=='anulado'&&o.valor>abonado(o.id)));if(!l.length)throw noVale('No hay órdenes tan antiguas sin saldo pendiente.');
    let n=0;for(let i=0;i<l.length;i+=100){const s=l.slice(i,i+100),r=await api('PATCH',`/rest/v1/ordenes?id=in.(${s.map(o=>o.id).join(',')})`,{archivada:true}),m=new Map(r.map(o=>[o.id,o]));n+=r.length;ordenes=ordenes.map(o=>m.get(o.id)||o)}
    tostar(`${n} archivadas. Véalas en Estado: «Archivadas».`);
  },{boton:'Archivar',nota:'No se borra nada: salen de la lista y se ven escogiendo «Archivadas». Las que tienen saldo por cobrar no se archivan.'});
});

// ---------- Orden e inventario al lado, en pantallas anchas ----------
const cabeLado=matchMedia('(min-width:1100px)');
function alLado(si){
  const id=ordenAbierta;document.body.classList.toggle('allado',si);
  if(si){T.close();document.body.classList.add('allado');ver('inventario');scrollTo(0,0);fichaOrden(id)}
}
$('#allado').addEventListener('click',()=>document.body.classList.contains('allado')?T.close():alLado(true));
cabeLado.addEventListener('change',()=>{if(!cabeLado.matches&&document.body.classList.contains('allado'))T.close()});

// ---------- Atajos de teclado ----------
const ATAJOS=[['R','Recibir un equipo','recepcion'],['V','Vender','venta'],['T','Taller','taller'],['A','Agenda','agenda'],['I','Inventario','inventario'],['C','Clientes','clientes'],['P','Pendientes','porvencer']];
const buscadorDe=()=>document.querySelector(`#${vista} input[type=search]`);
function verAtajos(){detalle('Atajos de teclado',[...ATAJOS.filter(a=>menuDe().includes(a[2])).map(([k,t])=>['Alt + '+k,t]),['Alt + B','Buscar en esta pantalla'],['Ctrl + Z','Deshacer lo último'],['Esc','Cerrar una ventana'],['?','Ver esta lista']],[])}
addEventListener('keydown',e=>{
  if(!rol||$('#panel').hidden)return;const escribe1=e.target.closest?.('input,textarea,select');
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&!escribe1&&ultimoCambio){e.preventDefault();deshacer();return}
  if(document.querySelector('dialog:modal'))return;
  if(e.key==='?'&&!escribe1){e.preventDefault();verAtajos();return}
  if(!e.altKey||e.ctrlKey||e.metaKey)return;
  const k=e.code.replace('Key',''),a=ATAJOS.find(x=>x[0]===k);
  if(k==='B'){const b=buscadorDe();e.preventDefault();b?.focus();b?.select()}
  else if(a&&menuDe().includes(a[2])){e.preventDefault();ver(a[2]);scrollTo(0,0)}
});
// Accesos directos del icono: /panel?ir=recepcion
let destinoIcono=new URLSearchParams(location.search).get('ir');
function abrirDestino(){if(!destinoIcono||!rol)return;const v=destinoIcono;destinoIcono=null;history.replaceState(null,'',location.pathname+location.hash);if(v==='compartido'){abrirCompartido();return}if(menuDe().includes(v)&&!['asistente','hacerinforme'].includes(v)){vista=v;ver(v)}}

// ---------- Favoritos y su propio inicio ----------
const nombreVista=v=>document.querySelector(`nav details [data-vista="${v}"]`)?.textContent.trim(),vistasMias=()=>menuDe().filter(v=>nombreVista(v));
const FAV=el('div',{className:'favoritos',hidden:true});MN.querySelector('details').before(FAV);
function pintarFavoritos(){
  const l=(APARATO.favoritos||[]).filter(v=>menuDe().includes(v)&&nombreVista(v));FAV.hidden=!l.length;
  FAV.replaceChildren(...l.length?[el('p',{textContent:'Favoritos'}),...l.map(v=>{const b=document.querySelector(`nav details [data-vista="${v}"]`).cloneNode(true);b.removeAttribute('id');b.onclick=()=>{ver(v);if(MN.matches(':popover-open'))MN.hidePopover();scrollTo(0,0)};if(v===vista)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');return b})]:[]);
}
const TARJETAS={atender:'Por atender',cifrasinicio:'Cifras del periodo',recientesp:'Pedidos recientes',recientes:'Equipos recientes',pendientes:'Visitas por confirmar',dehoy:'Visitas de hoy'};
const cajaInicio=k=>['atender','cifrasinicio'].includes(k)?$('#'+k):$('#'+k).closest('.caja');
function pintarMiInicio(){for(const k in TARJETAS)cajaInicio(k).classList.toggle('escondida',(APARATO.oculta||[]).includes(k))}
const escogerDe=(titulo,l,marcadas,guardar,x)=>formulario(titulo,Object.entries(l).map(([k,t])=>[k,t,'si',{valor:marcadas.includes(k)}]),async d=>guardar(Object.keys(d).filter(k=>d[k])),x);

// ---------- Color de los botones ----------
const TINTE={'':'Amarillo TODOHIDRAULICOS',azul:'Azul',verde:'Verde',naranja:'Naranja',celeste:'Celeste'};
function pintarTinte(){for(const k in TINTE)if(k)document.documentElement.classList.toggle('tinte-'+k,APARATO.tinte===k)}
pintarTinte();pintarMiInicio();

// ---------- Avisos a su gusto ----------
const AVISA={visita:['Visitas nuevas por confirmar','todas'],pendientes:['Pendientes del día','porvencer'],informe:['Informe del mes','analisis'],actualizacion:['Versión nueva del panel','ajustes']};
async function misAvisos(){
  const s=await verPush();if(!s){detalle('Qué avisos recibir',[],[boton('Activar avisos',()=>{X.close();$('#avisos').click()},'fuerte')],el('p',{textContent:'Este celular no tiene los avisos activados.'}));return}
  let f;try{[f]=await api('GET','/rest/v1/suscripciones?select=*&destino=eq.'+encodeURIComponent(s.endpoint))}catch(x){tostar(mensaje(x));return}
  if(!f){tostar('Quite los avisos y actívelos de nuevo en este celular.');return}
  const callado=f.callado_hasta&&new Date(f.callado_hasta)>new Date(),ma=new Date(suma(HOY(),1)+'T07:00:00-05:00'),lu=new Date(suma(HOY(),(8-(new Date(HOY()).getUTCDay()||7))||7)+'T07:00:00-05:00');
  formulario('Qué avisos recibir',[...Object.entries(AVISA).filter(([k])=>k!=='informe'||jefe()).map(([k,[t]])=>[k,t,'si',{valor:!f.no_quiere.includes(k)}]),['noche','También de noche (9 p. m. a 6 a. m.)','si',{valor:f.de_noche}],
    ['calla','Silenciar todo','lista',{de:{'':callado?'Dejarlo como está':'No silenciar',...callado&&{ya:'Volver a recibirlos'},1:'Por 1 hora',4:'Por 4 horas',manana:'Hasta mañana a las 7',lunes:'Hasta el lunes a las 7'},valor:''}]],async d=>{
    const no=Object.keys(AVISA).filter(k=>k in d&&!d[k]),h={ya:null,1:new Date(Date.now()+36e5),4:new Date(Date.now()+4*36e5),manana:ma,lunes:lu}[d.calla];
    const n=await api('PATCH','/rest/v1/suscripciones?id=eq.'+f.id,{no_quiere:no,de_noche:d.noche,...h!==undefined&&{callado_hasta:h}});if(!n.length)throw Object.assign(new Error('sin_permiso'),{estado:403});tostar('Avisos guardados en este celular.');
  },{todos:true,nota:callado?`Está en silencio hasta ${momento(f.callado_hasta)}.`:'Solo cambia los avisos de este celular.'});
}
async function avisosViejos(){
  try{const l=await api('GET','/rest/v1/avisos_enviados?select=*&order=id.desc&limit=60');
    detalle('Avisos anteriores',[],[],el('div',{className:'lista'},...l.length?l.map(a=>fichita(AVISA[a.clase][0],'',momento(a.en),...menuDe().includes(AVISA[a.clase][1])?[boton('Ver',()=>{X.close();ver(AVISA[a.clase][1]);scrollTo(0,0)})]:[])):[vacio('Todavía no hay avisos.')]));
  }catch(x){tostar(mensaje(x))}
}

// ---------- Pasar los pendientes de una persona a otra ----------
function pasarPendientes(){
  const g=gente(),suyos=id=>({ordenes:ordenes.filter(o=>enTaller(o)&&o.tecnico_id===id),visitas:visitas.filter(v=>viva(v)&&v.fecha>=HOY()&&v.responsable_id===id),fichas:fichas.filter(f=>['tarea','subtrabajo','torno'].includes(f.tipo)&&f.estado==='activa'&&f.persona_id===id)}),n=id=>{const s=suyos(id);return s.ordenes.length+s.visitas.length+s.fichas.length};
  const con=Object.fromEntries(Object.entries(g).filter(([id])=>n(id)).map(([id,t])=>[id,`${t} (${n(id)})`]));
  if(!Object.keys(con).length){tostar('Nadie tiene pendientes asignados.');return}
  formulario('Pasar pendientes',[['de','De quién','lista',{de:con}],['a','A quién','lista',{de:g}],['ordenes','Equipos del taller','si',{valor:true}],['visitas','Visitas que faltan','si',{valor:true}],['fichas','Tareas','si',{valor:true}]],async d=>{
    if(d.de===d.a)throw noVale('Escoja dos personas distintas.');const s=suyos(d.de);let k=0;
    for(const [t,c] of [['ordenes','tecnico_id'],['visitas','responsable_id'],['fichas','persona_id']]){if(!d[t])continue;for(let i=0;i<s[t].length;i+=100){const r=await api('PATCH',`/rest/v1/${t}?id=in.(${s[t].slice(i,i+100).map(x=>x.id).join(',')})`,{[c]:d.a});k+=r.length}}
    if(!k)throw noVale('No había nada para pasar.');quitarDeshacer();await cargar();tostar(`${k} ${k===1?'pendiente pasó':'pendientes pasaron'} a ${g[d.a]}.`);
  },{boton:'Pasar',nota:'Para vacaciones o incapacidades. Lo que ya se terminó no cambia. Para devolverlos, haga lo mismo al revés.'});
}

// ---------- Ver como otro cargo: solo para mirar, no deja guardar ----------
let viendoComo=null;
function verComo(){
  formulario('Ver como otra persona',[['quien','Empleado','lista',{de:Object.fromEntries(equipo.filter(e=>e.id&&e.activo&&e.id!==miId).map(e=>[e.id,`${e.nombre||e.correo} · ${CARGOS[e.rol]||e.rol}`]))}]],async d=>{
    const e=equipo.find(x=>x.id===d.quien);if(!e)throw noVale('Todavía no hay más empleados.');
    viendoComo={cargo,rol,permisos,miId,miNombre,datos:[visitas,ordenes,pagos,cotizas,fichas,vista]};cargo=e.rol;rol=e.nivel||nivelDe(e.rol);permisos=e.permisos||null;miId=e.id;miNombre=e.nombre||'';
    if(rol==='tecnico'){ordenes=ordenes.filter(o=>o.tecnico_id===e.id);visitas=visitas.filter(v=>v.responsable_id===e.id);pagos=[];cotizas=[]}
    fichas=fichas.filter(f=>puedeVerla(f));$('#cinta').replaceChildren(el('span',{textContent:`Está viendo como ${e.nombre||e.correo} (${CARGOS[cargo]}). Aquí no se guarda nada.`}),boton('Volver a mi perfil',dejarDeVer,'fuerte'));vestirCargo();
  },{boton:'Ver',nota:'Muestra el menú y las listas que ve esa persona. Es solo para revisar: no se puede guardar nada.'});
}
const puedeVerla=f=>{const q=REGLA[f.tipo]?.quien;return rol==='administrador'?q!=='P'||f.persona_id===miId:q==='J'||q==='S'?false:q==='P'||q==='M'||q==='E'?f.persona_id===miId:rol==='recepcion'||q==='T'||q==='L'||['herramienta','compatible','plantilla','plano','kit','charla'].includes(f.tipo)||f.persona_id===miId};
function vestirCargo(){
  $('#cinta').hidden=!viendoComo;document.body.dataset.sin=Object.keys(PERMITE).filter(m=>!tiene(m)).join(' ');document.body.dataset.rol=rol;$('#rol').textContent=CARGOS[cargo];armarMenu();
  const l=menuDe();pintarNombre();pintar();ver(l.includes(vista)?vista:l.find(v=>!['asistente','hacerinforme'].includes(v)));scrollTo(0,0);
}
function dejarDeVer(){const y=viendoComo;if(!y)return;viendoComo=null;({cargo,rol,permisos,miId,miNombre}=y);[visitas,ordenes,pagos,cotizas,fichas,vista]=y.datos;vestirCargo();cargar().catch(()=>{})}

// ---------- Estado del sistema y espacio usado ----------
const pesoDe=b=>b<1048576?Math.ceil(b/1024)+' KB':b<1073741824?numero(Math.round(b/104857.6)/10)+' MB':numero(Math.round(b/1073741.824)/1000)+' GB';
async function estadoSistema(){
  const caja=el('div',{className:'lista'},vacio('Revisando…'));detalle('Estado del sistema',[],[boton('Revisar otra vez',estadoSistema)],caja);
  const mide=async(t,f)=>{const i=performance.now();try{const d=await f();return fichita(t,'Funciona',[d||`Respondió en ${numero(Math.round((performance.now()-i)/100)/10)} segundos`])}catch(x){const y=fichita(t,'Con falla',[x.texto||(x.estado?'Contestó con un error.':'No contestó.')]);y.classList.add('malo');return y}};
  const l=await Promise.all([mide('Internet y página',async()=>{const v=(await(await fetch('/todohidraulicos/panel/version.json',{cache:'no-store',signal:AbortSignal.timeout(8000)})).json()).version;return v===MIA?`Tiene la última versión: ${MIA}`:`Hay una versión nueva: ${v}. Se actualiza sola.`}),mide('Base de datos',()=>api('POST','/rest/v1/rpc/mi_nombre',{}).then(()=>'')),
    mide('Fotos y videos',()=>api('GET','/storage/v1/object/authenticated/equipos/00000000-0000-0000-0000-000000000000/1.jpg').catch(x=>{if(!(x.estado>=400&&x.estado<500))throw x})),mide('Avisos al celular',()=>api('GET','/functions/v1/avisos').then(()=>conPush?'Activados en este celular':'Funcionan, pero no están activados en este celular')),
    mide('Trabajo sin internet',async()=>{if(!boveda)throw noVale('Salga y entre de nuevo para prepararlo.');return porSubir.length?`Hay ${porSubir.length} registros por subir`:'Listo. No hay nada por subir.'})]);
  if(jefe()&&!permisos)try{
    const s=await api('POST','/rest/v1/rpc/espacio_usado',{}),a=Object.values(s.archivos),b=a.reduce((n,x)=>n+x.bytes,0),TB={equipos:'Fotos de equipos',videos:'Videos',trabajos:'Antes y después',productos:'Fotos de productos',fallas:'Capturas de fallas'};
    const barra=(t,n,max,d)=>{const m=el('meter',{min:0,max,high:max*.8,value:Math.min(n,max)});m.setAttribute('aria-label',t);const f=fichita(t,`${pesoDe(n)} de ${pesoDe(max)}`,d);f.append(m);return f};
    l.push(barra('Datos',s.base,524288000,'Órdenes, clientes, ventas y copias automáticas'),barra('Archivos',b,1073741824,Object.entries(s.archivos).map(([k,x])=>`${TB[k]||k}: ${x.n} (${pesoDe(x.bytes)})`)),el('p',{className:'nota',textContent:'Los límites son los del plan gratis de Supabase. Al pasar del 80 % conviene revisar.'}));
  }catch{/* sin este dato igual se muestra lo demás */}
  caja.replaceChildren(...l);
}

// ---------- Reportar una falla de la aplicación ----------
function reportarFalla(){
  const foto=el('input',{type:'file',accept:'image/*'});
  formulario('Reportar una falla',[['titulo','Qué pasó','texto',{req:true,guia:'No me deja guardar una venta'}],['detalle','Qué estaba haciendo','largo',{max:600}]],async d=>{
    let ruta=null;if(foto.files[0]){ruta=`${miId}/${crypto.randomUUID()}.jpg`;let j;try{j=await reducir(foto.files[0])}catch{throw noVale('No se pudo abrir esa imagen. Pruebe con otra.')}await api('POST','/storage/v1/object/fallas/'+ruta,j)}
    await guardarFicha(null,{tipo:'fallaapp',titulo:d.titulo.padEnd(2,'.'),persona_id:miId,datos:{detalle:d.detalle,foto:ruta,pantalla:nombreVista(vista)||vista,version:MIA,aparato:`${innerWidth}×${innerHeight} · ${/Android/.test(navigator.userAgent)?'Android':/iPhone|iPad/.test(navigator.userAgent)?'iPhone':'Computador'}`}});
    tostar('Reporte enviado a administración. Gracias.');
  },{boton:'Enviar reporte',nota:'Tome una captura de la pantalla y agréguela aquí. Si se ven datos de clientes, tápelos antes.'});
  $('#campos').append(el('label',{},'Captura de pantalla (opcional)',foto));
}
async function verCaptura(ruta){
  try{const c=await dibujar(await api('GET','/storage/v1/object/authenticated/fallas/'+ruta),1000);c.setAttribute('role','img');c.setAttribute('aria-label','Captura de la falla');c.className='captura-falla';detalle('Captura de la falla',[],[],c)}catch(x){tostar(mensaje(x))}
}

// ---------- Todo esto se maneja desde Ajustes ----------
function pintarComodo(){
  if(!rol)return;pintarFavoritos();pintarMiInicio();pintarElegidas();$('#allado').hidden=!cabeLado.matches||!menuDe().includes('inventario');
  if(vista!=='ajustes')return;
  const o=(t,d,f)=>{const b=el('button',{type:'button',onclick:f},el('span',{},el('b',{textContent:t}),el('small',{textContent:d})));return b},caja=(t,...l)=>[el('h2',{textContent:t}),el('div',{className:'caja filas sinicono'},...l.filter(Boolean))];
  const nf=(APARATO.favoritos||[]).length,no=(APARATO.oculta||[]).length;
  $('#comodo').replaceChildren(...caja('A su gusto',
    o('Favoritos del menú',nf?`Tiene ${nf}. Salen de primeros en el menú`:'Las cinco pantallas que más usa, de primeras',()=>escogerDe('Favoritos del menú',Object.fromEntries(vistasMias().map(v=>[v,nombreVista(v)])),APARATO.favoritos||[],l=>{if(l.length>5)throw noVale('Escoja máximo 5.');guardarGusto({favoritos:l});tostar('Favoritos guardados.')},{nota:'Escoja máximo 5. Se guardan en este aparato.'})),
    menuDe().includes('resumen')&&o('Armar mi inicio',no?`Tiene ${no} ${no===1?'tarjeta escondida':'tarjetas escondidas'}`:'Escoja qué tarjetas ver en Resumen',()=>escogerDe('Armar mi inicio',TARJETAS,Object.keys(TARJETAS).filter(k=>!(APARATO.oculta||[]).includes(k)),l=>{guardarGusto({oculta:Object.keys(TARJETAS).filter(k=>!l.includes(k))});tostar('Listo.')},{nota:'Encienda lo que quiere ver. Se guarda en este aparato.',todos:true})),
    o('Color de los botones',TINTE[APARATO.tinte||''],()=>formulario('Color de los botones',[['tinte','Color','lista',{de:TINTE,valor:APARATO.tinte||''}]],async d=>{guardarGusto({tinte:d.tinte||''});pintarTinte()})),
    'vibrate' in navigator&&(()=>{const di=()=>APARATO.quieto?'Apagado':'Encendido',b=o('Vibrar al guardar',di(),()=>{guardarGusto({quieto:!APARATO.quieto});vibrar(40);b.setAttribute('aria-checked',!APARATO.quieto);b.querySelector('small').textContent=di()});b.setAttribute('role','switch');b.setAttribute('aria-checked',!APARATO.quieto);b.append(el('span',{className:'sw','aria-hidden':'true'}));return b})(),
    o('Atajos de teclado','Para trabajar más rápido en el computador',verAtajos)),
    ...caja('Avisos',o('Qué avisos recibir','Escoja cuáles y silencie por horas',misAvisos),o('Avisos anteriores','Los últimos que mandó el sistema',avisosViejos),APP>=4&&o('Tarjeta del celular','Vea el taller sin abrir la aplicación',ajustesTarjeta)),
    ...caja('Control',jefe()&&o('Pasar pendientes','De una persona a otra, por vacaciones o incapacidad',pasarPendientes),cargo==='administrador'&&!viendoComo&&o('Ver como otra persona','Revise qué puede mirar cada empleado',verComo),
      o('Estado del sistema','Mire si todo está funcionando y cuánto espacio queda',estadoSistema),o('Reportar una falla','Algo no funciona: cuéntelo con una captura',reportarFalla),jefe()&&deTipo('fallaapp').length>0&&o('Fallas reportadas',`${deTipo('fallaapp').length} por responder`,()=>abrirLista('fallaapp'))));
}
MODULOS.push([pintarComodo,[]]);
