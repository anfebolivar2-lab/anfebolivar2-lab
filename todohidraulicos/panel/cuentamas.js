// Lo que el taller le muestra al cliente en su cuenta: fotos por etapa, adicionales en la cotización y cambios de datos
const ETAPAFOTO={llegada:'Llegada',desarme:'Desarme',reparacion:'Reparación',prueba:'Prueba'};
async function fotoParaCliente(archivo){
  for(const [ancho,q] of [[900,.7],[760,.6],[600,.55],[460,.45]]){const t=(await dibujar(archivo,ancho)).toDataURL('image/jpeg',q).split(',')[1];if(t.length<=130000)return t}
  throw noVale('Esa foto pesa mucho. Pruebe con otra.');
}
const lienzoB64=(t,de)=>{const c=el('canvas',{className:'fotoportal'});c.setAttribute('role','img');c.setAttribute('aria-label',de);createImageBitmap(new Blob([bytesDe(t)],{type:'image/jpeg'})).then(b=>{c.width=b.width;c.height=b.height;c.getContext('2d').drawImage(b,0,0)}).catch(()=>c.remove());return c};
function subirParaCliente(o){
  const i=el('input',{type:'file',accept:'image/*',multiple:true,required:true}),e=el('select'),t=el('input',{maxLength:160,autocomplete:'off'}),av=el('p',{className:'error'});av.setAttribute('role','status');
  opciones(e,ETAPAFOTO);e.value={recibido:'llegada',diagnostico:'desarme',reparacion:'reparacion',listo:'prueba'}[o.estado]||'reparacion';
  const b=boton('Enviar a la cuenta del cliente',async()=>{
    const l=[...i.files];if(!l.length){av.textContent='Escoja una foto.';return}if(l.length>8){av.textContent='Máximo 8 fotos a la vez.';return}b.disabled=true;av.textContent='Subiendo…';
    try{for(const f of l)await api('POST','/rest/v1/portal_avance',{orden_id:o.id,etapa:e.value,texto:t.value.trim()||null,imagen:await fotoParaCliente(f)});tostar(l.length===1?'Foto enviada. Ya sale en la cuenta del cliente.':'Fotos enviadas. Ya salen en la cuenta del cliente.');X.close();verDelCliente(o)}catch(x){av.textContent=mensaje(x);b.disabled=false}
  },'fuerte');
  return [el('label',{},'Fotos',i),el('label',{},'De qué etapa son',e),el('label',{},'Qué muestran (opcional)',t),b,av];
}
async function verDelCliente(o){
  let fotos,parte=[],luego=[];
  try{[fotos,parte,luego]=await Promise.all([api('GET',`/rest/v1/portal_avance?select=*&orden_id=eq.${o.id}&order=creada_en`),oficina()&&tiene('dinero')?api('GET','/rest/v1/portal_reparto?select=partes&orden_id=eq.'+o.id):[],oficina()&&tiene('dinero')?api('GET',`/rest/v1/portal_despues?select=*&estado=neq.quitado&orden_id=eq.${o.id}`):[]])}catch(x){tostar(mensaje(x));return}
  const pide=pqr.filter(q=>q.orden===ot(o)&&['foto','mirar','recoger'].includes(q.clase)&&q.estado!=='cerrada');
  detalle('Lo que ve el cliente de '+ot(o),[['Cliente',o.nombre],...parte.length?[['Pago partido',parte[0].partes.map(x=>`${x.n}: ${pesos(x.v)}`).join(' · ')]]:[]],[],
    el('div',{className:'lista'},...pide.map(q=>fichita(CLASEPQR[q.clase],'',[q.mensaje,...datosPortal(q)],boton('Responder',()=>{X.close();responderPqr(q)}))),
    ...luego.map(d=>fichita('Dejó para después','',d.items.map(i=>`${i.d}: ${pesos(Math.round(i.c*i.v))}`),...o.estado!=='entregado'?[boton('Cotizar de nuevo',()=>{X.close();abrirCotiza({items:d.items,iva:d.iva,dias:15,nota:'',id:null})})]:[]))),
    el('h3',{textContent:'Mandar fotos'}),
    ...subirParaCliente(o),
    ...Object.entries(ETAPAFOTO).flatMap(([k,t])=>{const l=fotos.filter(f=>f.etapa===k);return l.length?[el('h3',{textContent:`${t} (${l.length})`}),...l.map(f=>el('div',{className:'fichita'},lienzoB64(f.imagen,f.texto||t),el('p',{textContent:[f.texto,momento(f.creada_en),f.oculta&&'Oculta: el cliente no la ve'].filter(Boolean).join(' · ')}),...oficina()||f.creada_por===miId?[boton(f.oculta?'Mostrar al cliente':'Ocultar al cliente',()=>intentar(()=>api('PATCH','/rest/v1/portal_avance?id=eq.'+f.id,{oculta:!f.oculta}),f.oculta?'El cliente ya la ve.':'El cliente ya no la ve.').then(ok=>{if(ok){X.close();verDelCliente(o)}}))]:[]))]:[]}));
}
{const b=boton('Fotos para el cliente',()=>{const o=orden1();if(o)verDelCliente(o)});b.id='ofotoscliente';$('#opreguntas').after(b)}

