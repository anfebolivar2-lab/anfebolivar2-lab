// Asistente de la página. Lo de siempre (orden, repuestos, fallas, botones) lo responde el celular; lo demás lo contesta la IA de /api/asistente
// Los trámites (agendar, cotizar, quejas) están en tramites.js
// Si la IA no está, responde con lo escrito aquí. También deja hablar con una persona que tenga el panel abierto
'use strict';
const CHAT=(()=>{
  const {$,RAIZ,nodo,enlace,wa,plano,bd,contenido,plata}=TH,TEL='tel:+573158540467';
  const p=t=>RAIZ+t,ir=(t,u)=>[t,p(u)],LLAMAR=['Llamar',TEL],AGENDAR=['Agendar visita','tramite:agendar'],COTIZAR=['Cotizar aquí','tramite:cotizar'],LLAMENME=['Que me llamen','tramite:llamada'];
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
    ['telefono','telefono! numero celular! llamar! contacto! contactar whatsapp! correo! email!','Llame o escriba al 315 854 0467. También puede escribir a gerencia@todohidraulicos.com.',[LLAMAR,['WhatsApp','wa'],LLAMENME]],
    ['persona','persona! humano! alguien asesor! asesora! empleado! vendedor hablar',null],
    ['orden','orden! ot estado! equipo listo lista mi arreglado reparado consultar entregan recoger',null],
    ['visita','visita! visitas! agendar! agenda! cita! domicilio! van vienen venir ir finca obra campo pitalito! garzon! campoalegre! rivera! aipe! plata! municipio! fuera huila tecnico','Sí vamos hasta donde está la máquina. Escoja aquí mismo el día y la hora, y le confirmamos por WhatsApp o por teléfono.',[AGENDAR,LLAMAR],['Ver o cambiar mi visita']],
    ['cambiar','cambiar! cancelar! mover aplazar visita cita codigo','Puede cambiar o cancelar la visita hasta el día anterior. Tenga a la mano el código que le dimos al agendar.',[['Ver o cambiar mi visita','tramite:visita']]],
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
    ['queja','queja! quejas! reclamo! reclamos! peticion! sugerencia! inconforme molesto','Lamentamos el inconveniente. Cuéntenos qué pasó: queda con un número para ver la respuesta.',[['Poner la queja','tramite:queja'],['Ver la respuesta','tramite:respuesta']]],
    ['empleo','empleo! trabajo! trabajar! vacante! vacantes! hoja vida! curriculum!','Puede enviarnos sus datos aquí mismo.',[['Enviar mis datos','tramite:trabajo']]],
    ['empresa','empresa quienes historia! anos experiencia! certificado! certificados! certificacion! iso! nit rut portafolio!','Somos TODOHIDRAULICOS S.A.S., de Neiva, Huila. Trabajamos en mantenimiento de maquinaria pesada y estacionaria desde enero del 2000.',[ir('Conocer la empresa','/empresa'),ir('Ver el portafolio','#portafolio')]],
    ['cursos','curso! cursos! capacitacion! capacitaciones! aprender ensenan','Puede ver los cursos abiertos e inscribirse aquí mismo.',[['Ver capacitaciones','tramite:capacitacion']]],
    ['datos','datos! privacidad! robot! ia! inteligencia! chatgpt! real',()=>`Soy un programa, no una persona.${ia?' Uso inteligencia artificial y puedo equivocarme. A la IA le llega su pregunta sin teléfonos ni correos. Si manda una nota de voz, le llega el audio.':' Respondo con la información de la empresa.'} No escriba claves ni datos de tarjetas.`,[],['Hablar con una persona']],
  ];
  const TODO='Todo lo que puedo hacer',INICIO=['Agendar visita','Mi máquina falla','Cómo va mi orden','Cotizar','Buscar un repuesto',TODO,'Hablar con una persona'],MENU=new Map(TRAMITES.LISTA.flatMap(g=>g[1]));
  // Pedir un trámite con sus palabras lo abre de una vez. Una pregunta no: esa se contesta y el botón queda debajo
  const PIDEN=[['visita',/\b(cancel|cambi|muev|mover|aplaz|reprogram|corr)\w*\b.*\b(cita|visita)\b/],['agendar',/\b(agend|program|apart|reserv|pid|ped|quier|necesit|sac|solicit|dese)\w*\b.*\b(cita|visita)\b|\b(quiero|necesito) que (me )?(vengan|venga|visiten)\b|^(agendar|agendame|una cita|cita)\b/],
    ['respuesta',/\brespuesta\b.*\b(queja|solicitud|reclamo|peticion|pregunta)\b/],['queja',/\b(pon|hac|teng|quier|present|dej)\w*\b.*\b(queja|reclamo|sugerencia)\b|^(queja|reclamo)$/],['llamada',/\b(me (llamen|llame|devuelvan la llamada)|llamenme|llameme)\b/],
    ['reserva',/\b(separ|guard|apart)\w*\b.*\b(repuestos?|sellos?|filtros?|mangueras?|aceites?|empaques?|kit)\b/],['avisame',/\bavis(eme|ame|enme|en)\b.*\blleg/],['volumen',/\bpor (mayor|volumen)\b/],['trabajo',/\b(quiero|busco|necesito) (un )?(trabajo|trabajar|empleo)\b/],['proveedor',/\bser proveedor\b/],['convenio',/\b(quiero|necesito|hacer)\b.*\bconvenio\b/],
    ['maquina',/\b(vendo|quiero vender|busco comprar)\b.*\b(maquina|retro\w*|excavadora|montacargas?|volqueta|motoniveladora|tractor|bulldozer)\b/],['capacitacion',/\binscrib\w*\b/],['llegada',/\b(voy|vamos) (en camino|para alla|llegando|llevando)\b/],['calificar',/\bcalifi(car|co|que)\b/],['documento',/\b(verificar|revisar|validar)\b.*\b(documento|recibo|certificado)\b/],['cotizar',/\b(quiero|necesito|hacer|haga\w*|pedir|deseo|puede\w*)\b.*\bcoti[zc]\w*|^coti[zc]\w*$/]];
  const CORTES=/\b(me|nos) (pueden?|podrian?|regalan?|ayudan?)\b/;
  const pideTramite=t=>{const x=plano(t).replace(/[¿?¡!.,]/g,' ').replace(/\s+/g,' ').trim(),duda=/[¿?]/.test(t)||/^(puedo|se puede|cuanto|cuando|como|donde|cual|que pasa|van|vienen|hacen)\b/.test(x);return duda&&!CORTES.test(x)?null:PIDEN.find(p=>p[1].test(x))?.[0]};
  const VACIAS=new Set('de la el los las un una unos unas y o a en que con por para es son se me mi su del al lo le les no si como cual tiene tienen hay puedo quiero necesito ustedes hacen hace esta este muy favor'.split(' '));
  const raiz=w=>w.length>4?w.replace(/(es|s)$/,''):w,palabras=t=>plano(t).replace(/[^a-z0-9ñ ]+/g,' ').split(/\s+/).filter(Boolean);
  // Una letra de diferencia no importa en palabras largas: «retroescavadora» también vale
  function parecida(a,b){
    if(a===b)return true;const n=a.length,m=b.length;if(Math.min(n,m)<6||Math.abs(n-m)>1)return false;
    let i=0;while(i<n&&i<m&&a[i]===b[i])i++;const x=a.slice(i),y=b.slice(i);return x.slice(1)===y||y.slice(1)===x||x.slice(1)===y.slice(1);
  }
  const puntos=(q,claves)=>claves.split(' ').reduce((s,c)=>{const w=raiz(plano(c).replace('!',''));return s+(q.some(x=>parecida(x,w))?c.endsWith('!')?2:1:0)},0);

  let caja,lista,campo,pista,boton,titulo,subtitulo,paso=null,preguntas=[],tienda=null,charla=[],ia=null,voz=false,micro=null,viva=null,calificado=false,turno=0,tram=null,sabe=[],delicado=[],fallos=0;const habladas=[];
  const quieto=matchMedia('(prefers-reduced-motion:reduce)'),espera=ms=>new Promise(r=>setTimeout(r,ms));
  const boto=(t,hacer,clase='')=>{const b=nodo('button',t,clase);b.type='button';b.addEventListener('click',()=>hacer(b));return b};
  const guardar=()=>{try{sessionStorage.setItem('th-chat',JSON.stringify({abierto:!caja.hidden,charla:charla.slice(-24),viva:viva&&{llave:viva.llave,ultimo:viva.ultimo},calificado}))}catch{/* el celular no deja guardar */}};
  function pistas(l){pista.replaceChildren(...l.map(t=>boto(t,()=>manda(t))));pista.hidden=!l.length}
  const abajo=b=>{lista.scrollTop=b?Math.max(0,Math.min(lista.scrollHeight,b.offsetTop-12)):lista.scrollHeight};
  function burbuja(de,quien){const b=nodo('div',null,'burbuja '+de);b.append(nodo('span',quien||(de==='yo'?'Usted: ':'Asistente: '),'oculto'));lista.append(b);return b}
  const ponTexto=(b,texto)=>{b.querySelectorAll('p').forEach(x=>x.remove());b.append(...texto.split('\n').filter(x=>x.trim()).map(l=>nodo('p',l)))};
  // El texto sale palabra por palabra. Si la persona pidió menos movimiento, sale de una vez
  async function escribe(b,texto){
    if(quieto.matches){ponTexto(b,texto);return}
    const l=texto.split(/(?<=\s)/),paso=Math.max(1,Math.ceil(l.length/45));b.classList.add('escribiendo');for(let i=paso;i<l.length+paso;i+=paso){ponTexto(b,l.slice(0,i).join(''));abajo(b);await espera(22)}b.classList.remove('escribiendo');
  }
  function remata(b,{links=[],tarjeta,tema,menu}){
    if(menu)b.append(nodo('div',null,'menutramites',...TRAMITES.LISTA.map(([g,l])=>nodo('div',null,'',nodo('b',g),nodo('div',null,'chatlinks',...l.map(([t,k])=>boto(t,()=>k?abre(k):manda(t),'tecla')))))));
    if(tarjeta)b.append(tarjetaOrden(tarjeta));
    if(links.length){const f=nodo('div',null,'chatlinks');for(const [t,u,m] of links){if(u.startsWith('tramite:')){f.append(boto(t,()=>abre(u.slice(8)),'tecla'));continue}const a=u==='wa'?wa(t,m||'Hola, TODOHIDRAULICOS. '):enlace(t,u,'');a.className='';if(u.startsWith(RAIZ))a.addEventListener('click',()=>{if(innerWidth<900)cerrar(false)});f.append(a)}b.append(f)}
    if(tema){const f=nodo('div',null,'sirvio',nodo('span','¿Le sirvió?')),di=v=>{bd('chat_calificar',{p_clase:'util',p_valor:v,p_tema:tema}).catch(()=>{});f.replaceChildren(nodo('span',v?'Gracias por contarnos.':'Gracias. Una persona le puede ayudar mejor.'));if(!v)pistas(['Hablar con una persona'])};f.append(boto('Sí',()=>di(1)),boto('No',()=>di(0)));b.append(f)}
  }
  function pinta(m){const b=burbuja(m.de,m.quien);ponTexto(b,m.texto);remata(b,{...m,tema:null});pistas(m.sigue||[]);return b}
  // Los teléfonos y las órdenes que escribe el cliente no quedan guardados ni en su celular
  const anota=(m,secreto)=>{if(!secreto){const {de,texto,links,sigue,menu}=m;charla.push({de,texto,links,sigue,menu});guardar()}};
  async function dice(texto,links=[],sigue=[],{secreto,tarjeta,tema,menu}={}){
    const m={de:'el',texto,links,sigue,tarjeta,tema,menu};pistas([]);lista.querySelector('.pensando')?.remove();lista.setAttribute('aria-busy','true');const b=burbuja('el');anota(m,secreto);await escribe(b,texto);remata(b,m);pistas(sigue);lista.setAttribute('aria-busy','false');abajo(b);return b;
  }
  // ---------- Trámites: se llenan con lo que el cliente ya contó en la charla ----------
  const NOMBRES=[['Retroexcavadora',/\bretro\w*/],['Motoniveladora',/\bmotoniveladora/],['Minicargador',/\bminicargador/],['Excavadora',/\bexcavadora/],['Bulldózer',/\bbull?dozer/],['Montacargas',/\bmontacarga/],['Volqueta',/\bvolqueta/],['Tractor',/\btractor/],['Grúa',/\bgrua/],['Martillo neumático',/\bmartillo/],['Bomba o cilindro hidráulico',/\b(cilindro|bomba)/]];
  function contado(){
    const dijo=charla.filter(m=>m.de==='yo'&&m.texto!==TODO&&!MENU.has(m.texto)).slice(-8).map(m=>m.texto).reverse(),que=dijo.map(t=>NOMBRES.find(n=>n[1].test(plano(t)))?.[0]).find(Boolean);
    const falla=dijo.find(t=>FALLAS.some(f=>f[0]===t)||!pideTramite(t)&&!/[¿?]/.test(t)&&t.length>8&&FALLAS.some(f=>puntos(palabras(t).filter(w=>!VACIAS.has(w)).map(raiz),f[1])));
    const u=plano(dijo[0]),n=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'].findIndex(d=>new RegExp(`\\b${d}\\b`).test(u));return {equipo:que,falla,dia:n>0?n:null};
  }
  async function abre(k){paso=null;lista.querySelector('.pensando')?.remove();try{await tram.abrir(k,contado())}catch{await dice('No pude consultar en este momento. Revise su internet o llámenos.',[LLAMAR,['WhatsApp','wa']],INICIO.slice(0,4))}}

  // ---------- La orden dentro del chat: una línea con las etapas y la máquina en la que va ----------
  function tarjetaOrden(o){
    const va=PASOS.findIndex(x=>x[0]===o.estado),t=nodo('div',null,'ordenchat'),l=nodo('ol');l.style.setProperty('--va',va);
    PASOS.forEach(([,,c],i)=>{const x=nodo('li',c,i<=va?'hecho':'');if(i===va)x.setAttribute('aria-current','step');l.append(x)});
    const im=document.createElement('img');im.src=RAIZ+'/img/mini.webp';im.alt='';im.className='va';im.style.setProperty('--va',va);
    t.append(nodo('div',null,'ordencab',nodo('b',o.nombre),nodo('span',PASOS[va][1],o.estado==='listo'||o.estado==='entregado'?'bien':'')),nodo('div',null,'pasoschat',l,im));return t;
  }

  const PASOS=[['recibido','Recibido en el taller','Recibido'],['diagnostico','En diagnóstico','Diagnóstico'],['reparacion','En reparación','Reparación'],['listo','Listo para entregar','Listo'],['entregado','Entregado','Entregado']];
  async function orden(t){
    const n=t.replace(/\D/g,'');
    if(!paso.numero){if(!n||n.length>7){await dice('Escriba solo el número de la orden. Está en el recibo: OT-0001.',[],['Dejarlo así']);return}paso.numero=+n;await dice('Ahora escriba el teléfono que dejó al entregar el equipo.',[],['Dejarlo así']);return}
    if(n.length<7){await dice('Ese teléfono está incompleto. Escríbalo otra vez.',[],['Dejarlo así']);return}
    const num=paso.numero;paso=null;
    const o=await bd('consultar_orden',{p_numero:num,p_telefono:t});
    if(!o){await dice('No encontré una orden con ese número y ese teléfono. Revíselos o llámenos.',[LLAMAR],['Cómo va mi orden']);return}
    const e=PASOS.find(x=>x[0]===o.estado)?.[1],dia=f=>fecha(new Date(+new Date(f)-5*36e5),{day:'numeric',month:'long'});
    if(!e)return dice('Esa orden fue anulada. Llámenos si tiene dudas.',[LLAMAR],[],{secreto:true});
    return dice(o.entregada?`Se entregó el ${dia(o.entregada)}.`:o.estado==='listo'?`Recójalo en ${o.sede==='sur'?'la Sede Sur, Calle 4 Sur N.º 3A-07':'Calle 2 No. 3-06 Esquina'}. ${horario().texto}`:o.prometida?`Entrega estimada: ${fecha(new Date(o.prometida),{day:'numeric',month:'long'})}.`:`Lo recibimos el ${dia(o.recibida)}. Todavía no tiene fecha de entrega.`,
      [LLAMAR,ir('Ver más de mi orden','#orden')],[],{secreto:true,tarjeta:{nombre:[o.equipo,o.marca].filter(Boolean).join(' ')||'Su equipo',estado:o.estado}});
  }
  async function repuesto(t){
    const q=palabras(t).filter(w=>w.length>2&&!VACIAS.has(w)).map(raiz).filter(w=>!/^(repuesto|comprar|venden|tienda|disponible|precio|buscar|busco|vale|cuanto|cuesta)$/.test(w));
    if(!q.length){paso={que:'repuesto'};await dice('¿Qué repuesto busca? Escriba el nombre, la marca o el código.',[ir('Ver la tienda','/tienda')],['Dejarlo así']);return}
    paso=null;tienda??=await bd('tienda');
    const l=tienda.filter(x=>{const d=plano([x.nombre,x.marca,x.codigo].join(' '));return q.every(w=>d.includes(w))});
    if(l.length){await dice(`Encontré ${l.length===1?'este producto':l.length+' productos'}:\n`+l.slice(0,4).map(x=>`• ${[x.nombre,x.marca].filter(Boolean).join(' · ')}: ${x.precio?plata(x.precio):'precio por WhatsApp'}, ${x.hay?'disponible':'agotado'}`).join('\n'),[['Verlo en la tienda',p('/tienda?q='+encodeURIComponent(l[0].nombre))]],['Buscar otro repuesto']);return}
    await dice('No lo veo en la tienda de la página, pero en el almacén puede haber más. Pregunte por WhatsApp con una foto de la placa o de la pieza.',[['Preguntar por WhatsApp','wa',`Hola, TODOHIDRAULICOS. Busco este repuesto: ${t}`],ir('Ver la tienda','/tienda')],['Buscar otro repuesto']);
  }
  const verFalla=([t,,c,cuida])=>dice(`${t}. Puede ser: ${c}.\nMientras tanto: ${cuida}\nLa causa definitiva se conoce al revisar el equipo.`,[['Cotizar esta falla','tramite:cotizar'],AGENDAR,ir('Ver todas las fallas','/ayuda#fallas')],[],{tema:'falla'});

  // ---------- IA: manda la charla y va pintando lo que llega ----------
  async function conIA(t){
    if(ia!==true)return false;const c=new AbortController();let reloj=setTimeout(()=>c.abort(),9000),b=null,todo='';
    const limpio=()=>todo.replace(/\n?\s*#{1,2}[^\n]*$/,'').replace(/\*\*/g,'').trim();
    try{
      const r=await fetch('/api/asistente',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({charla:[...charla.slice(-6).filter(m=>m.texto!==t||m.de!=='yo'),{de:'yo',texto:t}].map(({de,texto})=>({de,texto:texto.slice(0,300)}))}),signal:c.signal});
      if(!r.ok||!r.body){if(r.status===503){ia=false;titulo.textContent='Asistente';subtitulo.textContent='Respuestas automáticas'}return false}
      const l=r.body.getReader(),d=new TextDecoder();
      for(;;){const {done,value}=await l.read();if(done)break;clearTimeout(reloj);reloj=setTimeout(()=>c.abort(),9000);todo+=d.decode(value,{stream:true});if(!limpio())continue;
        if(!b){lista.querySelector('.pensando')?.remove();lista.setAttribute('aria-busy','true');b=burbuja('el');b.classList.add('escribiendo')}ponTexto(b,limpio());abajo(b)}
    }catch{/* se cortó: si alcanzó a decir algo completo se deja; si no, responde lo de siempre */}
    clearTimeout(reloj);lista.setAttribute('aria-busy','false');b?.classList.remove('escribiendo');
    if(limpio().length<8){b?.remove();return false}
    // Los botones salen solo de la lista de la página: la IA escoge el tema, no la dirección
    const temas=(/#{1,2}\s*([a-z, ]+)\s*$/.exec(todo)?.[1]||'').split(/[, ]+/).map(k=>TEMAS.find(x=>x[0]===k)).filter(Boolean).slice(0,2),links=[],sigue=[];
    for(const x of temas){if(x[0]==='orden')sigue.push('Cómo va mi orden');else if(x[0]==='persona')sigue.push('Hablar con una persona');else if(x[0]==='falla')sigue.push('Mi máquina falla');else if(x[0]==='repuestos')sigue.push('Buscar un repuesto');else for(const k of x[3]||[])if(links.length<3&&!links.some(y=>y[0]===k[0]))links.push(k)}
    const m={de:'el',texto:limpio(),links,sigue,tema:temas[0]?.[0]||'otro'};anota(m);remata(b,m);pistas(sigue);abajo(b);return true;
  }

  // Lo que hizo el asistente queda anotado sin datos personales, para que la empresa le enseñe
  const apunta=(clase,t,motivo)=>{bd('asistente_anota',{p_clase:clase,p_pregunta:t.slice(0,300),p_motivo:motivo||null}).catch(()=>{})};
  const clavesDe=t=>[...new Set(palabras(t).filter(w=>w.length>2&&!VACIAS.has(w)).map(raiz))];
  // Busca en lo que la empresa le enseñó: la pregunta igual, o el párrafo del documento que más se parece
  function aprendido(q){
    let m=null;for(const d of sabe){const t=clavesDe(d.t),n=t.filter(y=>q.some(z=>parecida(z,y))).length;if(n>=Math.min(2,t.length)&&n/t.length>=.6&&(!m||n/t.length>=m[0]))m=[n/t.length+1,d.x.length>420?mejorParrafo(d.x,q)||d.x.slice(0,400):d.x]}
    if(m)return m[1];if(q.length<2)return null;for(const d of sabe){const x=mejorParrafo(d.x,q);if(x)return x}return null;
  }
  function mejorParrafo(x,q){let m=null;for(const p of x.split(/\n+|(?<=\.)\s+(?=[A-ZÁÉÍÓÚÑ¿])/)){const w=clavesDe(p),n=q.filter(z=>w.some(y=>parecida(z,y))).length;if(n>=2&&n/q.length>=.6&&(!m||n>m[0]))m=[n,p.trim()]}return m&&m[1].slice(0,420)}
  const afan=()=>charla.filter(m=>m.de==='yo').slice(-3).some(m=>/\b(rapido|urgente|afan|ya mismo|de una|corto)\b/.test(plano(m.texto)));
  async function responde(t){
    if(/^(dejarlo asi|cancelar|salir)$/.test(plano(t).trim())){paso=null;return dice('Listo. ¿Le ayudo con otra cosa?',[],INICIO)}
    if(/^buscar (un|otro) repuesto$/i.test(t)){paso=null;return repuesto('')}
    if(/^hablar con una persona$/i.test(t)){paso=null;return persona()}
    if(MENU.get(t))return abre(MENU.get(t));
    if(t===TODO){paso=null;return dice('Todo esto lo puede hacer aquí mismo. Toque lo que necesite.',[],[],{menu:true})}
    const q=palabras(t).filter(w=>!VACIAS.has(w)).map(raiz),todas=palabras(t).map(raiz);
    const f=FALLAS.map(x=>[puntos(q,x[1])*2,x]).sort((a,b)=>b[0]-a[0])[0],temas=TEMAS.map(x=>[puntos(todas,x[1]),x]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]),mejor=temas[0],herida=temas.find(x=>x[1][0]==='herida');
    // Una herida va antes que todo, también en medio de otra pregunta
    if(herida&&herida[0]>=2&&(f[0]||/aceite|presion|sangr|duele|chorro|entro|hirio|queme|accident/.test(plano(t)))){paso=null;const h=herida[1];return dice(h[2],h[3])}
    if(!(mejor?.[1][0]==='emergencia'&&mejor[0]>=2)){const k=pideTramite(t);if(k)return abre(k)}
    if(paso?.que==='orden')return /\d/.test(t)||!mejor||mejor[0]<2?orden(t):(paso=null,responde(t));
    if(paso?.que==='repuesto')return repuesto(t);
    const ot=/\bot[\s-]*0*(\d{1,7})\b/i.exec(t);if(ot){paso={que:'orden',numero:+ot[1]};return dice('Escriba el teléfono que dejó al entregar el equipo.',[],['Dejarlo así'])}
    // Las preguntas que la empresa ya respondió en el panel
    const propia=preguntas.map(x=>{const w=[...new Set(palabras(x.pregunta).filter(y=>y.length>2&&!VACIAS.has(y)).map(raiz))],n=w.filter(y=>q.some(z=>parecida(z,y))).length;return [w.length?n/w.length:0,n,x]}).sort((a,b)=>b[0]-a[0])[0];
    const quiere=INICIO.includes(t)||MENU.has(t),del=!quiere&&delicado.some(d=>{const w=clavesDe(d);return w.length&&w.every(y=>q.some(z=>parecida(z,y)))});
    if(del){apunta('delicada',t);return dice('Esa respuesta se la da una persona del taller, para no decirle algo equivocado.',[['Preguntar por WhatsApp','wa','Hola, TODOHIDRAULICOS. '+t.slice(0,300)],LLAMAR],['Hablar con una persona'])}
    const ens=!quiere&&q.length?aprendido(q):null;if(ens){apunta('aprendida',t);return dice(ens,[],['Cotizar','Hablar con una persona'],{tema:'pregunta'})}
    if(propia&&propia[1]>=2&&propia[0]>=.6)return dice(propia[2].respuesta,[],['Horario','Cotizar'],{tema:'pregunta'});
    // Escribió el nombre de un producto de la tienda
    if(q.length>1&&tienda?.some(x=>{const d=plano([x.nombre,x.marca,x.codigo].join(' '));return q.every(w=>d.includes(w))}))return repuesto(t);
    if(mejor?.[1][0]==='persona'&&mejor[0]>=2)return persona();
    // Los botones, la orden y las emergencias no esperan a la IA
    const fijo=INICIO.includes(t)||MENU.has(t)||FALLAS.some(x=>x[0]===t)||/^(emergencia|orden)$/.test(mejor?.[1][0])&&mejor[0]>=2;
    if(!fijo&&await conIA(t)){fallos=0;return}
    // Nombrar la máquina o el sistema no le gana a la falla: «mi volqueta no levanta» pregunta por la falla
    const rival=temas.find(x=>!/^(maquinas|motores|hidraulico|neumatico|saludo)$/.test(x[1][0]));
    if(f[0]&&f[0]>=(rival?.[0]||0)&&!/^(horario|sedes)$/.test(mejor?.[1][0]))return verFalla(f[1]);
    // Una sola palabra floja en una pregunta larga no alcanza para responder
    if(!mejor||mejor[0]<2&&q.length>2){
      if(t.trim().length>2){try{tienda??=await bd('tienda');if(q.length&&tienda.some(x=>{const d=plano([x.nombre,x.marca,x.codigo].join(' '));return q.every(w=>w.length>2&&d.includes(w))}))return repuesto(t)}catch{/* sin conexión: sigue con la respuesta de siempre */}}
      apunta('no_supo',t);fallos++;
      return dice(fallos>1?'Tampoco lo sé, y no quiero hacerle perder tiempo. Lo mejor es que hable con una persona.':'Eso no lo sé responder. Una persona del taller sí le puede ayudar.',[['Preguntar por WhatsApp','wa','Hola, TODOHIDRAULICOS. '+t.slice(0,300)],LLAMAR,['Dejar la pregunta','tramite:pregunta']],['Hablar con una persona',...INICIO.slice(0,4)]);
    }
    const [,[k,,r,links=[],sigue=[]]]=mejor;
    if(k==='orden'){paso={que:'orden'};return dice('Escriba el número de la orden. Está en el recibo que le dimos: OT-0001.',[],['Dejarlo así'])}
    if(k==='repuestos')return repuesto(t);
    if(k==='persona')return persona();
    if(k==='falla')return dice('¿Qué le pasa a la máquina? Escoja lo que más se parezca o escríbalo.',[],FALLAS.map(x=>x[0]));
    fallos=0;const rr=typeof r==='function'?r():r;if(afan()&&rr.length>160)return dice(rr.match(/^[^.!?]+[.!?](?:[^.!?]+[.!?])?/)?.[0]||rr,links,sigue,{tema:/^(saludo|gracias)$/.test(k)?null:k});
    return dice(rr,links,sigue,{tema:/^(saludo|gracias)$/.test(k)?null:k});
  }
  // ---------- Hablar con una persona: nombre, fila y conversación ----------
  const SINGENTE=()=>dice(`En este momento no hay nadie del taller conectado en el chat. ${horario().texto}`,[['Escribir por WhatsApp','wa'],LLAMAR,LLAMENME],INICIO.slice(0,4));
  function persona(){
    apunta('persona',charla.filter(m=>m.de==='yo').at(-1)?.texto||'Pidió una persona');
    lista.querySelector('.pensando')?.remove();pistas([]);const f=nodo('form',null,'burbuja el pidepersona'),c=(t,n,max,g)=>{const i=document.createElement('input');i.name=n;i.required=true;i.maxLength=max;i.autocomplete=n==='nombre'?'given-name':'off';i.placeholder=g;return nodo('label',t,'',i)};
    const si=document.createElement('input');si.type='checkbox';si.required=true;si.name='si';const nota=nodo('p',null,'avisochat');nota.setAttribute('role','alert');const ok=nodo('button','Entrar a la fila');ok.type='submit';
    const ult=charla.filter(m=>m.de==='yo'&&!INICIO.includes(m.texto)).at(-1)?.texto||'',n=c('Su nombre','nombre',60,''),q=c('Qué necesita','que',300,'');q.lastChild.value=/persona|asesor|humano/i.test(ult)?'':ult;
    f.append(nodo('p','Lo comunico con alguien del taller.'),n,q,nodo('label',null,'acepta',si,nodo('span','Autorizo a TODOHIDRAULICOS S.A.S. a guardar esta charla para atenderme (Ley 1581 de 2012).')),ok,boto('Ahora no',()=>{f.remove();pistas(INICIO)},'otro'),nota);
    f.addEventListener('submit',async e=>{e.preventDefault();ok.disabled=true;nota.textContent='';try{const l=await bd('chat_pedir',{p_nombre:n.lastChild.value.trim(),p_mensaje:q.lastChild.value.trim(),p_autorizo:si.checked});f.remove();viva={llave:l,ultimo:0};guardar();enVivo()}
      catch(x){if(x.message==='nadie'||/chat_pedir/.test(x.message)){f.remove();SINGENTE()}else{ok.disabled=false;nota.textContent=x.message==='demasiadas_solicitudes'?'Ya pidió varias charlas. Escríbanos por WhatsApp.':x.message==='datos_invalidos'?'Escriba su nombre y qué necesita.':'No se pudo conectar. Revise su internet.'}}});
    lista.append(f);abajo(f);if(innerWidth>=900)n.lastChild.focus({preventScroll:true});
  }
  const reloj=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
  // Mientras espera: puesto real en la fila. El tiempo que falta solo sale si hay charlas anteriores para calcularlo
  function fila(e){
    let f=lista.querySelector('.fila-chat');if(!f){f=nodo('div',null,'fila-chat',nodo('div',null,'anillo',nodo('b'),nodo('small')),nodo('div',null,'',nodo('b'),nodo('p'),boto('Salir de la fila',()=>termina())));f.setAttribute('role','status');lista.append(f);abajo()}
    const falta=e.espera?Math.max(0,e.espera-e.lleva):null,[a,b]=f.children,pone=(x,t)=>{if(x.textContent!==t)x.textContent=t};pone(a.children[0],reloj(falta??e.lleva));pone(a.children[1],falta==null?'esperando':'aprox.');a.style.setProperty('--va',falta==null?'0%':Math.min(100,Math.round(100*e.lleva/Math.max(1,e.espera)))+'%');
    pone(b.children[0],e.puesto===1?'Sigue usted':`Es el número ${e.puesto} en la fila`);pone(b.children[1],e.hay?'No cierre esta página. Puede escribir mientras tanto.':'La persona se desconectó. Si tarda, escríbanos por WhatsApp.');
  }
  async function enVivo(){
    const mio=++turno;tram.quita();pistas([]);campo.placeholder='Escriba su mensaje';let antes='';
    while(viva&&mio===turno){
      try{
        const e=await bd('chat_ver',{p_llave:viva.llave,p_desde:viva.ultimo});if(!viva||mio!==turno)return;
        if(!e){viva=null;break}
        for(const m of e.mensajes){viva.ultimo=Math.max(viva.ultimo,m.id);const ya=m.cliente?habladas.indexOf(m.texto):-1;if(ya>=0){habladas.splice(ya,1);continue}const b=burbuja(m.cliente?'yo':'el persona',m.cliente?'Usted: ':(e.atiende||'Taller')+': ');ponTexto(b,m.texto);lista.querySelector('.fila-chat')&&lista.append(lista.querySelector('.fila-chat'));abajo()}
        if(e.mensajes.length)guardar();
        if(e.estado==='espera'){titulo.textContent='TODOHIDRAULICOS';subtitulo.textContent='En espera de una persona';fila(e)}else lista.querySelector('.fila-chat')?.remove();
        if(e.estado==='activa'&&antes!=='activa'){titulo.textContent=e.atiende||'Taller';subtitulo.textContent='Una persona del taller le atiende';pistas(['Terminar la charla'])}
        antes=e.estado;if(e.estado==='cerrada'){subtitulo.textContent='La charla terminó';return estrellas(viva.llave)}
      }catch{/* sin internet un momento: vuelve a intentar */}
      await espera(document.hidden?9000:3000);
    }
    if(mio===turno)normal();
  }
  function normal(){campo.placeholder='Escriba su pregunta';lista.querySelector('.fila-chat')?.remove();titulo.textContent=ia?'Asistente con IA':'Asistente';subtitulo.textContent=ia?'Responde con inteligencia artificial':'Respuestas automáticas';pistas(INICIO.slice(0,4))}
  async function termina(){const l=viva?.llave;turno++;viva=null;guardar();if(l)await bd('chat_terminar',{p_llave:l}).catch(()=>{});lista.querySelector('.fila-chat')?.remove();estrellas(l)}
  // ---------- Estrellas al terminar ----------
  function estrellas(llave,cierra){
    viva=null;turno++;calificado=true;guardar();pistas([]);const f=nodo('fieldset',null,'notachat',nodo('legend','¿Cómo le atendimos?')),fin=t=>{f.replaceWith(nodo('p',t,'graciaschat'));setTimeout(()=>{if(cierra)cerrar();else normal()},1300)},PAL=['','Muy mal','Mal','Regular','Bien','Excelente'],pal=nodo('p','Toque una estrella');
    const c=nodo('div');for(let i=1;i<=5;i++){const b=boto('★',()=>{(llave?bd('chat_terminar',{p_llave:llave,p_nota:i}):bd('chat_calificar',{p_clase:'estrellas',p_valor:i})).catch(()=>{});fin(`¡Gracias por su nota! ${i} de 5.`)});b.setAttribute('aria-label',`${i} de 5: ${PAL[i]}`);const ver=()=>{[...c.children].forEach((x,k)=>x.classList.toggle('si',k<i));pal.textContent=PAL[i]};b.addEventListener('pointerenter',ver);b.addEventListener('focus',ver);c.append(b)}
    f.append(c,pal,boto('Ahora no',()=>{f.remove();if(cierra)cerrar();else normal()},'otro'));lista.append(f);abajo();
  }

  let ocupado=false;
  // ---------- Notas de voz: la burbuja con el audio, lo que se dijo y la respuesta ----------
  function verMicro(){const m=VOZ.modo(voz),vacio=!campo.value.trim();micro.boton.hidden=!m||!vacio;campo.form.querySelector('[type=submit]').hidden=!!m&&vacio}
  const aviso=t=>{const b=burbuja('el');ponTexto(b,t);abajo()};
  function puedeHablar(){
    if(ocupado)return false;
    if(paso?.que==='orden'){aviso('Por seguridad, ese número escríbalo. Las notas de voz pasan por un servicio de internet.');return false}
    const m=VOZ.modo(voz),k='th-voz-'+m;let si=puedeHablar.si===m;try{si||=localStorage.getItem(k)==='1'}catch{/* pregunta cada vez */}if(si)return true;
    if(lista.querySelector('.permisovoz'))return false;
    const b=burbuja('el');b.classList.add('permisovoz');ponTexto(b,`Para escribir lo que usted dice, el audio se manda ${m==='audio'?'a Groq, un servicio de inteligencia artificial':'al servicio de voz de su navegador'}. La empresa no guarda la grabación. No diga claves, cédulas ni teléfonos.`);
    b.append(nodo('div',null,'chatlinks',boto('Aceptar y grabar',()=>{puedeHablar.si=m;try{localStorage.setItem(k,'1')}catch{/* vale para esta visita */}b.remove();micro.empieza()},'otro'),boto('Ahora no',()=>b.remove(),'otro')));abajo();return false;
  }
  async function hablada(n){
    if(n.texto)return manda(n.texto);
    if(ocupado)return;ocupado=true;micro.boton.disabled=true;const b=burbuja('yo');b.classList.add('convoz');b.append(VOZ.reproductor(n));ponTexto(b,'Escribiendo lo que dijo…');abajo();let t='',falla='';
    try{const r=await fetch('/api/asistente',{method:'POST',headers:{'Content-Type':n.blob.type.split(';')[0]},body:n.blob,signal:AbortSignal.timeout(25000)});if(r.ok)t=(await r.text()).trim().replace(/[.\s]+$/,'').slice(0,300);else{if(r.status===503)voz=false;falla=r.status===429?'Ya mandó muchas notas de voz. Escriba su pregunta.':'Ahora no se pueden escuchar notas de voz. Escriba su pregunta.'}}catch{falla='No se pudo enviar el audio. Revise su internet.'}
    ocupado=false;micro.boton.disabled=false;verMicro();if(!t){ponTexto(b,falla||'No se entendió el audio. Intente de nuevo o escríbalo.');abajo();return}
    b.querySelectorAll('p').forEach(x=>x.remove());b.append(nodo('small','Transcripción'));return manda(t,b);
  }
  async function manda(t,b){
    t=t.trim().slice(0,300);if(!t||ocupado)return;
    if(t==='Terminar la charla')return termina();
    if(viva){if(b){ponTexto(b,t);habladas.push(t);abajo()}try{await bd('chat_escribir',{p_llave:viva.llave,p_texto:t})}catch(x){if(b)habladas.pop();campo.value=t;verMicro();aviso(x.message==='cerrada'?'La charla ya terminó.':'No se envió. Revise su internet y toque Enviar otra vez.')}return}
    ocupado=true;const secreto=paso?.que==='orden'&&/\d/.test(t),m={de:'yo',texto:t};if(b)ponTexto(b,t);else pinta(m);abajo();anota(m,secreto);
    const e=nodo('div',null,'burbuja el pensando');e.setAttribute('aria-hidden','true');e.append(nodo('i'),nodo('i'),nodo('i'));lista.append(e);abajo();await espera(250);
    try{await responde(t)}catch(x){paso=null;await dice(x.message==='demasiadas_consultas'?'Hizo muchas consultas seguidas. Espere una hora o llámenos.':'No pude consultar en este momento. Revise su internet o llámenos.',[LLAMAR,['WhatsApp','wa']],INICIO.slice(0,4))}
    e.remove();ocupado=false;
  }
  // La burbuja crece hasta volverse el chat, y al cerrar vuelve a su tamaño
  function cerrar(foco=true){
    micro.cancela();
    const fin=()=>{caja.hidden=true;caja.classList.remove('seva');document.documentElement.classList.remove('conchat')};if(quieto.matches)fin();else{caja.classList.add('seva');setTimeout(fin,190)}
    boton.setAttribute('aria-expanded','false');try{const g=JSON.parse(sessionStorage.getItem('th-chat'))||{};sessionStorage.setItem('th-chat',JSON.stringify({...g,abierto:false}))}catch{/* nada que guardar */}
    if(foco)setTimeout(()=>boton.focus(),200);
  }
  function abrir(foco=true){caja.classList.remove('seva');caja.hidden=false;document.documentElement.classList.add('conchat');boton.setAttribute('aria-expanded','true');guardar();abajo();
    // En el celular no se abre el teclado de una vez: taparía media pantalla
    if(foco)(innerWidth<900?caja:campo).focus({preventScroll:true})}
  const alCerrar=()=>!calificado&&!viva&&charla.filter(m=>m.de==='yo').length>2&&!lista.querySelector('.notachat')?estrellas(null,true):cerrar();
  function armar(b){
    boton=b;let antes={};try{antes=JSON.parse(sessionStorage.getItem('th-chat'))||{}}catch{/* empieza de cero */}
    caja=nodo('section',null,'chat');caja.id='chat';caja.hidden=true;caja.tabIndex=-1;caja.setAttribute('role','dialog');caja.setAttribute('aria-labelledby','chattitulo');
    const logo=nodo('span',null,'chatlogo'),im=document.createElement('img');im.src=RAIZ+'/img/mini.webp';im.alt='';im.width=192;im.height=144;logo.append(im);
    const t=nodo('h2','Asistente');t.id='chattitulo';titulo=t;const x=boto('×',alCerrar,'chatcerrar');x.setAttribute('aria-label','Cerrar el asistente');subtitulo=nodo('small','Respuestas automáticas');
    const cab=nodo('div',null,'chatcab',logo,nodo('div',null,'',t,subtitulo),x);
    lista=nodo('div',null,'charla');lista.setAttribute('role','log');lista.setAttribute('aria-label','Conversación');lista.tabIndex=0;pista=nodo('div',null,'pistas');tram=TRAMITES.crear({lista,dice,abajo,pistas,INICIO});
    const f=nodo('form',null,'escribe'),l=nodo('label','Escriba su pregunta','oculto');campo=document.createElement('input');campo.id='chatcampo';campo.maxLength=300;campo.autocomplete='off';campo.enterKeyHint='send';campo.placeholder='Escriba su pregunta';l.htmlFor='chatcampo';
    const m=nodo('button','Enviar');m.type='submit';f.addEventListener('submit',e=>{e.preventDefault();if(ocupado||micro.graba())return;const v=campo.value;campo.value='';verMicro();manda(v)});
    micro=VOZ.microfono({capa:caja,barra:f,modo:()=>VOZ.modo(voz),antes:puedeHablar,fin:hablada,aviso});f.append(l,campo,m,micro.boton);campo.addEventListener('input',verMicro);verMicro();
    caja.append(cab,lista,pista,f);caja.addEventListener('keydown',e=>{if(e.key==='Escape'){if(micro.graba())micro.cancela();else cerrar()}});b.after(caja);
    charla=Array.isArray(antes.charla)?antes.charla:[];calificado=!!antes.calificado;
    if(charla.length)charla.forEach(pinta);else{const h={de:'el',texto:'Hola. ¿En qué le ayudo?',sigue:INICIO};charla.push(h);pinta(h)}
    fetch('/api/asistente').then(r=>r.json()).then(r=>{ia=r.ia===true;voz=r.voz===true;verMicro();if(ia&&!viva){t.textContent='Asistente con IA';subtitulo.textContent='Responde con inteligencia artificial'}}).catch(()=>{ia=false});
    contenido().then(c=>{preguntas=c?.preguntas||[]}).catch(()=>{});bd('tienda').then(l=>{tienda=l}).catch(()=>{});bd('saber_asistente').then(x=>{sabe=x?.sabe||[];delicado=x?.delicado||[]}).catch(()=>{});
    if(antes.viva?.llave){viva={llave:antes.viva.llave,ultimo:0};enVivo()}
  }
  // Un botón de la página abre el trámite: espera a que termine el saludo
  async function tramite(k){for(let i=0;i<50&&(ocupado||lista.getAttribute('aria-busy')==='true');i++)await espera(100);if(!viva)return abre(k)}
  return {armar,abrir,cerrar,tramite,abierto:()=>!!caja&&!caja.hidden};
})();
