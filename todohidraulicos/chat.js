// Asistente de la página: responde solo, con lo que está escrito aquí y las preguntas que la empresa responde en el panel
// Todo se busca en el celular del cliente. Solo consulta la base para el estado de una orden, la tienda y las preguntas publicadas
'use strict';
const CHAT=(()=>{
  const {$,RAIZ,nodo,enlace,wa,plano,bd,contenido,plata}=TH,TEL='tel:+573158540467';
  const p=t=>RAIZ+t,ir=(t,u)=>[t,p(u)],LLAMAR=['Llamar',TEL],AGENDAR=ir('Agendar visita','#visita'),COTIZAR=ir('Cotizar por pasos','/ayuda#cotizador');
  const HORA='Lunes a viernes de 8 a. m. a 6 p. m. y sábados de 8 a. m. a 1 p. m. Domingos y festivos no abrimos.';

  // Fallas: lo mismo que dice la Ayuda técnica
  const FALLAS=[
    ['Pierde fuerza o levanta despacio','fuerza debil lento lenta despacio levanta alza sube','aceite bajo, filtro tapado, bomba con desgaste, válvula de alivio mal ajustada o sellos del cilindro gastados','Mire el nivel de aceite con la máquina apagada, nivelada y los cilindros recogidos.'],
    ['El cilindro se baja solo','baja bajando cae solo sola sostiene','sellos del pistón gastados, camisa rayada o una válvula que no cierra bien','No trabaje debajo de un implemento levantado. Bájelo hasta el piso.'],
    ['Bota aceite','bota botando fuga fugas gotea chorrea riega derrama escape','una manguera, acople o empaque dañado, o sellos del vástago gastados','Apague la máquina y nunca busque la fuga con la mano: el aceite a presión atraviesa la piel.'],
    ['El aceite se calienta mucho','calienta caliente recalienta recalentado temperatura hierve','radiador sucio, poco aceite o uno que no es el indicado, válvula de alivio abierta o desgaste interno','Pare y deje enfriar. Seguir trabajando así acorta la vida de sellos y bombas.'],
    ['La bomba suena o zumba','suena zumba ruido chilla pita golpetea','aire en la manguera de succión, aceite bajo, filtro tapado o piezas internas gastadas','Si el ruido es fuerte, apáguela: una bomba sin aceite se daña en minutos.'],
    ['Se mueve a saltos','saltos brinca brincos jalones tirones tiembla vibra','aire en el sistema, aceite con agua o espuma, válvula sucia o pasadores con juego','Revise si el aceite tiene espuma o se ve blanco como leche.'],
    ['El motor no prende','prende arranca enciende bateria humo','batería o conexiones con falla, filtros tapados, aire en el combustible o problemas de inyección','No insista con el arranque: puede quemar el motor de arranque.'],
  ];
  // [clave, palabras que suman, respuesta, botones]. La palabra con ! vale doble
  const TEMAS=[
    ['saludo','hola buenas buenos buen dias tardes noches saludos hey','Hola. ¿En qué le ayudo?',[],['Horario','Sedes','Mi orden','Cotizar']],
    ['gracias','gracias! listo ok vale perfecto chao adios','Con gusto. Aquí estoy si necesita algo más.',[],[]],
    ['horario','horario! hora horas abren! abre! abierto! cierran! cierra atienden sabado! domingo! festivo! festivos! hoy',()=>`${horario().texto} ${HORA}`,[LLAMAR,AGENDAR]],
    ['sedes','sede! sedes! direccion! ubicacion! ubicados! ubicado donde queda quedan llegar mapa neiva sur',`Tenemos dos sedes en Neiva, con el mismo horario y el mismo teléfono:\n• Calle 2 No. 3-06 Esquina\n• Sede Sur: Calle 4 Sur N.º 3A-07, Zona Industrial del Sur`,[ir('Ver los mapas','#sedes'),LLAMAR]],
    ['telefono','telefono! numero celular! llamar! contacto! contactar whatsapp! correo! email! asesor! persona! humano! alguien','Llame o escriba al 315 854 0467. También puede escribir a gerencia@todohidraulicos.com.',[LLAMAR,['WhatsApp','wa']]],
    ['orden','orden! ot estado! equipo listo lista mi arreglado reparado consultar entregan recoger',null],
    ['visita','visita! visitas! agendar! agenda! cita! domicilio! van vienen venir ir finca obra campo pitalito! garzon! campoalegre! rivera! aipe! plata! municipio! fuera huila tecnico','Sí vamos hasta donde está la máquina. Escoja el día y la hora, y le confirmamos por WhatsApp o por teléfono.',[AGENDAR,LLAMAR]],
    ['cambiar','cambiar! cancelar! mover aplazar visita cita codigo','Puede cambiar o cancelar la visita hasta el día anterior. Tenga a la mano el código que le dimos al agendar.',[ir('Cambiar mi visita','#cambiar')]],
    ['cotizar','cotizar! cotizacion! cotice cuanto! vale! cuesta! cobran! precio! precios! presupuesto! valor tarifa','El precio depende del equipo y de la falla: por aquí no le puedo dar un valor. La cotización sale en menos de 24 horas.',[COTIZAR,['Pedirla por WhatsApp','wa']]],
    ['repuestos','repuesto! repuestos! comprar! venden! tienda! sello! sellos! empaque! empaques! manguera filtro aceite! toma disponible',null],
    ['emergencia','emergencia! urgente! urgencia! varada! varado! parada! parado! ayuda ya','Llámenos ya al 315 854 0467 y diga que es una emergencia. También puede enviarnos por WhatsApp dónde está la máquina.',[LLAMAR,['WhatsApp de emergencia','wa','EMERGENCIA. Hola, TODOHIDRAULICOS. Tengo una máquina parada y necesito ayuda.']]],
    ['herida','piel! herida! herido! herio! quemo! quemadura! mano! ojo! ojos! accidente! inyecto!','Si el aceite a presión le entró en la piel o en un ojo, vaya a urgencias de inmediato, aunque la herida se vea pequeña. En Colombia puede llamar al 123.',[['Llamar al 123','tel:123']]],
    ['pago','pagar! pago! pagos! efectivo! transferencia! tarjeta! nequi! abono! abonar cuotas credito','Los arreglos se pagan en la oficina y le entregamos su recibo. Si necesita otro medio de pago, pregúntenos antes de venir.',[['Preguntar por WhatsApp','wa','Hola, TODOHIDRAULICOS. Quiero preguntar por un pago: ']]],
    ['garantia','garantia! garantias! garantizan volvio dañarse otra vez','La garantía cubre el trabajo que hicimos y las piezas que pusimos, por el tiempo que se le entrega por escrito en su orden. No desarme el equipo antes de la revisión.',[ir('Cómo pedirla','/empresa#garantias')]],
    ['maquinas','maquina maquinas reparan! arreglan! atienden trabajan equipos retroexcavadora! excavadora! motoniveladora! bulldozer! montacargas! volqueta! volco! grua! tractor',"Trabajamos con retroexcavadoras, motoniveladoras, bulldózer, montacargas, volquetas y equipos hidráulicos, neumáticos y del sector Oil & Gas.",[ir('Ver servicios','#servicios'),COTIZAR,AGENDAR]],
    ['motores','motor motores! diesel! caterpillar! cat perkins! cummins!','Sí, hacemos mantenimiento y reparación de motores diésel Caterpillar, Perkins y Cummins.',[ir('Motores diésel','/servicios/motores-diesel'),COTIZAR]],
    ['maquinado','torno! maquinado! rectificar! rectificado! buje! bujes! pasador! pasadores! camisa! camisas! fabrican! fabricar! pieza piezas medida','Sí: rectificamos y reconstruimos piezas, y fabricamos camisas hidráulicas, bujes, pasadores y cilindros de rastra.',[ir('Maquinado','/servicios/maquinado'),COTIZAR]],
    ['hidraulico','hidraulico! hidraulicos! hidraulica! cilindro bomba bombas cilindros gato mando mandos valvula','Inspeccionamos, diagnosticamos y reparamos bombas, cilindros, mandos y unidades de potencia.',[ir('Sistemas hidráulicos','/servicios/sistemas-hidraulicos'),COTIZAR],['Mi máquina falla']],
    ['neumatico','neumatico! neumaticos! neumatica! martillo! martillos! compresor! aire','Sí, atendemos martillos, bombas neumáticas y equipos de aire comprimido.',[ir('Sistemas neumáticos','/servicios/sistemas-neumaticos'),COTIZAR]],
    ['petroleo','oil gas petroleo! petrolero! pozo! pozos! coiled! tubing! wireline! slickline! flush! testing! well!','Sí, atendemos equipos del sector Oil & Gas: Coiled Tubing, Well Testing, Wireline, Slickline y Flush By.',[ir('Oil & Gas','/servicios/oil-gas'),['WhatsApp','wa']]],
    ['falla','falla! fallas! fallando! dano danada! danado! dano! problema! revisar pasa malo mala funciona',null],
    ['queja','queja! quejas! reclamo! reclamos! peticion! sugerencia! inconforme molesto','Lamentamos el inconveniente. Cuéntenos qué pasó: queda con un número para ver la respuesta.',[ir('Poner la queja','/escribanos')]],
    ['empleo','empleo! trabajo! trabajar! vacante! vacantes! hoja vida! curriculum!','Puede enviarnos sus datos en «Quiero trabajar con ustedes».',[ir('Enviar mis datos','/escribanos')]],
    ['empresa','empresa quienes historia! anos experiencia! certificado! certificados! certificacion! iso! nit rut portafolio!','Somos TODOHIDRAULICOS S.A.S., de Neiva, Huila. Trabajamos en mantenimiento de maquinaria pesada y estacionaria desde enero del 2000.',[ir('Conocer la empresa','/empresa'),ir('Ver el portafolio','#portafolio')]],
    ['cursos','curso! cursos! capacitacion! capacitaciones! aprender ensenan','Las próximas capacitaciones están en la página de solicitudes.',[ir('Ver capacitaciones','/solicitudes')]],
    ['datos','datos! privacidad! robot! ia! inteligencia! chatgpt! real','Soy un asistente automático: respondo con la información de la empresa y no soy una persona. Lo que escribe aquí no se guarda en nuestro sistema.',[['Hablar con una persona','wa']]],
  ];
  const INICIO=['Mi máquina falla','Cómo va mi orden','Cotizar','Horario','Sedes','Buscar un repuesto'];
  const VACIAS=new Set('de la el los las un una unos unas y o a en que con por para es son se me mi su del al lo le les no si como cual tiene tienen hay puedo quiero necesito ustedes hacen hace esta este muy favor'.split(' '));
  const raiz=w=>w.length>4?w.replace(/(es|s)$/,''):w,palabras=t=>plano(t).replace(/[^a-z0-9ñ ]+/g,' ').split(/\s+/).filter(Boolean);
  // Una letra de diferencia no importa en palabras largas: «retroescavadora» también vale
  function parecida(a,b){
    if(a===b)return true;const n=a.length,m=b.length;if(Math.min(n,m)<6||Math.abs(n-m)>1)return false;
    let i=0;while(i<n&&i<m&&a[i]===b[i])i++;const x=a.slice(i),y=b.slice(i);return x.slice(1)===y||y.slice(1)===x||x.slice(1)===y.slice(1);
  }
  const puntos=(q,claves)=>claves.split(' ').reduce((s,c)=>{const w=raiz(plano(c).replace('!',''));return s+(q.some(x=>parecida(x,w))?c.endsWith('!')?2:1:0)},0);

  let caja,lista,campo,pista,boton,paso=null,preguntas=[],tienda=null,charla=[];
  const guardar=()=>{try{sessionStorage.setItem('th-chat',JSON.stringify({abierto:!caja.hidden,charla:charla.slice(-24)}))}catch{/* el celular no deja guardar */}};
  function pinta({de,texto,links=[],sigue=[]},reciente){
    const b=nodo('div',null,'burbuja '+de);b.append(nodo('span',de==='yo'?'Usted: ':'Asistente: ','oculto'));for(const l of texto.split('\n'))b.append(nodo('p',l));
    if(links.length){const f=nodo('div',null,'chatlinks');for(const [t,u,m] of links){const a=u==='wa'?wa(t,m||'Hola, TODOHIDRAULICOS. '):enlace(t,u,'');a.className='';if(u.startsWith(RAIZ))a.addEventListener('click',()=>{if(innerWidth<900)cerrar(false)});f.append(a)}b.append(f)}
    lista.append(b);
    pista.replaceChildren(...sigue.map(t=>{const x=nodo('button',t);x.type='button';x.addEventListener('click',()=>manda(t));return x}));pista.hidden=!sigue.length;
    if(reciente)(de==='yo'?lista:b).scrollIntoView?.call(b,{block:'nearest'});lista.scrollTop=de==='yo'?lista.scrollHeight:Math.max(0,b.offsetTop-12);
  }
  // Los teléfonos y las órdenes que escribe el cliente no quedan guardados ni en su celular
  function di(m,secreto){pinta(m,true);if(!secreto){charla.push(m);guardar()}}
  const dice=(texto,links=[],sigue=[],secreto)=>di({de:'el',texto,links,sigue},secreto);

  const PASOS=[['recibido','Recibido en el taller'],['diagnostico','En diagnóstico'],['reparacion','En reparación'],['listo','Listo para entregar'],['entregado','Entregado']];
  async function orden(t){
    const n=t.replace(/\D/g,'');
    if(!paso.numero){if(!n||n.length>7){dice('Escriba solo el número de la orden. Está en el recibo: OT-0001.',[],['Dejarlo así']);return}paso.numero=+n;dice('Ahora escriba el teléfono que dejó al entregar el equipo.',[],['Dejarlo así']);return}
    if(n.length<7){dice('Ese teléfono está incompleto. Escríbalo otra vez.',[],['Dejarlo así']);return}
    const num=paso.numero;paso=null;
    const o=await bd('consultar_orden',{p_numero:num,p_telefono:t});
    if(!o){dice('No encontré una orden con ese número y ese teléfono. Revíselos o llámenos.',[LLAMAR],['Cómo va mi orden']);return}
    const e=PASOS.find(x=>x[0]===o.estado)?.[1],dia=f=>fecha(new Date(+new Date(f)-5*36e5),{day:'numeric',month:'long'});
    dice(e?`${[o.equipo,o.marca].filter(Boolean).join(' ')}: ${e.toLowerCase()}.${o.entregada?` Se entregó el ${dia(o.entregada)}.`:o.prometida?` Entrega estimada: ${fecha(new Date(o.prometida),{day:'numeric',month:'long'})}.`:''}${o.estado==='listo'?` Recójalo en ${o.sede==='sur'?'la Sede Sur, Calle 4 Sur N.º 3A-07':'Calle 2 No. 3-06 Esquina'}. ${horario().texto}`:''}`:'Esa orden fue anulada. Llámenos si tiene dudas.',[LLAMAR,ir('Ver más de mi orden','#orden')],[],true);
  }
  async function repuesto(t){
    const q=palabras(t).filter(w=>w.length>2&&!VACIAS.has(w)).map(raiz).filter(w=>!/^(repuesto|comprar|venden|tienda|disponible|precio|buscar|busco|vale|cuanto|cuesta)$/.test(w));
    if(!q.length){paso={que:'repuesto'};dice('¿Qué repuesto busca? Escriba el nombre, la marca o el código.',[ir('Ver la tienda','/tienda')],['Dejarlo así']);return}
    paso=null;tienda??=await bd('tienda');
    const l=tienda.filter(x=>{const d=plano([x.nombre,x.marca,x.codigo].join(' '));return q.every(w=>d.includes(w))});
    if(l.length){dice(`Encontré ${l.length===1?'este producto':l.length+' productos'}:\n`+l.slice(0,4).map(x=>`• ${[x.nombre,x.marca].filter(Boolean).join(' · ')}: ${x.precio?plata(x.precio):'precio por WhatsApp'}, ${x.hay?'disponible':'agotado'}`).join('\n'),[['Verlo en la tienda',p('/tienda?q='+encodeURIComponent(l[0].nombre))]],['Buscar otro repuesto']);return}
    dice('No lo veo en la tienda de la página, pero en el almacén puede haber más. Pregunte por WhatsApp con una foto de la placa o de la pieza.',[['Preguntar por WhatsApp','wa',`Hola, TODOHIDRAULICOS. Busco este repuesto: ${t}`],ir('Ver la tienda','/tienda')],['Buscar otro repuesto']);
  }
  const verFalla=([t,,c,cuida])=>dice(`${t}. Puede ser: ${c}.\nMientras tanto: ${cuida}\nLa causa definitiva se conoce al revisar el equipo.`,[['Cotizar esta falla','wa',`Hola, TODOHIDRAULICOS. Mi máquina tiene esta falla: ${t}. Quiero una cotización.`],AGENDAR,ir('Ver todas las fallas','/ayuda#fallas')]);

  async function responde(t){
    if(/^(dejarlo asi|cancelar|salir)$/.test(plano(t).trim())){paso=null;return dice('Listo. ¿Le ayudo con otra cosa?',[],INICIO)}
    if(/^buscar (un|otro) repuesto$/i.test(t))return repuesto('');
    const q=palabras(t).filter(w=>!VACIAS.has(w)).map(raiz),todas=palabras(t).map(raiz);
    const f=FALLAS.map(x=>[puntos(q,x[1])*2,x]).sort((a,b)=>b[0]-a[0])[0],temas=TEMAS.map(x=>[puntos(todas,x[1]),x]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]),mejor=temas[0],herida=temas.find(x=>x[1][0]==='herida');
    // Una herida va antes que todo, también en medio de otra pregunta
    if(herida&&herida[0]>=2&&(f[0]||/aceite|presion|sangr|duele|chorro|entro|hirio|queme|accident/.test(plano(t)))){paso=null;const h=herida[1];return dice(h[2],h[3])}
    if(paso?.que==='orden')return /\d/.test(t)||!mejor||mejor[0]<2?orden(t):(paso=null,responde(t));
    if(paso?.que==='repuesto')return repuesto(t);
    const ot=/\bot[\s-]*0*(\d{1,7})\b/i.exec(t);if(ot){paso={que:'orden',numero:+ot[1]};return dice('Escriba el teléfono que dejó al entregar el equipo.',[],['Dejarlo así'])}
    // Las preguntas que la empresa ya respondió en el panel
    const propia=preguntas.map(x=>{const w=[...new Set(palabras(x.pregunta).filter(y=>y.length>2&&!VACIAS.has(y)).map(raiz))],n=w.filter(y=>q.some(z=>parecida(z,y))).length;return [w.length?n/w.length:0,n,x]}).sort((a,b)=>b[0]-a[0])[0];
    if(propia&&propia[1]>=2&&propia[0]>=.6)return dice(propia[2].respuesta,[],['Horario','Cotizar']);
    // Escribió el nombre de un producto de la tienda
    if(q.length>1&&tienda?.some(x=>{const d=plano([x.nombre,x.marca,x.codigo].join(' '));return q.every(w=>d.includes(w))}))return repuesto(t);
    if(f[0]&&f[0]>=(mejor?.[0]||0)&&!/^(horario|sedes)$/.test(mejor?.[1][0]))return verFalla(f[1]);
    // Una sola palabra floja en una pregunta larga no alcanza para responder
    if(!mejor||mejor[0]<2&&q.length>2){
      if(t.trim().length>2){try{tienda??=await bd('tienda');if(q.length&&tienda.some(x=>{const d=plano([x.nombre,x.marca,x.codigo].join(' '));return q.every(w=>w.length>2&&d.includes(w))}))return repuesto(t)}catch{/* sin conexión: sigue con la respuesta de siempre */}}
      return dice('Eso no lo sé responder. Una persona del taller sí le puede ayudar.',[['Preguntar por WhatsApp','wa','Hola, TODOHIDRAULICOS. '+t.slice(0,300)],LLAMAR,ir('Hacer la pregunta en la página','/solicitudes')],INICIO);
    }
    const [,[k,,r,links=[],sigue=[]]]=mejor;
    if(k==='orden'){paso={que:'orden'};return dice('Escriba el número de la orden. Está en el recibo que le dimos: OT-0001.',[],['Dejarlo así'])}
    if(k==='repuestos')return repuesto(t);
    if(k==='falla')return dice('¿Qué le pasa a la máquina? Escoja lo que más se parezca o escríbalo.',[],FALLAS.map(x=>x[0]));
    dice(typeof r==='function'?r():r,links,sigue);
  }
  let ocupado=false;
  async function manda(t){
    t=t.trim().slice(0,300);if(!t||ocupado)return;ocupado=true;const secreto=paso?.que==='orden'&&/\d/.test(t);di({de:'yo',texto:t},secreto);
    const e=nodo('div',null,'burbuja el pensando');e.setAttribute('aria-hidden','true');e.append(nodo('i'),nodo('i'),nodo('i'));lista.append(e);lista.scrollTop=lista.scrollHeight;
    await new Promise(r=>setTimeout(r,350));
    try{await responde(t)}catch(x){paso=null;dice(x.message==='demasiadas_consultas'?'Hizo muchas consultas seguidas. Espere una hora o llámenos.':'No pude consultar en este momento. Revise su internet o llámenos.',[LLAMAR,['WhatsApp','wa']],INICIO)}
    e.remove();ocupado=false;
  }
  function cerrar(foco=true){caja.hidden=true;document.documentElement.classList.remove('conchat');boton.setAttribute('aria-expanded','false');guardar();if(foco)boton.focus()}
  function abrir(foco=true){caja.hidden=false;document.documentElement.classList.add('conchat');boton.setAttribute('aria-expanded','true');guardar();lista.scrollTop=lista.scrollHeight;if(foco)campo.focus({preventScroll:true})}
  function armar(b){
    boton=b;let antes={};try{antes=JSON.parse(sessionStorage.getItem('th-chat'))||{}}catch{/* empieza de cero */}
    caja=nodo('section',null,'chat');caja.id='chat';caja.hidden=true;caja.setAttribute('role','dialog');caja.setAttribute('aria-labelledby','chattitulo');
    const logo=nodo('span',null,'chatlogo'),im=document.createElement('img');im.src=RAIZ+'/img/mini.webp';im.alt='';im.width=192;im.height=144;logo.append(im);
    const t=nodo('h2','Asistente');t.id='chattitulo';const x=nodo('button','×','chatcerrar');x.type='button';x.setAttribute('aria-label','Cerrar el asistente');x.addEventListener('click',()=>cerrar());
    const cab=nodo('div',null,'chatcab',logo,nodo('div',null,'',t,nodo('small','Respuestas automáticas, a toda hora')),x);
    lista=nodo('div',null,'charla');lista.setAttribute('role','log');lista.setAttribute('aria-label','Conversación');lista.tabIndex=0;pista=nodo('div',null,'pistas');
    const f=nodo('form',null,'escribe'),l=nodo('label','Escriba su pregunta','oculto');campo=document.createElement('input');campo.id='chatcampo';campo.maxLength=300;campo.autocomplete='off';campo.enterKeyHint='send';campo.placeholder='Escriba su pregunta';l.htmlFor='chatcampo';
    const m=nodo('button','Enviar');m.type='submit';f.append(l,campo,m);f.addEventListener('submit',e=>{e.preventDefault();if(ocupado)return;const v=campo.value;campo.value='';manda(v)});
    caja.append(cab,lista,pista,f);caja.addEventListener('keydown',e=>{if(e.key==='Escape')cerrar()});b.after(caja);
    charla=Array.isArray(antes.charla)?antes.charla:[];
    if(charla.length)charla.forEach(m=>pinta(m));else dice('Hola. Soy el asistente de TODOHIDRAULICOS. Pregúnteme por su máquina, su orden, un repuesto, el horario o las sedes.',[],INICIO);
    contenido().then(c=>{preguntas=c?.preguntas||[]}).catch(()=>{});bd('tienda').then(l=>{tienda=l}).catch(()=>{});
  }
  return {armar,abrir,cerrar,abierto:()=>!!caja&&!caja.hidden};
})();
