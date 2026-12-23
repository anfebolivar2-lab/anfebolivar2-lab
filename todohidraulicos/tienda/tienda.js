// Tienda: muestra lo que la empresa publica desde el inventario. El pedido se envía por WhatsApp; aquí no se cobra
'use strict';
const $=s=>document.querySelector(s),F=$('.buscador'),estante=$('#estante'),cuantos=$('.cuantos'),EV=$('#enviar'),VAN=24;
const nodo=(t,texto,clase='',...h)=>{const e=document.createElement(t);if(texto!=null)e.textContent=texto;if(clase)e.className=clase;e.append(...h);return e};
const plata=n=>'$ '+Math.round(n).toLocaleString('es-CO'),plano=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const WA='https://wa.me/573158540467?text=',UNIDAD={unidad:'unidad',juego:'juego',metro:'metro',litro:'litro',cuarto:'cuarto',galon:'galón',balde:'balde',tambor:'tambor',kilo:'kilo'};
let productos=[],ver=VAN,pedido=new Map();
const cual=p=>[p.nombre,p.marca,p.codigo].join('|'),dice=p=>[p.nombre,p.marca,p.codigo&&'ref. '+p.codigo].filter(Boolean).join(', ');
const guarda=()=>{try{localStorage.setItem('th-pedido',JSON.stringify([...pedido]))}catch{/* el celular no deja guardar: el pedido vive mientras la página esté abierta */}};
const preguntar=(t,texto)=>{const a=nodo('a',t,'btn');a.href=WA+encodeURIComponent(texto);a.target='_blank';a.rel='noopener noreferrer';return a};
function poner(k,n){if(n>0)pedido.set(k,Math.min(n,999));else pedido.delete(k);guarda();pintarPedido()}
function pintar(){
  const q=plano(F.q.value).split(/\s+/),c=F.clase.value,l=productos.filter(p=>(!c||p.tipo===c)&&q.every(w=>plano([p.nombre,p.marca,p.codigo].join(' ')).includes(w)));
  cuantos.textContent=!productos.length?'Estamos preparando el catálogo. Díganos por WhatsApp qué repuesto necesita.':l.length?`${l.length} ${l.length===1?'producto':'productos'}`:'No lo encontramos en la lista, pero podemos conseguirlo.';
  estante.replaceChildren(...l.slice(0,ver).map(p=>{
    const b=nodo('button',p.hay?'Agregar al pedido':'Preguntar cuándo llega','btn'+(p.hay?' primary':''));b.type='button';b.setAttribute('aria-label',`${b.textContent}: ${p.nombre}`);
    b.addEventListener('click',()=>{if(!p.hay){window.open(WA+encodeURIComponent(`Hola, TODOHIDRAULICOS. ¿Cuándo les llega ${dice(p)}?`),'_blank','noopener');return}poner(cual(p),(pedido.get(cual(p))||0)+1);cuantos.textContent=`${p.nombre}: agregado al pedido.`});
    const precio=nodo('p',p.precio?plata(p.precio):'Precio por WhatsApp','precio');if(p.antes>p.precio)precio.append(nodo('s','Antes '+plata(p.antes)));
    return nodo('article',null,'',nodo('h2',p.nombre),nodo('p',[p.marca,p.codigo&&'Ref. '+p.codigo].filter(Boolean).join(' · ')),precio,nodo('p',`${p.hay?'Disponible':'Agotado'} · por ${UNIDAD[p.unidad]}`,p.hay?'':'agotado'),b);
  }),...!l.length?[preguntar('Preguntar por WhatsApp',`Hola, TODOHIDRAULICOS. Necesito este repuesto: ${F.q.value.trim()||'(escriba cuál)'}`)]:[]);
  $('#mas').hidden=l.length<=ver;
}
function pintarPedido(){
  const l=[...pedido].map(([k,n])=>[productos.find(p=>cual(p)===k),n,k]).filter(([p])=>p),n=l.reduce((a,x)=>a+x[1],0),falta=l.some(([p])=>!p.precio);
  $('#pedido').hidden=!n;const f=$('.flotapedido');f.hidden=!n;f.textContent=`Ver pedido (${n})`;
  const tecla=(t,di,k,v)=>{const b=nodo('button',t);b.type='button';b.setAttribute('aria-label',di);b.addEventListener('click',()=>{const i=[...$('#renglones').querySelectorAll('button')].indexOf(b);poner(k,v);($('#renglones').querySelectorAll('button')[i]||(pedido.size?$('#renglones button'):F.q)).focus()});return b};
  $('#renglones').replaceChildren(...l.map(([p,c,k])=>nodo('div',null,'lineapedido',nodo('div',null,'',nodo('b',p.nombre),nodo('p',p.precio?plata(p.precio*c):'Precio por confirmar')),nodo('div',null,'cantidad',tecla('−','Quitar uno de '+p.nombre,k,c-1),nodo('output',String(c)),tecla('+','Agregar uno de '+p.nombre,k,c+1)))));
  $('.suma').textContent=`Total aproximado: ${plata(l.reduce((a,[p,c])=>a+(p.precio||0)*c,0))}${falta?', más lo que está por confirmar':''}`;
  return l;
}
F.addEventListener('input',()=>{ver=VAN;pintar()});F.addEventListener('submit',e=>e.preventDefault());
$('#mas').addEventListener('click',()=>{const i=ver;ver+=VAN;pintar();estante.children[i]?.querySelector('button')?.focus()});
EV.addEventListener('submit',e=>{
  e.preventDefault();const l=pintarPedido();if(!l.length)return;
  const t=['Hola, TODOHIDRAULICOS. Quiero hacer este pedido:','',...l.map(([p,c])=>`• ${c} × ${dice(p)}${p.precio?' = '+plata(p.precio*c):''}`),'',$('.suma').textContent,`Nombre: ${EV.nombre.value.trim()}`,`Ciudad: ${EV.ciudad.value.trim()}`].join('\n');
  window.open(WA+encodeURIComponent(t),'_blank','noopener');EV.querySelector('.aviso').textContent='Se abrió WhatsApp. Envíe el mensaje allá para que el pedido nos llegue.';
});
(async()=>{
  try{
    const r=await fetch(BD+'/rest/v1/rpc/tienda',{method:'POST',headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(12000)});if(!r.ok)throw 0;
    productos=await r.json();try{pedido=new Map(JSON.parse(localStorage.getItem('th-pedido')||'[]').filter(x=>Number.isInteger(x?.[1])&&x[1]>0&&productos.some(p=>p.hay&&cual(p)===x[0])))}catch{/* pedido guardado dañado: empieza vacío */}
    pintar();pintarPedido();
  }catch{cuantos.textContent='No pudimos cargar la tienda. Revise su internet o escríbanos.';estante.replaceChildren(preguntar('Preguntar por WhatsApp','Hola, TODOHIDRAULICOS. Necesito un repuesto.'))}
})();
// El botón flotante no tapa el pedido cuando ya se está viendo
new IntersectionObserver(([x])=>$('.flotapedido').classList.toggle('fuera',x.isIntersecting)).observe($('#pedido'));
