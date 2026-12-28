// Página privada del cliente: se abre con el enlace que le manda la empresa por WhatsApp
'use strict';
const $=s=>document.querySelector(s),hoja=$('#hoja'),forma=$('#responder');
const nodo=(t,texto,clase='',...h)=>{const e=document.createElement(t);if(texto!=null)e.textContent=texto;if(clase)e.className=clase;e.append(...h);return e};
const plata=n=>'$ '+Math.round(n).toLocaleString('es-CO'),dia=f=>fecha(new Date(f),{day:'numeric',month:'long',year:'numeric'}),local=t=>clave(new Date(+new Date(t)-5*36e5));
const ESTADO={recibido:'Recibido en el taller',diagnostico:'En diagnóstico',reparacion:'En reparación',listo:'Listo para entregar',entregado:'Entregado'};
async function bd(funcion,datos){
  const r=await fetch(`${BD}/rest/v1/rpc/${funcion}`,{method:'POST',headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json'},body:JSON.stringify(datos),signal:AbortSignal.timeout(12000)}),t=await r.json();
  if(!r.ok)throw new Error(t.message);
  return t;
}
const titulo=t=>{$('h1').textContent=t};
let enlace='';
const OPCION={basica:'Básica',recomendada:'Recomendada',completa:'Completa'};
// Las fotos llegan pequeñas dentro de la respuesta y se dibujan aquí: no quedan en una dirección pública
function foto(f,items){
  const c=nodo('canvas',null,'foto'),de=items[f.r],t=[f.t,de&&`${de.d}: ${plata(de.c*de.v)}`].filter(Boolean).join('. ')||'Foto del daño';c.setAttribute('role','img');c.setAttribute('aria-label',t);
  createImageBitmap(new Blob([Uint8Array.from(atob(f.i),x=>x.charCodeAt(0))],{type:'image/jpeg'})).then(b=>{c.width=b.width;c.height=b.height;c.getContext('2d').drawImage(b,0,0)}).catch(()=>{c.remove()});
  return nodo('figure',null,'dano',c,nodo('figcaption',t));
}
function condiciones(c){
  const d=c.condiciones||{},l=[['Tiempo de entrega',d.plazo],['Garantía',d.garantia],['Forma de pago',d.pago],['Descuento por pagar pronto',d.dto&&`${d.dto.toLocaleString('es-CO')} % si paga todo en los ${d.dtodias} días siguientes a la entrega`],['Preparada por',d.autores]].filter(x=>x[1]);
  return l.length?[nodo('h2','Condiciones'),...l.map(([t,v])=>nodo('p',null,'',nodo('b',t+': '),v))]:[];
}
function pintarCotizacion(c){
  $('#pagar').classList.remove('oculto');
  titulo('Cotización COT-'+String(c.numero).padStart(4,'0'));
  const fila=(t,...x)=>nodo('tr',null,'',...x.map((v,i)=>nodo(t,v,i===1||i===2?'cant':''))),sub=c.items.reduce((a,i)=>a+Math.round(i.c*i.v),0),pie=(t,v)=>nodo('tr',null,'',nodo('td',t),nodo('td','','cant'),nodo('td','','cant'),nodo('td',v));
  const tabla=nodo('table',null,'cuentas',nodo('thead',null,'',fila('th','Trabajo o repuesto','Cant.','Valor c/u','Total')),nodo('tbody',null,'',...c.items.map(i=>fila('td',i.d,i.c.toLocaleString('es-CO'),plata(i.v),plata(i.c*i.v)))),nodo('tfoot',null,'',pie('Subtotal',plata(sub)),...c.iva?[pie(`IVA ${c.iva} %`,plata(c.total-sub))]:[],pie('Total',plata(c.total))));
  const nombre=[OPCION[c.nivel]&&'Opción '+OPCION[c.nivel].toLowerCase(),c.version>1&&'versión '+c.version].filter(Boolean).join(', ');
  const otras=(c.opciones||[]).length>1?[nodo('h2','Escoja la opción que prefiera'),nodo('div',null,'opciones',...c.opciones.map(o=>{const b=nodo('button',null,'btn'+(o.enlace===enlace?' primary':''),nodo('b',OPCION[o.nivel]),nodo('span',plata(o.total)));b.type='button';b.setAttribute('aria-pressed',String(o.enlace===enlace));b.addEventListener('click',()=>{if(o.enlace!==enlace)location.hash='cotizacion='+o.enlace});return b}))]:[];
  const nueva=c.nueva?[(()=>{const a=nodo('a','Ver la cotización nueva','btn primary');a.href='#cotizacion='+c.nueva;return nodo('p',null,'',a)})()]:[];
  hoja.replaceChildren(...otras,...nombre?[nodo('p',nombre[0].toUpperCase()+nombre.slice(1)+'.','estadito')]:[],nodo('p',`Para ${c.nombre}. Equipo: ${c.equipo}. Orden OT-${String(c.orden).padStart(4,'0')}.`),nodo('p',`Hecha el ${dia(local(c.creada))}. Válida hasta el ${dia(c.hasta)}.`),tabla,...(c.fotos||[]).length?[nodo('h2','Fotos del daño'),nodo('div',null,'danos',...c.fotos.map(f=>foto(f,c.items)))]:[],...condiciones(c),...c.nota?[nodo('p',c.nota)]:[],
    ...c.abierta?[]:[nodo('p',{aceptada:'Usted aceptó esta cotización. Ya le avisamos al taller.',rechazada:'Esta cotización no fue aceptada.',reemplazada:c.nueva?'Hay una cotización más nueva para este trabajo.':'Esta opción ya no está disponible.'}[c.estado]||'Esta cotización ya no está disponible. Escríbanos y le hacemos una nueva.','estadito'),...nueva]);
  const propia=!!(portal&&cuentaDe);forma.hidden=!c.abierta;$('#imprimir').hidden=false;forma.nombre.required=!propia;forma.nombre.parentElement.hidden=propia;
  tabla.after(...porPartes(c,propia));if(propia)hoja.prepend(nodo('p',null,'noimprime volver',tecla('Volver a mi cuenta',()=>{location.hash='cuenta='+cuentaDe})),...pasosDe(enlace));
}
const num=e=>'OT-'+String(e.orden).padStart(4,'0'),nombreEq=e=>[e.equipo,e.marca,e.modelo].filter(Boolean).join(' '),plano=t=>String(t||'').toLowerCase().replace(/[^a-z0-9ñáéíóú]/g,'');
const pregunta=(t,texto,clase='btn')=>{const a=nodo('a',t,clase);a.href='https://wa.me/573158540467?text='+encodeURIComponent(texto);a.target='_blank';a.rel='noopener noreferrer';return a};
const tecla=(t,hacer)=>{const b=nodo('button',t,'btn');b.type='button';b.addEventListener('click',hacer);return b};
const NADAEXTRA={fotos:{},despues:[],hechos:[],contratos:[],ahorro:null,flota:[],prestados:[],repartos:{}};
let cuenta=null,cuentaDe='',portal=null,extra=NADAEXTRA;
function quienRecoge(e){
  const f=nodo('form',null,'recoge'),i=nodo('input'),l=nodo('label','Quién va a recoger el equipo','',i),b=nodo('button',e.recoge?'Cambiar':'Autorizar','btn'),n=nodo('p','','aviso');n.setAttribute('role','status');
  i.name='recoge';i.required=true;i.minLength=2;i.maxLength=120;i.autocomplete='off';i.placeholder='Nombre y apellido';i.value=e.recoge||'';f.append(l,b,n);
  f.addEventListener('submit',async x=>{x.preventDefault();if(b.disabled)return;b.disabled=true;n.textContent='Guardando…';
    try{pintarCuenta(await bd('autorizar_recoge',{p_enlace:enlace,p_orden:e.orden,p_nombre:i.value}));const a=[...hoja.querySelectorAll('.recoge')].find(y=>y.dataset.orden===String(e.orden));if(a)a.querySelector('.aviso').textContent=`Listo. ${i.value.trim()} puede recogerlo mostrando su cédula.`}
    catch(y){n.textContent=y.message==='orden_cerrada'?'Este equipo ya fue entregado.':y.message==='datos_invalidos'?'Escriba el nombre completo.':'No se pudo guardar. Revise internet.';b.disabled=false}});
  f.dataset.orden=e.orden;return f;
}
function pintarGarantia(e){
  titulo('Certificado de garantía');forma.hidden=true;$('#pagar').hidden=true;
  hoja.replaceChildren(nodo('p','TODOHIDRAULICOS S.A.S. certifica que este trabajo tiene garantía.'),nodo('div',null,'tarjetas',nodo('article',null,'',nodo('h2',nombreEq(e)),...[['Cliente',cuenta.nombre],['Orden',num(e)],['Serie',e.serie],['Trabajo hecho',e.solucion],['Entregado el',dia(local(e.entregada))],['Garantía hasta el',dia(e.garantia.hasta)],['Qué cubre',e.garantia.cubre]].filter(x=>x[1]).map(([t,v])=>nodo('p',null,'',nodo('b',t+': '),v)))),nodo('p',null,'noimprime',tecla('Volver a mi cuenta',()=>{pintarCuenta(cuenta);if(cuenta.equipos.some(x=>x.valor>x.pagado))verPagos();$('h1').focus();scrollTo(0,0)})));
  $('h1').focus();scrollTo(0,0);
}
function pintarCuenta(c){
  cuenta=c;cuentaDe=enlace;titulo('Hola, '+(c.persona||c.nombre||'cliente'));
  const lista=(t,l,nada)=>[nodo('h2',t),nodo('div',null,'tarjetas',...l.length?l:[nodo('p',nada)])],debe=e=>(e.valor||0)-e.pagado,hoyd=clave(hoy);
  const plata2=e=>e.valor?[nodo('p',`Valor ${plata(e.valor)}. ${debe(e)>0?'Falta por pagar '+plata(debe(e)):'Pagado'}`)]:[];
  const enTaller=c.equipos.filter(e=>e.estado!=='entregado'),maquinas=new Map();
  for(const e of c.equipos){const k=plano(e.serie)||plano(nombreEq(e));maquinas.set(k,[...maquinas.get(k)||[],e])}
  const deben=c.equipos.filter(e=>debe(e)>0),fila=(t,...x)=>nodo('tr',null,'',...x.map((v,i)=>nodo(t,v,i===1||i===2?'cant':'')));
  const de=c.persona&&c.nombre?[nodo('p','Equipos de '+c.nombre)]:[],partes={
    taller:lista('En el taller',enTaller.map(e=>{
      const pasos=Object.keys(ESTADO),va=pasos.indexOf(e.estado),ruta=nodo('ol',null,'ruta',...pasos.map((k,i)=>{const n=nodo('li',ESTADO[k],i<va?'hecho':i===va?'aqui':'');if(i===va)n.setAttribute('aria-current','step');return n}));
      const a=nodo('article',null,'',nodo('h3',nombreEq(e)),nodo('p',`Orden ${num(e)}${e.serie?' · Serie '+e.serie:''}`),ruta,nodo('p',`Recibido el ${dia(local(e.recibida))}${e.prometida?`. Entrega estimada: ${dia(e.prometida)}`:''}`),...e.solucion?[nodo('p','Trabajo hecho: '+e.solucion)]:[],...plata2(e));
      if(e.cotizacion){const v=nodo('a','Ver y responder la cotización','btn primary');v.href='#cotizacion='+e.cotizacion;a.append(v)}
      if(portal)a.append(...deOrden(e));
      a.append(quienRecoge(e));return a;
    }),'No tiene equipos en el taller en este momento.'),
    debe:deben.length?[nodo('h2','Estado de cuenta'),nodo('table',null,'cuentas',nodo('thead',null,'',fila('th','Orden','Valor','Pagado','Falta')),nodo('tbody',null,'',...deben.map(e=>fila('td',`${num(e)} · ${nombreEq(e)}`,plata(e.valor),plata(e.pagado),plata(debe(e))))),nodo('tfoot',null,'',fila('td','Total','','',plata(deben.reduce((a,e)=>a+debe(e),0))))),nodo('p',null,'noimprime',pregunta('Enviar comprobante de pago',`Hola, TODOHIDRAULICOS. Soy ${c.nombre||''}. Les envío el comprobante de pago de ${deben.map(num).join(', ')}. Adjunto la foto.`))]:[],
    historia:lista('Sus máquinas y su historia',[...maquinas.entries()].map(([k,l])=>{
      const u=l[0],d=nodo('details',null,'historia',nodo('summary',`${nombreEq(u)}${u.serie?' · Serie '+u.serie:''} (${l.length} ${l.length===1?'servicio':'servicios'})`),...l.map(e=>{
        const x=nodo('div',null,'servicio',nodo('h3',dia(local(e.recibida))+' · ','',nodo('span',num(e),'junto')),nodo('p',ESTADO[e.estado]+(e.entregada?` el ${dia(local(e.entregada))}`:''),'estadito'),...e.falla?[nodo('p','Falla: '+e.falla)]:[],...e.solucion?[nodo('p','Trabajo hecho: '+e.solucion)]:[],...plata2(e)),b=nodo('p',null,'noimprime');
        if(e.garantia){x.append(nodo('p',`Garantía hasta el ${dia(e.garantia.hasta)}${e.garantia.hasta>=hoyd?'':' (ya venció)'}`));b.append(tecla('Certificado de garantía',()=>pintarGarantia(e)))}
        if(e.estado==='entregado')b.append(pregunta('Pedir lo mismo otra vez',`Hola, TODOHIDRAULICOS. Soy ${c.nombre||''}. Quiero pedir otra vez el trabajo de la orden ${num(e)} (${nombreEq(e)})${e.solucion?': '+e.solucion:''}.`));
        if(b.children.length)x.append(b);return x;
      }));if(maquinas.size===1&&!portal)d.open=true;d.dataset.clave=k;return d;
    }),'Todavía no hay equipos registrados con su teléfono.'),
    visitas:lista('Próximas visitas',c.visitas.map(v=>nodo('article',null,'',nodo('h3',`${mayus(dia(v.fecha))}, ${HORAS[v.hora]}`),nodo('p',v.estado==='confirmada'?'Confirmada':'Por confirmar','estadito'),nodo('p',`${v.equipo} · Código ${v.codigo}`))),'No tiene visitas agendadas.'),
    mantenimientos:lista('Próximos mantenimientos',c.mantenimientos.map(m=>nodo('article',null,'',nodo('h3',m.maquina),nodo('p',mayus(dia(m.fecha)),'estadito'))),'No hay mantenimientos programados.')};
  hoja.replaceChildren(...de,...portal?armarPortal(c,partes):Object.values(partes).flat());
  forma.hidden=true;$('#imprimir').hidden=false;
}
const CUENTA={ahorros:'Cuenta de ahorros',corriente:'Cuenta corriente',nequi:'Nequi',daviplata:'Daviplata',llave:'Llave Bre-B',otro:'Otro'};
async function verPagos(){
  const caja=$('#pagar'),mio=enlace,ir=nodo('a','Cómo llegar','btn primary'),tel=nodo('a','320 854 2694');
  ir.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('Calle 2 # 3-06, Neiva, Huila, Colombia');ir.target='_blank';ir.rel='noopener noreferrer';tel.href='tel:+573208542694';
  const oficina=nodo('article',null,'',nodo('h3','En la oficina'),nodo('p','Calle 2 No. 3-06 Esquina, Neiva, Huila'),nodo('p',null,'','Teléfono: ',tel),nodo('p','Pida su recibo al pagar.'),ir);
  caja.querySelector('.tarjetas').replaceChildren(oficina);$('#avisopago').hidden=true;caja.hidden=false;
  try{
    const l=await bd('donde_pagar',{p_enlace:mio});if(!l.length||mio!==enlace)return;
    caja.querySelector('.tarjetas').replaceChildren(oficina,...l.map(c=>{
      if(c.tipo!=='enlace')return nodo('article',null,'',nodo('h3',c.banco),nodo('p',`${CUENTA[c.tipo]||''}: ${c.numero}`),nodo('p','Titular: '+c.titular));
      const a=nodo('a','Pagar en línea','btn primary');a.href=/^https:\/\//.test(c.numero)?c.numero:'#';a.target='_blank';a.rel='noopener noreferrer';return nodo('article',null,'',nodo('h3',c.banco),nodo('p','Con tarjeta, PSE u otros medios. Titular: '+c.titular),a);
    }));$('#avisopago').hidden=false;
  }catch{/* sin conexión: puede preguntar por WhatsApp */}
}
async function abrir(){
  $('#pagar').hidden=true;
  const m=location.hash.match(/^#(cotizacion|cuenta|orden)=([0-9a-f-]{36})$/i);hoja.replaceChildren();forma.hidden=true;
  if(!m){titulo('Enlace incompleto');hoja.append(nodo('p','Abra el enlace completo que le mandamos por WhatsApp.'));return}
  titulo('Cargando…');enlace=m[2];if(m[1]==='orden')return abrirPrestada(m[2]);
  try{
    // Si falla lo nuevo del portal, la cuenta abre igual
    const [c,p,x]=await Promise.all([bd(m[1]==='cuenta'?'mi_cuenta':'ver_cotizacion',{p_enlace:enlace}),m[1]==='cuenta'?bd('mi_portal',{p_enlace:enlace}).catch(()=>null):portal,m[1]==='cuenta'?bd('mi_portal_mas',{p_enlace:enlace}).catch(()=>null):extra]);if(enlace!==m[2])return;portal=p?.maquinas?p:null;extra=x?.fotos?x:NADAEXTRA;
    if(!c){titulo('Enlace no disponible');hoja.append(nodo('p','Este enlace ya no funciona. Escríbanos y le mandamos uno nuevo.'));return}
    (m[1]==='cuenta'?pintarCuenta:pintarCotizacion)(c);if(m[1]!=='cuenta')bd('cotizacion_vista',{p_enlace:enlace}).catch(()=>{});if(m[1]==='cuenta'?c.equipos.some(e=>e.valor>e.pagado):c.estado==='aceptada')verPagos();$('h1').focus();scrollTo(0,0);
  }catch{titulo('No pudimos cargar la página');const b=nodo('button','Intentar de nuevo','btn');b.addEventListener('click',abrir);hoja.append(nodo('p','Revise su conexión a internet.'),b)}
}
// Desde la cuenta responde la persona del enlace; con el enlace suelto, quien escriba su nombre
const NOPUEDE={desde_su_cuenta:'Su empresa pide responder desde la cuenta en línea. Abra el enlace de su cuenta que le mandamos por WhatsApp.',sin_permiso:'Usted no tiene permiso para responder cotizaciones.',misma_persona:'Usted ya dio la primera aprobación. Falta la de otra persona.',solo_revisa:'Usted puede revisar, pero la aprobación final la da otra persona.',pasa_tope:'El valor pasa de lo que usted puede aprobar. Lo debe aprobar otra persona.'};
async function responder(si){
  if(!portal||!cuentaDe)return bd('responder_cotizacion',{p_enlace:enlace,p_acepta:si,p_nombre:forma.nombre.value});
  await bd('aprobar_portal',{p_enlace:cuentaDe,p_cotizacion:enlace,p_acepta:si});
  const [c,p]=await Promise.all([bd('ver_cotizacion',{p_enlace:enlace}),bd('mi_portal',{p_enlace:cuentaDe}).catch(()=>portal)]);portal=p;return c;
}
forma.addEventListener('submit',async e=>{
  e.preventDefault();
  const si=e.submitter?.value!=='no',b=forma.querySelectorAll('button'),nota=forma.querySelector('.aviso');if(b[0].disabled)return;
  if(!confirm(si?'¿Aceptar la cotización y autorizar el trabajo?':'¿Responder que no acepta la cotización?'))return;
  b.forEach(x=>{x.disabled=true});nota.textContent='Enviando…';
  try{pintarCotizacion(await responder(si));if(si&&forma.hidden)verPagos();nota.textContent=si&&!forma.hidden?'Quedó su aprobación. Falta la de otra persona de su empresa.':'';$('h1').focus()}
  catch(x){nota.textContent=NOPUEDE[x.message]||(x.message==='datos_invalidos'?'Escriba su nombre completo.':x.message==='cotizacion_cerrada'?'Esta cotización ya fue respondida o venció.':'No se pudo enviar. Revise internet e intente de nuevo.')}
  b.forEach(x=>{x.disabled=false});
});
$('#imprimir').addEventListener('click',()=>print());
addEventListener('hashchange',abrir);
// portal.js carga después: se espera a que estén los dos
addEventListener('DOMContentLoaded',abrir);
