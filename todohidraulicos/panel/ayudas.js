// Ayudas: una sola pantalla con todas las herramientas nuevas, y lo que comparten (lecturas, archivos y dibujos)
let lecturas=[],lecturasDe='';
const AYUDAS=[];// [área, título, explicación, abrir, ¿quién la ve?]
const oficina=()=>rol!=='tecnico',conInv=()=>oficina()&&tiene('inventario'),conPlata=()=>oficina()&&tiene('dinero');
async function traerLecturas(){
  if(!rol||!miId||lecturasDe===miId)return;const yo=lecturasDe=miId;
  try{const l=await traer('/rest/v1/lecturas?select=*&order=en.desc,id');if(yo===miId){lecturas=l;pintarListas();pintarCartelera()}}catch{if(yo===miId)lecturas=[]}
}
const leyo=(f,quien=miId)=>lecturas.find(l=>l.ficha_id===f.id&&l.persona_id===quien);
const anotarLectura=(f,d={})=>intentar(async()=>{const [n]=await api('POST','/rest/v1/lecturas',{ficha_id:f.id,...d});lecturas.unshift(n);pintar()},'Guardado.');
function verLecturas(f){
  const l=lecturas.filter(x=>x.ficha_id===f.id),faltan1=equipo.filter(e=>e.id&&e.activo&&!l.some(x=>x.persona_id===e.id));
  detalle(f.titulo,[['Lo hicieron',String(l.length)],['Falta',f.persona_id?'':faltan1.map(e=>e.nombre||e.correo).join(', ')||'Nadie']],[],el('div',{className:'lista'},...l.length?l.map(x=>fichita(nombreDe(x.persona_id)||'Usuario',x.puntos!=null?`${x.puntos} de 3`:'',[momento(x.en),x.nota])):[vacio('Todavía nadie.')]));
}
function botonesLeer(f,x){
  const y=leyo(f),mio=!f.persona_id||f.persona_id===miId,l=[];
  if(mio&&!y)l.push(boton(x.lee,()=>x.pideNota?formulario('Su respuesta',[['nota','Qué quiere responder','largo',{req:true,max:480}]],async d=>{const [n]=await api('POST','/rest/v1/lecturas',{ficha_id:f.id,nota:d.nota});lecturas.unshift(n)},{nota:'Se responde una sola vez y no se puede cambiar.'}):anotarLectura(f),'fuerte'));
  else if(mio)l.push(el('small',{textContent:`✓ ${x.lee} · ${momento(y.en)}`}));
  if(jefe())l.push(boton(`Quién respondió (${lecturas.filter(z=>z.ficha_id===f.id).length})`,()=>verLecturas(f)));
  return l;
}
function botonesCurso(f){
  const y=leyo(f),l=y?[el('small',{textContent:`✓ Lo presentó: ${y.puntos} de 3`})]:[boton('Presentar',()=>presentarCurso(f),'fuerte')];
  if(jefe())l.push(boton('Resultados',()=>verLecturas(f)));return l;
}
const revolver=l=>l.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
function presentarCurso(f){
  const d=f.datos,r=k=>String(d[k]).split(';').map(x=>x.trim()).filter(Boolean);
  formulario(f.titulo,[1,2,3].map(i=>['r'+i,d['p'+i],'lista',{de:Object.fromEntries(revolver(r('r'+i)).map(x=>[x,x])),vacio:'Escoja la respuesta',valor:''}]),async e=>{
    if([1,2,3].some(i=>!e['r'+i]))throw noVale('Responda las tres preguntas.');
    const puntos=[1,2,3].filter(i=>e['r'+i]===r('r'+i)[0]).length,[n]=await api('POST','/rest/v1/lecturas',{ficha_id:f.id,puntos});lecturas.unshift(n);tostar(`Respondió bien ${puntos} de 3.`);
  },{boton:'Terminar',nota:'Vea primero el video. Se presenta una sola vez.'});
}

