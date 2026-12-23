// Lo que pasa alrededor de una orden: mensajes, pausas, dibujo sobre fotos, cotizaciones perdidas, precio por cliente y dispositivos conectados

// ---------- Mensajes del equipo en la orden ----------
function pintarMensajes(o){
  const l=suyas(o).filter(a=>a.tipo==='mensaje').sort((a,b)=>a.creado_en<b.creado_en?-1:1);
  $('#tmensajes').textContent=l.length?`Mensajes del equipo (${l.filter(a=>!a.anulado_en).length})`:'Mensajes del equipo';
  $('#lmensajes').replaceChildren(...l.length?l.slice(-60).map(a=>filaActa(a,o)):[vacio('Escriba aquí lo que el equipo debe saber de este trabajo.')]);
}
$('#fmensaje').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget,b=f.querySelector('button'),texto=f.texto.value.trim(),o=orden1();if(!texto||!o||b.disabled)return;
  b.disabled=true;
  if(await intentar(()=>nuevaActa('mensaje',o,null,{texto}),'',$('#avisomensaje')))f.reset();
  b.disabled=false;
});

// ---------- Trabajo en pausa ----------
const pausaDe=o=>actas.find(a=>a.tipo==='pausa'&&a.orden_id===o.id&&!a.anulado_en&&!a.datos.fin);
ANALISIS.pausas=['Por qué se para el trabajo','Suma el tiempo de cada pausa que empezó en el periodo.',([i,z])=>{
  const l=actas.filter(a=>a.tipo==='pausa'&&!a.anulado_en&&enBogota(a.creado_en)>=i&&enBogota(a.creado_en)<=z),g=Object.entries(PAUSA).map(([k,t])=>({t,l:l.filter(a=>a.datos.motivo===k)})).filter(x=>x.l.length).map(x=>({...x,h:x.l.reduce((s,a)=>s+horas(a),0)})).sort((a,b)=>b.h-a.h),abiertas=ordenes.filter(o=>enTaller(o)&&pausaDe(o)).length;
  return {cifras:[[l.length,'Pausas'],[duracion(l.reduce((s,a)=>s+horas(a),0)),'Tiempo parado'],[abiertas,'En pausa hoy']],lista:g.map(x=>{const f=fichita(x.t,duracion(x.h),[`${x.l.length} ${x.l.length===1?'vez':'veces'}`]);f.append(barraDe(x.h/(g[0].h||1)));return f}),tabla:[['Motivo','Veces','Tiempo'],g.map(x=>[x.t,String(x.l.length),duracion(x.h)])],nada:'No hubo pausas en este periodo.'};
}];

// ---------- Cotizaciones que no se vendieron ----------
const PERDIDA={precio:'Le pareció caro',demora:'Se demoraba mucho',otro_taller:'Lo hizo en otro taller',sin_dinero:'No tenía el dinero',no_responde:'No volvió a responder',otro:'Otro motivo'};
function perderCotiza(c){formulario('¿Por qué no aceptó?',[['motivo','Motivo','lista',{de:PERDIDA}]],d=>ponerCotiza(c.id,'rechazada',d.motivo),{nota:`${cz(c)} por ${pesos(c.total)}. Sirve para saber qué mejorar.`})}
ANALISIS.perdidas=['Cotizaciones que no aceptaron','Por el motivo que se marcó al rechazarla.',([i,z])=>{
  const l=cotizas.filter(c=>enBogota(c.creada_en)>=i&&enBogota(c.creada_en)<=z),no=l.filter(c=>c.estado==='rechazada'),si=l.filter(c=>c.estado==='aceptada').length,g=[...Object.entries(PERDIDA),[null,'Sin motivo escrito']].map(([k,t])=>({t,l:no.filter(c=>(c.motivo||null)===k)})).filter(x=>x.l.length).map(x=>({...x,v:total(x.l,c=>c.total)})).sort((a,b)=>b.v-a.v);
  return {cifras:[[l.length,'Enviadas'],[si,'Aceptadas'],[no.length,'No aceptadas'],[corto(total(no,c=>c.total)),'No se vendió']],lista:g.map(x=>{const f=fichita(x.t,pesos(x.v),[`${x.l.length} ${x.l.length===1?'cotización':'cotizaciones'}: ${x.l.slice(0,6).map(cz).join(', ')}`]);f.append(barraDe(x.v/g[0].v));return f}),tabla:[['Motivo','Cotizaciones','Valor'],g.map(x=>[x.t,String(x.l.length),pesos(x.v)])],nada:'No hay cotizaciones rechazadas en este periodo.'};
}];
opciones($('#cualanalisis'),Object.fromEntries(Object.entries(ANALISIS).map(([k,x])=>[k,x[0]])));

