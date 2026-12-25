// Chat de la página: los clientes que esperan, contestarles y ver cómo califican al asistente
let charlasP=[],notasP={},charlaAbierta=null,relojCharla=null,avisadas=new Set(),vuelta=0;
const atiendeChat=()=>!!sesion&&!viendoComo&&!desconectado&&rol!=='tecnico'&&menuDe().includes('buzon'),disponible=()=>APARATO.chat!==false;
const hace=t=>{const m=Math.floor((Date.now()-new Date(t))/6e4);return m<1?'hace un momento':m<60?`hace ${m} min`:momento(t)};
function sonarChat(){try{sonido??=new AudioContext();for(const [f,d] of [[660,0],[880,.16]]){const o=sonido.createOscillator(),g=sonido.createGain();o.frequency.value=f;g.gain.setValueAtTime(.12,sonido.currentTime+d);g.gain.exponentialRampToValueAtTime(.001,sonido.currentTime+d+.3);o.connect(g).connect(sonido.destination);o.start(sonido.currentTime+d);o.stop(sonido.currentTime+d+.3)}}catch{/* sin sonido en este aparato */}vibrar([80,60,80])}
async function traerCharlas(){
  clearTimeout(relojCharla);const mia=++vuelta;
  if(atiendeChat()&&!$('#panel').hidden)try{
    const r=await api('POST','/rest/v1/rpc/chat_panel',{p_disponible:disponible()});if(mia!==vuelta)return;
    charlasP=Array.isArray(r?.charlas)?r.charlas:[];notasP=r||{};
    const nuevas=charlasP.filter(c=>!c.cerrada_en&&!c.tomada_en&&!avisadas.has(c.id));nuevas.forEach(c=>avisadas.add(c.id));
    if(nuevas.length&&disponible()){sonarChat();tostar(`${nuevas[0].nombre} quiere hablar en el chat de la página.`)}
    pintarCharlas();if(charlaAbierta)await leerCharla();
  }catch{/* sin conexión: vuelve a intentar */}
  relojCharla=setTimeout(traerCharlas,charlaAbierta?4000:vista==='buzon'||charlasP.some(c=>!c.cerrada_en)?8000:25000);
}
function pintarCharlas(){
  const n=charlasP.filter(c=>!c.cerrada_en&&!c.tomada_en).length,b=document.querySelector('nav [data-vista=buzon]');let g=b.querySelector('.cuenta');if(!n)g?.remove();else{g??=b.appendChild(el('span',{className:'cuenta'}));g.textContent=n;g.setAttribute('aria-label',`${n} en el chat`)}
  if(vista!=='buzon')return;const caja=$('#charlas');caja.hidden=!atiendeChat();if(caja.hidden)return;
  const ab=charlasP.filter(c=>!c.cerrada_en).reverse(),ya=charlasP.filter(c=>c.cerrada_en),x=notasP.notas||{},u=notasP.util||{};
  const f=c=>fichita(c.nombre,c.cerrada_en?c.nota?c.nota+' de 5':'Terminada':c.tomada_en?'Hablando':'Esperando',[c.ultimo&&(c.ultimo.cliente?'':'Taller: ')+c.ultimo.texto,`${c.cerrada_en?'Terminó':'Llegó'} ${hace(c.cerrada_en||c.creada_en)}${c.atiende?' · '+nombreDe(c.atiende):''}${!c.cerrada_en&&!c.conectado?' · Ya no está en la página':''}`],boton(c.cerrada_en?'Leer':c.tomada_en?'Seguir la charla':'Atender',()=>abrirCharla(c.id),c.cerrada_en||c.tomada_en?'':'fuerte'));
  caja.replaceChildren(el('h2',{textContent:'Chat de la página'}),el('label',{className:'si'},el('input',{type:'checkbox',checked:disponible(),onchange:e=>{guardarGusto({chat:e.target.checked});tostar(e.target.checked?'Los clientes ya pueden hablar con usted.':'Los clientes no le pueden escribir por el chat.');traerCharlas()}}),el('span',{textContent:'Puedo atender el chat mientras tenga el panel abierto'})),
    el('div',{className:'lista'},...ab.length?ab.map(f):[vacio('Nadie está esperando en el chat.')]),
    el('p',{className:'nota',textContent:[x.n?`Nota del chat: ${numero(+x.promedio)} de 5, con ${x.n} ${+x.n===1?'calificación':'calificaciones'}`:'Todavía nadie ha calificado el chat',(+u.si||+u.no)&&`Al ${Math.round(100*u.si/(+u.si+ +u.no))} % le sirvió la respuesta del asistente`,`La IA respondió ${notasP.ia_hoy||0} preguntas en las últimas 24 horas`].filter(Boolean).join('. ')+'.'}),
    ...ya.length?[el('details',{},el('summary',{textContent:`Charlas terminadas esta semana (${ya.length})`}),el('div',{className:'lista'},...ya.slice(0,30).map(f)))]:[]);
}
function abrirCharla(id){
  const c=charlasP.find(x=>x.id===id);if(!c)return;
  const l=el('div',{className:'hilo',role:'log','aria-label':'Conversación con '+c.nombre,tabIndex:0}),t=el('textarea',{rows:2,maxLength:600,id:'respuestachat'}),err=el('p',{className:'error',role:'alert'}),viva=!c.cerrada_en;
  const manda=async(texto,cerrar=false)=>{err.textContent='';try{await api('POST','/rest/v1/rpc/chat_responder',{p_id:id,p_texto:texto||null,p_cerrar:cerrar});if(texto)t.value='';if(cerrar){X.close();tostar('Charla terminada.')}await traerCharlas()}catch(e){err.textContent={otra_persona:'Otra persona ya la está atendiendo.',cerrada:'El cliente ya terminó la charla.'}[e.message]||{otra_persona:'Otra persona ya la está atendiendo.',cerrada:'El cliente ya terminó la charla.'}[e.codigo]||mensaje(e)}};
  const envia=el('form',{className:'responde',onsubmit:e=>{e.preventDefault();const v=t.value.trim();if(v)manda(v)}},el('label',{},'Su respuesta',t),el('div',{className:'par'},...['¡Hola! Ya le ayudo.','¿Me envía una foto por WhatsApp al 315 854 0467?'].map(x=>boton(x,()=>{t.value=x;t.focus()}))),el('button',{type:'submit',className:'fuerte',textContent:'Enviar'}));
  t.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&matchMedia('(pointer:fine)').matches){e.preventDefault();envia.requestSubmit()}});
  detalle(c.nombre,[],viva?[boton('Terminar la charla',()=>manda('',true))]:[],l,...viva?[envia,err]:[]);charlaAbierta={id,ultimo:0,l};if(viva&&!c.tomada_en)manda('');else traerCharlas();if(viva)t.focus();
}
async function leerCharla(){
  const a=charlaAbierta;if(!a||!X.open||!a.l.isConnected){charlaAbierta=null;return}
  const m=await api('POST','/rest/v1/rpc/chat_leer',{p_id:a.id,p_desde:a.ultimo});if(charlaAbierta!==a||!Array.isArray(m))return;const suena=a.ultimo&&m.some(x=>x.cliente);
  for(const x of m){if(x.id<=a.ultimo)continue;a.ultimo=x.id;a.l.append(el('div',{className:x.cliente?'suyo':'mio'},el('p',{textContent:x.texto}),el('small',{textContent:`${x.cliente?'Cliente':nombreDe(x.autor)||'Taller'} · ${hace(x.en)}`})))}
  if(m.length)a.l.scrollTop=a.l.scrollHeight;if(suena)sonarChat();
  const c=charlasP.find(x=>x.id===a.id);if(c?.cerrada_en&&!a.fin){a.fin=true;const r=X.querySelector('.responde');if(r){r.remove();X.querySelector('.par').replaceChildren();a.l.append(vacio('La charla terminó.'))}}
}
X.addEventListener('close',()=>{charlaAbierta=null});
MODULOS.push([pintarCharlas,[]]);relojCharla=setTimeout(traerCharlas,4000);