// ---------- En el buzón ----------
function botonesCuentaMas(q){
  const o=q.orden&&ordenes.find(x=>ot(x)===q.orden),d=q.datos||{},l=[];
  if(q.clase==='foto'&&o)l.push(boton('Mandar la foto',()=>verDelCliente(o),'fuerte'));
  if(['mirar','recoger'].includes(q.clase)&&q.estado!=='cerrada')l.push(boton('Confirmar',()=>intentar(()=>cambiarPqr(q,{estado:'cerrada',respuesta:`Confirmado. Lo esperamos el ${fechaDia(d.fecha)} a las ${d.hora}.${q.clase==='recoger'?' Traiga la cédula y el código para recoger.':' Pregunte en recepción.'}`}),'Confirmado. El cliente ya lo ve en su cuenta.'),'fuerte'));
  if(q.clase==='retomar'&&o)l.push(boton('Ver lo que dejó para después',()=>verDelCliente(o),'fuerte'));
  if(q.clase==='datos'&&q.estado!=='cerrada'&&d.telefono)l.push(boton('Cambiar el teléfono',()=>confirm(`¿Llamó al cliente al número de siempre y confirmó que el nuevo es ${d.telefono}? Pasan juntos el historial, la cuenta y las máquinas.`)&&intentar(async()=>{try{await api('POST','/rest/v1/rpc/cambiar_telefono',{p_solicitud:q.id})}catch(x){if(/telefono_ocupado/.test(x.message))throw noVale('Ese número ya es de otro cliente. Si es la misma persona, únalos en Listas, «Clientes unidos».');throw x}setTimeout(()=>location.reload(),900)},'Teléfono cambiado.'),'fuerte'));
  return l;
}

// ---------- Cotización: adicionales que el cliente puede sumar, y repuesto con instalación ----------
const cajaExtrasZ=el('details',{className:'ayudaz'},el('summary',{textContent:'Adicionales que el cliente puede sumar'}),el('p',{textContent:'No entran en el total. El cliente los marca en su cuenta y el valor cambia.'}),el('div',{id:'extrasz'}));
function renglonExtra(x={}){
  const d=el('input',{maxLength:160,autocomplete:'off',value:x.d||''}),v=el('input',{type:'number',min:0,max:999999999,step:'any',value:x.v??''}),f=el('div',{className:'fila'},el('label',{},'Qué es',d),el('label',{},'Valor',v));
  f.append(boton('Quitar',()=>f.remove()));f.leer=()=>({d:d.value.trim(),c:1,v:+v.value||0});$('#extrasz').append(f);return f;
}
$('#renglones').after(cajaExtrasZ);
cajaExtrasZ.append(boton('Agregar adicional',()=>renglonExtra().querySelector('input').focus()));
const extrasZ=()=>[...$('#extrasz').children].map(f=>f.leer()).filter(x=>x.d&&x.v>0).slice(0,12);
function ponerExtrasZ(base){
  $('#extrasz').replaceChildren();cajaExtrasZ.open=false;if(!base?.id)return;
  api('GET','/rest/v1/cotizaciones_extra?select=d,c,v&order=id&cotizacion_id=eq.'+base.id).then(l=>{if(Z.open&&l.length&&!$('#extrasz').children.length){l.forEach(renglonExtra);cajaExtrasZ.open=true}}).catch(()=>{});
}
$('#otrorenglon').after(boton('Repuesto con instalación',()=>formulario('Repuesto con instalación',[['producto','Repuesto','texto',{req:true,max:110,lista:'lproductos'}],['cantidad','Cantidad','numero',{req:true,min:.01,paso:.01,valor:1}],['precio','Valor del repuesto, cada uno','numero',{req:true,min:0}],['mano','Valor de la instalación','numero',{req:true,min:0}]],d=>{
  const p=productos.find(x=>plano(rotulo(x))===plano(d.producto)||plano(x.nombre)===plano(d.producto)),vacio1=[...$('#renglones').children].find(r=>!r.querySelector('.d').value),r=vacio1||renglon();
  r.querySelector('.d').value=`${d.producto.slice(0,130)}, instalado`;r.querySelector('.c').value=1;r.querySelector('.v').value=Math.round(d.cantidad*d.precio+d.mano);totalZ();
  if(p&&p.existencia<d.cantidad)setTimeout(()=>tostar(`Ojo: de ese repuesto hay ${cuanto(p.existencia,p)}.`));
},{boton:'Poner en la cotización',nota:'El cliente ve un solo valor. La salida del repuesto se anota aparte, en la orden.'})));

