// Quejas, reclamos, sugerencias y solicitudes de trabajo, con número para ver la respuesta
'use strict';
const $=s=>document.querySelector(s),F=$('#escribir'),C=$('#consultar'),R=$('.respuesta');
const FALLO={demasiadas_solicitudes:'Ya recibimos varios mensajes. Intente más tarde o llámenos.',demasiadas_consultas:'Hizo muchas consultas. Intente en una hora.',datos_invalidos:'Revise los datos: el teléfono, el correo y el mensaje.',falta_autorizacion:'Marque la autorización para poder guardar su mensaje.'};
const CLASE={peticion:'Petición',queja:'Queja',reclamo:'Reclamo',sugerencia:'Sugerencia',trabajo:'Solicitud de trabajo',llamada:'Llamada pedida',pregunta:'Pregunta',volumen:'Precio por volumen',reserva:'Repuesto por separar',capacitacion:'Inscripción',convenio:'Convenio',proveedor:'Registro de proveedor',maquina:'Máquina usada'},ESTADO={nueva:'Recibida',proceso:'La estamos revisando',cerrada:'Respondida'};
async function bd(funcion,datos){
  const r=await fetch(`${BD}/rest/v1/rpc/${funcion}`,{method:'POST',headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json'},body:JSON.stringify(datos),signal:AbortSignal.timeout(12000)}),t=await r.json();
  if(!r.ok)throw new Error(t.message);return t;
}
async function mandar(f,hacer){
  const b=f.querySelector('button'),a=f.querySelector('.aviso');if(b.disabled)return;b.disabled=true;a.textContent='Enviando…';
  try{a.textContent=await hacer(new FormData(f))}catch(x){a.textContent=FALLO[x.message]||'No se pudo enviar. Revise internet e intente de nuevo.'}
  b.disabled=false;
}
function segun(){const t=F.clase.value==='trabajo';$('#lorden').hidden=t;$('#tmensaje').textContent=t?'Qué sabe hacer y cuánta experiencia tiene':'Cuéntenos qué pasó'}
F.clase.addEventListener('change',segun);if(location.hash==='#trabajo')F.clase.value='trabajo';segun();
F.addEventListener('submit',e=>{e.preventDefault();mandar(F,async d=>{
  const v=k=>(d.get(k)||'').trim(),trabajo=v('clase')==='trabajo',n=await bd('enviar_pqr',{p_clase:v('clase'),p_nombre:v('nombre'),p_telefono:v('telefono'),p_correo:v('correo'),p_orden:trabajo?'':v('orden'),p_mensaje:v('mensaje'),p_autorizo:d.has('autorizo')});
  C.numero.value=n;C.telefono.value=v('telefono');F.reset();segun();
  return `Recibido. Su número es ${n}. Guárdelo para ver la respuesta.${trabajo?' Si tiene hoja de vida, mándela por WhatsApp al 315 854 0467.':''}`;
})});
C.addEventListener('submit',e=>{e.preventDefault();R.hidden=true;mandar(C,async d=>{
  const q=await bd('consultar_pqr',{p_numero:+d.get('numero'),p_telefono:d.get('telefono')});if(!q)return 'No encontramos ese número con ese teléfono.';
  R.textContent=`${CLASE[q.clase]} número ${q.numero}\nEnviada el ${fecha(new Date(+new Date(q.creada)-5*36e5),{day:'numeric',month:'long',year:'numeric'})}\n${ESTADO[q.estado]}${q.respuesta?'\n\n'+q.respuesta:''}`;R.hidden=false;return '';
})});
