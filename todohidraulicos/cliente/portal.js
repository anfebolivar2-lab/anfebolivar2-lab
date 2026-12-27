// Lo que el cliente maneja desde su cuenta: máquinas, obras, solicitudes, gastos, avisos y permisos
let vista='inicio',obraVista='';
const HOYC=()=>local(new Date()),numero2=n=>(+n).toLocaleString('es-CO',{maximumFractionDigits:1}),dinero=()=>cuenta.ve_dinero!==false,otroDia=(f,n)=>clave(new Date(+new Date(f)+n*DIA));
const CLASE={consulta:'Pregunta al taller',recogida:'Recogida de equipo',garantia:'Garantía',credito:'Solicitud de crédito',referido:'Cliente recomendado',video:'Videollamada',tecnico:'Calificación de una visita',traspaso:'Venta de una máquina',cierre:'Cierre de la cuenta',canje:'Cambio de puntos',cancelar:'Cancelar un pedido',falla:'Falla de una máquina',foto:'Foto pedida',mirar:'Ir a ver el equipo',recoger:'Aviso de recogida',retomar:'Trabajo que había aplazado',gracias:'Agradecimiento',datos:'Corrección de datos'},VA={nueva:'Enviada',proceso:'En revisión',cerrada:'Respondida'};
const FALLOP={sin_permiso:'Su enlace no tiene permiso para esto.',datos_invalidos:'Revise los datos.',demasiadas_solicitudes:'Ya envió muchas solicitudes hoy. Escríbanos por WhatsApp.',maquina_ajena:'Esta máquina ya no está en su cuenta.',horas_menores:'Las horas no pueden ser menos que las anotadas antes. Si cambió el horómetro, marque esa casilla.',falta_persona:'Primero pida al taller que agregue a otra persona de su empresa con permiso para revisar o aprobar.',falta_serie:'Esta máquina no tiene número de serie. Pídale al taller que lo anote y vuelva a intentarlo.',ya_pedido:'Ya está pedido. Mírelo en Solicitudes.',ya_es_cliente:'Esa persona ya es cliente de TODOHIDRAULICOS.',ya_referido:'Esa persona ya fue recomendada.',sin_puntos:'No le alcanzan los puntos.',no_suma:'Las partes deben sumar el valor de la orden.',cotizacion_cerrada:'Esta cotización ya fue respondida o venció.',misma_persona:'Usted ya dio la primera aprobación. Falta la de otra persona.',solo_revisa:'Usted puede revisar, pero la aprobación final la da otra persona.',pasa_tope:'El valor pasa de lo que usted puede aprobar.',pedido_cerrado:'Ese pedido ya no se puede cancelar.'};
const falloP=e=>FALLOP[e.message]||e.texto||'No se pudo guardar. Revise internet e intente de nuevo.';

// ---------- Ventana con preguntas ----------
const ventana=nodo('dialog',null,'visor hojita');document.body.append(ventana);ventana.addEventListener('click',e=>{if(e.target===ventana)ventana.close()});ventana.addEventListener('close',()=>ventana.replaceChildren());
function abrirVentana(t,...h){const x=nodo('button','×','cerrar'),n=nodo('h2',t);x.type='button';x.setAttribute('aria-label','Cerrar');x.addEventListener('click',()=>ventana.close());n.id='tituloventana';ventana.setAttribute('aria-labelledby',n.id);ventana.replaceChildren(n,...h,x);if(!ventana.open)ventana.showModal();ventana.scrollTop=0}
// La foto se achica en el celular antes de enviarla
async function fotoChica(archivo,lado,tope){
  let b;try{b=await createImageBitmap(archivo)}catch{throw Object.assign(new Error(),{texto:'Ese archivo no es una foto. Envíe una foto JPG o PNG.'})}
  for(const [k,q] of [[1,.75],[1,.5],[.7,.5],[.5,.45],[.35,.4]]){
    const e=Math.min(1,lado*k/Math.max(b.width,b.height)),c=nodo('canvas');c.width=Math.max(1,Math.round(b.width*e));c.height=Math.max(1,Math.round(b.height*e));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);
    const t=c.toDataURL('image/jpeg',q).split(',')[1];if(t.length<=tope)return t;
  }
  throw Object.assign(new Error(),{texto:'La foto es muy pesada. Intente con otra.'});
}
const verFoto=(i,t,clase='foto')=>{const c=nodo('canvas',null,clase);c.setAttribute('role','img');c.setAttribute('aria-label',t);createImageBitmap(new Blob([Uint8Array.from(atob(i),x=>x.charCodeAt(0))],{type:'image/jpeg'})).then(b=>{c.width=b.width;c.height=b.height;c.getContext('2d').drawImage(b,0,0)}).catch(()=>c.remove());return c};
// campo: [clave, pregunta, tipo, {req,valor,de,max,min,guia}]
function preguntas(t,campos,enviar,{boton='Guardar',nota='',antes=[]}={}){
  const f=nodo('form',null,'form'),leer=[],aviso=nodo('p','','aviso wide'),ok=nodo('button',boton,'btn primary');aviso.setAttribute('role','status');f.noValidate=false;
  for(const [k,texto,tipo,o={}] of campos){
    if(tipo==='si'){const i=nodo('input'),l=nodo('label',null,'autorizo wide',i,nodo('span',texto));i.type='checkbox';i.name=k;i.checked=!!o.valor;i.required=!!o.req;f.append(l);leer.push(()=>[k,i.checked]);continue}
    const i=nodo(tipo==='lista'?'select':tipo==='largo'?'textarea':'input'),l=nodo('label',texto,tipo==='largo'||tipo==='fotos'||o.ancho?'wide':'',i);i.name=k;i.required=!!o.req;
    if(tipo==='lista')for(const [v,x] of Object.entries(o.de)){const p=nodo('option',x);p.value=v;i.append(p)}
    else if(tipo==='fotos'){i.type='file';i.accept='image/*';i.multiple=(o.max||3)>1}
    else if(tipo!=='largo'){i.type={numero:'number',fecha:'date',hora:'time',tel:'tel',correo:'email',mes:'month'}[tipo]||'text';if(tipo==='numero')i.step=o.paso||'any'}
    if(o.min!=null)i.min=o.min;if(o.max!=null&&tipo!=='fotos'){if(['numero','fecha'].includes(tipo))i.max=o.max;else i.maxLength=o.max}if(o.guia)i.placeholder=o.guia;if(o.valor!=null&&tipo!=='fotos')i.value=o.valor;
    f.append(l);leer.push(async()=>{if(tipo==='fotos'){const l=[...i.files];if(l.length>(o.max||3))throw Object.assign(new Error(),{texto:`Envíe máximo ${o.max||3} fotos.`});return [k,await Promise.all(l.map(x=>fotoChica(x,o.lado||1100,o.tope||250000)))]}const v=i.value.trim();return [k,v===''?null:tipo==='numero'?+v:v]});
  }
  if(nota)f.append(nodo('p',nota,'wide'));f.append(aviso,ok);
  f.addEventListener('submit',async e=>{e.preventDefault();if(ok.disabled)return;ok.disabled=true;aviso.textContent='Guardando…';
    try{const d={};for(const l of leer){const [k,v]=await l();d[k]=v}await enviar(d);if(f.isConnected&&ventana.contains(f))ventana.close()}catch(x){aviso.textContent=falloP(x)}ok.disabled=false});
  abrirVentana(t,...antes,f);
}
const repintar=p=>{if(p)portal=p;pintarCuenta(cuenta);$('#pagar').hidden=!cuenta.equipos.some(e=>e.valor>e.pagado);mostrar(vista)};
function avisoCorto(t){let a=$('#dicho');if(!a){a=nodo('p','','dicho');a.id='dicho';a.setAttribute('role','status');document.body.append(a)}a.textContent=t;clearTimeout(a.reloj);a.reloj=setTimeout(()=>{a.textContent=''},6000)}
const guardarP=async(que,k,datos,texto,dicho='Guardado.')=>{repintar(await bd('guardar_portal',{p_enlace:enlace,p_que:que,p_clave:k||null,p_datos:datos||null,p_texto:texto??null}));avisoCorto(dicho)};
async function pedir(clase,ref,mensaje,datos,fotos,dicho){const r=await bd('pedir_portal',{p_enlace:enlace,p_clase:clase,p_ref:ref==null?null:String(ref),p_mensaje:mensaje||'',p_datos:datos||null,p_fotos:fotos?.length?fotos:null});if(r.portal)repintar(r.portal);avisoCorto(dicho||`Enviado. Es la solicitud número ${r.numero}.`);return r}
const conFallo=h=>async e=>{const b=e?.currentTarget;if(b)b.disabled=true;try{await h()}catch(x){avisoCorto(falloP(x))}if(b)b.disabled=false};

