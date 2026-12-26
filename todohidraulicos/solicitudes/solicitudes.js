// Un solo formulario para todo lo que se le puede pedir a la empresa. Queda con número; si falla, se manda por WhatsApp
'use strict';
(()=>{
  const {$,nodo,wa,contenido,dia,bd}=TH,F=$('#pedir'),E=$('#extras'),A=F.querySelector('.aviso'),RESPALDO=$('#respaldo');
  const FALLO={demasiadas_solicitudes:'Ya recibimos varias solicitudes. Intente más tarde o llámenos.',datos_invalidos:'Revise los datos: el teléfono, el correo y el mensaje.',falta_autorizacion:'Marque la autorización para poder guardar sus datos.',sin_cupos:'Ya no quedan cupos suficientes para ese curso.',curso_cerrado:'Ese curso ya no recibe inscripciones.'};
  // campo: [clave, etiqueta, opciones o tipo, obligatorio]
  const P={
    llamada:['Que me llamen','Sobre qué quiere hablar',[['cuando','A qué hora',['Lo antes posible','En la mañana','Al mediodía','En la tarde']]],'Llamamos en horario de oficina: lunes a viernes de 8 a. m. a 6 p. m. y sábados de 8 a. m. a 1 p. m.'],
    pregunta:['Hacer una pregunta','Su pregunta',[],'Si su pregunta les sirve a otros, publicamos la pregunta y la respuesta sin su nombre ni su teléfono.'],
    volumen:['Precio por volumen','Qué productos y qué cantidad necesita',[['empresa','Empresa','',1],['frecuencia','Cada cuánto compra',['Una sola vez','Cada mes','Cada tres meses','Otra']]],'Para empresas que compran cantidad. Le respondemos con el precio.'],
    reserva:['Separar un repuesto','Qué repuestos quiere que le guardemos',[['recoge','Cuándo pasa por él',['Hoy','Mañana','En dos días']],['sede','Dónde lo recoge',['Neiva, Calle 2','Sede Sur']]],'Le confirmamos por WhatsApp si lo hay y hasta qué hora se lo guardamos.'],
    avisame:['Avíseme cuando llegue','Qué producto está esperando',[['producto','Producto','',1]],'Cuando llegue le escribimos por WhatsApp. No tiene que comprarlo.'],
    llegada:['Voy en camino con un equipo','Qué equipo trae y qué le pasa',[['hora','A qué hora llega (aproximada)','',1],['sede','A cuál sede llega',['Neiva, Calle 2','Sede Sur']],['ayuda','Necesita grúa o montacargas para bajarlo',['No','Sí','No estoy seguro']],['ordenv','Número de orden, si ya tiene','']],'Así lo esperamos y le ayudamos a bajar el equipo. Si es una emergencia, llame al 315 854 0467.'],
    capacitacion:['Inscribirse a una capacitación','Algo que debamos saber',[],''],
    convenio:['Convenio para mi empresa','Qué necesita: crédito, contrato de mantenimiento u otro acuerdo',[['empresa','Empresa','',1],['nit','NIT',''],['maquinas','Cuántas máquinas tiene','']],'La administración revisa la solicitud y le responde. Enviarla no da crédito todavía.'],
    proveedor:['Quiero ser proveedor','Qué vende y en qué condiciones',[['empresa','Empresa','',1],['nit','NIT',''],['ciudad','Ciudad','']],'Guardamos sus datos y lo llamamos cuando necesitemos lo que vende.'],
    maquina:['Vender o buscar una máquina','Cuéntenos el estado y lo que incluye',[['trato','Qué quiere hacer',['Vendo','Busco']],['equipo','Qué máquina','',1],['marca','Marca y modelo',''],['ano','Año',''],['municipio','Municipio','',1],['precio','Precio','']],'La revisamos antes de publicarla. No mostramos su teléfono: los interesados nos escriben a nosotros. TODOHIDRAULICOS no vende ni garantiza estas máquinas.']};
  let cursos=null;for(const k in P)F.clase.append(Object.assign(nodo('option',P[k][0]),{value:k}));
  function campo([k,t,tipo,req]){const e=Array.isArray(tipo)?nodo('select',null,'',...tipo.map(o=>nodo('option',o))):document.createElement('input');e.name='x_'+k;if(!Array.isArray(tipo)){e.maxLength=80;e.autocomplete=k==='empresa'?'organization':'off'}e.required=!!req;return nodo('label',t+(req||Array.isArray(tipo)?'':' (opcional)'),'',e)}
  function segun(){
    const k=F.clase.value,[,m,l,nota]=P[k];$('#tmensaje').textContent=m;$('#notaclase').textContent=nota;RESPALDO.replaceChildren();A.textContent='';let x=l.map(campo),cierra=false;
    if(k==='capacitacion'){const l=(cursos||[]).filter(c=>c.quedan!==0);cierra=!l.length;$('#notaclase').textContent=cierra?cursos?'En este momento no hay cursos abiertos. Escríbanos y le avisamos.':'Buscando los cursos…':'';
      const s=nodo('select',null,'',...l.map(c=>Object.assign(nodo('option',`${c.titulo}, ${dia(c.fecha)}`),{value:c.id})));s.name='x_curso';const n=document.createElement('input');Object.assign(n,{name:'x_cuantos',type:'number',min:1,max:99,value:1,required:true});x=cierra?[]:[nodo('label','Curso','',s),nodo('label','Cuántas personas','',n)];
      if(cierra&&cursos)RESPALDO.append(wa('Preguntar por WhatsApp','Hola, TODOHIDRAULICOS. Quiero saber cuándo hay capacitaciones.'))}
    E.replaceChildren(...x);F.classList.toggle('cierra',cierra);
    F.mensaje.required=k!=='capacitacion';F.mensaje.minLength=k==='capacitacion'?0:10;
    if((k==='reserva'||k==='volumen')&&!F.mensaje.value)try{F.mensaje.value=JSON.parse(TH.memoria.lee('th-pedido')||'[]').map(([p,n])=>`${n} × ${p.split('|').filter(Boolean).join(', ')}`).join('\n').slice(0,1900)}catch{/* no había pedido guardado */}
  }
  F.clase.addEventListener('change',()=>{history.replaceState(null,'','#'+F.clase.value);segun()});
  const elige=()=>{const k=location.hash.slice(1);if(P[k]){F.clase.value=k;segun()}};addEventListener('hashchange',elige);elige();segun();
  {const p=new URLSearchParams(location.search).get('p');if(p&&F.clase.value==='avisame'&&F.elements.x_producto){F.elements.x_producto.value=p.slice(0,80);F.mensaje.value=`Avíseme cuando llegue: ${p.slice(0,200)}`}}
  F.addEventListener('submit',async e=>{
    e.preventDefault();const b=F.querySelector('button.primary');if(b.disabled)return;const d=new FormData(F),k=F.clase.value,v=n=>String(d.get(n)||'').trim(),x={};for(const [n,t] of d)if(n.startsWith('x_')&&t.trim())x[n.slice(2)]=t.trim();
    const mensaje=v('mensaje').length>=10?v('mensaje'):`${P[k][0]}. ${v('mensaje')}`.trim();b.disabled=true;A.textContent='Enviando…';RESPALDO.replaceChildren();
    try{const n=await bd('enviar_solicitud',{p_clase:k,p_nombre:v('nombre'),p_telefono:v('telefono'),p_correo:v('correo'),p_mensaje:mensaje,p_datos:x,p_autorizo:d.has('autorizo')});F.reset();F.clase.value=k;segun();A.textContent=`Recibido. Su número es ${n}. Con ese número y su teléfono puede ver la respuesta en «Escríbanos».`}
    catch(z){A.textContent=FALLO[z.message]||'No se pudo enviar desde aquí. Mándelo por WhatsApp: ya está escrito.';if(!FALLO[z.message])RESPALDO.append(wa('Enviar por WhatsApp',[`Hola, TODOHIDRAULICOS. ${P[k][0]}.`,...Object.entries(x).filter(([c])=>c!=='curso').map(([c,t])=>`${P[k][2].find(q=>q[0]===c)?.[1]||'Personas'}: ${t}`),mensaje,`Nombre: ${v('nombre')}`,`Teléfono: ${v('telefono')}`].join('\n'),'btn primary'))}
    b.disabled=false;
  });
  contenido().then(c=>{
    cursos=c.cursos;if(F.clase.value==='capacitacion')segun();
    if(c.cursos.length){$('#cursos .contenido').replaceChildren(...c.cursos.map(x=>nodo('article',null,'bloque',nodo('h3',x.titulo),nodo('p',[dia(x.fecha),x.hora&&HORA(x.hora),x.lugar].filter(Boolean).join(' · ')),x.texto?nodo('p',x.texto):null,nodo('p',x.quedan==null?'Cupos abiertos':x.quedan?`Quedan ${x.quedan} ${x.quedan===1?'cupo':'cupos'}`:'Sin cupos'))));$('#cursos').hidden=false}
    if(c.maquinas.length){$('#maquinas .contenido').replaceChildren(...c.maquinas.map(x=>nodo('article',null,'bloque',nodo('small',x.trato==='Busco'?'Buscan':'Venden'),nodo('h3',x.equipo),nodo('p',[x.marca,x.ano,x.municipio].filter(Boolean).join(' · ')),x.precio?nodo('p',x.precio,'precio'):null,x.texto?nodo('p',x.texto):null,wa('Me interesa',`Hola, TODOHIDRAULICOS. Me interesa la máquina número ${x.numero}: ${x.equipo}.`))));$('#maquinas').hidden=false}
  }).catch(()=>{cursos=[];if(F.clase.value==='capacitacion')segun()});
  function HORA(h){const [a,b]=h.split(':');return `${a%12||12}:${b} ${a<12?'a. m.':'p. m.'}`}
})();