// ---------- Archivos de cada renglón: fotos y PDF, privados ----------
const rutaAdjunto=(f,ext)=>`/storage/v1/object/adjuntos/${f.id}/${crypto.randomUUID()}.${ext}`;
const elegirArchivo=(acepta,listo,varios=false)=>{const i=el('input',{type:'file',accept:acepta,multiple:varios,hidden:true});i.addEventListener('change',()=>{i.remove();if(i.files.length)listo([...i.files])});document.body.append(i);i.click()};
async function subirAdjunto(f,a){
  if(a.type==='application/pdf'){if(a.size>5242880)throw noVale('El PDF pesa más de 5 MB.');await api('POST',rutaAdjunto(f,'pdf'),new Blob([a],{type:'application/pdf'}))}
  else{const b=await reducir(a).catch(()=>{throw noVale('No se pudo leer ese archivo. Use una foto o un PDF.')});await api('POST',rutaAdjunto(f,'jpg'),b)}
}
const botonesAdjunto=f=>[boton('Fotos y archivos',()=>verAdjuntos(f))];
async function verAdjuntos(f){
  const caja=el('div',{className:'ay-fotos'},el('p',{textContent:'Cargando…'})),puede=escribe(f.tipo)||f.creado_por===miId;
  detalle(f.titulo,[],puede?[boton('Agregar foto o PDF',()=>elegirArchivo('image/*,application/pdf',l=>intentar(async()=>{for(const a of l.slice(0,10))await subirAdjunto(f,a);verAdjuntos(f)},'Archivo guardado.'),true),'fuerte')]:[],caja);
  try{
    const l=await api('POST','/storage/v1/object/list/adjuntos',{prefix:f.id+'/',limit:40,sortBy:{column:'created_at',order:'asc'}});
    caja.replaceChildren(...l.length?await Promise.all(l.map(async(a,i)=>{
      const ruta=`/storage/v1/object/authenticated/adjuntos/${f.id}/${a.name}`;
      if(a.name.endsWith('.pdf'))return boton('Abrir PDF '+(i+1),()=>crearArchivo(async()=>new File([await api('GET',ruta)],`${plano(f.titulo).replace(/\W+/g,'-')}-${i+1}.pdf`,{type:'application/pdf'}),$('#fallo')));
      const c=await dibujar(await api('GET',ruta),1000),b=el('button',{type:'button',onclick:()=>b.classList.toggle('grande')},c);b.setAttribute('aria-label','Ampliar foto '+(i+1));return b;
    })):[vacio('No tiene archivos todavía.')]);
  }catch(e){caja.replaceChildren(vacio('No se pudieron cargar los archivos.'))}
}
function pedirTrazo(f,titulo,guia,quien){
  formulario(titulo,[...quien?[['recibe','Nombre de quien firma','texto',{req:true,max:120,valor:f.datos.recibe}]]:[],['trazo',guia,'firma']],d=>guardarFicha(f,{datos:{...f.datos,...quien?{recibe:d.recibe}:{},trazo:trazoCorto(d.trazo),firmado:new Date().toISOString()}}));
}
const verTrazo=f=>f.datos.trazo?[svg('svg',{class:'firma ve-firma',viewBox:'0 0 300 130',role:'img','aria-label':'Dibujo o firma'},svg('path',{d:f.datos.trazo}))]:[];
for(const t of ['fabricada','bloquehidraulico','explicacion','remision','piezascambiadas','domicilio'])FICHA[t].dibuja=verTrazo;
// La persona firma en el celular cuando recibe las piezas viejas o el domicilio
for(const t of ['piezascambiadas','domicilio']){const antes=FICHA[t].mas;FICHA[t].mas=f=>[...antes?.(f)||[],...f.estado!=='anulada'&&(escribe(t)||f.creado_por===miId)?[boton(f.datos.trazo?'Firmar de nuevo':'Firma de quien recibe',()=>pedirTrazo(f,t==='domicilio'?'Prueba de recibido':'Piezas cambiadas','Firme con el dedo',true))]:[]]}

