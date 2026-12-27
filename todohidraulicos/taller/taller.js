// El taller en cuentas: qué se pide, cuánto demora, dónde se ha trabajado y qué se repara en cada parte de la máquina
'use strict';
(()=>{
  const {$,nodo,wa,plano,bd,foto,plata}=TH,NOMBRE={cilindros:'Cilindros',bombas:'Bombas',mangueras:'Mangueras y acoples',motores:'Motores',neumatica:'Neumática',maquinado:'Maquinado y soldadura',mantenimiento:'Mantenimiento'};
  // Dónde queda cada punto en la foto, en porcentaje
  const PARTE=[['Brazo trasero',26,13,'Cilindros del brazo, pasadores, bujes y soldadura de grietas.','Se mueve a saltos, se baja solo o tiene juego.'],['Mangueras del brazo',30,27,'Mangueras a la medida, acoples y rutas para que no se rocen.','Bota aceite o la manguera tiene bultos.'],['Estabilizadores',21,57,'Cilindros, sellos y patas dobladas.','La máquina se inclina sola cuando está apoyada.'],['Cabina y mandos',42,26,'Mandos hidráulicos, válvulas y palancas.','Las palancas están duras o no responden.'],['Bomba hidráulica',47,49,'Prueba en banco, reparación o cambio de la bomba.','Suena, calienta o todo se mueve lento.'],['Motor',66,40,'Motor diésel, inyección, enfriamiento y fugas.','Pierde fuerza, humea o se recalienta.'],['Cilindros del cargador',78,45,'Vástagos cromados, camisas bruñidas y sellos nuevos.','No levanta la carga o la deja caer.'],['Balde y pasadores',82,80,'Dientes, cuchillas, pasadores, bujes y refuerzos soldados.','El balde baila o tiene grietas.'],['Llantas y ejes',50,65,'Frenos, dirección y retenedores.','Frena poco, se va de lado o bota aceite por la rueda.']];
  const caja=$('.fotopartes'),P=$('#parte'),puntos=PARTE.map(([t,x,y,que,falla],i)=>{
    const b=nodo('button',String(i+1),'punto');b.type='button';b.setAttribute('aria-label',t);b.style.left=x+'%';b.style.top=y+'%';
    b.addEventListener('click',()=>{puntos.forEach(z=>z.setAttribute('aria-pressed',String(z===b)));P.replaceChildren(nodo('h3',t),nodo('p',null,'',nodo('b','Le reparamos: '),que),nodo('p',null,'',nodo('b','Se nota porque: '),falla),wa('Cotizar esta parte',`Hola, TODOHIDRAULICOS. Mi máquina tiene un daño en: ${t.toLowerCase()}. ${falla}`,'btn primary'))});return b});
  caja.append(...puntos);puntos[0].click();
  const abre=(id,l)=>{if(!l.length)return false;$(id+' .contenido').replaceChildren(...l);$(id).hidden=false;$(`.saltos a[href="${id}"]`).hidden=false;return true},ficha=(t,...h)=>nodo('article',null,'bloque',nodo('h3',t),...h);
  // Ubicación aproximada de los municipios del Huila
  const LUGAR={'Neiva':[2.93,-75.28],'Pitalito':[1.85,-76.05],'Garzón':[2.2,-75.63],'La Plata':[2.39,-75.89],'Campoalegre':[2.69,-75.33],'Rivera':[2.78,-75.26],'Palermo':[2.89,-75.44],'Aipe':[3.22,-75.24],'Villavieja':[3.22,-75.22],'Tello':[3.07,-75.14],'Baraya':[3.15,-75.05],'Algeciras':[2.52,-75.32],'Hobo':[2.58,-75.45],'Gigante':[2.39,-75.55],'Yaguará':[2.66,-75.52],'Íquira':[2.65,-75.63],'Teruel':[2.74,-75.57],'Santa María':[2.94,-75.59],'Tesalia':[2.49,-75.73],'Paicol':[2.45,-75.77],'Nátaga':[2.55,-75.81],'El Agrado':[2.26,-75.77],'El Pital':[2.27,-75.8],'Altamira':[2.06,-75.79],'Guadalupe':[2.02,-75.76],'Suaza':[1.98,-75.8],'Acevedo':[1.8,-75.89],'Tarqui':[2.11,-75.82],'Timaná':[1.97,-75.93],'Elías':[2.01,-75.94],'Oporapa':[2.03,-76],'Saladoblanco':[1.99,-76.04],'Isnos':[1.93,-76.22],'San Agustín':[1.88,-76.27],'Palestina':[1.72,-76.13],'La Argentina':[2.2,-75.98],'Colombia':[3.38,-74.8]};
  function mapa(l){
    const N='http://www.w3.org/2000/svg',s=(t,a,h)=>{const e=document.createElementNS(N,t);for(const k in a)e.setAttribute(k,a[k]);if(h!=null)e.textContent=h;return e},x=o=>20+(o+76.45)/1.8*360,y=a=>20+(3.5-a)/1.9*400,m=s('svg',{viewBox:'0 0 420 440',role:'img','aria-label':'Mapa del Huila con los municipios donde hemos trabajado: '+l.map(z=>z.m).join(', ')});
    m.append(s('path',{class:'rio',d:'M'+[[1.85,-76.3],[1.95,-76],[2.1,-75.75],[2.3,-75.65],[2.55,-75.5],[2.75,-75.37],[2.93,-75.31],[3.22,-75.23],[3.45,-75.15]].map(([a,o])=>x(o)+' '+y(a)).join('L')}),s('text',{class:'rotrio',x:x(-75.6)-64,y:y(2.62)},'Río Magdalena'));
    for(const z of l){const [a,o]=LUGAR[z.m];m.append(s('circle',{cx:x(o),cy:y(a),r:7}),s('text',{x:x(o)+11,y:y(a)+5},z.m))}return m;
  }
  const cargar=async()=>{
    const t=await bd('taller_vivo');
    if(t.taller){$('#ahora b').textContent=t.taller;$('#ahora span').textContent=t.taller===1?'equipo en reparación en este momento':'equipos en reparación en este momento';$('#ahora').hidden=false}
    const mayor=Math.max(1,...t.pedidos.map(x=>x.n));
    abre('#pedidos',t.pedidos.map(x=>{const p=document.createElement('progress');p.max=mayor;p.value=x.n;p.setAttribute('aria-label',NOMBRE[x.s]);return ficha(NOMBRE[x.s],nodo('p',`${x.n} trabajos en los últimos 30 días`),p)}));
    abre('#tiempos',t.dias.map(x=>ficha(NOMBRE[x.s],nodo('p',`Unos ${x.d} ${+x.d===1?'día':'días'}`))));
    abre('#precios',t.precios.map(x=>ficha(x.s,nodo('p',null,'desde','Desde ',nodo('b',plata(x.v))),x.t?nodo('p',x.t):null,wa('Cotizar',`Hola, TODOHIDRAULICOS. Quiero cotizar: ${x.s}.`))));
    const sitios=[...new Set([...t.municipios.map(x=>x.m),...t.lugares])],pintables=Object.keys(LUGAR).filter(k=>sitios.some(z=>plano(z)===plano(k)||plano(z)===plano(k)+', huila')),otros=sitios.filter(z=>!pintables.some(k=>plano(z).replace(', huila','')===plano(k)));
    if(sitios.length){abre('#donde',pintables.length?[mapa(pintables.map(m=>({m})))]:[nodo('p',otros.join(', '))]);if(pintables.length)$('#lugares').textContent=otros.length?'También en '+otros.join(', ')+'.':''}
    // Las fotos por marca salen de los trabajos que la empresa publicó: la marca va en el título
    const l=await bd('trabajos_publicados').catch(()=>[]),marcas=new Map(t.marcas.map(x=>[plano(x.m),x]));
    for(const m of ['Caterpillar','CAT','Komatsu','John Deere','Case','JCB','Volvo','Hyundai','Bobcat','New Holland','Hitachi','Doosan','Kubota','Cummins','Perkins'])if(!marcas.has(plano(m))&&l.some(o=>new RegExp('\\b'+plano(m)+'\\b').test(plano(o.titulo))))marcas.set(plano(m),{m,n:0});
    if(!marcas.size)return;
    const G=$('#pormarca .saltos'),C=$('#pormarca .contenido'),A=$('#nadamarca');$('#pormarca').hidden=false;$('.saltos a[href="#pormarca"]').hidden=false;
    G.replaceChildren(...[...marcas.values()].map(x=>{const b=nodo('button',x.m,'btn');b.type='button';b.setAttribute('aria-pressed','false');b.addEventListener('click',async()=>{
      G.querySelectorAll('button').forEach(z=>z.setAttribute('aria-pressed',String(z===b)));const mios=l.filter(o=>new RegExp('\\b'+plano(x.m).replace(/[^a-z0-9 ]/g,'.')+'\\b').test(plano(o.titulo)));C.replaceChildren();A.textContent=(x.n?`Hemos entregado ${x.n} equipos ${x.m}. `:'')+(mios.length?'':'Todavía no hemos publicado fotos de esta marca.');
      for(const o of mios)foto('trabajos',o.despues,o.titulo).then(c=>b.getAttribute('aria-pressed')==='true'&&C.append(nodo('figure',null,'bloque',c,nodo('figcaption',o.titulo)))).catch(()=>{});
    });return b}));G.querySelector('button').click();
  };
  cargar().catch(()=>{$('#pedidos').before(nodo('p','No pudimos cargar las cuentas del taller. Revise su conexión a internet.'))});
})();
