// Recepción de equipos: cifras del día y fotos guiadas alrededor de la máquina
const LADOS=['Frente','Lado derecho','Atrás','Lado izquierdo','Placa o serie'];
let fotos=Array(LADOS.length).fill(null),paso=0,fotosDe=null,clips=[],recepcion=0;
const faltan=new Map();
const tomadas=()=>fotos.flatMap((foto,i)=>foto?[{foto,lado:i+1}]:[]);

function pintarRecepcion(){
  const h=HOY(),hoy=ordenes.filter(o=>o.estado!=='anulado'&&enBogota(o.creada_en)===h).length,cuantos=e=>ordenes.filter(o=>o.estado===e).length;
  const mesActual=ordenes.filter(o=>o.estado==='entregado'&&o.entregada_en&&enBogota(o.entregada_en).slice(0,7)===h.slice(0,7)).length;
  $('#hoy').replaceChildren(...[['Equipos hoy',hoy,ordenes.filter(enTaller).length+' en el taller'],['Pendientes',cuantos('recibido'),'Por revisar'],['Entregados',mesActual,'Este mes']].map(([t,n,s])=>el('div',{},el('span',{textContent:t}),el('b',{textContent:n}),el('small',{textContent:s}))));
  const p=visitas.filter(v=>v.estado==='solicitada').length,b=$('#porconfirmar');
  b.hidden=!p;b.textContent=p===1?'Hay 1 visita por confirmar':`Hay ${p} visitas por confirmar`;
}
$('#porconfirmar').addEventListener('click',()=>{$('#buscar').value='';$('#estado').value='solicitada';buscar();ver('todas');scrollTo(0,0)});

// Se achica en el celular: sube rápido y se pierde la ubicación que la cámara guarda en la foto
async function reducir(archivo){
  const b=await createImageBitmap(archivo),k=Math.min(1,1600/Math.max(b.width,b.height)),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)});
  c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();
  for(const q of [.8,.55,.3]){const j=await new Promise(s=>c.toBlob(s,'image/jpeg',q));if(j&&j.size<=2097152)return j}
  throw new Error('grande');
}
// Una foto movida tiene los bordes suaves: se mide cuánto cambian los puntos vecinos en el centro
const borrosas=new WeakSet(),BORROSA=22;
function nitidez(c){
  const w=Math.min(700,c.width),h=Math.min(700,c.height),d=c.getContext('2d').getImageData((c.width-w)>>1,(c.height-h)>>1,w,h).data,g=new Float32Array(w*h);
  for(let i=0;i<g.length;i++)g[i]=.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2];
  let s=0,q=0,n=0;for(let y=2;y<h-2;y+=2)for(let x=2;x<w-2;x+=2){const i=y*w+x,v=g[i-1]+g[i+1]+g[i-w]+g[i+w]-4*g[i];s+=v;q+=v*v;n++}
  return q/n-(s/n)**2;
}
async function dibujar(foto,ancho){
  const b=await createImageBitmap(foto),k=Math.min(1,ancho/b.width),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)});
  c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();
  return c;
}
async function pintarFotos(){
  const hechas=tomadas().length;
  $('#paso').textContent=hechas===LADOS.length?'5 de 5 · Fotos completas':`Foto ${paso+1} de 5 · ${LADOS[paso]}`;
  $('#tomar').textContent=(fotos[paso]?'Repetir foto: ':'Tomar foto: ')+LADOS[paso].toLowerCase();
  const actuales=fotos.slice(),nodos=await Promise.all(actuales.map(f=>f?dibujar(f,160):el('i',{textContent:'+'})));
  if(actuales.some((f,i)=>f!==fotos[i]))return;
  $('#tiras').replaceChildren(...nodos.map((n,i)=>{
    const b=el('button',{type:'button',onclick:()=>{paso=i;pintarFotos()}},n,LADOS[i]);
    b.setAttribute('aria-label',LADOS[i]+(fotos[i]?', foto lista':', sin foto'));if(i===paso)b.setAttribute('aria-current','step');
    return b;
  }));
}
function limpiarFotos(){clips=[];recepcion++;$('#avisovideo').textContent='';pintarClips();fotos=Array(LADOS.length).fill(null);paso=0;pintarFotos()}
async function recibirFotos(archivos){
  let mal=0,repite=false;
  $('#paso').textContent='Preparando…';
  for(const a of archivos){
    try{const f=await sellarFoto(a);if(borrosas.has(f)&&confirm(`La foto «${LADOS[paso]}» salió borrosa. ¿Quiere tomarla otra vez?`)){repite=true;break}fotos[paso]=f;const libre=fotos.indexOf(null);if(libre<0)break;paso=libre}catch{mal++}
  }
  await pintarFotos();
  if(repite)$('#paso').textContent='Tome otra vez: '+LADOS[paso];
  if(mal)$('#paso').textContent='No se pudo leer una foto. Use JPG o PNG.';
}
$('#tomar').addEventListener('click',()=>$('#camara').click());
$('#galeria').addEventListener('click',()=>$('#archivos').click());
for(const s of ['#camara','#archivos'])$(s).addEventListener('change',e=>{const a=[...e.target.files];e.target.value='';recibirFotos(a)});

