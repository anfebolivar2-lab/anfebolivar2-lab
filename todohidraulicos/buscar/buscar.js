// Buscador general: servicios, ayudas, palabras y productos de la tienda
'use strict';
(async()=>{
  const {$,RAIZ,nodo,enlace,wa,plano,bd}=TH,Q=$('#que'),L=$('#hallados'),C=$('.cuantos');let tienda=[];
  const FIJOS=[...document.querySelectorAll('#indice a')].map(a=>[a.textContent,a.dataset.d||'',a.getAttribute('href'),a.dataset.p||'']);
  function pinta(){
    const q=plano(Q.value).split(/\s+/).filter(x=>x.length>1);if(!q.length){L.replaceChildren();C.textContent='Escriba qué necesita.';return}
    // Se quitan las últimas letras para que «cilindros» encuentre «cilindro»
    const raiz=q.map(w=>w.length>4?w.replace(/(es|s)$/,''):w),halla=t=>raiz.every(w=>plano(t).includes(w));
    const l=[...FIJOS.filter(x=>halla(x.join(' '))).map(([t,d,u])=>[t,d,u,'Página']),...tienda.filter(p=>halla([p.nombre,p.marca,p.codigo].join(' '))).slice(0,20).map(p=>[p.nombre,[p.marca,p.precio?TH.plata(p.precio):'Precio por WhatsApp',p.hay?'Disponible':'Agotado'].filter(Boolean).join(' · '),`${RAIZ}/tienda?q=${encodeURIComponent(p.nombre)}`,'Producto']),...PALABRAS.filter(x=>halla(x[0])).map(([t,d])=>[t,d,`${RAIZ}/herramientas?palabra=${encodeURIComponent(t)}#diccionario`,'Diccionario'])];
    C.textContent=l.length?`${l.length} ${l.length===1?'resultado':'resultados'}`:'No lo encontramos, pero podemos ayudarle.';
    L.replaceChildren(...l.length?l.map(([t,d,u,k])=>{const a=enlace(null,u,'hallado');a.append(nodo('small',k),nodo('b',t),nodo('span',d));return a}):[wa('Preguntar por WhatsApp',`Hola, TODOHIDRAULICOS. Busco: ${Q.value.trim()}`)]);
  }
  Q.value=(new URLSearchParams(location.search).get('q')||'').slice(0,60);Q.addEventListener('input',pinta);$('#busca').addEventListener('submit',e=>e.preventDefault());pinta();
  try{tienda=await bd('tienda');pinta()}catch{/* sin conexión busca en lo demás */}
})();