// ---------- Otro equipo del mismo cliente ----------
function otroEquipo(o){T.close();altaOrden();for(const k of ['nombre','telefono','correo'])FA[k].value=o[k]||'';$('#viene').textContent=`Otro equipo de ${o.nombre}. Cada equipo queda con su propia orden.`;FA.equipo.focus()}

// ---------- Dibujar sobre una foto. La foto original no cambia: el dibujo se guarda como otra foto ----------
$('#dibujarfoto').addEventListener('click',()=>{
  const id=ordenAbierta,l=[...document.querySelectorAll('#fotos canvas')];if(!l.length){T.querySelector('.error').textContent='Primero agregue una foto.';return}
  if(l.length===1){dibujarSobre(id,l[0]);return}
  detalle('¿Sobre cuál foto?',[],[],el('div',{className:'elegirfoto'},...l.map((c,i)=>{const m=el('canvas',{width:200,height:Math.round(200*c.height/c.width)});m.getContext('2d').drawImage(c,0,0,m.width,m.height);const b=el('button',{type:'button',onclick:()=>dibujarSobre(id,c)},m);b.setAttribute('aria-label',`Foto ${i+1} de ${l.length}`);return b})));
});
function dibujarSobre(id,foto){
  const c=el('canvas',{className:'lienzo',width:foto.width,height:foto.height}),g=c.getContext('2d'),rayas=[],p=el('p',{className:'error'});let r=null;p.setAttribute('role','status');c.setAttribute('role','img');c.setAttribute('aria-label','Foto para dibujar encima');
  const pinta=()=>{g.drawImage(foto,0,0);g.strokeStyle='#ff2d2d';g.lineWidth=Math.max(5,c.width/120);g.lineCap=g.lineJoin='round';for(const y of rayas){g.beginPath();y.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.stroke()}},aqui=e=>{const k=c.getBoundingClientRect();return [(e.clientX-k.left)/k.width*c.width,(e.clientY-k.top)/k.height*c.height]};
  c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);const a=aqui(e);r=[a,a];rayas.push(r);pinta()});
  c.addEventListener('pointermove',e=>{if(r){r.push(aqui(e));pinta()}});
  for(const n of ['pointerup','pointercancel'])c.addEventListener(n,()=>{r=null});
  const guarda=boton('Guardar dibujo',()=>{if(!rayas.length){p.textContent='Marque algo con el dedo.';return}guarda.disabled=true;c.toBlob(f=>{X.close();if(f&&f.size<=2097152)subirFotos(id,[...(faltan.get(id)||[]),{foto:f,lado:9}]);else tostar('No se pudo guardar el dibujo.')},'image/jpeg',.8)},'fuerte');
  pinta();detalle('Marque el daño con el dedo',[],[],c,el('div',{className:'par ajusta'},guarda,boton('Deshacer',()=>{rayas.pop();pinta()})),p);
}

