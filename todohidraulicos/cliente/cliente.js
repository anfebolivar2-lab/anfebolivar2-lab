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
function pintarCotizacion(c){
  titulo('Cotización COT-'+String(c.numero).padStart(4,'0'));
  const fila=(t,...x)=>nodo('tr',null,'',...x.map((v,i)=>nodo(t,v,i===1||i===2?'cant':''))),sub=c.items.reduce((a,i)=>a+Math.round(i.c*i.v),0),pie=(t,v)=>nodo('tr',null,'',nodo('td',t),nodo('td','','cant'),nodo('td','','cant'),nodo('td',v));
  const tabla=nodo('table',null,'cuentas',nodo('thead',null,'',fila('th','Trabajo o repuesto','Cant.','Valor c/u','Total')),nodo('tbody',null,'',...c.items.map(i=>fila('td',i.d,i.c.toLocaleString('es-CO'),plata(i.v),plata(i.c*i.v)))),nodo('tfoot',null,'',pie('Subtotal',plata(sub)),...c.iva?[pie(`IVA ${c.iva} %`,plata(c.total-sub))]:[],pie('Total',plata(c.total))));
  hoja.replaceChildren(nodo('p',`Para ${c.nombre}. Equipo: ${c.equipo}. Orden OT-${String(c.orden).padStart(4,'0')}.`),nodo('p',`Hecha el ${dia(local(c.creada))}. Válida hasta el ${dia(c.hasta)}.`),tabla,...c.nota?[nodo('p',c.nota)]:[],
    ...c.abierta?[]:[nodo('p',{aceptada:'Usted aceptó esta cotización. Ya le avisamos al taller.',rechazada:'Esta cotización no fue aceptada.'}[c.estado]||'Esta cotización ya no está disponible. Escríbanos y le hacemos una nueva.','estadito')]);
  forma.hidden=!c.abierta;$('#imprimir').hidden=false;
}
function pintarCuenta(c){
  titulo('Hola, '+(c.nombre||'cliente'));
  const lista=(t,l,nada)=>[nodo('h2',t),nodo('div',null,'tarjetas',...l.length?l:[nodo('p',nada)])];
  hoja.replaceChildren(
    ...lista('Sus equipos',c.equipos.map(e=>{
      const debe=(e.valor||0)-e.pagado,a=nodo('article',null,'',nodo('h3',[e.equipo,e.marca,e.modelo].filter(Boolean).join(' ')),nodo('p',ESTADO[e.estado],'estadito'),nodo('p',`Orden OT-${String(e.orden).padStart(4,'0')}${e.serie?' · Serie '+e.serie:''}`),nodo('p',e.entregada?`Entregado el ${dia(local(e.entregada))}`:`Recibido el ${dia(local(e.recibida))}${e.prometida?`. Entrega estimada: ${dia(e.prometida)}`:''}`));
      if(e.solucion)a.append(nodo('p','Trabajo hecho: '+e.solucion));
      if(e.valor)a.append(nodo('p',`Valor ${plata(e.valor)}. ${debe>0?'Falta por pagar '+plata(debe):'Pagado'}`));
      if(e.cotizacion){const v=nodo('a','Ver la cotización','btn primary');v.href='#cotizacion='+e.cotizacion;a.append(v)}
      return a;
    }),'Todavía no hay equipos registrados con su teléfono.'),
    ...lista('Próximas visitas',c.visitas.map(v=>nodo('article',null,'',nodo('h3',`${mayus(dia(v.fecha))}, ${HORAS[v.hora]}`),nodo('p',v.estado==='confirmada'?'Confirmada':'Por confirmar','estadito'),nodo('p',`${v.equipo} · Código ${v.codigo}`))),'No tiene visitas agendadas.'),
    ...lista('Próximos mantenimientos',c.mantenimientos.map(m=>nodo('article',null,'',nodo('h3',m.maquina),nodo('p',mayus(dia(m.fecha)),'estadito'))),'No hay mantenimientos programados.'));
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
  const m=location.hash.match(/^#(cotizacion|cuenta)=([0-9a-f-]{36})$/i);hoja.replaceChildren();forma.hidden=true;
  if(!m){titulo('Enlace incompleto');hoja.append(nodo('p','Abra el enlace completo que le mandamos por WhatsApp.'));return}
  titulo('Cargando…');enlace=m[2];
  try{
    const c=await bd(m[1]==='cuenta'?'mi_cuenta':'ver_cotizacion',{p_enlace:enlace});
    if(!c){titulo('Enlace no disponible');hoja.append(nodo('p','Este enlace ya no funciona. Escríbanos y le mandamos uno nuevo.'));return}
    (m[1]==='cuenta'?pintarCuenta:pintarCotizacion)(c);if(m[1]==='cuenta'?c.equipos.some(e=>e.valor>e.pagado):c.estado==='aceptada')verPagos();$('h1').focus();scrollTo(0,0);
  }catch{titulo('No pudimos cargar la página');const b=nodo('button','Intentar de nuevo','btn');b.addEventListener('click',abrir);hoja.append(nodo('p','Revise su conexión a internet.'),b)}
}
forma.addEventListener('submit',async e=>{
  e.preventDefault();
  const si=e.submitter?.value!=='no',b=forma.querySelectorAll('button'),nota=forma.querySelector('.aviso');if(b[0].disabled)return;
  if(!confirm(si?'¿Aceptar la cotización y autorizar el trabajo?':'¿Responder que no acepta la cotización?'))return;
  b.forEach(x=>{x.disabled=true});nota.textContent='Enviando…';
  try{pintarCotizacion(await bd('responder_cotizacion',{p_enlace:enlace,p_acepta:si,p_nombre:forma.nombre.value}));if(si)verPagos();nota.textContent='';$('h1').focus()}
  catch(x){nota.textContent=x.message==='datos_invalidos'?'Escriba su nombre completo.':x.message==='cotizacion_cerrada'?'Esta cotización ya fue respondida o venció.':'No se pudo enviar. Revise internet e intente de nuevo.'}
  b.forEach(x=>{x.disabled=false});
});
$('#imprimir').addEventListener('click',()=>print());
addEventListener('hashchange',abrir);
abrir();
