// Se abre con el código pegado en la máquina. El operador no necesita cuenta y no ve datos de la empresa
'use strict';
const $=s=>document.querySelector(s),nodo=(t,texto,clase='',...h)=>{const e=document.createElement(t);if(texto!=null)e.textContent=texto;if(clase)e.className=clase;e.append(...h);return e};
const codigo=location.hash.slice(1),COLA='th-operador',PUNTOS={aceite:'Nivel de aceite',fugas:'Fugas',mangueras:'Mangueras',refrigerante:'Refrigerante',llantas:'Llantas u orugas',luces:'Luces y pito'},DICE={demasiadas_solicitudes:'Esta máquina ya tiene muchos reportes hoy. Llame al taller.',codigo_apagado:'Este código ya no sirve. Pida el nuevo en su empresa.',datos_invalidos:'Revise los datos.'};
const memoria=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch{return null}};
async function bd(f,d){const r=await fetch(`${BD}/rest/v1/rpc/${f}`,{method:'POST',headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json'},body:JSON.stringify(d),signal:AbortSignal.timeout(20000)}),t=await r.json();if(!r.ok)throw Object.assign(new Error(t.message),{base:true});return t}
for(const [k,t] of Object.entries(PUNTOS)){const o=nodo('div');for(const [v,x] of [['bien','Bien'],['mal','Mal'],['no','No tiene']]){const i=nodo('input');i.type='radio';i.name=k;i.value=v;i.required=true;o.append(nodo('label',x,'',i))}$('#puntos').append(nodo('fieldset',null,'punto',nodo('legend',t),o))}
$('#reporte').nombre.value=memoria('th-operador-nombre')||'';
async function achicar(a){
  const b=await createImageBitmap(a);
  for(const [l,q] of [[1100,.7],[1100,.45],[760,.45],[520,.4]]){const e=Math.min(1,l/Math.max(b.width,b.height)),c=nodo('canvas');c.width=Math.round(b.width*e);c.height=Math.round(b.height*e);c.getContext('2d').drawImage(b,0,0,c.width,c.height);const t=c.toDataURL('image/jpeg',q).split(',')[1];if(t.length<=250000)return t}
  return null;
}
const cola=()=>{try{const l=JSON.parse(memoria(COLA)||'[]');return Array.isArray(l)?l:[]}catch{return []}};
// Sin señal, el reporte espera en el celular y sale solo al volver internet
let mandando=false;
async function mandarCola(){
  if(mandando)return;mandando=true;
  try{for(let l=cola();l.length;l=cola()){try{await bd('reportar_operador',l[0])}catch(e){if(!e.base)break}memoria(COLA,JSON.stringify(cola().slice(1)));if(cola().length===l.length)break;$('#cual').textContent='Se envió lo que estaba esperando señal.'}}finally{mandando=false}
}
async function enviar(f,clase,datos,foto,dicho){
  const n=f.querySelector('.aviso'),b=f.querySelector('.btn'),nombre=$('#reporte').nombre.value.trim();if(b.disabled)return;
  if(nombre.length<2){n.textContent='Escriba su nombre arriba.';$('#reporte').nombre.focus();return}
  b.disabled=true;n.textContent='Enviando…';memoria('th-operador-nombre',nombre);
  try{const d={p_codigo:codigo,p_clase:clase,p_nombre:nombre,p_datos:datos,p_foto:foto?await achicar(foto).catch(()=>null):null};
    try{await bd('reportar_operador',d);n.textContent=foto&&!d.p_foto?dicho+' La foto no se pudo enviar.':dicho}
    catch(e){if(e.base)throw e;const antes=cola();memoria(COLA,JSON.stringify([...antes,d]));if(cola().length===antes.length)memoria(COLA,JSON.stringify([...antes,{...d,p_foto:null}]));if(cola().length===antes.length)throw e;n.textContent='No hay señal. Quedó guardado y se envía solo cuando vuelva, con esta página abierta.'}
    f.reset();$('#reporte').nombre.value=nombre;
  }catch(e){n.textContent=DICE[e.message]||'No se pudo enviar. Llame al taller.'}
  b.disabled=false;
}
$('#reporte').addEventListener('submit',e=>{e.preventDefault();const f=e.target,d={};for(const k in PUNTOS)d[k]=f.elements[k].value;if(f.horas.value)d.horas=+f.horas.value;if(f.nota.value.trim())d.nota=f.nota.value.trim();enviar(f,'revision',d,null,'Revisión enviada. Gracias.')});
$('#falla').addEventListener('submit',e=>{e.preventDefault();const f=e.target;enviar(f,'falla',{nota:f.nota.value.trim(),parada:f.parada.checked},f.foto.files[0],'Falla enviada al taller y a su empresa.')});
(async()=>{
  const t=$('h1');
  if(!/^[0-9a-f]{16}$/.test(codigo)){t.textContent='Código incompleto';$('#cual').textContent='Vuelva a leer el código pegado en la máquina.';return}
  mandarCola();addEventListener('online',mandarCola);
  try{
    const m=await bd('maquina_operador',{p_codigo:codigo});
    if(!m){t.textContent='Código apagado';$('#cual').textContent='Este código ya no sirve. Pida el nuevo en su empresa.';return}
    t.textContent=m.apodo||m.equipo;$('#cual').textContent=[m.apodo&&m.equipo,m.hoy&&`Hoy ya la revisó ${m.hoy}.`].filter(Boolean).join('. ');if(m.horas!=null)$('#reporte').horas.placeholder='Última vez: '+(+m.horas).toLocaleString('es-CO');
    if(/^https:\/\//.test(m.manual||'')){$('#manual').href=m.manual;$('#manual').hidden=false}
  }catch(e){if(e.base){t.textContent='Intente más tarde';$('#cual').textContent='Hay muchas consultas en este momento.';return}t.textContent='Reporte de la máquina';$('#cual').textContent='No hay señal. Llene el reporte y se envía cuando vuelva.'}
  $('#todo').hidden=false;t.focus();
})();
