// Piloto automático: mensajes ya escritos, tareas que hace el servidor y el asistente que entiende órdenes habladas o escritas
const TAREA_AUTO={gastos:['Anotar los gastos fijos','El día del cobro los pasa solos a Gastos.'],compras:['Pedir lo que se está acabando','Cada mañana anota en «Solicitudes de compra» lo que llegó al mínimo.'],avisos:['Avisar lo que se vence','A las 7:30 a. m. manda un aviso al celular si hay algo por vencer.'],extrano:['Decirles «lo extrañamos» a los clientes',''],arm:['Hacer seguimiento a las ventas','De lunes a viernes, a las 9 a. m. y a las 3 p. m.: le recuerda la cotización, una sola vez, al cliente que prendió los avisos en su cuenta, y le avisa al equipo si alguien lleva más de dos horas sin respuesta.']};
// Cuántos días sin venir para escribirle. Lo cambia la administración
const reglaDias=()=>fichas.find(f=>f.tipo==='regla'&&f.titulo==='extrano_dias'&&f.estado==='activa'),diasSinVenir=()=>Math.min(730,Math.max(30,+reglaDias()?.datos.dias||90));
const apagadaAuto=k=>fichas.find(f=>f.tipo==='regla'&&f.titulo===k&&f.estado==='activa'&&f.datos.activa===false);
const yaEnviado=(k,dias)=>fichas.some(f=>f.tipo==='enviado'&&f.titulo===k&&f.fecha>suma(HOY(),-dias));
function mensajesListos(){
  const l=[],h=HOY(),T='Le escribimos de TODOHIDRAULICOS.',pon=(k,dias,clase,nombre,tel,porque,texto)=>{if(tel&&!yaEnviado(k,dias))l.push({k,clase,nombre,tel,porque,texto})};
  if(tiene('visitas'))for(const v of visitas.filter(v=>v.estado==='confirmada'&&proximoDia(h).includes(v.fecha)))pon('visita:'+v.id,30,'Visitas que se acercan',v.nombre,v.telefono,`${HORAS[v.hora]} · ${v.equipo}`,`Hola, ${v.nombre}. Le recordamos su visita técnica de TODOHIDRAULICOS ${v.fecha===suma(h,1)?'mañana':'el lunes'} a las ${HORAS[v.hora]}. Si necesita cambiarla: ${location.origin}/#cambiar`);
  if(tiene('equipos'))for(const o of ordenes){
    if(o.estado==='listo')pon('listo:'+o.id,5,'Equipos por recoger',o.nombre,o.telefono,`${ot(o)} · ${o.equipo}`,`Hola, ${o.nombre}. ${T} Su equipo (${o.equipo}, orden ${ot(o)}) está listo para recoger. Atendemos de lunes a viernes de 8 a. m. a 6 p. m. y los sábados de 8 a. m. a 1 p. m.`);
    if(o.estado==='entregado'&&o.entregada_en){const d=diasEntre(enBogota(o.entregada_en),h);if(d>=28&&d<=60)pon('encuesta:'+o.id,90,'Un mes después',o.nombre,o.telefono,`${ot(o)} · ${o.equipo} · entregado hace ${d} días`,`Hola, ${o.nombre}. ${T} Hace un mes le entregamos su equipo (${o.equipo}). ¿Cómo ha funcionado? Si tiene alguna molestia, cuéntenos para revisarla.`)}
  }
  if(tiene('dinero')){
    for(const c of porCliente(deudas()).filter(c=>c.atraso))pon('cobro:'+celular(c.telefono),7,'Cobros vencidos',c.nombre,c.telefono,`Debe ${pesos(c.saldo)}`,`Hola, ${c.nombre}. ${T} Le recordamos un saldo pendiente de ${pesos(c.saldo)}. ¿Nos confirma qué día puede hacer el pago? Si ya lo hizo, no tenga en cuenta este mensaje.`);
    for(const c of cotizas)if(c.estado==='enviada'){const v=suma(enBogota(c.creada_en),c.dias),o=ordenes.find(x=>x.id===c.orden_id);if(o&&enTaller(o)&&v>=h&&v<=suma(h,2)&&c.dias>2)pon('vence:'+c.id,30,'Cotizaciones por vencer',o.nombre,o.telefono,`${cz(c)} · ${pesos(c.total)} · vence el ${fechaDia(v)}`,`Hola, ${o.nombre}. ${T} La cotización ${cz(c)} de su equipo (${o.equipo}) por ${pesos(c.total)} mantiene ese precio hasta el ${fechaDia(v)}. Si nos confirma antes, empezamos de una vez.`)}
    for(const c of cotizas)if(c.estado==='enviada'&&diasEntre(enBogota(c.creada_en),h)>=2){const o=ordenes.find(x=>x.id===c.orden_id);if(o&&enTaller(o)&&suma(enBogota(c.creada_en),c.dias)>suma(h,c.dias>2?2:-1))pon('cotiza:'+c.id,7,'Cotizaciones sin respuesta',o.nombre,o.telefono,`${cz(c)} · ${pesos(c.total)}`,`Hola, ${o.nombre}. ${T} ¿Pudo revisar la cotización ${cz(c)} de su equipo (${o.equipo}) por ${pesos(c.total)}? Quedamos atentos para empezar.`)}
  }
  if(tiene('equipos'))for(const f of deTipo('preventivo'))if(f.fecha<=suma(h,15))pon('prev:'+f.id,15,'Mantenimientos que tocan',f.datos.cliente,f.datos.telefono,`${f.titulo} · ${fechaDia(f.fecha)}`,`Hola, ${f.datos.cliente}. ${T} El ${fechaDia(f.fecha)} le toca mantenimiento a su máquina: ${f.titulo}. ¿Le agendamos la visita? ${location.origin}/#visita`);
  for(const f of fichas){const g=REGLA[f.tipo];if(g?.x7.wa&&g.x7.aviso!=null&&f.estado==='activa'&&f.hasta&&f.hasta<=suma(h,g.x7.aviso)&&libroPuede(f.tipo))pon('libro:'+f.id,5,FICHA[f.tipo].otros,f.datos.cliente||f.titulo,f.datos.telefono,fechaDia(f.hasta),g.x7.wa(f,f.datos))}
  if(tiene('clientes')){const lim=suma(h,-diasSinVenir());for(const c of losClientesTodos().filter(c=>enBogota(c.ultimo)<lim&&!c.ordenes.some(enTaller)).slice(0,20))pon('volver:'+celular(c.telefono),120,'Clientes que no han vuelto',c.nombre,c.telefono,'Última vez: '+fechaDia(enBogota(c.ultimo)),`Hola, ${c.nombre}. Lo extrañamos en TODOHIDRAULICOS. Hace un tiempo no revisamos sus equipos. ¿Quiere que le agendemos un mantenimiento? ${location.origin}/#visita`)}
  return l;
}
// Lo más importante, en frases cortas que también se pueden escuchar
function loImportante(){
  const h=HOY(),l=[],n=(k,uno,varios)=>k&&l.push(`${k} ${k===1?uno:varios}`);
  n(ordenes.filter(o=>enTaller(o)&&o.prioridad==='emergencia').length,'emergencia en el taller','emergencias en el taller');
  n(ordenes.filter(atrasada).length,'equipo está atrasado','equipos están atrasados');n(ordenes.filter(o=>o.estado==='listo').length,'equipo está listo para entregar','equipos están listos para entregar');
  n(visitas.filter(v=>v.fecha===h&&viva(v)).length,'visita para hoy','visitas para hoy');n(visitas.filter(v=>v.estado==='solicitada').length,'visita sin confirmar','visitas sin confirmar');
  if(tiene('dinero')){const v=deudas().filter(x=>x.atraso);if(v.length)l.push(`Hay ${pesos(total(v,x=>x.saldo))} vencidos por cobrar`)}
  if(tiene('inventario'))n(pedido().length,'producto por pedir','productos por pedir');
  const s=fichas.filter(f=>REGLA[f.tipo]?.x7.aprueba&&f.estado==='activa').length;if(jefe())n(s,'solicitud del equipo espera su respuesta','solicitudes del equipo esperan su respuesta');
  return l;
}
function leerVoz(t){if(!window.speechSynthesis)return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t.replace(/\$ ?/g,'').replace(/\n/g,'. '));u.lang='es-CO';speechSynthesis.speak(u)}
function pintarAuto(){
  if(vista!=='automatico'||rol==='tecnico')return;
  const i=loImportante();
  $('#importante').replaceChildren(...i.length?[el('ul',{},...i.map(t=>el('li',{textContent:t}))),...window.speechSynthesis?[boton('Escuchar',()=>leerVoz('Esto es lo más importante de hoy. '+i.join('. ')))]:[]]:[el('p',{textContent:'Todo está al día.'})]);
  const l=mensajesListos(),por=new Map();for(const m of l)por.set(m.clase,[...por.get(m.clase)||[],m]);
  $('#cuantosmensajes').textContent=l.length?`${l.length} ${l.length===1?'mensaje listo':'mensajes listos'}. Toque «Enviar»: se abre WhatsApp con el texto escrito y usted confirma.`:'No hay mensajes por enviar.';
  $('#lmensajes').replaceChildren(...[...por].map(([c,x])=>el('details',{open:por.size<3||abiertas.has('msj:'+c),ontoggle:e=>{abiertas[e.target.open?'add':'delete']('msj:'+c)}},el('summary',{textContent:`${c} (${x.length})`}),el('div',{className:'lista'},...x.slice(0,40).map(m=>{
    const a=wa(m.tel,m.texto);a.textContent='Enviar';a.classList.add('fuerte');const listo=()=>intentar(()=>guardarFicha(null,{tipo:'enviado',titulo:m.k,fecha:HOY(),datos:{}}),'');a.addEventListener('click',()=>{listo()});
    return fichita(m.nombre,'',[m.porque,m.texto],a,boton('No enviar',()=>listo()))})))));
  $('#tareasauto').hidden=!jefe();if(!jefe())return;
  $('#ltareas').replaceChildren(...Object.entries(TAREA_AUTO).map(([k,[t,d]])=>{const off=apagadaAuto(k);const x=k==='extrano';return fichita(t,off?'Apagada':'Encendida',x?`Si pasan ${diasSinVenir()} días sin venir, el celular del cliente recibe un aviso, una sola vez. Llega a quien prendió los avisos en su cuenta en línea. Para los demás queda el mensaje de WhatsApp listo aquí arriba.`:d,...x?[boton('Cambiar los días',()=>formulario('Clientes que dejan de venir',[['dias','Avisarles después de cuántos días sin venir','numero',{req:true,min:30,max:730,paso:1,valor:diasSinVenir()}]],async v=>{const r=reglaDias(),datos={dias:Math.round(v.dias)};await guardarFicha(r||null,r?{datos}:{tipo:'regla',titulo:'extrano_dias',datos})}))]:[],boton(off?'Encender':'Apagar',()=>intentar(()=>off?guardarFicha(off,{estado:'cerrada'}):guardarFicha(null,{tipo:'regla',titulo:k,datos:{activa:false}}),off?'Quedó encendida.':'Quedó apagada.')))}));
  const b=porDias('automatico',fichas.filter(f=>f.tipo==='bitacora'),f=>f.fecha).slice(0,diasDe.automatico?60:8);
  $('#lbitacora').replaceChildren(...b.length?b.map(f=>fichita(fechaDia(f.fecha),'',[f.datos.gastos&&`Gastos anotados: ${f.datos.gastos}`,f.datos.compras&&`Productos pedidos: ${f.datos.compras}`,f.datos.extranos&&`Clientes a los que les dijo «lo extrañamos»: ${f.datos.extranos}`,...hizoArm(f.datos)])):[nadaPorDias('automatico','Todavía no ha hecho nada. Trabaja cada mañana a las 6.')]);
}
MODULOS.push([pintarAuto,[]]);
for(const [s,t] of [['#irgastofijo','gastofijo'],['#irplantillas','mensajewa']])$(s).addEventListener('click',()=>abrirLista(t));

