// Los trámites dentro del chat: agendar, cambiar la visita, cotizar, quejas y lo demás que el cliente puede pedir
// Nombre, teléfono, dirección y códigos van directo a la base de datos: no quedan guardados en el celular ni pasan por la IA
'use strict';
const TRAMITES=(()=>{
  const {nodo,wa,enlace,bd,contenido,dia,plata}=TH;
  const LISTA=[
    ['Visitas',[['Agendar visita','agendar'],['Ver o cambiar mi visita','visita']]],
    ['Mi equipo',[['Mi máquina falla'],['Cómo va mi orden'],['Voy en camino con un equipo','llegada'],['Calificar el servicio','calificar'],['Revisar un documento','documento']]],
    ['Precios y repuestos',[['Cotizar','cotizar'],['Buscar un repuesto'],['Separar un repuesto','reserva'],['Avíseme cuando llegue','avisame'],['Precio por volumen','volumen']]],
    ['Hablar con nosotros',[['Hablar con una persona'],['Que me llamen','llamada'],['Hacer una pregunta','pregunta'],['Poner una queja','queja'],['Ver la respuesta','respuesta']]],
    ['Empresas y trabajo',[['Convenio','convenio'],['Ser proveedor','proveedor'],['Vender o buscar una máquina','maquina'],['Capacitaciones','capacitacion'],['Trabajar con ustedes','trabajo']]],
    ['Información',[['Horario'],['Sedes'],['Garantía'],['Formas de pago']]],
  ];
  const MAQUINAS=['Retroexcavadora','Excavadora','Motoniveladora','Bulldózer','Montacargas','Volqueta','Bomba o cilindro hidráulico','Equipo neumático','Motor diésel','Equipo Oil & Gas'];
  const SEDES=[['neiva','Neiva, Calle 2'],['sur','Sede Sur']],NOMSEDES=SEDES.map(x=>x[1]);
  const FALLOS={hora_ocupada:'Esa hora se acaba de ocupar. Escoja otra, por favor.',dia_no_disponible:'Ese día ya no está disponible. Escoja otro, por favor.',datos_invalidos:'Revise los datos: el teléfono, el correo y lo que escribió.',
    demasiadas_solicitudes:'Ya hay varias solicitudes suyas. Escríbanos por WhatsApp y le ayudamos.',demasiadas_consultas:'Hizo muchas consultas seguidas. Espere una hora o llámenos.',visita_cerrada:'Esta visita ya no se puede cambiar por aquí. Llámenos al 315 854 0467.',
    falta_autorizacion:'Marque la autorización para poder guardar sus datos.',sin_cupos:'Ya no quedan cupos suficientes para ese curso.',curso_cerrado:'Ese curso ya no recibe inscripciones.'};
  // Lo mismo que la página de solicitudes: [título, qué contar, campos [clave, etiqueta, opciones o vacío, obligatorio], nota]
  const PIDE={
    llamada:['Que me llamen','Sobre qué quiere hablar',[['cuando','A qué hora',['Lo antes posible','En la mañana','Al mediodía','En la tarde']]],'Llamamos en horario de oficina.'],
    pregunta:['Hacer una pregunta','Su pregunta',[],'Si le sirve a otros, publicamos la pregunta y la respuesta sin su nombre ni su teléfono.'],
    volumen:['Precio por volumen','Qué productos y qué cantidad necesita',[['empresa','Empresa','',1],['frecuencia','Cada cuánto compra',['Una sola vez','Cada mes','Cada tres meses','Otra']]],'Para empresas que compran cantidad.'],
    reserva:['Separar un repuesto','Qué repuestos quiere que le guardemos',[['recoge','Cuándo pasa por él',['Hoy','Mañana','En dos días']],['sede','Dónde lo recoge',NOMSEDES]],'Le confirmamos por WhatsApp si lo hay y hasta cuándo se lo guardamos.'],
    avisame:['Avíseme cuando llegue','Algo más que debamos saber',[['producto','Qué producto espera','',1]],'Cuando llegue le escribimos por WhatsApp. No tiene que comprarlo.'],
    llegada:['Voy en camino con un equipo','Qué equipo trae y qué le pasa',[['hora','A qué hora llega (aproximada)','',1],['sede','A cuál sede llega',NOMSEDES],['ayuda','¿Necesita grúa o montacargas para bajarlo?',['No','Sí','No estoy seguro']],['ordenv','Número de orden, si ya tiene','']],'Si es una emergencia, llame al 315 854 0467.'],
    convenio:['Convenio para mi empresa','Qué necesita: crédito, contrato de mantenimiento u otro acuerdo',[['empresa','Empresa','',1],['nit','NIT',''],['maquinas','Cuántas máquinas tiene','']],'Enviarla no da crédito todavía: la administración la revisa y le responde.'],
    proveedor:['Quiero ser proveedor','Qué vende y en qué condiciones',[['empresa','Empresa','',1],['nit','NIT',''],['ciudad','Ciudad','']],'Lo llamamos cuando necesitemos lo que vende.'],
    maquina:['Vender o buscar una máquina','Cuéntenos el estado y lo que incluye',[['trato','Qué quiere hacer',['Vendo','Busco']],['equipo','Qué máquina','',1],['marca','Marca y modelo',''],['ano','Año',''],['municipio','Municipio','',1],['precio','Precio','']],'La revisamos antes de publicarla y no mostramos su teléfono. TODOHIDRAULICOS no vende ni garantiza estas máquinas.'],
  };
  const CLASE={peticion:'Petición',queja:'Queja',reclamo:'Reclamo',sugerencia:'Sugerencia',trabajo:'Solicitud de trabajo',llamada:'Llamada pedida',pregunta:'Pregunta',volumen:'Precio por volumen',reserva:'Repuesto por separar',capacitacion:'Inscripción',convenio:'Convenio',proveedor:'Registro de proveedor',maquina:'Máquina usada',avisame:'Aviso de llegada',llegada:'Equipo en camino'};
  const ESTADO={nueva:'Recibida',proceso:'La estamos revisando',cerrada:'Respondida'};
  const VISITA={solicitada:'Por confirmar: le avisamos por WhatsApp o por teléfono.',confirmada:'Visita confirmada.',cancelada:'Visita cancelada.',terminada:'Visita terminada.'};
  const TELEFONO='\\+?[\\d \\(\\)\\-]{7,20}',CORREO='[^@\\s]+@[^@\\s]+\\.[^@\\s]+';
  const diaLargo=f=>mayus(fecha(new Date(f),{weekday:'long',day:'numeric',month:'long'})),soloNumero=t=>+String(t).replace(/\D/g,'');
  const boton=(t,hacer,clase='otro')=>{const b=nodo('button',t,clase);b.type='button';b.addEventListener('click',()=>hacer(b));return b};

  // ---------- Campos ----------
  function campo(name,etiqueta,o={}){
    const e=o.opciones?nodo('select',null,'',...o.opciones.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return Object.assign(nodo('option',t),{value:v})})):document.createElement(o.largo?'textarea':'input');
    e.name=name;e.required=!!o.req;if(!o.opciones){e.maxLength=o.max||80;e.autocomplete=o.auto||'off';if(o.modo)e.inputMode=o.modo;if(o.tipo)e.type=o.tipo;if(o.forma){e.pattern=o.forma;e.title=o.ayuda||''}if(o.largo)e.rows=3}
    if(o.valor)e.value=o.valor;return nodo('label',etiqueta+(o.req||o.opciones?'':' (opcional)'),'',e);
  }
  const cualMaquina=valor=>{const l=campo('equipo','Máquina o equipo',{req:1,max:60,valor}),d=nodo('datalist',null,'',...MAQUINAS.map(x=>Object.assign(document.createElement('option'),{value:x})));d.id='maquinas-chat';l.lastChild.setAttribute('list',d.id);l.append(d);return l};
  const casilla=(name,texto,req)=>{const i=document.createElement('input');i.type='checkbox';i.name=name;i.required=!!req;return nodo('label',null,'acepta',i,nodo('span',texto))};
  const ficha=(name,valor,texto,leido,clase)=>{const i=document.createElement('input');i.type='radio';i.name=name;i.value=valor;i.required=true;if(leido)i.setAttribute('aria-label',leido);return nodo('label',null,clase,i,...[].concat(texto).map(t=>nodo('span',t)))};
  const elTelefono=(valor,ayuda='Teléfono')=>campo('telefono',ayuda,{req:1,max:20,tipo:'tel',modo:'tel',auto:'tel',forma:TELEFONO,ayuda:'Escriba el teléfono completo, solo con números',valor});

  // Día y hora: una tira que se desliza, sin domingos, festivos ni días llenos
  function agenda(prefiere){
    const tira=nodo('div',null,'tiradias'),horas=nodo('div',null,'horaschat'),nota=nodo('p',null,'nota'),caja=nodo('div',null,'agendachat',nodo('span','Día','rotulo'),tira,nodo('span','Hora','rotulo'),horas,nota);let ocupadas=new Set();
    const de=n=>caja.querySelector(`input[name=${n}]:checked`)?.value;tira.setAttribute('role','radiogroup');tira.setAttribute('aria-label','Día de la visita');horas.setAttribute('role','radiogroup');horas.setAttribute('aria-label','Hora de la visita');
    function verHoras(){const d=de('dia'),h=de('hora');nota.textContent=d?diaLargo(d):'';horas.replaceChildren(...d?horasDe(new Date(d)).map(x=>{const nada=ocupadas.has(d+x),l=ficha('hora',x,HORAS[x],nada?HORAS[x]+', ocupada':'','ficha');l.firstChild.disabled=nada;l.firstChild.checked=!nada&&x===h;return l}):[])}
    function pinta(){
      const antes=de('dia'),l=[];for(let n=1;n<=60;n++){const f=new Date(+hoy+n*DIA),k=clave(f);if(f.getUTCDay()&&!festivos(f.getUTCFullYear()).has(k)&&!horasDe(f).every(h=>ocupadas.has(k+h)))l.push([k,f])}
      const elige=l.find(x=>x[0]===antes)||prefiere!=null&&l.find(x=>x[1].getUTCDay()===prefiere)||l[0];
      tira.replaceChildren(...l.map(([k,f])=>{const x=ficha('dia',k,[fecha(f,{weekday:'short'}).replace('.',''),f.getUTCDate(),fecha(f,{month:'short'}).replace('.','')],diaLargo(k),'dia');x.firstChild.checked=k===elige?.[0];return x}));verHoras();if(!l.length)nota.textContent='No hay días libres. Llámenos al 315 854 0467.';
      const x=tira.querySelector('input:checked')?.parentNode;if(x)tira.scrollLeft=Math.max(0,x.offsetLeft-tira.offsetLeft-60);
    }
    tira.addEventListener('change',verHoras);pinta();
    const refresca=async()=>{try{ocupadas=new Set((await bd('horas_ocupadas')).map(x=>x.fecha+x.hora));pinta()}catch{/* sin conexión: la base valida al enviar */}};refresca();
    return {caja,refresca,dia:()=>de('dia'),hora:()=>de('hora')};
  }
  // La cita en el calendario del celular, con aviso un día antes y dos horas antes
  function calendario({codigo,dia,hora}){
    const u=t=>new Date(t).toISOString().replace(/[-:]|\.\d+/g,''),i=+new Date(`${dia}T${hora}:00-05:00`),limpio=t=>t.replace(/[\\;,]/g,'\\$&');
    const t=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TODOHIDRAULICOS//Visitas//ES','BEGIN:VEVENT',`UID:${codigo}@todohidraulicos`,`DTSTAMP:${u(Date.now())}`,`DTSTART:${u(i)}`,`DTEND:${u(i+72e5)}`,'SUMMARY:Visita técnica de TODOHIDRAULICOS (por confirmar)',`DESCRIPTION:${limpio(`Código ${codigo}. Para cambiarla: ${location.origin}/#cambiar o 315 854 0467`)}`,...['P1D','PT2H'].flatMap(a=>['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Visita técnica de TODOHIDRAULICOS',`TRIGGER:-${a}`,'END:VALARM']),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([t],{type:'text/calendar'}));a.href=url;a.download=`Visita-${codigo}.ics`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }

  function crear({lista,dice,abajo,pistas,INICIO}){
    let abierto=null;const suyo={};// lo último que escribió, para no pedirlo dos veces. Vive solo en la memoria: se borra al recargar
    const quita=()=>{abierto?.remove();abierto=null},termina=()=>{quita();return dice};
    const datosDe=(autoriza='a guardar y usar estos datos solo para atenderme (Ley 1581 de 2012).')=>[campo('nombre','Su nombre',{req:1,max:120,auto:'name',forma:'.*\\S.*\\S.*',ayuda:'Escriba su nombre',valor:suyo.nombre}),elTelefono(suyo.telefono),campo('correo','Correo',{tipo:'email',max:120,auto:'email',forma:CORREO,ayuda:'Escriba el correo completo',valor:suyo.correo}),casilla('autorizo','Autorizo a TODOHIDRAULICOS S.A.S. '+autoriza,true)];

    // Un formulario de uno o varios pasos. Los pasos escondidos no se validan y no pierden lo escrito
    function forma(titulo,pasos,enviar,{ultimo='Enviar',respaldo,alPasar}={}){
      quita();const cab=nodo('b',titulo,'tramitecab');cab.tabIndex=-1;const van=nodo('small'),f=nodo('form',null,'burbuja el tramite',cab,van),aviso=nodo('p',null,'avisochat'),ok=nodo('button','','sigue'),atras=boton('Atrás',()=>ve(paso-1)),pie=nodo('div',null,'pietramite',ok,atras,boton('Dejarlo así',()=>{quita();pistas(INICIO)}));let paso=0,manda=false;
      ok.type='submit';aviso.setAttribute('role','alert');f.setAttribute('aria-label',titulo);const hojas=pasos.map(h=>nodo('fieldset',null,'',...h));f.append(...hojas,aviso,pie);
      const v=n=>{const e=f.elements[n];return e?.type==='checkbox'?e.checked:(e?.value||'').trim()};
      function ve(n,texto=''){paso=n;hojas.forEach((h,i)=>{h.hidden=h.disabled=i!==n});van.hidden=pasos.length<2;van.textContent=`Paso ${n+1} de ${pasos.length}`;atras.hidden=!n;ok.textContent=n===pasos.length-1?ultimo:'Siguiente';aviso.replaceChildren(texto);alPasar?.(n,v);abajo(f);cab.focus({preventScroll:true})}
      f.addEventListener('submit',async e=>{
        e.preventDefault();if(manda)return;if(paso<pasos.length-1)return ve(paso+1);
        manda=true;ok.disabled=true;const antes=ok.textContent;ok.textContent='Enviando…';aviso.replaceChildren();for(const n of ['nombre','telefono','correo'])if(f.elements[n])suyo[n]=v(n);
        try{await enviar(v,{ve,di:t=>{throw Object.assign(new Error('dicho'),{dicho:t})}})}
        catch(x){
          if(x.dicho)aviso.textContent=x.dicho;else if(FALLOS[x.message]){if(!aviso.textContent)aviso.textContent=FALLOS[x.message]}
          else{aviso.textContent=respaldo?'No se pudo enviar desde aquí. Mándelo por WhatsApp: ya está escrito. ':'No pude consultar. Revise su internet e intente de nuevo.';if(respaldo)aviso.append(wa('Enviar por WhatsApp',respaldo(v),''))}
          aviso.scrollIntoView({block:'nearest'});
        }
        manda=false;ok.disabled=false;if(ok.textContent==='Enviando…')ok.textContent=antes;
      });
      pistas([]);abierto=f;lista.append(f);ve(0);return f;
    }
    const recibido=(n,mas='')=>termina()(`Recibido. Su número es ${n}. Guárdelo: con ese número y su teléfono puede ver la respuesta aquí mismo.${mas}`,[],['Ver la respuesta','Todo lo que puedo hacer'],{secreto:true});
    const minimo=(titulo,t)=>t.length>=10?t:`${titulo} desde el asistente. ${t}`.trim();

    // ---------- Visitas ----------
    function agendar(previo){
      const a=agenda(previo.dia),resumen=nodo('p',null,'resumenchat'),lugar=campo('lugar','Ciudad y dirección',{req:1,max:160,auto:'street-address'}),nota=nodo('p',null,'nota');let punto=null;
      nota.setAttribute('role','status');const gps='geolocation' in navigator?boton('Usar mi ubicación',b=>{
        b.disabled=true;nota.textContent='Buscando su ubicación…';
        navigator.geolocation.getCurrentPosition(({coords:c})=>{const m=Math.round(c.accuracy);b.disabled=false;b.textContent='Actualizar ubicación';punto={p_latitud:+c.latitude.toFixed(6),p_longitud:+c.longitude.toFixed(6),p_precision:m};lugar.lastChild.required=m>500;nota.textContent=m>500?'Ubicación poco exacta: escriba también la dirección.':`Ubicación agregada (precisión: unos ${m} metros). La dirección ya no es obligatoria.`},
          e=>{b.disabled=false;nota.textContent=e.code===1?'No hay permiso para ver la ubicación. Escriba la dirección.':'No pudimos encontrar la ubicación. Escriba la dirección.'},{enableHighAccuracy:true,timeout:15000,maximumAge:0});
      }):null;
      const cuando=()=>`${diaLargo(a.dia())}, ${HORAS[a.hora()]}`,porWa=(v,codigo)=>['Hola, TODOHIDRAULICOS. Quiero agendar una visita técnica.','',...codigo?[`Solicitud: ${codigo}`]:[],`Cuándo: ${cuando()}`,`Nombre: ${v('nombre')}`,`Teléfono: ${v('telefono')}`,...v('lugar')?[`Lugar: ${v('lugar')}`]:[],...punto?[`Ubicación: https://www.google.com/maps?q=${punto.p_latitud},${punto.p_longitud}`]:[],`Equipo: ${v('equipo')}`,`Falla: ${v('falla')}`].join('\n');
      forma('Agendar visita',[[a.caja],[cualMaquina(previo.equipo),campo('falla','¿Qué le pasa?',{req:1,largo:1,max:800,valor:previo.falla}),lugar,gps,nota],[resumen,...datosDe(),campo('sede','Sede que le queda mejor',{opciones:SEDES})]],async(v,{ve})=>{
        let codigo;const cita={dia:a.dia(),hora:a.hora()},texto=cuando();
        try{codigo=await bd('solicitar_visita',{p_fecha:cita.dia,p_hora:cita.hora,p_nombre:v('nombre'),p_telefono:v('telefono'),p_correo:v('correo')||null,p_lugar:v('lugar')||null,p_equipo:v('equipo'),p_falla:v('falla'),p_autorizo:v('autorizo'),p_sede:v('sede'),...punto})}
        catch(x){if(x.message==='hora_ocupada'||x.message==='dia_no_disponible'){await a.refresca();ve(0,FALLOS[x.message])}throw x}
        const mensaje=porWa(v,codigo),b=await termina()(`Listo: su visita quedó pedida para el ${texto[0].toLowerCase()+texto.slice(1)}\nSu código es ${codigo}. Guárdelo: con él puede cambiarla o cancelarla.\nEstá por confirmar: le avisamos por WhatsApp o por teléfono.`,[['Mandar fotos por WhatsApp','wa',mensaje]],['Ver o cambiar mi visita','Todo lo que puedo hacer'],{secreto:true});
        b.append(nodo('div',null,'chatlinks',boton('Guardar en mi calendario',()=>calendario({codigo,...cita}),'tecla')));abajo(b);
      },{ultimo:'Pedir la visita',respaldo:v=>porWa(v),alPasar:n=>{if(n===2)resumen.textContent=cuando()}});
    }
    function visita(){
      forma('Ver o cambiar mi visita',[[campo('codigo','Código de la visita',{req:1,max:20}),elTelefono(suyo.telefono,'Teléfono que dejó')]],async(v,{di})=>{
        const quien={p_codigo:v('codigo'),p_telefono:v('telefono')},r=await bd('gestionar_visita',{...quien,p_accion:'ver'});if(!r)di('No encontramos una visita con ese código y ese teléfono. Revíselos o llámenos al 315 854 0467.');
        quita();tarjeta(quien,r);
      },{ultimo:'Buscar'});
    }
    function tarjeta(quien,r,dicho=''){
      const b=nodo('div',null,'burbuja el tarjetavisita',nodo('b',`${diaLargo(r.fecha)}, ${HORAS[r.hora]}`),nodo('p',`${r.equipo}. ${VISITA[r.estado]||''}${r.abierta||/cancelada|terminada/.test(r.estado)?'':' Ya no se puede cambiar por aquí. Llámenos al 315 854 0467.'}`)),aviso=nodo('p',dicho,'nota'),teclas=nodo('div',null,'chatlinks');aviso.setAttribute('role','status');b.append(aviso,teclas);
      const gestiona=async(accion,mas,texto)=>{const n=await bd('gestionar_visita',{...quien,p_accion:accion,...mas});quita();b.remove();tarjeta(quien,n,texto)};
      const normal=()=>teclas.replaceChildren(...r.abierta?[boton('Cambiar el día',()=>{const a=agenda();forma('Cambiar el día de la visita',[[a.caja]],async(v,{ve})=>{try{await gestiona('mover',{p_fecha:a.dia(),p_hora:a.hora()},'Listo: cambiamos su visita. Le confirmamos la nueva hora.')}catch(x){if(x.message==='hora_ocupada'||x.message==='dia_no_disponible'){await a.refresca();ve(0,FALLOS[x.message])}throw x}},{ultimo:'Cambiar'})},'tecla'),boton('Cancelar la visita',()=>{
        aviso.textContent='¿Seguro que quiere cancelarla?';teclas.replaceChildren(boton('Sí, cancelarla',async x=>{x.disabled=true;try{await gestiona('cancelar',{},'Su visita quedó cancelada.')}catch(z){aviso.textContent=FALLOS[z.message]||'No se pudo cancelar. Revise su internet o llámenos.';normal()}},'tecla'),boton('No, dejarla',()=>{aviso.textContent='';normal()},'tecla'));
      },'tecla')]:[],...r.estado==='confirmada'&&r.fecha===clave(hoy)?[boton('Ver por dónde viene el técnico',sigue,'tecla')]:[]);
      async function sigue(x){
        x.disabled=true;const hora=t=>new Date(t).toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour:'numeric',minute:'2-digit'});
        try{const s=await bd('seguir_visita',quien);aviso.replaceChildren(s?.llego?'El técnico ya marcó que llegó.':!s?.va?'El técnico todavía no ha salido. Vuelva a tocar en un rato.':`El técnico va en camino. Salió a las ${hora(s.salio)}${s.minutos?`, a unos ${s.minutos} minutos`:''}. `);if(s?.va&&s.latitud!=null)aviso.append(enlace(`Ver dónde va (${hora(s.en)})`,`https://www.google.com/maps?q=${s.latitud},${s.longitud}`,''))}
        catch(z){aviso.textContent=FALLOS[z.message]||'No pude consultar. Revise su internet.'}x.disabled=false;
      }
      normal();lista.append(b);pistas(['Todo lo que puedo hacer','Hablar con una persona']);abajo(b);
    }

    // ---------- Cotizar y los pedidos que quedan en el buzón de la empresa ----------
    const solicita=(v,clase,mensaje,datos)=>bd('enviar_solicitud',{p_clase:clase,p_nombre:v('nombre'),p_telefono:v('telefono'),p_correo:v('correo'),p_mensaje:mensaje.slice(0,2000),p_datos:datos,p_autorizo:v('autorizo')});
    const firma=(t,v)=>['Hola, TODOHIDRAULICOS. '+t,`Nombre: ${v('nombre')}`,`Teléfono: ${v('telefono')}`].join('\n');
    function cotizar(previo){
      const t=v=>`Cotización. Máquina: ${v('equipo')}. Necesita: ${v('necesita')}. Detalle: ${v('detalle')}`;
      forma('Cotizar',[[cualMaquina(previo.equipo),campo('necesita','Qué necesita',{opciones:['Reparación','Mantenimiento','Repuestos','Fabricar una pieza']}),campo('detalle','Cuéntenos qué le pasa o qué busca',{req:1,largo:1,max:1500,valor:previo.falla})],datosDe()],async v=>{
        const texto=t(v),n=await solicita(v,'llamada',texto,{cuando:'Lo antes posible'});
        await termina()(`Recibido. Su número es ${n}. La cotización sale en menos de 24 horas y le escribimos o lo llamamos.\nSi tiene fotos de la placa o de la falla, mándelas por WhatsApp.`,[['Mandar fotos por WhatsApp','wa',`Hola, TODOHIDRAULICOS. Van las fotos de mi solicitud ${n}. ${texto}`]],['Ver la respuesta','Agendar visita'],{secreto:true});
      },{ultimo:'Pedir cotización',respaldo:v=>firma(t(v),v)});
    }
    function pide(k,previo){
      const [titulo,cuente,campos,nota]=PIDE[k],libre=k==='avisame',datos=v=>Object.fromEntries(campos.map(([c])=>[c,v('x_'+c)]).filter(x=>x[1]));
      const cosas=campos.map(([c,t,op,req])=>campo('x_'+c,t,{opciones:op||null,req,auto:c==='empresa'?'organization':'off',valor:c==='equipo'?previo.equipo:''})),texto=v=>minimo(titulo,v('mensaje'));
      forma(titulo,[[...cosas,campo('mensaje',cuente,{req:!libre,largo:1,max:1900,valor:k==='llegada'?[previo.equipo,previo.falla].filter(Boolean).join(': '):''}),nodo('p',nota,'nota')],datosDe()],async v=>recibido(await solicita(v,k,texto(v),datos(v))),
        {respaldo:v=>firma([titulo+'.',...campos.map(([c,t])=>v('x_'+c)&&`${t}: ${v('x_'+c)}`),v('mensaje')].filter(Boolean).join('\n'),v)});
    }
    async function capacitacion(){
      const l=(await contenido()).cursos.filter(c=>c.quedan!==0);if(!l.length)return dice('En este momento no hay cursos abiertos. Escríbanos y le avisamos cuando haya.',[['Preguntar por WhatsApp','wa','Hola, TODOHIDRAULICOS. Quiero saber cuándo hay capacitaciones.']],INICIO.slice(0,4));
      const n=campo('cuantos','Cuántas personas',{req:1,max:2,modo:'numeric',forma:'[1-9]\\d?',ayuda:'Un número de 1 a 99',valor:'1'});
      forma('Inscribirse a una capacitación',[[campo('curso','Curso',{opciones:l.map(c=>[c.id,`${c.titulo}, ${dia(c.fecha)}`])}),n,campo('mensaje','Algo que debamos saber',{largo:1,max:1900})],datosDe()],async v=>recibido(await solicita(v,'capacitacion',minimo('Inscripción a una capacitación',v('mensaje')),{curso:v('curso'),cuantos:v('cuantos')})));
    }
    function queja(k){
      const trabajo=k==='trabajo',titulo=trabajo?'Trabajar con ustedes':'Poner una queja';
      forma(titulo,[[...trabajo?[]:[campo('clase','Qué es',{opciones:[['queja','Queja'],['reclamo','Reclamo'],['peticion','Petición'],['sugerencia','Sugerencia']]}),campo('orden','Número de orden',{max:30})],campo('mensaje',trabajo?'Qué sabe hacer y cuánta experiencia tiene':'Cuéntenos qué pasó',{req:1,largo:1,max:1900})],datosDe()],async v=>{
        const clase=trabajo?'trabajo':v('clase');recibido(await bd('enviar_pqr',{p_clase:clase,p_nombre:v('nombre'),p_telefono:v('telefono'),p_correo:v('correo'),p_orden:v('orden'),p_mensaje:minimo(CLASE[clase],v('mensaje')),p_autorizo:v('autorizo')}),trabajo?' Si tiene hoja de vida, mándela por WhatsApp al 315 854 0467.':'');
      },{respaldo:v=>firma(`${titulo}. ${v('mensaje')}`,v)});
    }
    function respuesta(){
      forma('Ver la respuesta',[[campo('numero','Número que le dimos',{req:1,max:9,modo:'numeric',forma:'\\d+',ayuda:'Solo números'}),elTelefono(suyo.telefono,'Teléfono que dejó')]],async(v,{di})=>{
        const q=await bd('consultar_pqr',{p_numero:soloNumero(v('numero')),p_telefono:v('telefono')});if(!q)di('No encontramos ese número con ese teléfono.');
        await termina()(`${CLASE[q.clase]||'Solicitud'} número ${q.numero}, enviada el ${fecha(new Date(+new Date(q.creada)-5*36e5),{day:'numeric',month:'long',year:'numeric'})}.\n${ESTADO[q.estado]}.${q.respuesta?'\n'+q.respuesta:' Todavía no hay respuesta.'}`,[],['Hablar con una persona','Todo lo que puedo hacer'],{secreto:true});
      },{ultimo:'Buscar'});
    }
    function calificar(){
      const estrellas=nodo('div',null,'estrellaschat',...[1,2,3,4,5].map(n=>ficha('estrellas',n,'★',n===1?'1 estrella':n+' estrellas','estrella')));estrellas.setAttribute('role','radiogroup');estrellas.setAttribute('aria-label','Cuántas estrellas nos da');
      forma('Calificar el servicio',[[campo('numero','Número de la orden',{req:1,max:12,forma:'(OT|ot|Ot)?[ \\-]*\\d{1,7}',ayuda:'Está en el recibo: OT-0001'}),elTelefono(suyo.telefono,'Teléfono que dejó'),estrellas,campo('comentario','Cómo le fue',{largo:1,max:400}),casilla('publica','Autorizo mostrar mi primer nombre y mi opinión en esta página.')]],async(v,{di})=>{
        const r=await bd('calificar',{p_numero:soloNumero(v('numero')),p_telefono:v('telefono'),p_estrellas:+v('estrellas'),p_comentario:v('comentario')||null,p_autoriza:v('publica')});
        if(r!=='ok')di({orden_no_entregada:'Solo se califican los equipos ya entregados. Revise el número y el teléfono.',ya_califico:'Esa orden ya tiene su calificación. ¡Gracias!'}[r]||FALLOS.datos_invalidos);
        dispatchEvent(new Event('calificado'));await termina()('¡Gracias por calificarnos! Su opinión nos ayuda a mejorar.',[],['Todo lo que puedo hacer'],{secreto:true});
      });
    }
    function documento(){
      forma('Revisar un documento',[[campo('codigo','Código que trae el documento',{req:1,max:14}),nodo('p','Sirve para saber si un recibo, una garantía o un certificado sí es nuestro.','nota')]],async(v,{di})=>{
        const d=await bd('verificar_documento',{p_codigo:v('codigo')});if(!d)di('No encontramos ese código. Revise que esté bien escrito. Si sigue sin salir, llámenos antes de confiar en el documento.');
        await termina()([d.vale?'Sí es un documento de TODOHIDRAULICOS.':'Este documento lo hicimos nosotros, pero ya no está vigente.',d.clase+(d.numero?` número ${String(d.numero).padStart(4,'0')}`:''),d.nombre&&'A nombre de '+d.nombre,d.curso&&'Curso: '+d.curso,d.horas&&`Duración: ${d.horas} horas`,d.equipo&&'Equipo: '+d.equipo,d.fecha&&'Fecha: '+dia(d.fecha.length>10?new Date(+new Date(d.fecha)-5*36e5).toISOString():d.fecha),d.valor!=null&&'Valor: '+plata(d.valor),'Compare estos datos con los del papel. Si no son iguales, el papel fue cambiado.'].filter(Boolean).join('\n'),[],['Todo lo que puedo hacer'],{secreto:true});
      },{ultimo:'Revisar'});
    }
    const HACE={agendar,visita,cotizar,capacitacion,respuesta,calificar,documento,queja:()=>queja('queja'),trabajo:()=>queja('trabajo')};
    const abrir=(k,previo={})=>HACE[k]?HACE[k](previo):PIDE[k]&&pide(k,previo);
    return {abrir,quita,abierto:()=>!!abierto};
  }
  return {crear,LISTA};
})();
