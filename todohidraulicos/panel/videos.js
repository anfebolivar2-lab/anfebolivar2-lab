// Videos de los equipos: grabar aquí mismo o escoger uno del celular. Pesan máximo 25 MB
const TOPE=26214400,DURA=60,GB=$('#grabadora'),VG=$('#vgraba'),AG=GB.querySelector('.error');
const FINES={'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'};
const tipoVideo=()=>window.MediaRecorder&&['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
const reloj2=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const esperar=(v,evento)=>new Promise((si,no)=>{v.addEventListener(evento,si,{once:true});v.addEventListener('error',()=>no(new Error('leer')),{once:true})});
let alListo=null,camara=null,grabador=null,tomado=null,ritmo=null,frente=false;

// Los videos de la cámara del celular pesan mucho: se vuelven a grabar más livianos aquí, sin mandarlos a ningún lado
async function prepararVideo(a,avisa){
  const tipo=a.type.split(';')[0];
  if(FINES[tipo]&&a.size<=TOPE)return new Blob([a],{type:tipo});
  const sale=tipoVideo();if(!sale)throw new Error('pesado');
  const url=URL.createObjectURL(a),v=el('video',{playsInline:true,preload:'auto'});let audio,sigue=true,pausa;
  try{
    const listo=esperar(v,'loadeddata');v.src=url;await listo;
    if(!(v.duration<=180))throw new Error('largo');
    const k=Math.min(1,1280/Math.max(v.videoWidth,v.videoHeight)),par=n=>Math.round(n*k/2)*2,c=el('canvas',{width:par(v.videoWidth),height:par(v.videoHeight)}),x=c.getContext('2d'),s=c.captureStream(30);
    audio=new AudioContext();await audio.resume();
    const d=audio.createMediaStreamDestination();audio.createMediaElementSource(v).connect(d);d.stream.getAudioTracks().forEach(t=>s.addTrack(t));
    const partes=[],m=new MediaRecorder(s,{mimeType:sale,videoBitsPerSecond:Math.min(1800000,Math.floor(TOPE*8*.75/v.duration)),audioBitsPerSecond:64000});
    m.ondataavailable=e=>e.data.size&&partes.push(e.data);
    const fin=new Promise((si,no)=>{m.onstop=si;m.onerror=()=>no(new Error('leer'))}),acaba=esperar(v,'ended');
    // Con la pantalla en otra aplicación el celular deja de dibujar: se espera a que vuelva
    pausa=()=>{if(document.hidden){v.pause();if(m.state==='recording')m.pause()}else if(sigue){if(m.state==='paused')m.resume();v.play().catch(()=>{})}};
    document.addEventListener('visibilitychange',pausa);
    const pinta=()=>{if(!sigue)return;x.drawImage(v,0,0,c.width,c.height);avisa(`Preparando video… ${Math.min(99,Math.round(v.currentTime/v.duration*100))} %. No salga de aquí.`);requestAnimationFrame(pinta)};
    m.start(1000);await v.play();pinta();await acaba;sigue=false;m.stop();await fin;
    const b=new Blob(partes,{type:sale.split(';')[0]});
    if(!b.size)throw new Error('leer');if(b.size>TOPE)throw new Error('pesado');
    return b;
  }finally{sigue=false;if(pausa)document.removeEventListener('visibilitychange',pausa);audio?.close();v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
}
const porQue=e=>({largo:'El video dura más de 3 minutos. Escoja uno más corto.',pesado:'El video pesa más de 25 MB. Grabe uno más corto.'})[e.message]||'No se pudo leer ese video. Use MP4 o grábelo aquí.';

// ---------- Grabadora ----------
const soltar=()=>{camara?.getTracks().forEach(t=>t.stop());camara=null;clearInterval(ritmo)};
function limpiarVista(){VG.srcObject=null;if(VG.src)cerrarVideo(VG);VG.controls=false}
function botonesGraba(modo){
  GB.dataset.modo=modo;$('#tiempo').textContent=modo==='listo'?'Revise el video':modo==='graba'?`● 0:00 de ${reloj2(DURA)}`:`Hasta ${DURA} segundos`;
  $('#gbotones').replaceChildren(...{
    espera:[],
    vivo:[boton('Empezar a grabar',empezar,'fuerte'),boton('Cambiar cámara',()=>{frente=!frente;encender()})],
    graba:[boton('Detener',()=>grabador?.stop(),'fuerte')],
    listo:[boton('Usar este video',()=>{const b=tomado,f=alListo;GB.close();f(b)},'fuerte'),boton('Repetir',encender)],
    falla:[boton('Usar la cámara del celular',()=>{const f=alListo;GB.close();alListo=f;$('#videocamara').click()},'fuerte')]}[modo]);
}
async function encender(){
  soltar();limpiarVista();tomado=null;AG.textContent='';botonesGraba('espera');
  if(!tipoVideo()||!navigator.mediaDevices){AG.textContent='Aquí no se puede grabar directamente.';botonesGraba('falla');return}
  const video={facingMode:frente?'user':'environment',width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}};
  try{
    let c;
    try{c=await navigator.mediaDevices.getUserMedia({video,audio:true})}
    catch{c=await navigator.mediaDevices.getUserMedia({video});AG.textContent='Sin permiso de micrófono: el video queda sin sonido.'}
    if(!GB.open){c.getTracks().forEach(t=>t.stop());return}
    camara=c;VG.muted=true;VG.srcObject=c;VG.play().catch(()=>{});botonesGraba('vivo');
  }catch{if(GB.open){AG.textContent='No hay permiso para usar la cámara. Actívelo en los permisos de la página o use la del celular.';botonesGraba('falla')}}
}
function empezar(){
  const tipo=tipoVideo(),partes=[],desde=Date.now();
  let m;try{m=grabador=new MediaRecorder(camara,{mimeType:tipo,videoBitsPerSecond:1800000,audioBitsPerSecond:64000});m.start(1000)}
  catch{soltar();AG.textContent='Este celular no pudo grabar aquí.';botonesGraba('falla');return}
  m.ondataavailable=e=>e.data.size&&partes.push(e.data);
  m.onstop=()=>{
    if(grabador===m)grabador=null;soltar();if(!GB.open)return;
    tomado=new Blob(partes,{type:tipo.split(';')[0]});
    if(!tomado.size){AG.textContent='No quedó nada grabado. Intente otra vez.';botonesGraba('falla');return}
    limpiarVista();VG.muted=false;VG.controls=true;VG.src=URL.createObjectURL(tomado);botonesGraba('listo');
  };
  botonesGraba('graba');
  ritmo=setInterval(()=>{const s=(Date.now()-desde)/1000;$('#tiempo').textContent=`● ${reloj2(s)} de ${reloj2(DURA)}`;if(s>=DURA&&m.state!=='inactive')m.stop()},250);
}
function grabar(listo){GB.showModal();alListo=listo;frente=false;encender()}
GB.addEventListener('close',()=>{if(grabador&&grabador.state!=='inactive')grabador.stop();soltar();limpiarVista();tomado=null});
function escoger(listo){alListo=listo;$('#video').click()}
for(const s of ['#video','#videocamara'])$(s).addEventListener('change',e=>{const a=e.target.files[0];e.target.value='';if(a&&alListo)alListo(a)});

// ---------- En la recepción: se guardan con la orden ----------
let preparando=0;
const vistasClip=new Map();
function cerrarVideo(v){const u=v.src;v.removeAttribute('src');v.load();URL.revokeObjectURL(u)}
function pintarClips(){
  for(const [b,v] of vistasClip)if(!clips.includes(b)){cerrarVideo(v);vistasClip.delete(b)}
  for(const b of clips)if(!vistasClip.has(b))vistasClip.set(b,el('video',{src:URL.createObjectURL(b),controls:true,playsInline:true,preload:'metadata'}));
  $('#clips').replaceChildren(...clips.map((b,i)=>el('div',{className:'clip'},vistasClip.get(b),boton('Quitar video '+(i+1),()=>{clips=clips.filter(x=>x!==b);$('#avisovideo').textContent='';pintarClips()}))));
  $('#grabarvideo').disabled=$('#subirvideo').disabled=clips.length+preparando>=3;
}
async function sumarClip(a){
  const de=recepcion,di=t=>{if(de===recepcion)$('#avisovideo').textContent=t};
  preparando++;pintarClips();di('Preparando video…');
  try{const b=await prepararVideo(a,di);if(de!==recepcion)return;clips.push(b);di(clips.length>=3?'Ya puso los 3 videos.':'Video listo. Se sube al guardar la recepción.')}catch(e){di(porQue(e))}
  finally{preparando--;pintarClips()}
}
$('#grabarvideo').addEventListener('click',()=>grabar(sumarClip));
$('#subirvideo').addEventListener('click',()=>escoger(sumarClip));

// ---------- En la orden: se suben de una vez ----------
async function videoEnOrden(id,a){
  const di=t=>{if(ordenAbierta===id)T.querySelector('.error').textContent=t};
  try{const video=await prepararVideo(a,di);await subirFotos(id,[...(faltan.get(id)||[]),{video}])}catch(e){di(porQue(e))}
}
$('#masvideo').addEventListener('click',()=>{const id=ordenAbierta;escoger(a=>videoEnOrden(id,a))});
$('#grabaorden').addEventListener('click',()=>{const id=ordenAbierta;grabar(a=>videoEnOrden(id,a))});