// ---------- Qué hay en las cuentas: máquinas paradas y desde dónde escriben por WhatsApp ----------
ANALISIS.escribenwa=['De dónde escriben por WhatsApp','Cuántas veces tocaron cada botón de WhatsApp de la página en los últimos 60 días.',()=>({cifras:[],nada:'Toque «Ver los botones».',fijo:true,botones:[boton('Ver los botones',verBotonesWa,'fuerte')]})];
TEMAS_ANALISIS[Object.keys(TEMAS_ANALISIS).find(k=>/client/i.test(k))||Object.keys(TEMAS_ANALISIS)[0]].push('escribenwa');
async function verBotonesWa(){
  let l;try{l=await api('POST','/rest/v1/rpc/visitas_de_pagina',{})}catch(e){tostar(mensaje(e));return}
  const m=new Map();for(const x of l)if(x.ruta.startsWith('/wa/'))m.set(x.ruta,(m.get(x.ruta)||0)+x.veces);
  const f=[...m].sort((a,b)=>b[1]-a[1]),mayor=f[0]?.[1]||1,di=t=>mayus(t.replace(/-/g,' '));
  detalle('De dónde escriben por WhatsApp',[['Veces en total',numero(f.reduce((a,x)=>a+x[1],0))]],[],...f.length?f.map(([r,n])=>{const [,,h,p]=r.split('/');return el('div',{className:'fichita'},el('p',{textContent:`${di(p||'')} · página ${di(h)}: ${numero(n)}`}),barraDe(n/mayor))}):[vacio('Todavía no hay datos. Se empezó a contar con esta versión.')]);
}
async function maquinasParadas(){
  let l;try{l=await api('GET','/rest/v1/portal_maquinas?select=telefono,clave,datos,actualizada_en&datos->>uso=eq.parada&order=actualizada_en')}catch(e){tostar(mensaje(e));return}
  detalle('Máquinas paradas de clientes',[['Cuántas',String(l.length)]],[],...l.length?l.map(m=>{const o=ordenes.find(x=>x.telefono.replace(/\D/g,'').slice(-10)===m.telefono);return fichita(String(m.datos.apodo||m.clave.toUpperCase()).slice(0,80),`${Math.max(0,Math.floor((Date.now()-new Date(m.actualizada_en))/864e5))} días`,[o?.nombre,m.telefono],wa(m.telefono,`Hola${o?', '+o.nombre:''}. Vimos que tiene una máquina parada. ¿Quiere que vayamos a revisarla? TODOHIDRAULICOS.`))}):[vacio('Ningún cliente tiene máquinas marcadas como paradas.')]);
}
AYUDAS.push(['Clientes','Máquinas paradas de clientes','Las que cada cliente marcó como paradas en su cuenta, de la más antigua a la más nueva.',maquinasParadas,()=>oficina()&&tiene('clientes')]);