// ---------- El asistente entiende órdenes: recordar, anotar gastos, buscar en las listas y sacar cuentas ----------
const DIAS_VOZ=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'],MESES_VOZ=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
// Devuelve [fecha, texto sin la fecha]
function fechaDicha(t){
  const h=HOY(),q=plano(t),quita=m=>t.slice(0,m.index)+t.slice(m.index+m[0].length);let m;
  if(m=q.match(/\bpasado manana\b/))return [suma(h,2),quita(m)];
  if((m=q.match(/\b(para )?manana\b/))&&!/(por|de|en) la $/.test(q.slice(0,m.index)))return [suma(h,1),quita(m)];
  if(m=q.match(/\b(para )?hoy\b/))return [h,quita(m)];
  if(m=q.match(/\b(?:en|dentro de) (\d{1,3}|un|una|dos|tres) (dia|semana|mes)(?:es|s)?\b/)){const n=+m[1]||{un:1,una:1,dos:2,tres:3}[m[1]];return [m[2]==='mes'?masMeses(h,n):suma(h,n*(m[2]==='semana'?7:1)),quita(m)]}
  if(m=q.match(/\b(?:para )?(?:el )?(\d{1,2}) de ([a-z]+)\b/)){const k=MESES_VOZ.indexOf(m[2]);if(k>=0&&+m[1]>=1&&+m[1]<=31){const f=a=>`${a}-${String(k+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`,a=+h.slice(0,4),d=f(a)<h?f(a+1):f(a);if(clave(new Date(d))===d)return [d,quita(m)]}}
  if(m=q.match(new RegExp(`\\b(?:para )?(?:el )?(?:proximo )?(${DIAS_VOZ.join('|')})\\b`))){const n=(DIAS_VOZ.indexOf(m[1])-new Date(h).getUTCDay()+7)%7||7;return [suma(h,n),quita(m)]}
  return ['',t];
}
function valorDicho(q){
  const m=q.match(/(\d[\d.,]*)\s*(millon(?:es)?|mil\b)?/);if(!m)return 0;
  const decimal=m[2]&&/^\d+[.,]\d{1,2}$/.test(m[1]),n=decimal?+m[1].replace(',','.'):+m[1].replace(/[.,]/g,'');return Math.round(n*(m[2]?.startsWith('millon')?1e6:m[2]?1e3:1));
}
const GASTO_VOZ=[['combustible',/gasolin|acpm|diesel|tanqu|combustib/],['peajes',/peaje|parque/],['viaticos',/almuerz|comida|desayun|hotel|viatic|cena/],['nomina',/nomina|sueldo|salario/],['arriendo',/arriend/],['servicios',/\bluz\b|agua|internet|energia|telefono/],['herramienta',/herramient|broca|llave/],['repuestos',/repuest|sello|empaque|filtro|aceite|tornill|material/]];
const cerrarA=()=>{if(A.open)A.close()};
function ordenHablada(texto){
  const q=plano(texto).trim(),ya=etapaHablada(texto)||armHablado(q);let m;if(ya)return ya;
  if(m=q.match(/^(?:por favor )?(recuerdame|recordarme|recordar|recuerda|hazme acordar|haceme acordar|ponme un recordatorio)\b/)){
    const [f,resto]=fechaDicha(texto.trim().slice(m[0].length)),t=mayus(resto.replace(/\s+/g,' ').trim().replace(/^(de|que|para)\s+/i,'').replace(/[\s,.]+$/,'')).slice(0,120);
    if(t.length<2)return ['¿Qué le recuerdo? Escriba, por ejemplo: «Recuérdame llamar a Juan mañana».'];
    const d=f||suma(HOY(),1);return [`Recordatorio para el ${largo(d).toLowerCase()}: ${t}`,boton('Guardar',e=>{const b=e.currentTarget;b.disabled=true;intentar(()=>guardarFicha(null,{tipo:'recordatorio',titulo:t,hasta:d,persona_id:miId,datos:{}}),'Recordatorio guardado.').then(ok=>{if(ok)b.textContent='Guardado ✓';else b.disabled=false})},'fuerte')];
  }
  if(tiene('gastos')&&!/cuanto|cuanta|\?/.test(q)&&/^(?:hoy |ayer )?(?:gaste|gastamos|pague|pagamos|compre|tanquee|anota(?:r)? (?:un )?gasto|registra(?:r)? (?:un )?gasto)\b/.test(q)){
    const v=valorDicho(q);if(!v)return ['No entendí el valor. Escriba, por ejemplo: «Gasté 50 mil en gasolina».'];
    const c=GASTO_VOZ.find(x=>x[1].test(q))?.[0]||'otro',f=/^ayer|\bayer\b/.test(q)?suma(HOY(),-1):HOY(),medio=/nequi/.test(q)?'nequi':/transfer/.test(q)?'transferencia':/tarjeta/.test(q)?'tarjeta':'efectivo';
    return [`Gasto de ${pesos(v)} en ${GASTO[c].toLowerCase()}. Revíselo antes de guardar.`,boton('Revisar y guardar',()=>{cerrarA();formulario('Anotar gasto',[['valor','Valor','numero',{req:true,min:1,valor:v}],['categoria','Categoría','lista',{de:GASTO,valor:c}],['medio','Cómo se pagó','lista',{de:MEDIOS,valor:medio}],['fecha','Fecha','fecha',{req:true,valor:f}],['nota','Nota','texto',{max:200,valor:texto.trim().slice(0,200)}]],async d=>{const [n]=await api('POST','/rest/v1/gastos',d);gastos.unshift(n);pintarModulos()})},'fuerte')];
  }
  if(tiene('gastos')&&/cuant.*gast/.test(q)){const l=gastos.filter(g=>!g.anulado_en&&g.fecha.slice(0,7)===HOY().slice(0,7)),h=l.filter(g=>g.fecha===HOY());return [`Gastos anotados. Hoy: ${pesos(total(h))}. Este mes: ${pesos(total(l))}.`]}
  return null;
}
const SINONIMO={utilidad:'gane gano ganancia utilidad',salud:'salud negocio',equilibrio:'debo vender perder',flujo:'flujo alcanza plata',pronostico:'pronostico proximo mes vender',ausentes:'clientes vuelven volvieron ausentes',nuevos:'clientes nuevos',abc:'productos importantes venden mas',alcanza:'dias alcanza inventario',prioridad:'arreglar primero prioridad reparar',tiempos:'demora demoran tardamos',maquinas:'maquinas atendemos atendidas',portecnico:'tecnico mejor rinde',promedio:'promedio arreglo cobro',hora:'horas venden vende',impuestos:'impuestos iva',conteo:'contar conteo',incompletos:'productos incompletos',repetidos:'repetidos duplicados',raros:'raros sospechosos'};
const VACIAS=new Set(['vende','vender','venden','client','produc','tecnic','equipo','maquin','negoci','mes','hoy','dia','dias','gastos','inventa','invent']);
function cuentaHablada(q){
  if(!jefe()||!tiene('cifras'))return null;
  const w=claves(q);if(!w.length)return null;
  const [k,n]=Object.entries(ANALISIS).map(([k,x])=>{const s=new Set(claves(x[0]+' '+(SINONIMO[k]||'')));return [k,w.reduce((a,p)=>a+(s.has(p)?VACIAS.has(p)?1:2:0),0)]}).sort((a,b)=>b[1]-a[1])[0];
  if(n<3&&!(n===2&&w.length===1))return null;
  const [t,,hacer]=ANALISIS[k];let r;try{r=hacer(tramo('mes',HOY()),HOY())}catch{return null}
  return [[t+(r.fijo?'.':' (este mes).'),...r.cifras.map(([v,d])=>`${d}: ${v}`),...r.cifras.length||r.lista.length?[]:[r.nada]].join('\n'),...r.lista.slice(0,3),boton('Ver completo',()=>{cerrarA();analisisDe=k;$('#periodoanalisis').value='mes';$('#fechaanalisis').value=HOY();ver('analisis')})];
}
function listaHablada(q){
  const w=claves(q).filter(p=>!/^(muestr|dime|abrir|abre|busca|buscar|lista|listas|ver)$/.test(p));if(!w.length)return null;
  const una=Object.keys(REGLA).filter(libroPuede).map(t=>[t,claves(FICHA[t].otros+' '+FICHA[t].uno)]).filter(([,s])=>w.every(p=>s.includes(p))).sort((a,b)=>a[1].length-b[1].length)[0]?.[0];
  if(una){const l=deTipo(una);return [`${FICHA[una].otros}: ${l.length?l.length+(l.length===1?' anotado.':' anotados.'):'no hay nada anotado.'}`,...l.slice(0,4).map(f=>{const [m,d]=verLibro(f);return fichita(f.titulo,m,d)}),boton('Abrir lista',()=>{cerrarA();abrirLista(una)})]}
  const l=fichas.filter(f=>REGLA[f.tipo]&&f.estado!=='anulada'&&libroPuede(f.tipo)&&(!REGLA[f.tipo].x7.mio||suyaLibro(f))).filter(f=>{const s=claves(FICHA[f.tipo].uno+' '+textoFicha(f));return w.every(p=>s.includes(p))});
  return l.length?['Esto encontré en las listas:',...l.slice(0,5).map(f=>{const [m,d]=verLibro(f);return fichita(`${FICHA[f.tipo].uno}: ${f.titulo}`,m,d,boton('Abrir lista',()=>{cerrarA();abrirLista(f.tipo)}))})]:null;
}
// Hablar con el asistente: se escucha una frase, se responde y se lee la respuesta
$('#hablar').hidden=!Voz;
$('#hablar').addEventListener('click',()=>{
  if(oyendo){oyendo.v.stop();return}
  const v=new Voz(),b=$('#hablar');let dicho='';v.lang='es-CO';
  v.onresult=r=>{dicho=r.results[0][0].transcript.trim()};v.onerror=x=>{if(!['no-speech','aborted'].includes(x.error))tostar(x.error==='not-allowed'?'No hay permiso para usar el micrófono.':'No se pudo escuchar. Intente de nuevo.')};
  v.onend=()=>{oyendo=null;b.textContent='Hablar';b.setAttribute('aria-pressed','false');if(!dicho||!A.open)return;preguntar(dicho.slice(0,200));leerVoz($('#charla').lastElementChild.querySelector('p').textContent)};
  try{v.start();oyendo={v,b};b.textContent='Escuchando…';b.setAttribute('aria-pressed','true')}catch{tostar('No se pudo usar el micrófono.')}
});
A.addEventListener('close',()=>window.speechSynthesis?.cancel());
