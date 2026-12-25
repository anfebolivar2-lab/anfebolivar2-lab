// Tienda: muestra lo que la empresa publica desde el inventario. El pedido se envía por WhatsApp; aquí no se cobra
'use strict';
const $=s=>document.querySelector(s),F=$('.buscador'),estante=$('#estante'),cuantos=$('.cuantos'),EV=$('#enviar'),VAN=24;
const nodo=(t,texto,clase='',...h)=>{const e=document.createElement(t);if(texto!=null)e.textContent=texto;if(clase)e.className=clase;e.append(...h);return e};
let dolar=0;const plata=n=>dolar?'US$ '+(n/dolar).toLocaleString('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2}):'$ '+Math.round(n).toLocaleString('es-CO'),pesosT=n=>'$ '+Math.round(n).toLocaleString('es-CO'),plano=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const WA='https://wa.me/573158540467?text=',UNIDAD={unidad:'unidad',juego:'juego',metro:'metro',litro:'litro',cuarto:'cuarto',galon:'galón',balde:'balde',tambor:'tambor',kilo:'kilo'};
// Cada foto se baja solo cuando está por verse, y se pinta en un lienzo: la página no carga imágenes de afuera
const fotos=new Map();
const mirafotos=new IntersectionObserver(l=>{for(const x of l)if(x.isIntersecting){mirafotos.unobserve(x.target);pintarFoto(x.target)}},{rootMargin:'300px'});
async function pintarFoto(f){
  const n=f.dataset.foto;if(TH.ahorra()&&!f.dataset.si){const b=nodo('button','Ver foto','verfoto');b.type='button';b.setAttribute('aria-label','Ver la foto de '+f.dataset.de);b.addEventListener('click',()=>{f.dataset.si='1';pintarFoto(f)});f.replaceChildren(b);return}if(!/^[0-9a-f-]{36}\.jpg$/.test(n))return;
  try{
    if(!fotos.has(n))fotos.set(n,fetch(BD+'/storage/v1/object/public/productos/'+n).then(r=>r.ok?r.blob():Promise.reject()));
    const b=await createImageBitmap(await fotos.get(n)),k=Math.min(1,560/b.width),c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();
    c.setAttribute('role','img');c.setAttribute('aria-label','Foto de '+f.dataset.de);f.replaceChildren(c);
  }catch{fotos.delete(n);f.remove()}
}
let productos=[],ver=VAN,pedido=new Map();
const cual=p=>[p.nombre,p.marca,p.codigo].join('|'),dice=p=>[p.nombre,p.marca,p.codigo&&'ref. '+p.codigo].filter(Boolean).join(', ');
const guarda=()=>{try{localStorage.setItem('th-pedido',JSON.stringify([...pedido]))}catch{/* el celular no deja guardar: el pedido vive mientras la página esté abierta */}};
const preguntar=(t,texto)=>{const a=nodo('a',t,'btn');a.href=WA+encodeURIComponent(texto);a.target='_blank';a.rel='noopener noreferrer';return a};
function poner(k,n){if(n>0)pedido.set(k,Math.min(n,999));else pedido.delete(k);guarda();pintarPedido()}
// Favoritos y vistos se guardan solo en este celular
const lista=k=>{try{const l=JSON.parse(TH.memoria.lee(k)||'[]');return Array.isArray(l)?l.filter(x=>typeof x==='string'):[]}catch{return []}},anota=(k,l)=>TH.memoria.pon(k,JSON.stringify(l));
let favoritos=new Set(lista('th-favoritos')),vistos=lista('th-vistos'),compara=[],envios=[];
const prendido=id=>$(id).getAttribute('aria-pressed')==='true',tipoDe={repuesto:'Repuesto',aceite:'Aceite',filtro:'Filtro',otro:'Otro'};
const chip=(t,hacer,si)=>{const b=nodo('button',t,'chip');b.type='button';if(si!=null)b.setAttribute('aria-pressed',si);b.addEventListener('click',()=>hacer(b));return b};
const direccion=p=>`${location.origin}/tienda?q=${encodeURIComponent(p.nombre)}`;
// Comparte la foto cuando el celular lo permite; si no, el enlace por WhatsApp
async function compartir(p){
  const texto=`${dice(p)}${p.precio?': '+pesosT(p.precio):''}. TODOHIDRAULICOS`;
  try{
    const d={title:p.nombre,text:`${texto}\n${direccion(p)}`};if(p.foto&&fotos.has(p.foto)){const f=new File([await fotos.get(p.foto)],'producto.jpg',{type:'image/jpeg'});if(navigator.canShare?.({files:[f]}))d.files=[f]}
    if(navigator.share){await navigator.share(d);return}
  }catch(x){if(x.name==='AbortError')return}
  window.open('https://wa.me/?text='+encodeURIComponent(`${texto}\n${direccion(p)}`),'_blank','noopener');
}
const quedaHasta=p=>p.oferta?`Oferta hasta el ${TH.dia(p.oferta)}`:'';
function verFicha(p){
  const D=$('dialog.ficha'),k=cual(p);vistos=[k,...vistos.filter(x=>x!==k)].slice(0,8);anota('th-vistos',vistos);pintarVistos();
  const f=nodo('div',null,'fotop'),c=chip('Cerrar',()=>D.close()),t=nodo('h2',p.nombre);t.id='tficha';if(p.foto){f.dataset.foto=p.foto;f.dataset.de=p.nombre;pintarFoto(f)}
  D.firstElementChild.replaceChildren(...p.foto?[f]:[],t,nodo('p',p.precio?plata(p.precio):'Precio por WhatsApp','precio'),nodo('dl',null,'datosp',...[['Marca',p.marca],['Referencia',p.codigo],['Clase',tipoDe[p.tipo]],['Se vende por',UNIDAD[p.unidad]],['Existencia',p.hay?'Disponible':'Agotado'],['Oferta',quedaHasta(p)]].filter(x=>x[1]).flatMap(([a,b])=>[nodo('dt',a),nodo('dd',b)])),
    nodo('div',null,'opciones',chip('Compartir',()=>compartir(p)),chip('Comparar',()=>{D.close();comparar(p)}),preguntar('Preguntar',`Hola, TODOHIDRAULICOS. Quiero saber más de: ${dice(p)}.`),c));D.showModal();
}
function pintarVistos(){const l=vistos.map(k=>productos.find(p=>cual(p)===k)).filter(Boolean);$('#vistos').hidden=!l.length;$('#vistos .opciones').replaceChildren(...l.map(p=>chip(p.nombre,()=>verFicha(p))))}
function comparar(p){
  if(p)compara=[...compara.filter(x=>x!==p),p].slice(-2);$('#comparar').hidden=!compara.length;if(!compara.length)return;
  const fila=(t,f)=>nodo('tr',null,'',nodo('th',t),...compara.map(x=>nodo('td',f(x)||'Sin dato')));
  $('.tablacomparar').replaceChildren(nodo('table',null,'',nodo('tbody',null,'',...[['Producto',x=>x.nombre],['Marca',x=>x.marca],['Referencia',x=>x.codigo],['Precio',x=>x.precio?plata(x.precio):'Por WhatsApp'],['Se vende por',x=>UNIDAD[x.unidad]],['Existencia',x=>x.hay?'Disponible':'Agotado']].map(([t,f])=>fila(t,f)))),...compara.length<2?[nodo('p','Escoja otro producto con el botón «Comparar».')]:[]);
  if(p){$('#tcomparar').focus({preventScroll:true});$('#comparar').scrollIntoView()}
}
$('#nocomparar').addEventListener('click',()=>{compara=[];comparar();F.q.focus()});
function pintarEnvio(){
  const e=envios[$('#zona').value];if(!e)return;const l=[...pedido].map(([k,n])=>[productos.find(p=>cual(p)===k),n]).filter(x=>x[0]),s=l.reduce((a,[p,n])=>a+(p.precio||0)*n,0),v=e.valor==null?null:+e.valor,m=+e.minimo||0;
  $('#costoenvio').textContent=[v==null?'El valor del envío se confirma por WhatsApp.':v?`Envío: ${plata(v)}.`:'Envío sin costo.',e.demora&&`Demora: ${e.demora}.`,m&&(s>=m?'Su pedido cumple el mínimo.':`Pedido mínimo: ${plata(m)}.${s?` Le faltan ${plata(m-s)}.`:''}`),s&&v!=null&&`Pedido con envío: ${plata(s+v)}${l.some(x=>!x[0].precio)?', más lo que está por confirmar':''}.`].filter(Boolean).join('\n');
}
function pintar(){
  const q=plano(F.q.value).split(/\s+/),c=F.clase.value,l=productos.filter(p=>(!c||p.tipo===c)&&(!prendido('#solofav')||favoritos.has(cual(p)))&&(!prendido('#solooferta')||p.antes>p.precio)&&q.every(w=>plano([p.nombre,p.marca,p.codigo].join(' ')).includes(w)));
  cuantos.textContent=!productos.length?'Estamos preparando el catálogo. Díganos por WhatsApp qué repuesto necesita.':l.length?`${l.length} ${l.length===1?'producto':'productos'}`:prendido('#solofav')&&!favoritos.size?'Todavía no tiene favoritos. Toque «Guardar» en un producto.':'No lo encontramos en la lista, pero podemos conseguirlo.';
  estante.replaceChildren(...l.slice(0,ver).map(p=>{
    const b=nodo('button',p.hay?'Agregar al pedido':'Preguntar cuándo llega','btn'+(p.hay?' primary':''));b.type='button';b.setAttribute('aria-label',`${b.textContent}: ${p.nombre}`);
    b.addEventListener('click',()=>{if(!p.hay){window.open(WA+encodeURIComponent(`Hola, TODOHIDRAULICOS. ¿Cuándo les llega ${dice(p)}?`),'_blank','noopener');return}poner(cual(p),(pedido.get(cual(p))||0)+1);cuantos.textContent=`${p.nombre}: agregado al pedido.`});
    const precio=nodo('p',p.precio?plata(p.precio):'Precio por WhatsApp','precio');if(p.antes>p.precio)precio.append(nodo('s','Antes '+plata(p.antes)));
    const f=nodo('div',null,'fotop');if(p.foto){f.dataset.foto=p.foto;f.dataset.de=p.nombre;mirafotos.observe(f)}
    return nodo('article',null,'',...p.foto?[f]:[],nodo('h2',p.nombre),nodo('p',[p.marca,p.codigo&&'Ref. '+p.codigo].filter(Boolean).join(' · ')),precio,nodo('p',`${p.hay?'Disponible':'Agotado'} · por ${UNIDAD[p.unidad]}`,p.hay?'':'agotado'),p.oferta?nodo('p',quedaHasta(p),'oferta'):'',nodo('div',null,'opciones',chip(favoritos.has(cual(p))?'Guardado':'Guardar',x=>{const k=cual(p),si=!favoritos.has(k);favoritos[si?'add':'delete'](k);anota('th-favoritos',[...favoritos]);x.textContent=si?'Guardado':'Guardar';x.setAttribute('aria-pressed',si)},favoritos.has(cual(p))),chip('Detalles',()=>verFicha(p)),chip('Comparar',()=>comparar(p))),b);
  }),...!l.length?[preguntar('Preguntar por WhatsApp',`Hola, TODOHIDRAULICOS. Necesito este repuesto: ${F.q.value.trim()||'(escriba cuál)'}`)]:[]);
  $('#mas').hidden=l.length<=ver;
}
function pintarPedido(){
  const l=[...pedido].map(([k,n])=>[productos.find(p=>cual(p)===k),n,k]).filter(([p])=>p),n=l.reduce((a,x)=>a+x[1],0),falta=l.some(([p])=>!p.precio);
  $('#pedido').hidden=!n;const f=$('.flotapedido');f.hidden=!n;f.textContent=`Ver pedido (${n})`;
  const tecla=(t,di,k,v)=>{const b=nodo('button',t);b.type='button';b.setAttribute('aria-label',di);b.addEventListener('click',()=>{const i=[...$('#renglones').querySelectorAll('button')].indexOf(b);poner(k,v);($('#renglones').querySelectorAll('button')[i]||(pedido.size?$('#renglones button'):F.q)).focus()});return b};
  $('#renglones').replaceChildren(...l.map(([p,c,k])=>nodo('div',null,'lineapedido',nodo('div',null,'',nodo('b',p.nombre),nodo('p',p.precio?plata(p.precio*c):'Precio por confirmar')),nodo('div',null,'cantidad',tecla('−','Quitar uno de '+p.nombre,k,c-1),nodo('output',String(c)),tecla('+','Agregar uno de '+p.nombre,k,c+1)))));
  $('.suma').textContent=`Total aproximado: ${plata(l.reduce((a,[p,c])=>a+(p.precio||0)*c,0))}${falta?', más lo que está por confirmar':''}`;
  pintarEnvio();return l;
}
for(const id of ['#solofav','#solooferta'])$(id).addEventListener('click',()=>{$(id).setAttribute('aria-pressed',!prendido(id));ver=VAN;pintar()});
$('#zona').addEventListener('input',pintarEnvio);$('dialog.ficha').addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close()});
// Dólar oficial del día (TRM), de datos.gov.co. Solo se consulta si lo piden
$('#dolares').addEventListener('click',async e=>{
  const b=e.currentTarget,N=$('#cambio');if(dolar){dolar=0;b.setAttribute('aria-pressed','false');N.hidden=true}
  else{b.disabled=true;try{const r=await fetch('https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciahasta%20DESC',{signal:AbortSignal.timeout(9000),referrerPolicy:'no-referrer'}),[t]=await r.json(),v=+t.valor;if(!(v>500&&v<20000))throw 0;dolar=v;b.setAttribute('aria-pressed','true');N.textContent=`Dólar oficial (TRM) del ${TH.dia(t.vigenciadesde)}: ${pesosT(v)}. Es una guía: se cobra en pesos.`}catch{N.textContent='No pudimos consultar el dólar en este momento.'}b.disabled=false;N.hidden=false}
  pintar();pintarPedido();comparar();
});
F.addEventListener('input',()=>{ver=VAN;pintar()});F.addEventListener('submit',e=>e.preventDefault());
$('#mas').addEventListener('click',()=>{const i=ver;ver+=VAN;pintar();estante.children[i]?.querySelector('button')?.focus()});
EV.addEventListener('submit',e=>{
  e.preventDefault();const l=pintarPedido();if(!l.length)return;
  const t=['Hola, TODOHIDRAULICOS. Quiero hacer este pedido:','',...l.map(([p,c])=>`• ${c} × ${dice(p)}${p.precio?' = '+pesosT(p.precio*c):''}`),'',`Total aproximado: ${pesosT(l.reduce((a,[p,c])=>a+(p.precio||0)*c,0))}${l.some(([p])=>!p.precio)?', más lo que está por confirmar':''}`,...envios[$('#zona').value]?[`Envío a: ${envios[$('#zona').value].ciudad}`]:[],`Nombre: ${EV.nombre.value.trim()}`,`Ciudad: ${EV.ciudad.value.trim()}`].join('\n');
  window.open(WA+encodeURIComponent(t),'_blank','noopener');EV.querySelector('.aviso').textContent='Se abrió WhatsApp. Envíe el mensaje allá para que el pedido nos llegue.';
});
(async()=>{
  try{
    const r=await fetch(BD+'/rest/v1/rpc/tienda',{method:'POST',headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(12000)});if(!r.ok)throw 0;
    productos=await r.json();try{pedido=new Map(JSON.parse(localStorage.getItem('th-pedido')||'[]').filter(x=>Number.isInteger(x?.[1])&&x[1]>0&&productos.some(p=>p.hay&&cual(p)===x[0])))}catch{/* pedido guardado dañado: empieza vacío */}
    const q=new URLSearchParams(location.search).get('q');if(q)F.q.value=q.slice(0,60);$('#solooferta').hidden=!productos.some(p=>p.antes>p.precio);pintar();pintarPedido();pintarVistos();
    TH.contenido().then(c=>{envios=c?.envios||[];if(!envios.length)return;$('#zona').replaceChildren(...envios.map((e,i)=>Object.assign(nodo('option',e.ciudad),{value:i})));$('#envios').hidden=false;pintarEnvio()}).catch(()=>{});
  }catch{cuantos.textContent='No pudimos cargar la tienda. Revise su internet o escríbanos.';estante.replaceChildren(preguntar('Preguntar por WhatsApp','Hola, TODOHIDRAULICOS. Necesito un repuesto.'))}
})();
// El botón flotante no tapa el pedido cuando ya se está viendo
new IntersectionObserver(([x])=>$('.flotapedido').classList.toggle('fuera',x.isIntersecting)).observe($('#pedido'));