// Las que no alcancen a subir quedan guardadas aquí para intentarlo otra vez
async function subirFotos(id,lista){
  const aviso=t=>{if(T.open&&ordenAbierta===id)T.querySelector('.error').textContent=t},mal=[];
  faltan.delete(id);$('#reintentar').hidden=true;
  for(const [i,f] of lista.entries()){
    aviso(f.video?'Subiendo video… no cierre la aplicación.':`Subiendo foto ${i+1} de ${lista.filter(x=>x.foto).length}…`);
    try{if(f.video)await api('POST',`/storage/v1/object/videos/${id}/${crypto.randomUUID()}.${FINES[f.video.type]}`,f.video);else await api('POST',`/storage/v1/object/equipos/${id}/${f.lado}-${crypto.randomUUID()}.jpg`,f.foto)}catch{mal.push(f)}
  }
  if(!sesion)return;
  if(mal.length)faltan.set(id,[...(faltan.get(id)||[]),...mal]);
  fotosDe=videosDe=null;
  if(T.open&&ordenAbierta===id)await Promise.all([verFotos(id),verVideos(id)]);
  const v=lista.some(f=>f.video),nada=mal.some(f=>f.video)?'archivo':'foto';
  aviso(mal.length?`${mal.length>1?`No subieron ${mal.length} ${nada}s`:mal[0].video?'No subió el video':'No subió 1 foto'}. Revise internet y toque «Reintentar».`:v?lista.some(f=>f.foto)?'Fotos y video guardados.':'Video guardado.':'Fotos guardadas.');
}
async function verFotos(id){
  const r=$('#reintentar'),n=faltan.get(id)?.length;
  r.hidden=!n;r.textContent=`Reintentar (${n})`;
  if(fotosDe===id)return;
  fotosDe=id;
  const caja=$('#fotos');caja.replaceChildren();
  try{
    const l=await api('POST','/storage/v1/object/list/equipos',{prefix:id+'/',limit:60,sortBy:{column:'name',order:'asc'}});
    if(fotosDe!==id)return;
    if(l.length)caja.replaceChildren(el('p',{textContent:'Cargando fotos…'}));
    const nodos=await Promise.all(l.map(async f=>{
      const c=await dibujar(await api('GET',`/storage/v1/object/authenticated/equipos/${id}/${f.name}`),1000),lado=LADOS[parseInt(f.name)-1]||'Otra foto';
      const b=el('button',{type:'button',onclick:()=>b.classList.toggle('grande')},c);
      b.setAttribute('aria-label','Ampliar foto: '+lado);
      return b;
    }));
    if(fotosDe===id)caja.replaceChildren(...nodos);
  }catch{if(fotosDe===id){fotosDe=null;caja.replaceChildren(el('p',{textContent:'No se pudieron cargar las fotos.'}))}}
}
$('#masfotos').addEventListener('click',()=>$('#otras').click());
$('#otras').addEventListener('change',async e=>{
  const id=ordenAbierta,a=[...e.target.files].slice(0,10);e.target.value='';
  if(!a.length)return;
  const l=(await Promise.all(a.map(x=>sellarFoto(x).catch(()=>null)))).filter(f=>f&&!(borrosas.has(f)&&!confirm('Una foto salió borrosa. ¿Guardarla de todas formas?'))).map(foto=>({foto,lado:9}));
  if(l.length)subirFotos(id,[...(faltan.get(id)||[]),...l]);else T.querySelector('.error').textContent='No se pudieron leer esas fotos. Use JPG o PNG.';
});
$('#reintentar').addEventListener('click',()=>subirFotos(ordenAbierta,faltan.get(ordenAbierta)||[]));
$('#orden').addEventListener('close',()=>{fotosDe=null;$('#fotos').replaceChildren()});
addEventListener('beforeunload',e=>{if(faltan.size||tomadas().length||clips.length)e.preventDefault()});
pintarFotos();