// ---------- Máquinas ----------
const claveEq=e=>plano(e.serie)||plano(nombreEq(e));
function flota(){
  const m=new Map(),mia=k=>portal.maquinas.find(x=>x.clave===k)||{clave:k,datos:{}};
  for(const e of [...cuenta.equipos,...portal.heredadas.map(e=>({...e,heredada:true,pagado:0}))]){const k=claveEq(e),x=m.get(k)||m.set(k,{clave:k,nombre:nombreEq(e),serie:e.serie,trabajos:[],...mia(k)}).get(k);x.serie||=e.serie;x.trabajos.push(e)}
  for(const e of extra.flota)if(!m.has(e.clave))m.set(e.clave,{clave:e.clave,nombre:nombreEq(e),serie:e.serie,trabajos:[],...mia(e.clave)});
  for(const x of m.values()){
    x.vendida=portal.vendidas.includes(x.clave);x.apodo=x.datos.apodo||x.nombre;x.obra=x.datos.lugares?.at(-1)?.obra||'';
    x.estado=x.vendida?'vendida':x.trabajos.some(e=>!e.heredada&&e.estado!=='entregado')?'taller':x.datos.uso||'';
    x.gasto=x.trabajos.reduce((a,e)=>a+(+e.valor||0),0);x.horas=servicioDe(x.datos);
  }
  return [...m.values()];
}
const USO={taller:'En el taller',trabajando:'Trabajando',parada:'Parada',vendida:'Vendida','':'Sin marcar'};
// Horómetro: lo que falta para el servicio y la fecha según lo que trabaja por día
function servicioDe(d){
  const l=d.lecturas||[],u=l.at(-1);if(!u)return null;
  const r={h:u.h,f:u.f},p=l[0],dias=(new Date(u.f)-new Date(p.f))/DIA;r.dia=dias>=3?(u.h-p.h)/dias:0;
  if(d.cada){const base=d.ultimo??p.h;r.falta=base+d.cada-u.h;if(r.dia>0&&r.falta>0)r.fecha=otroDia(u.f,Math.min(3650,Math.ceil(r.falta/r.dia)))}
  return r;
}
const textoHoras=s=>!s?'':`Horómetro: ${numero2(s.h)} horas (${dia(s.f)}).`+(s.falta==null?'':s.falta<=0?` Ya le toca servicio: se pasó ${numero2(-s.falta)} horas.`:` Le faltan ${numero2(s.falta)} horas para el servicio${s.fecha?`, más o menos el ${dia(s.fecha)}`:''}.`);
const obras=()=>[...new Set([...portal.ajustes.obras||[],...portal.maquinas.map(m=>m.datos.lugares?.at(-1)?.obra).filter(Boolean)])].sort((a,b)=>a.localeCompare(b));
const obraEn=(m,f)=>(m.datos.lugares||[]).filter(l=>l.desde<=f).at(-1)?.obra||m.datos.lugares?.[0]?.obra||'Sin obra';
function editarMaquina(m){
  const d=m.datos,lo={'':'Sin cambiar',...Object.fromEntries(obras().map(o=>[o,o])),'+':'Otra obra…'};
  preguntas(m.apodo,[['apodo','Cómo le dicen','texto',{max:60,valor:d.apodo,guia:'La amarilla, La 03'}],['codigo','Número interno de su empresa','texto',{max:40,valor:d.codigo,guia:'EQ-014'}],['proyecto','Proyecto o contrato','texto',{max:80,valor:d.proyecto}],['uso','Cómo está','lista',{de:{'':'Sin marcar',trabajando:'Trabajando',parada:'Parada'},valor:d.uso||''}],
    ['horas','Horas que marca hoy','numero',{min:0,max:999999,guia:m.horas?numero2(m.horas.h):''}],['cada','Servicio cada cuántas horas','numero',{min:1,max:20000,valor:d.cada,guia:'250'}],['ultimo','Horas del último servicio','numero',{min:0,max:999999,valor:d.ultimo}],
    ['obra','Dónde está','lista',{de:lo}],['nueva','Si es otra obra, escríbala','texto',{max:80}],['desde','Está allá desde','fecha',{max:HOYC(),valor:HOYC()}],['manual','Dirección del manual en internet','texto',{max:300,valor:d.manual,guia:'https://…',ancho:true}],...m.horas?[['otro','Le cambiaron el horómetro y empezó de nuevo','si']]:[]],
    async r=>{const obra=r.nueva||(r.obra!=='+'?r.obra:null);if(r.manual&&!/^https:\/\//.test(r.manual))throw Object.assign(new Error(),{texto:'La dirección del manual debe empezar por https://'});if(r.obra==='+'&&!r.nueva)throw Object.assign(new Error(),{texto:'Escriba el nombre de la obra.'});await guardarP('maquina',m.clave,{...r,obra,nueva:null})});
}
const SIGNO={bien:'Bien',mal:'Mal',no:'No aplica'},REVISA={aceite:'Aceite',fugas:'Fugas',mangueras:'Mangueras',refrigerante:'Refrigerante',llantas:'Llantas u orugas',luces:'Luces y pito'};
const verRevision=r=>nodo('article',null,'',nodo('h3',mayus(dia(local(r.en)))),nodo('p','La hizo '+r.nombre),...Object.entries(REVISA).filter(([k])=>r.datos[k]==='mal').map(([,t])=>nodo('p','Mal: '+t,'estadito')),...Object.values(r.datos).includes('mal')?[]:[nodo('p','Todo bien')],...r.datos.horas!=null?[nodo('p',`Horómetro: ${numero2(r.datos.horas)}`)]:[],...r.datos.nota?[nodo('p',r.datos.nota)]:[]);
const direccionOperador=c=>`${/vercel\.app$/.test(location.hostname)?location.origin:'https://todohidraulicos.vercel.app'}/m#${c}`;
function pintarQR(m){
  const q=codigoQR(direccionOperador(m.codigo)),c=nodo('canvas',null,'qr'),t=10,x=c.getContext('2d');c.width=c.height=(q.length+8)*t;x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#000';q.forEach((f,i)=>f.forEach((v,j)=>v&&x.fillRect((j+4)*t,(i+4)*t,t,t)));c.setAttribute('role','img');c.setAttribute('aria-label','Código QR del operador');
  hoja.replaceChildren(nodo('div',null,'etiqueta',nodo('h2',m.apodo),...m.serie?[nodo('p','Serie '+m.serie)]:[],c,nodo('p','Apunte la cámara del celular para avisar una falla o hacer la revisión del día.')),
    nodo('p',null,'noimprime',tecla('Volver a mi cuenta',()=>repintar()),tecla('Cambiar el código',conFallo(async()=>{if(!confirm('¿Cambiar el código? El que ya está pegado en la máquina deja de servir.'))return;await guardarP('codigo',m.clave,null,null,'Código nuevo. Imprímalo y péguelo.');pintarQR(flota().find(y=>y.clave===m.clave))})),tecla('Apagar el código',conFallo(async()=>{if(confirm('¿Apagar el código? Los operadores ya no podrán reportar.'))await guardarP('sincodigo',m.clave,null,null,'Código apagado.')}))));
  titulo('Código para el operador');$('#pagar').hidden=true;$('h1').focus();scrollTo(0,0);
}
const verQR=m=>conFallo(async()=>{if(!m.codigo)await guardarP('codigo',m.clave,null,null,'Código listo para imprimir.');pintarQR(flota().find(x=>x.clave===m.clave))});
function vender(m){preguntas('Vendí esta máquina',[['nombre','Nombre del nuevo dueño','texto',{req:true,min:2,max:80}],['telefono','Teléfono del nuevo dueño','tel',{req:true,max:20}],['seguro','El nuevo dueño puede ver los trabajos hechos a esta máquina, sin valores ni datos míos','si',{req:true}]],d=>pedir('traspaso',m.clave,`Vendió ${m.nombre}${m.serie?', serie '+m.serie:''}.`,{nombre:d.nombre,telefono:d.telefono}),{boton:'Pedir el traspaso',nota:'El taller llama a confirmar antes de pasar el historial. Usted conserva sus recibos y sus gastos.'})}
function fichaMaquina(m,historias){
  const b=nodo('div',null,'noimprime acciones'),rev=portal.revisiones.filter(r=>r.clave===m.clave),n=nodo('article',null,'fichamaq',m.foto?verFoto(m.foto,'Foto de '+m.apodo,'retrato'):'',nodo('h3',m.apodo),nodo('p',USO[m.estado],'uso u-'+(m.estado||'nada')));
  if(m.apodo!==m.nombre)n.append(nodo('p',m.nombre));if(m.serie)n.append(nodo('p','Serie '+m.serie));if(m.obra)n.append(nodo('p','Está en: '+m.obra));n.append(...masDeMaquina(m));if(m.horas)n.append(nodo('p',textoHoras(m.horas),m.horas.falta<=0?'estadito':''));if(dinero()&&m.gasto)n.append(nodo('p','Ha invertido en ella '+plata(m.gasto)));
  if(rev[0])n.append(nodo('p',`Última revisión del operador: ${dia(local(rev[0].en))}, ${rev[0].nombre}. ${Object.entries(REVISA).filter(([k])=>rev[0].datos[k]==='mal').map(x=>x[1]+' mal').join(', ')||'Todo bien'}.`));
  if(m.nota)n.append(nodo('p','Nota de su empresa: '+m.nota,'notita'));
  if(!m.vendida){
    b.append(tecla('Horas, obra y datos',()=>editarMaquina(m)),tecla('Avisar una falla',()=>reportarFalla(m)),botonUso(m),tecla(m.codigo?'Código del operador':'Crear código para el operador',verQR(m)));
    const mas=nodo('details',null,'mas',nodo('summary','Más opciones')),o=nodo('div',null,'noimprime acciones');
    o.append(tecla(m.foto?'Cambiar foto':'Poner foto',()=>preguntas('Foto de la máquina',[['foto','Escoja una foto','fotos',{req:true,max:1,lado:640,tope:88000}]],d=>guardarP('foto',m.clave,null,d.foto[0],'Foto guardada.'))),
      tecla('Nota de su empresa',()=>preguntas('Nota de su empresa',[['nota','Qué quiere recordar','largo',{max:2000,valor:m.nota}]],d=>guardarP('nota',m.clave,null,d.nota||''),{nota:'La ven las personas de su empresa que tienen enlace. No sale en el panel del taller.'})),
      ...m.datos.manual?[(()=>{const a=nodo('a','Abrir el manual','btn');a.href=/^https:\/\//.test(m.datos.manual)?m.datos.manual:'#';a.target='_blank';a.rel='noopener noreferrer';return a})()]:[],
      ...rev.length?[tecla('Ver revisiones',()=>abrirVentana('Revisiones de '+m.apodo,nodo('div',null,'tarjetas',...rev.map(verRevision))))]:[],...dinero()?[tecla('¿Reparar o cambiar?',()=>repararOCambiar(m))]:[],tecla('Descargar todo',conFallo(()=>paquete(m))),...portal.principal?[tecla('Vendí esta máquina',()=>vender(m))]:[]);
    mas.append(o);n.append(b,mas);
  }
  const h=historias.find(x=>x.dataset.clave===m.clave);if(h)n.append(h);
  const her=m.trabajos.filter(e=>e.heredada);if(her.length)n.append(nodo('details',null,'historia',nodo('summary',`Trabajos del dueño anterior (${her.length})`),...her.map(e=>nodo('div',null,'servicio',nodo('p',dia(local(e.recibida)),'estadito'),...e.falla?[nodo('p','Falla: '+e.falla)]:[],...e.solucion?[nodo('p','Trabajo hecho: '+e.solucion)]:[]))));
  return n;
}
function repararOCambiar(m){
  const espera=portal.aprobaciones.find(a=>a.estado==='enviada'&&m.trabajos.some(e=>e.orden===a.orden)),r=nodo('p','','estadito');r.setAttribute('role','status');
  const mirar=d=>{const usado=d.arreglo/d.nueva,total=(d.arreglo+m.gasto)/d.nueva;r.textContent=`El arreglo vale el ${Math.round(usado*100)} % de una nueva. Con lo que ya invirtió, el ${Math.round(total*100)} %. `+(usado>.6||total>1.2?'Vale la pena cotizar el cambio.':usado>.35||total>.8?'Está en el límite: pregúntele al taller cuánto le queda de vida.':'Conviene reparar.')};
  preguntas('¿Reparar o cambiar?',[['arreglo','Cuánto vale el arreglo','numero',{req:true,min:1,valor:espera?.total}],['nueva','Cuánto vale una nueva parecida','numero',{req:true,min:1}]],async d=>{mirar(d);ventana.querySelector('form').before(r);throw Object.assign(new Error(),{texto:'Es una guía. La decisión final es suya y de su técnico.'})},{boton:'Comparar',nota:m.gasto?'Hasta hoy ha invertido '+plata(m.gasto)+' en esta máquina.':''});
}
function comparar2(l){
  const a=nodo('select'),b=nodo('select'),t=nodo('div'),caja=nodo('div',null,'form',nodo('label','Una máquina','',a),nodo('label','La otra','',b)),ano=otroDia(HOYC(),-365);
  for(const s of [a,b])s.append(...l.map(m=>{const o=nodo('option',m.apodo);o.value=m.clave;return o}));b.selectedIndex=1;
  const ver=()=>{const x=[a,b].map(s=>l.find(m=>m.clave===s.value)),fila=(n,f)=>nodo('tr',null,'',nodo('td',n),...x.map(m=>nodo('td',f(m))));t.replaceChildren(nodo('table',null,'cuentas',nodo('thead',null,'',nodo('tr',null,'',nodo('th','Dato'),...x.map(m=>nodo('th',m.apodo)))),nodo('tbody',null,'',fila('Trabajos en total',m=>String(m.trabajos.length)),fila('Trabajos en el último año',m=>String(m.trabajos.filter(e=>local(e.recibida)>=ano).length)),...dinero()?[fila('Invertido en total',m=>plata(m.gasto)),fila('Invertido en el último año',m=>plata(m.trabajos.filter(e=>local(e.recibida)>=ano).reduce((s,e)=>s+(+e.valor||0),0))),fila('Promedio por trabajo',m=>plata(m.gasto/Math.max(1,m.trabajos.filter(e=>e.valor).length)))]:[],fila('Horómetro',m=>m.horas?numero2(m.horas.h):'Sin anotar'))))};
  a.addEventListener('input',ver);b.addEventListener('input',ver);ver();return [nodo('h2','Comparar dos máquinas'),caja,t];
}

// ---------- Solicitudes ----------
const elegirMaquina=(m,todas)=>['maquina','Máquina','lista',{de:{...todas?{'':'Otra o ninguna'}:{},...Object.fromEntries(flota().filter(x=>!x.vendida).map(x=>[x.clave,x.apodo]))},valor:m?.clave??''}];
const reportarFalla=m=>preguntas('Avisar una falla',[elegirMaquina(m),['texto','Qué le pasa','largo',{req:true,max:1000}],['fotos','Fotos, máximo 3','fotos',{max:3}]],d=>pedir('falla',d.maquina,d.texto,null,d.fotos),{boton:'Enviar al taller'});
const HORA=v=>['hora','Hora','hora',{req:true,valor:v}],FECHA=()=>['fecha','Día','fecha',{req:true,min:HOYC(),max:otroDia(HOYC(),60),valor:otroDia(HOYC(),1)}];
const pedirRecogida=()=>preguntas('Que recojan mi equipo',[elegirMaquina(null,true),['direccion','Dirección o sitio','texto',{req:true,max:200,ancho:true}],FECHA(),HORA('09:00'),['contacto','Quién lo entrega y su teléfono','texto',{max:120,ancho:true}],['oc','Su número de orden de trabajo o de compra, si lo usa','texto',{max:40,ancho:true}],['texto','Algo que debamos saber','largo',{max:600}],['fotos','Foto del equipo o de su formato','fotos',{max:3}]],d=>pedir('recogida',d.maquina,d.texto,{direccion:d.direccion,fecha:d.fecha,hora:d.hora,contacto:d.contacto,oc:d.oc},d.fotos),{boton:'Pedir la recogida',nota:'El taller le confirma la hora y si tiene costo.'});
const pedirVideo=()=>preguntas('Mostrar la falla por video',[elegirMaquina(null,true),FECHA(),HORA('10:00'),['texto','Qué quiere mostrar','largo',{max:600}]],d=>pedir('video',d.maquina,d.texto,{fecha:d.fecha,hora:d.hora}),{boton:'Pedir la videollamada',nota:'El taller le responde aquí con la hora y el enlace de la reunión.'});
const preguntarOrden=e=>preguntas(`Pregunta sobre la orden ${num(e)}`,[['texto','Qué quiere saber','largo',{req:true,max:1000}]],d=>pedir('consulta',e.orden,d.texto),{boton:'Enviar pregunta',nota:'Queda guardada en la orden y la respuesta le llega a «Solicitudes».'});
const pedirGarantia=e=>preguntas(`Garantía de la orden ${num(e)}`,[['texto','Qué pasó','largo',{req:true,max:1000}],['fotos','Fotos, máximo 3','fotos',{max:3}]],d=>pedir('garantia',e.orden,d.texto,null,d.fotos),{boton:'Reportar'});
function deOrden(e){
  const l=[],c=portal.codigos[e.orden],a=portal.aprobaciones.find(x=>x.orden===e.orden&&x.estado==='enviada'&&x.pasos.length),q=portal.solicitudes.filter(s=>s.orden===num(e)&&s.clase==='consulta');
  if(c)l.push(nodo('p',null,'recogecodigo','Código para recoger: ',nodo('b',c.slice(0,3)+' '+c.slice(3))),nodo('p','Quien venga por el equipo debe mostrar este código.'));
  if(a)l.push(nodo('p',`Ya aprobó ${a.pasos[0].persona}. Falta la aprobación de otra persona.`,'estadito'));
  if(q[0]?.respuesta)l.push(nodo('p','Respuesta del taller: '+q[0].respuesta));
  l.push(...masDeOrden(e),nodo('p',null,'noimprime acciones',tecla('Preguntar al taller',()=>preguntarOrden(e)),...botonesOrden(e)));return l;
}
const conEnlace=t=>{const p=nodo('p','Respuesta: ');for(const x of t.split(/(https:\/\/(?:meet\.google\.com|[\w.-]*zoom\.us|teams\.microsoft\.com|teams\.live\.com|wa\.me)\/\S+)/))if(/^https:/.test(x)){const a=nodo('a',x,'liga');a.href=x;a.target='_blank';a.rel='noopener noreferrer';p.append(a)}else p.append(x);return p};
function verSolicitudes(){
  const l=portal.solicitudes,nom=k=>flota().find(m=>m.clave===k)?.apodo;
  return [nodo('h2','Lo que ha pedido'),nodo('div',null,'tarjetas',...l.length?l.map(s=>nodo('article',null,'',nodo('h3',CLASE[s.clase]),nodo('p',`${VA[s.estado]} · N.º ${s.numero} · ${dia(local(s.creada))}`,'estadito'),...[s.orden&&'Orden '+s.orden,nom(s.clave),s.datos.fecha&&`${mayus(dia(s.datos.fecha))}${s.datos.hora?', '+s.datos.hora:''}`,s.datos.direccion,s.datos.valor&&`${plata(s.datos.valor)} a ${s.datos.plazo} días`,s.datos.nombre&&`${s.datos.nombre} · ${s.datos.telefono}`,s.datos.puntos&&`${s.datos.puntos} puntos`,s.datos.oc&&'Su orden: '+s.datos.oc,s.datos.renglon&&'Sobre: '+s.datos.renglon,s.datos.quien&&'Va: '+s.datos.quien,s.datos.correo,s.datos.pedido&&'Pedido PD-'+String(s.datos.pedido).padStart(4,'0'),s.datos.estrellas&&'★'.repeat(s.datos.estrellas),s.mensaje.replace(/^Desde su cuenta en línea\.? ?/,'')].filter(Boolean).map(t=>nodo('p',t)),...s.respuesta?[conEnlace(s.respuesta)]:[])):[nodo('p','Todavía no ha pedido nada.')])];
}

// ---------- Dinero ----------
const conComillas=v=>{const t=String(v??'').replace(/^[=+\-@\t\r]/,"'$&");return /[";\n]/.test(t)?`"${t.replace(/"/g,'""')}"`:t},csv=f=>'\ufeff'+f.map(r=>r.map(conComillas).join(';')).join('\r\n');
function bajar(nombre,datos,tipo){const a=nodo('a'),u=URL.createObjectURL(new Blob([datos],{type:tipo}));a.href=u;a.download=nombre;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4)}
const TABLACRC=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^n>>>1:n>>>1;return n});
// Paquete .zip sin comprimir: las fotos ya vienen comprimidas
function zip(archivos){
  const partes=[],indice=[];let pos=0;const n=(v,t)=>Uint8Array.from({length:t},(_,i)=>v>>>8*i&255),junta=l=>{const r=new Uint8Array(l.reduce((a,x)=>a+x.length,0));let p=0;for(const x of l){r.set(x,p);p+=x.length}return r};
  for(const [nombre,datos] of archivos){const r=new TextEncoder().encode(nombre),d=typeof datos==='string'?new TextEncoder().encode(datos):datos;let c=~0;for(const x of d)c=c>>>8^TABLACRC[(c^x)&255];c=~c>>>0;
    const comun=[n(20,2),n(0x800,2),n(0,2),n(0,2),n(33,2),n(c,4),n(d.length,4),n(d.length,4),n(r.length,2),n(0,2)],cab=junta([n(0x04034b50,4),...comun,r]);partes.push(cab,d);indice.push(junta([n(0x02014b50,4),n(20,2),...comun,n(0,2),n(0,2),n(0,2),n(0,4),n(pos,4),r]));pos+=cab.length+d.length}
  const i=junta(indice);return junta([...partes,i,n(0x06054b50,4),n(0,4),n(archivos.length,2),n(archivos.length,2),n(i.length,4),n(pos,4),n(0,2)]);
}
const limpiaHTML=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
async function paquete(m){
  avisoCorto('Preparando el paquete…');
  const f=[],h=limpiaHTML,filas=[['Orden','Recibido','Entregado','Falla','Trabajo hecho',...dinero()?['Valor','Pagado']:[]]],b64=i=>Uint8Array.from(atob(i),x=>x.charCodeAt(0));
  const hojas=m.trabajos.map(e=>{filas.push([num(e),local(e.recibida),e.entregada?local(e.entregada):'',e.falla,e.solucion,...dinero()?[e.valor||'',e.pagado||0]:[]]);return `<section><h2>${h(num(e))} · ${h(dia(local(e.recibida)))}</h2><p>${h(ESTADO[e.estado])}${e.entregada?' el '+h(dia(local(e.entregada))):''}</p>${e.falla?`<p><b>Falla:</b> ${h(e.falla)}</p>`:''}${e.solucion?`<p><b>Trabajo hecho:</b> ${h(e.solucion)}</p>`:''}${dinero()&&e.valor?`<p><b>Valor:</b> ${h(plata(e.valor))}. <b>Pagado:</b> ${h(plata(e.pagado))}</p>`:''}${e.garantia?`<p><b>Garantía hasta el</b> ${h(dia(e.garantia.hasta))}: ${h(e.garantia.cubre)}</p>`:''}</section>`});
  const rev=portal.revisiones.filter(r=>r.clave===m.clave);
  f.push(['informe.html',`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${h(m.apodo)}</title><style>body{font:16px/1.5 Arial;max-width:760px;margin:30px auto;padding:0 16px}section{border-top:1px solid #ccc;margin-top:16px}</style><h1>${h(m.apodo)}</h1><p>${h(m.nombre)}${m.serie?' · Serie '+h(m.serie):''}</p><p>${h(textoHoras(m.horas))}</p><p>TODOHIDRAULICOS S.A.S. · Informe del ${h(dia(HOYC()))}</p>${hojas.join('')}${rev.length?'<h2>Revisiones del operador</h2>'+rev.map(r=>`<p>${h(local(r.en))} · ${h(r.nombre)}: ${h(Object.entries(REVISA).map(([k,t])=>t+' '+(SIGNO[r.datos[k]]||'').toLowerCase()).join(', '))}. ${h(r.datos.nota)}</p>`).join(''):''}</html>`],[dinero()?'trabajos-y-pagos.csv':'trabajos.csv',csv(filas)]);
  if(m.foto)f.push(['foto-de-la-maquina.jpg',b64(m.foto)]);
  for(const a of portal.aprobaciones.filter(a=>m.trabajos.some(e=>e.orden===a.orden)).slice(0,12)){const c=await bd('ver_cotizacion',{p_enlace:a.enlace});if(!c)continue;const z='COT-'+String(c.numero).padStart(4,'0');f.push([z+'.csv',csv([['Trabajo o repuesto','Cantidad','Valor c/u','Total'],...c.items.map(i=>[i.d,i.c,i.v,Math.round(i.c*i.v)]),['Total','','',c.total]])]);(c.fotos||[]).forEach((x,i)=>f.push([`${z}-foto-${i+1}.jpg`,b64(x.i)]))}
  bajar(`${plano(m.apodo)||'maquina'}-TODOHIDRAULICOS.zip`,zip(f),'application/zip');avisoCorto('Paquete descargado.');
}
const barra=(t,v,max,nota='')=>{const p=nodo('progress');p.max=Math.max(1,max);p.value=v;p.setAttribute('aria-label',t);return nodo('div',null,'renglon',nodo('span',t),nodo('b',plata(v)),p,...nota?[nodo('small',nota)]:[])};
function verDinero(partes){
  const l=flota(),ano=HOYC().slice(0,4),gastos=l.flatMap(m=>m.trabajos.filter(e=>e.valor).map(e=>({m,v:+e.valor,f:local(e.recibida)}))),mios=gastos.filter(g=>g.f.slice(0,4)===ano),usado=mios.reduce((a,g)=>a+g.v,0),r=[...partes.debe];
  const porMaquina=l.filter(m=>m.gasto).sort((a,b)=>b.gasto-a.gasto);
  if(porMaquina.length)r.push(nodo('h2','Gasto por máquina'),nodo('div',null,'barras',...porMaquina.map(m=>barra(m.apodo,m.gasto,porMaquina[0].gasto))));
  const o=new Map();for(const g of mios){const k=obraEn(g.m,g.f);o.set(k,(o.get(k)||0)+g.v)}
  if([...o.keys()].some(k=>k!=='Sin obra')){const x=[...o].sort((a,b)=>b[1]-a[1]);r.push(nodo('h2',`Gasto por obra en ${ano}`),nodo('div',null,'barras',...x.map(([k,v])=>barra(k,v,x[0][1]))),nodo('p','Cada gasto va a la obra donde estaba la máquina ese día.'))}
  // Lo que conviene reservar: el promedio de un año según lo gastado, con 10 % para imprevistos
  const primero=gastos.map(g=>g.f).sort()[0],meses=primero?Math.max(6,(new Date(HOYC())-new Date(primero))/DIA/30.4):0,sugerido=meses?Math.ceil(gastos.reduce((a,g)=>a+g.v,0)/meses*12*1.1/1e5)*1e5:0,pre=portal.ajustes.presupuesto;
  r.push(nodo('h2','Presupuesto del año'),nodo('div',null,'tarjetas',nodo('article',null,'',...pre?[barra(`Usado en ${ano}`,usado,pre,usado>pre?`Se pasó ${plata(usado-pre)} de los ${plata(pre)}.`:`Le quedan ${plata(pre-usado)} de ${plata(pre)}.`)]:[nodo('p',`En ${ano} ha invertido ${plata(usado)}.`)],...sugerido?[nodo('p',`Según sus trabajos anteriores, conviene reservar unos ${plata(sugerido)} al año.`)]:[],nodo('p',null,'noimprime',tecla(pre?'Cambiar presupuesto':'Poner presupuesto',()=>preguntas('Presupuesto del año',[['presupuesto','Cuánto puede gastar al año','numero',{min:0,valor:pre||sugerido||null}]],d=>guardarCuenta({presupuesto:d.presupuesto})))))));
  if(portal.aprobaciones.length)r.push(nodo('h2','Quién aprobó cada gasto'),nodo('div',null,'tarjetas',...portal.aprobaciones.slice(0,20).map(a=>{const x=nodo('article',null,'',nodo('h3',`COT-${String(a.cotizacion).padStart(4,'0')} · ${plata(a.total)}`),nodo('p','Orden OT-'+String(a.orden).padStart(4,'0')));if(a.pasos.length)x.append(...a.pasos.map(p=>nodo('p',`${p.paso===1?'Primera aprobación':'Aprobación final'}: ${p.persona}, ${dia(local(p.en))}`)));else if(a.estado==='aceptada')x.append(nodo('p',`La aprobó ${a.por||'su empresa'}${a.en?', '+dia(local(a.en)):''}`));if(a.estado==='enviada'){x.append(nodo('p','Falta aprobar','estadito'));const v=nodo('a','Ver y responder','btn');v.href='#cotizacion='+a.enlace;x.append(v)}return x})));
  const anos=[...new Set(portal.facturas.map(f=>local(f.fecha).slice(0,4)))].sort().reverse();
  r.push(nodo('h2','Facturas'),nodo('p',anos.length?'Descargue la lista de facturas de cada año. Para una copia de la factura, escríbanos.':'Todavía no hay facturas en su cuenta.'),nodo('p',null,'noimprime acciones',...anos.map(a=>tecla('Lista de '+a,()=>bajar(`facturas-${a}-TODOHIDRAULICOS.csv`,csv([['Factura','Orden','Fecha','Valor'],...portal.facturas.filter(f=>local(f.fecha).slice(0,4)===a).map(f=>[f.factura,'OT-'+String(f.orden).padStart(4,'0'),local(f.fecha),f.valor??''])]),'text/csv')))));
  if(portal.compras.length)r.push(nodo('h2','Sus pedidos'),nodo('div',null,'tarjetas',...portal.compras.map(p=>{const pedida=portal.solicitudes.some(s=>s.clase==='cancelar'&&s.datos.pedido===String(p.numero)),x=nodo('article',null,'',nodo('h3','Pedido PD-'+String(p.numero).padStart(4,'0')),nodo('p',{pendiente:'Por entregar',entregado:'Entregado',anulado:'Cancelado'}[p.estado],'estadito'),nodo('p',`${mayus(dia(p.fecha))} · ${plata(p.total)}`));if(p.estado==='pendiente')x.append(pedida?nodo('p','Ya pidió cancelarlo. Falta que el taller confirme.'):tecla('Cancelar pedido',conFallo(async()=>{if(!confirm('¿Cancelar este pedido?'))return;const q=await pedir('cancelar',p.numero,'',null,null,' ');avisoCorto(q.listo?'Pedido cancelado.':'Es para hoy y puede ir en camino. El taller le confirma.')})));return x})));
  if(portal.puntos){const p=portal.puntos;r.push(nodo('h2','Sus puntos'),nodo('div',null,'tarjetas',nodo('article',null,'',nodo('h3',`${numero2(p.saldo)} puntos`),nodo('p',`Gana un punto por cada ${plata(p.cada)} que paga desde el ${dia(p.desde)}. Cada punto vale ${plata(p.vale)} de descuento.`),...p.saldo>=1?[nodo('p',null,'noimprime',tecla('Cambiar puntos',()=>preguntas('Cambiar puntos',[['puntos','Cuántos puntos','numero',{req:true,min:1,max:p.saldo,paso:1,valor:p.saldo}]],d=>pedir('canje',null,'',{puntos:d.puntos}),{boton:'Pedir el descuento',nota:`Tiene ${numero2(p.saldo)} puntos, que valen ${plata(p.saldo*p.vale)}. El taller le aplica el descuento en su próximo trabajo.`})))]:[])))}
  r.push(...masDinero(l,gastos));
  r.push(nodo('h2','Más'),nodo('p',null,'noimprime acciones',tecla('Informe del mes',()=>informeMes()),tecla('Pedir crédito',()=>preguntas('Pedir crédito',[['valor','Cuánto necesita','numero',{req:true,min:1000}],['plazo','Para pagar en','lista',{de:{15:'15 días',30:'30 días',45:'45 días',60:'60 días',90:'90 días'},valor:'30'}],['texto','Para qué trabajo o compra','largo',{max:600}],['fotos','Fotos de los documentos, máximo 3','fotos',{max:3,lado:1500}]],d=>pedir('credito',null,d.texto,{valor:d.valor,plazo:d.plazo},d.fotos),{boton:'Enviar solicitud',nota:'Puede adjuntar el RUT y la cámara de comercio. Los documentos solo los abre quien maneja la cartera.'})),tecla('Recomendar a alguien',()=>preguntas('Recomendar a alguien',[['nombre','Nombre','texto',{req:true,max:80}],['telefono','Teléfono','tel',{req:true,max:20}],['acepto','Esa persona me autorizó a dar su teléfono','si',{req:true}]],d=>pedir('referido',null,'',d),{boton:'Recomendar',nota:portal.puntos?.referido?'Su beneficio: '+portal.puntos.referido:'La empresa le cuenta si hay un beneficio por recomendar.'}))));
  return r;
}
function informeMes(mes=HOYC().slice(0,7)){
  const i=nodo('input'),l=flota(),en=f=>f&&local(f).slice(0,7)===mes,hechos=cuenta.equipos.filter(e=>en(e.recibida)||en(e.entregada)),debe=cuenta.equipos.filter(e=>(e.valor||0)>e.pagado),fila=(...x)=>nodo('tr',null,'',...x.map(v=>nodo('td',v)));i.type='month';i.value=mes;i.max=HOYC().slice(0,7);i.addEventListener('change',()=>i.value&&informeMes(i.value));
  const aTiempo=cuenta.equipos.filter(e=>e.entregada&&e.prometida&&en(e.entregada)),bien=aTiempo.filter(e=>local(e.entregada)<=e.prometida).length,tabla=(cab,f)=>nodo('table',null,'cuentas',nodo('thead',null,'',nodo('tr',null,'',...cab.map(c=>nodo('th',c)))),nodo('tbody',null,'',...f)),valor=hechos.filter(e=>en(e.recibida)).reduce((a,e)=>a+(+e.valor||0),0);
  titulo('Informe de '+fecha(new Date(mes+'-15'),{month:'long',year:'numeric'}));$('#pagar').hidden=true;
  hoja.replaceChildren(nodo('p',`${cuenta.nombre||''}. TODOHIDRAULICOS S.A.S.`),nodo('p',null,'noimprime',tecla('Volver a mi cuenta',()=>repintar()),nodo('label','Mes ','mes',i)),nodo('h2','Trabajos'),hechos.length?tabla(['Orden','Estado','Valor'],hechos.map(e=>fila(`${num(e)} · ${nombreEq(e)}`,ESTADO[e.estado],e.valor?plata(e.valor):'Sin valor'))):nodo('p','No hubo trabajos este mes.'),
    nodo('p',`Trabajos que entraron en el mes: ${plata(valor)}.`),...aTiempo.length?[nodo('p',`Entregas a tiempo: ${bien} de ${aTiempo.length}.`)]:[],nodo('h2','Pendientes'),debe.length?tabla(['Orden','Pagado','Falta'],debe.map(e=>fila(`${num(e)} · ${nombreEq(e)}`,plata(e.pagado),plata(e.valor-e.pagado)))):nodo('p','No debe nada.'),...l.filter(m=>m.horas?.falta<=50).map(m=>nodo('p',`${m.apodo}: ${textoHoras(m.horas)}`)),...portal.solicitudes.filter(s=>s.estado!=='cerrada').map(s=>nodo('p',`${CLASE[s.clase]} número ${s.numero}: ${VA[s.estado].toLowerCase()}.`)));
  $('#imprimir').hidden=false;$('h1').focus();scrollTo(0,0);
}

// ---------- Calendario y cumplimiento ----------
function calendario(){
  const t=x=>String(x).replace(/[\\;,]/g,'\\$&').replace(/\n/g,'\\n'),ya=new Date().toISOString().replace(/[-:]|\.\d+/g,''),ev=[];
  const pon=(id,f,hora,s,d)=>{const x=f.replace(/-/g,'');ev.push('BEGIN:VEVENT','UID:'+id+'@todohidraulicos','DTSTAMP:'+ya,...hora?[`DTSTART;TZID=America/Bogota:${x}T${hora.replace(':','')}00`,'DURATION:PT1H']:[`DTSTART;VALUE=DATE:${x}`],'SUMMARY:'+t(s),'DESCRIPTION:'+t(d),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+t(s),'TRIGGER:-P1D','END:VALARM','END:VEVENT')};
  cuenta.visitas.forEach(v=>pon(v.codigo,v.fecha,v.hora,'Visita de TODOHIDRAULICOS',`${v.equipo}. Código ${v.codigo}`));cuenta.mantenimientos.forEach((m,i)=>pon('m'+i+plano(m.maquina)+m.fecha,m.fecha,'','Mantenimiento: '+m.maquina,'Llame al 315 854 0467 para agendar'));flota().filter(m=>m.horas?.fecha).forEach(m=>pon('h'+m.clave,m.horas.fecha,'','Servicio por horas: '+m.apodo,textoHoras(m.horas)));
  if(!ev.length)return avisoCorto('No hay fechas para poner en el calendario.');
  bajar('servicios-TODOHIDRAULICOS.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TODOHIDRAULICOS//ES','CALSCALE:GREGORIAN',...ev,'END:VCALENDAR'].join('\r\n'),'text/calendar');
}
function cumplimiento(){
  const l=cuenta.equipos.filter(e=>e.entregada&&e.prometida),r=portal.solicitudes.filter(s=>s.respondida&&['consulta','falla','garantia'].includes(s.clase)).map(s=>(new Date(s.respondida)-new Date(s.creada))/36e5),h=portal.respuesta_horas,t=[];
  if(l.length)t.push(`Entregas a tiempo: ${l.filter(e=>local(e.entregada)<=e.prometida).length} de ${l.length}.`);
  if(h)t.push(`Tiempo acordado para responderle: ${h} ${h===1?'hora':'horas'}.`+(r.length?` Se cumplió en ${r.filter(x=>x<=h).length} de ${r.length}.`:''));
  else if(r.length)t.push(`Le respondemos en promedio en ${numero2(Math.max(.1,r.reduce((a,x)=>a+x,0)/r.length))} horas.`);
  return t.length?[nodo('h2','Cómo le cumplimos'),...t.map(x=>nodo('p',x))]:[];
}

// ---------- Avisos al celular ----------
const deB64=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),RUTASW='/todohidraulicos/cliente/';
const suscrito=async()=>(await navigator.serviceWorker?.getRegistration(RUTASW))?.pushManager?.getSubscription();
async function avisos(si){
  if(!('serviceWorker' in navigator)||!('PushManager' in window))throw Object.assign(new Error(),{texto:'Este navegador no recibe avisos. En iPhone, primero agregue esta página a la pantalla de inicio.'});
  if(!si){const s=await suscrito();if(s){await bd('avisarme',{p_enlace:enlace,p_destino:s.endpoint,p_si:false});await s.unsubscribe()}await caches.delete('th-cuenta');return}
  if(await Notification.requestPermission()!=='granted')throw Object.assign(new Error(),{texto:'No dio permiso. Actívelo en los ajustes del navegador.'});
  const {publica}=await(await fetch(BD+'/functions/v1/avisos',{headers:{apikey:CLAVE_PUBLICA}})).json(),r=await navigator.serviceWorker.register(RUTASW+'avisos-sw.js');
  if(!r.active)await new Promise(s=>{const w=r.installing||r.waiting;w.addEventListener('statechange',()=>w.state==='activated'&&s())});
  const s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:deB64(publica)});
  try{await bd('avisarme',{p_enlace:enlace,p_destino:s.endpoint,p_si:true})}catch(x){await s.unsubscribe();throw x}
  // Guarda el enlace solo en este celular para abrir la cuenta al tocar el aviso
  await(await caches.open('th-cuenta')).put('/enlace',new Response(enlace));
}
function botonAvisos(){
  const n=nodo('p',null,'noimprime'),b=tecla('Avisarme en este celular',conFallo(async()=>{const ya=!!await suscrito().catch(()=>null);await avisos(!ya);b.textContent=ya?'Avisarme en este celular':'Quitar avisos de este celular';avisoCorto(ya?'Este celular ya no recibe avisos.':'Listo. Este celular ya recibe avisos.')}));
  suscrito().then(s=>{if(s)b.textContent='Quitar avisos de este celular'}).catch(()=>{});n.append(b,nodo('br'),nodo('small','Le avisamos cuando su equipo cambie de etapa, cuando le respondamos y, una sola vez, si lleva mucho tiempo sin venir. Puede quitarlos cuando quiera.'));return n;
}

// ---------- Ajustes ----------
const guardarCuenta=(d,dicho)=>guardarP('cuenta',null,{...portal.ajustes,...d},null,dicho);
function verAjustes(){
  const a=portal.ajustes,l=[],par=(t,x,b)=>nodo('article',null,'',nodo('h3',t),...x.filter(Boolean).map(y=>nodo('p',y)),nodo('p',null,'noimprime',b));
  l.push(par('Cómo avisarle',[{whatsapp:'Por WhatsApp',llamada:'Con una llamada',correo:'Por correo'}[a.avisar]||'Por WhatsApp',a.desde?`No molestar de ${a.desde} a ${a.hasta}`:'A cualquier hora'],tecla('Cambiar',()=>preguntas('Cómo avisarle',[['avisar','Prefiero que me avisen','lista',{de:{whatsapp:'Por WhatsApp',llamada:'Con una llamada',correo:'Por correo'},valor:a.avisar||'whatsapp'}],['desde','No molestar desde','hora',{valor:a.desde}],['hasta','Hasta','hora',{valor:a.hasta}]],d=>{if(!d.desde!==!d.hasta)throw Object.assign(new Error(),{texto:'Ponga las dos horas o deje las dos vacías.'});return guardarCuenta(d)}))));
  l.push(par('Datos para facturar',[a.factnombre,a.factnit&&'NIT o cédula: '+a.factnit,a.factcorreo,a.factdir,!a.factnombre&&'Todavía no los ha puesto.'],tecla('Corregir',()=>preguntas('Datos para facturar',[['factnombre','Nombre o razón social','texto',{max:120,valor:a.factnombre}],['factnit','NIT o cédula','texto',{max:20,valor:a.factnit}],['factcorreo','Correo para la factura','correo',{max:120,valor:a.factcorreo}],['factdir','Dirección','texto',{max:160,valor:a.factdir}]],guardarCuenta))));
  l.push(par('Sus obras',[obras().join(', ')||'Todavía no ha puesto obras.'],tecla('Cambiar obras',()=>preguntas('Sus obras',[['obras','Escriba una obra en cada renglón','largo',{max:3000,valor:obras().join('\n')}]],d=>guardarCuenta({obras:(d.obras||'').split('\n').map(x=>x.trim()).filter(Boolean)})))));
  l.push(...masAjustes(par));
  if(portal.principal){
    l.push(par('Aprobar en dos pasos',[portal.dos_pasos?'Encendido: cada cotización la aprueban dos personas distintas.':'Apagado: una sola persona aprueba.','Para agregar personas o poner un tope a cada una, escríbale al taller.'],tecla(portal.dos_pasos?'Apagar':'Encender',conFallo(()=>guardarCuenta({dos_pasos:!portal.dos_pasos},portal.dos_pasos?'Ahora aprueba una sola persona.':'Ahora aprueban dos personas.')))));
    l.push(par('Cerrar la cuenta',['Se apagan su enlace y los de su empresa. El taller conserva las órdenes y los recibos.'],tecla('Cerrar mi cuenta',conFallo(async()=>{if(!confirm('¿Cerrar la cuenta? Su enlace deja de abrir. Para volver a encenderla tiene que escribirnos.'))return;await bd('pedir_portal',{p_enlace:enlace,p_clase:'cierre',p_ref:null,p_mensaje:'',p_datos:null,p_fotos:null});await avisos(false).catch(()=>{});portal=null;cuentaDe='';titulo('Su cuenta quedó cerrada');hoja.replaceChildren(nodo('p','Gracias por confiar en nosotros. Si quiere volver, escríbanos por WhatsApp.'));$('#pagar').hidden=true}))));
  }else l.push(nodo('article',null,'',nodo('h3','Su permiso'),nodo('p',{aprueba:'Puede aprobar cotizaciones'+(portal.tope?' hasta '+plata(portal.tope):''),revisa:'Puede dar la primera aprobación',nada:'Puede ver, pero no aprobar'}[portal.puede])));
  return [nodo('h2','Ajustes de la cuenta'),nodo('div',null,'tarjetas',...l)];
}

// ---------- Todo junto, en pestañas ----------
const VISTAS={inicio:'Inicio',maquinas:'Máquinas',solicitudes:'Solicitudes',dinero:'Dinero',ajustes:'Ajustes'};
function mostrar(v){vista=v;hoja.querySelectorAll('[data-vista]').forEach(s=>{s.hidden=s.dataset.vista!==v});hoja.querySelectorAll('.pestanas button').forEach(b=>{const si=b.dataset.ir===v;if(si)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});$('#pagar').classList.toggle('oculto',v!=='dinero')}
const pasosDe=c=>{const a=portal?.aprobaciones.find(x=>x.enlace===c);return a?.pasos.length&&a.estado==='enviada'?[nodo('p',`Primera aprobación: ${a.pasos[0].persona}. Falta la aprobación final.`,'estadito')]:[]};
function calificarVisita(v){
  const f=nodo('fieldset',null,'estrellas wide',nodo('legend','¿Cómo le fue con el técnico?')),d=nodo('div');for(let i=1;i<=5;i++){const r=nodo('input'),l=nodo('label','★','',r);r.type='radio';r.name='estrellas';r.value=i;r.required=true;r.setAttribute('aria-label',i+(i===1?' estrella':' estrellas'));d.append(l)}f.append(d);
  d.addEventListener('change',()=>{const n=+d.querySelector(':checked').value;[...d.children].forEach((l,i)=>l.classList.toggle('llena',i<n))});
  preguntas(`Visita del ${dia(v.fecha)}`,[['texto','Qué quiere contarnos','largo',{max:600}]],x=>{const n=+d.querySelector(':checked')?.value;if(!n)throw Object.assign(new Error(),{texto:'Escoja las estrellas.'});return pedir('tecnico',v.codigo,x.texto,{estrellas:n},null,'Gracias por calificar.')},{boton:'Calificar'});ventana.querySelector('form').prepend(f);
}
function armarPortal(c,partes){
  const l=flota(),vivas=l.filter(m=>!m.vendida),her=partes.historia[1]?[...partes.historia[1].children]:[],nav=nodo('nav',null,'pestanas noimprime'),cuantas=x=>vivas.filter(m=>m.estado===x).length;nav.setAttribute('aria-label','Partes de su cuenta');
  const pestana=(k,...h)=>{const s=nodo('section',null,'',...h);s.dataset.vista=k;return s},abiertas=portal.solicitudes.filter(s=>s.estado!=='cerrada').length;
  const porAprobar=portal.puede!=='nada'?portal.aprobaciones.filter(a=>a.estado==='enviada'&&!a.pasos.some(p=>p.yo)&&c.equipos.some(e=>e.orden===a.orden&&e.estado!=='entregado')):[];
  const s=[pestana('inicio',...resumen3(c),
    nodo('div',null,'cuadros',...[['En el taller',cuantas('taller')],['Trabajando',cuantas('trabajando')],['Paradas',cuantas('parada')],['Solicitudes abiertas',abiertas]].map(([t,n])=>nodo('p',null,'',nodo('b',String(n)),t))),
    ...porAprobar.length?[nodo('p',porAprobar.length===1?'Tiene una cotización por responder.':`Tiene ${porAprobar.length} cotizaciones por responder.`,'estadito')]:[],
    nodo('div',null,'noimprime acciones',...vivas.length?[tecla('Avisar una falla',()=>reportarFalla())]:[],tecla('Que recojan mi equipo',pedirRecogida),(()=>{const a=nodo('a','Voy en camino con un equipo','btn');a.href='/solicitudes#llegada';return a})(),tecla('Mostrar la falla por video',pedirVideo),(()=>{const a=nodo('a','Agendar una visita','btn');a.href='/todohidraulicos#visita';return a})()),botonAvisos(),
    ...partes.taller,...porTerminar(c),...partes.visitas,...portal.por_calificar.length?[nodo('div',null,'tarjetas aparte',...portal.por_calificar.slice(0,3).map(v=>nodo('article',null,'',nodo('h3',`Visita del ${dia(v.fecha)}`),nodo('p',v.equipo),tecla('Calificar al técnico',()=>calificarVisita(v)))))]:[],...partes.mantenimientos,nodo('p',null,'noimprime',tecla('Poner las fechas en mi calendario',calendario)),...cumplimiento())];
  const o=[...new Set(vivas.map(m=>m.obra).filter(Boolean))].sort(),filtro=nodo('select'),rejilla=nodo('div',null,'tarjetas');
  const llenar=()=>{obraVista=o.includes(filtro.value)?filtro.value:'';rejilla.replaceChildren(...l.filter(m=>!obraVista||m.obra===obraVista).sort((a,b)=>a.vendida-b.vendida).map(m=>fichaMaquina(m,her)))};
  filtro.append(...[['','Todas las obras'],...o.map(x=>[x,x])].map(([v,t])=>{const p=nodo('option',t);p.value=v;return p}));filtro.value=o.includes(obraVista)?obraVista:'';filtro.addEventListener('input',llenar);llenar();
  s.push(pestana('maquinas',nodo('h2','Sus máquinas'),...buscaMaquina(l,her,()=>rejilla,()=>llenar()),...o.length?[nodo('div',null,'form noimprime',nodo('label','Ver las de','',filtro))]:[],l.length?rejilla:nodo('p','Todavía no hay equipos registrados con su teléfono.'),...vivas.length>1?comparar2(vivas):[]));
  s.push(pestana('solicitudes',...verSolicitudes()));
  if(dinero())s.push(pestana('dinero',...verDinero(partes)),pestana('ajustes',...verAjustes()));
  for(const x of s){const k=x.dataset.vista,b=nodo('button',VISTAS[k]+(k==='solicitudes'&&abiertas?` (${abiertas})`:''));b.type='button';b.dataset.ir=k;b.addEventListener('click',()=>{mostrar(k);scrollTo(0,0)});nav.append(b)}
  if(!s.some(x=>x.dataset.vista===vista))vista='inicio';
  // Garantía por cada trabajo entregado
  her.forEach(d=>d.querySelectorAll('.servicio').forEach(x=>{const e=c.equipos.find(y=>num(y)===x.querySelector('.junto')?.textContent);if(e?.estado==='entregado')(x.querySelector('.noimprime')||x.appendChild(nodo('p',null,'noimprime'))).append(tecla('Reportar garantía',()=>pedirGarantia(e)),...botonesEntregado(e))}));
  queueMicrotask(()=>mostrar(vista));return [nav,...s];
}
