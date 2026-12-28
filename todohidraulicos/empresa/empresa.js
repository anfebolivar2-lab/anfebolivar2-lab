// Lo que la empresa publica desde el panel. Lo que no se ha publicado no aparece
'use strict';
(async()=>{
  const {$,nodo,enlace,contenido,foto}=TH,pon=(id,l)=>{if(!l.length)return;$(id+' .contenido').replaceChildren(...l);$(id).hidden=false;const s=$(`.saltos a[href="${id}"]`);if(s)s.hidden=false};
  const ficha=(t,...h)=>nodo('article',null,'bloque',nodo('h3',t),...h),p=(t,c)=>t?nodo('p',t,c):null;
  TH.comparar($('#cambios .contenido')).then(n=>{if(n){$('#cambios').hidden=false;$('.saltos a[href="#cambios"]').hidden=false}}).catch(()=>{});
  TH.bd('taller_vivo').then(t=>pon('#distribuye',t.distribuye.map(x=>ficha(x.t,p(x.x),p(x.d&&'Documento: '+x.d),p(x.h&&'Vigente hasta el '+TH.dia(x.h)),x.u?enlace('Ver el documento',x.u):null)))).catch(()=>{});
  let c;try{c=await contenido()}catch{return}
  pon('#equipo',c.equipo.map(x=>{const f=ficha(x.nombre,p(x.cargo));if(x.foto)foto('trabajos',x.foto,'Foto de '+x.nombre,500).then(i=>f.prepend(i)).catch(()=>{});return f}));
  pon('#logros',[nodo('ol',null,'linea',...c.historia.map(x=>nodo('li',null,'',nodo('b',x.ano),nodo('span',x.titulo),p(x.texto))))].filter(()=>c.historia.length));
  pon('#marcas',c.marcas.map(x=>ficha(x.nombre,p(x.texto))));
  pon('#aliados',c.aliados.map(x=>ficha(x.nombre,p([x.que,x.ciudad].filter(Boolean).join(' · ')))));
  pon('#casos',c.casos.map(x=>ficha(x.titulo,...[['El problema',x.problema],['La solución',x.solucion],['El resultado',x.resultado]].filter(y=>y[1]).map(([t,d])=>nodo('p',null,'',nodo('b',t+': '),d)))));
  pon('#preguntas',c.preguntas.map(x=>nodo('details',null,'sintoma',nodo('summary',x.pregunta),nodo('p',x.respuesta))));
  if(c.reparados>=10){$('#reparados b').textContent=c.reparados.toLocaleString('es-CO');$('#reparados').hidden=false}
})();