// ---------- Tomar una foto aquí mismo ----------
async function camaraEn(titulo,{fantasma=null,boton:b1='Tomar foto',nota=''}={},tomar){
  let c;try{c=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1600}}})}catch{tostar('No hay permiso para usar la cámara.');return}
  const v=el('video',{srcObject:c,autoplay:true,muted:true,playsInline:true}),caja=el('div',{className:'ay-camara'},v,...fantasma?[fantasma]:[]),apaga=()=>c.getTracks().forEach(t=>t.stop());
  detalle(titulo,[],[boton(b1,async()=>{const k=el('canvas',{width:v.videoWidth,height:v.videoHeight});k.getContext('2d').drawImage(v,0,0);const f=await new Promise(s=>k.toBlob(s,'image/jpeg',.9));X.close();if(f)tomar(f);else tostar('No se pudo tomar la foto.')},'fuerte')],caja,...nota?[el('p',{className:'nota',textContent:nota})]:[]);
  X.addEventListener('close',apaga,{once:true});return {v,apaga};
}
async function lectorCodigos(titulo,cuerpo,alLeer){
  if(!('BarcodeDetector' in window)||!navigator.mediaDevices){tostar('Este celular no puede leer códigos aquí. Escriba el código en el buscador.');return}
  let c;try{c=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch{tostar('No hay permiso para usar la cámara.');return}
  const v=el('video',{srcObject:c,autoplay:true,muted:true,playsInline:true}),d=new BarcodeDetector();let sigue=true,antes='',cuando1=0;
  detalle(titulo,[],[],v,...cuerpo);X.addEventListener('close',()=>{sigue=false;c.getTracks().forEach(t=>t.stop())},{once:true});
  while(sigue){await new Promise(s=>setTimeout(s,250));const [h]=await d.detect(v).catch(()=>[]);if(!h||!sigue||h.rawValue===antes&&Date.now()-cuando1<2500)continue;antes=h.rawValue;cuando1=Date.now();navigator.vibrate?.(80);alLeer(h.rawValue)}
}

// ---------- La pantalla ----------
const buscaA=$('#buscarayuda');
function verAyudas1(){
  if(!rol||vista!=='ayudas')return;
  const q=plano(buscaA.value.trim()),l=AYUDAS.filter(a=>(!a[4]||a[4]())&&q.split(/\s+/).every(w=>plano(a[0]+' '+a[1]+' '+a[2]).includes(w))),areas=[...new Set(l.map(a=>a[0]))];
  $('#temasayudas').replaceChildren(...areas.length?areas.map(a=>el('details',{className:'li-tema',open:!!q||abiertas.has('ay:'+a),ontoggle:e=>{if(!buscaA.value.trim())abiertas[e.target.open?'add':'delete']('ay:'+a)}},el('summary',{textContent:`${a} (${l.filter(x=>x[0]===a).length})`}),el('div',{className:'ay-lista'},...l.filter(x=>x[0]===a).map(x=>el('button',{type:'button',onclick:x[3]},el('b',{textContent:x[1]}),el('small',{textContent:x[2]})))))):[vacio('No hay herramientas con ese nombre.')]);
}
buscaA.addEventListener('input',verAyudas1);abiertas.add('ay:Taller');
MODULOS.push([()=>{traerLecturas();verAyudas1();pintarCartelera()},[]]);
// Lo que falta por leer sale en el inicio de cada persona
function pintarCartelera(){
  const c=$('#porleer');if(!c||!rol)return;const l=lecturasDe===miId?fichas.filter(f=>['cartelera','reglamento','llamado','cursocorto'].includes(f.tipo)&&f.estado==='activa'&&(!f.persona_id||f.persona_id===miId)&&!leyo(f)).slice(0,3):[];
  c.replaceChildren(...l.map(f=>fichita(`${FICHA[f.tipo].uno}: ${f.titulo}`,'',[f.datos.texto||f.datos.detalle],boton('Abrir',()=>abrirLista(f.tipo)))));c.hidden=!l.length;
}
const deLista=(area,t,d)=>AYUDAS.push([area,FICHA[t].otros,d,()=>abrirLista(t),()=>libroPuede(t)]);
// Escoger una orden y seguir
function conOrden(titulo,hacer,cuales=o=>o.estado!=='anulado'){
  if(ordenAbierta&&T.open){hacer(orden1());return}
  const caja=el('div',{className:'lista'}),q=el('input',{type:'search',maxLength:80,autocomplete:'off'}),pinta=()=>{const t=plano(q.value.trim()),l=ordenes.filter(o=>cuales(o)&&(!t||plano([ot(o),o.nombre,o.equipo,o.marca,o.serie].join(' ')).includes(t))).slice(0,20);caja.replaceChildren(...l.length?l.map(o=>fichita(`${ot(o)} · ${o.equipo}`,TALLER[o.estado],[o.nombre],boton('Escoger',()=>{X.close();hacer(o)}))):[vacio('No hay órdenes con esos datos.')])};
  q.addEventListener('input',pinta);pinta();detalle(titulo,[],[],el('label',{},'Orden, cliente o equipo',q),caja);
}
function conProducto(titulo,hacer){
  const caja=el('div',{className:'lista'}),q=el('input',{type:'search',maxLength:80,autocomplete:'off'}),pinta=()=>{const t=plano(q.value.trim()),l=productos.filter(p=>p.activo&&(!t||plano(rotulo(p)).includes(t))).slice(0,20);caja.replaceChildren(...l.length?l.map(p=>fichita(p.nombre,cuanto(p.existencia,p),[[p.marca,p.codigo].filter(Boolean).join(' · ')],boton('Escoger',()=>{X.close();hacer(p)}))):[vacio('No hay productos con ese nombre.')])};
  q.addEventListener('input',pinta);pinta();detalle(titulo,[],[],el('label',{},'Nombre, marca o código',q),caja);
}
const tablita=(cols,filas)=>el('div',{className:'ay-tabla',tabIndex:0,role:'region','aria-label':'Tabla'},el('table',{},el('thead',{},el('tr',{},...cols.map(c=>el('th',{scope:'col',textContent:c})))),el('tbody',{},...filas.map(f=>el('tr',{},...f.map(c=>el('td',{textContent:c})))))));
const cuadro=(titulo,campos,hacer,nota='',botones=[])=>{ // Cuadro que calcula mientras se escribe
  const sale=el('div',{className:'lista'}),lee=()=>Object.fromEntries(l.map(([k,e])=>[k,e.type==='number'?+e.value||0:e.value])),l=campos.map(([k,t,x={}])=>[k,x.de?el('select',{},...Object.entries(x.de).map(([v,n])=>el('option',{value:v,textContent:n,selected:v===String(x.valor)}))):el('input',{type:x.tipo||'number',inputMode:x.tipo?undefined:'decimal',min:x.tipo?undefined:'0',step:x.tipo?undefined:'any',value:x.valor??'',autocomplete:'off'}),t]);
  for(const [k,e,t] of l){const z=campos.find(c=>c[0]===k)[2];if(z?.lista)e.setAttribute('list',z.lista)}
  const pinta=()=>{const r=hacer(lee());sale.replaceChildren(...(Array.isArray(r)?r:[r]).map(y=>Array.isArray(y)?fichita(y[0],y[1],y[2]||[]):typeof y==='string'?vacio(y):y))};
  for(const [,e] of l)e.addEventListener('input',pinta);
  detalle(titulo,[],botones.map(([t,f])=>boton(t,()=>f(lee()))),el('div',{className:'lista'},...l.map(([,e,t])=>el('label',{},t,e))),sale,...nota?[el('p',{className:'nota',textContent:nota})]:[]);pinta();
};