// ---------- Precio especial por cliente ----------
FICHA.tarifa={uno:'Precio por cliente',otros:'Precios por cliente',nueva:'Poner precio a un cliente',nota:'El descuento sale solo en ventas y pedidos cuando se escribe ese nombre. Si hay una promoción mayor, se usa la promoción.',campos:f=>[['titulo','Cliente o empresa','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['porcentaje','Descuento (%)','numero',{req:true,min:.5,max:90,paso:.5,valor:f?.datos.porcentaje}],['nota','Nota','texto',{max:200,valor:f?.datos.nota}]],ver:f=>[`${numero(f.datos.porcentaje)} %`,[f.datos.nota]]};
const tarifaDe=n=>{const q=plano((n||'').trim());return q?Math.max(0,...deTipo('tarifa').filter(f=>plano(f.titulo.trim())===q).map(f=>f.datos.porcentaje)):0};
function repreciar(caja,antes,ahora,sumar){for(const r of $(caja).children){const p=elegido(r.querySelector('.d').value),v=r.querySelector('.v');if(p&&+v.value===precioHoy(p,antes)){const n=precioHoy(p,ahora);if(n!=null)v.value=n}}sumar()}
for(const [f,caja,sumar] of [[FP,'#itemsp',()=>totalP()],[$('#fventa'),'#itemsv',()=>totalV()]]){
  let antes='';f.cliente.addEventListener('change',()=>{const n=f.cliente.value,t=tarifaDe(n);repreciar(caja,antes,n,sumar);if(t&&t!==tarifaDe(antes))tostar(`${n.trim()} tiene ${numero(t)} % de descuento.`);antes=n});f.addEventListener('reset',()=>{antes=''});
}

// ---------- Dispositivos conectados ----------
const aparato=t=>{t=t||'';const n=/Android/.test(t)?'Celular Android':/iPhone|iPad/.test(t)?'iPhone o iPad':/Windows/.test(t)?'Computador con Windows':/Mac OS/.test(t)?'Mac':/Linux/.test(t)?'Computador con Linux':'Otro aparato',b=/Edg\//.test(t)?'Edge':/Firefox\//.test(t)?'Firefox':/Chrome\//.test(t)?'Chrome':/Safari\//.test(t)?'Safari':'';return b?`${n} · ${b}`:n};
$('#dispositivos').addEventListener('click',async()=>{
  let l;try{l=await api('POST','/rest/v1/rpc/mis_sesiones',{})}catch(e){tostar(mensaje(e));return}
  detalle('Dispositivos conectados',[],[],el('p',{className:'nota',textContent:'Son los aparatos donde está abierta su cuenta. Si no reconoce uno, ciérrelo y cambie la contraseña. Al cerrarlo puede tardar hasta una hora en salir.'}),el('div',{className:'lista'},...l.map(s=>fichita(aparato(s.aparato),s.actual?'Este aparato':'',['Entró el '+momento(s.entro),'Último uso: '+momento(s.ultimo)],...s.actual?[]:[boton('Cerrar',()=>confirm('¿Cerrar la cuenta en ese aparato?')&&intentar(async()=>{await api('POST','/rest/v1/rpc/cerrar_sesion',{p_id:s.id});X.close()},'Cerrada en ese aparato.'),'peligro')]))));
});
// Avisa una sola vez en cada aparato cuando la cuenta se abrió en otro
let vistosDe=null;
async function mirarIngresos(){
  if(vistosDe===miId||desconectado||!miId)return;vistosDe=miId;
  try{
    const l=await api('POST','/rest/v1/rpc/mis_sesiones',{}),k='th-ingresos-'+miId,antes=JSON.parse(localStorage.getItem(k)||'null'),nuevos=antes?l.filter(s=>!s.actual&&!antes.includes(s.id)):[];
    localStorage.setItem(k,JSON.stringify(l.map(s=>s.id)));
    if(nuevos.length)tostar(`Su cuenta se abrió en otro aparato: ${aparato(nuevos[0].aparato)}, ${momento(nuevos[0].entro)}. Revise en Ajustes, «Dispositivos conectados».`);
  }catch{/* sin conexión: se mira la próxima vez */}
}
