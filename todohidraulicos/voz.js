// Notas de voz del asistente: mantener oprimido para grabar, subir para dejar fijo, deslizar a la izquierda para cancelar
// El audio vive solo en la memoria del celular: al recargar la página queda lo escrito, no la grabación
'use strict';
const VOZ=(()=>{
  const {nodo}=TH,Oido=window.SpeechRecognition||window.webkitSpeechRecognition,MAX=60,quieto=matchMedia('(prefers-reduced-motion:reduce)');
  const DIBUJOS={mic:'M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 0 0-7 0v6A3.5 3.5 0 0 0 12 15zm6-3.5a6 6 0 0 1-5 5.9V20h3v2H8v-2h3v-2.6a6 6 0 0 1-5-5.9h2a4 4 0 0 0 8 0z',sube:'M11 20V8.8l-4.6 4.6L5 12l7-7 7 7-1.4 1.4L13 8.8V20z',play:'M8 5v14l11-7z',pausa:'M7 5h4v14H7zm6 0h4v14h-4z',candado:'M8 10V7a4 4 0 0 1 8 0v3h1a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zm2 0h4V7a2 2 0 0 0-4 0z'};
  function icono(n){const N='http://www.w3.org/2000/svg',s=document.createElementNS(N,'svg'),c=document.createElementNS(N,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');c.setAttribute('d',DIBUJOS[n]);s.append(c);return s}
  const reloj=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
  const grabaAudio=()=>!!(window.MediaRecorder&&navigator.mediaDevices?.getUserMedia&&(window.AudioContext||window.webkitAudioContext));
  const modo=servidor=>servidor&&grabaAudio()?'audio':Oido?'dictado':null;
  let ctx=null;const audio=()=>ctx??=new (window.AudioContext||window.webkitAudioContext)();
  const lienzo=(clase,w,h)=>{const c=document.createElement('canvas'),d=Math.min(3,window.devicePixelRatio||1);c.className=clase;c.width=w*d;c.height=h*d;c.setAttribute('aria-hidden','true');const x=c.getContext('2d');x.scale(d,d);x.lineCap='round';return [c,x]};

  // El círculo: cada rayita es un pedacito de lo último que se oyó
  function anillo(x,niveles){
    const R=46,N=72;x.clearRect(0,0,150,150);x.lineWidth=2.4;
    for(let i=0;i<N;i++){const a=i/N*2*Math.PI-Math.PI/2,v=quieto.matches?.3:niveles.at(-1-(i<N/2?i:N-i))||0,l=6+v*20,c=Math.cos(a),s=Math.sin(a);x.strokeStyle=`hsl(${8+38*Math.abs(1-2*i/N)} 100% 58%)`;x.beginPath();x.moveTo(75+c*R,75+s*R);x.lineTo(75+c*(R+l),75+s*(R+l));x.stroke()}
  }
  function onda(x,w,h,picos,va,claro,oscuro){
    const n=picos.length,p=w/n;x.clearRect(0,0,w,h);x.lineWidth=Math.min(3,p*.55);
    picos.forEach((v,i)=>{const l=Math.max(1,v*(h-6));x.strokeStyle=i/n<va?oscuro:claro;x.beginPath();x.moveTo(p*(i+.5),(h-l)/2);x.lineTo(p*(i+.5),(h+l)/2);x.stroke()});
  }
  const resume=(l,n)=>{const m=Math.max(.15,...l);return Array.from({length:n},(_,i)=>{const t=l.slice(Math.floor(i*l.length/n),Math.max(Math.floor(i*l.length/n)+1,Math.floor((i+1)*l.length/n)));return t.length?Math.max(...t)/m:0})};

  // ---------- El reproductor de la burbuja ----------
  let sonando=null;
  function reproductor({blob,dura,niveles}){
    const W=150,H=34,picos=resume(niveles,34),[c,x]=lienzo('ondavoz',W,H),t=nodo('span',reloj(dura),'duravoz'),b=nodo('button',null,'playvoz');b.type='button';
    let datos=null,fuente=null,desde=0,va=0,cuadro=0;const pinta=()=>onda(x,W,H,picos,va/dura,'#14100a59','#14100a');
    const cara=s=>{b.replaceChildren(icono(s?'pausa':'play'));b.setAttribute('aria-label',s?'Pausar la nota de voz':`Oír la nota de voz, ${Math.round(dura)} segundos`)};
    const para=()=>{cancelAnimationFrame(cuadro);if(fuente){fuente.onended=null;try{fuente.stop()}catch{/* ya había terminado */}fuente=null}if(sonando===para)sonando=null;cara(false);pinta()};
    const sigue=()=>{va=Math.min(dura,audio().currentTime-desde);t.textContent=reloj(va);pinta();cuadro=requestAnimationFrame(sigue)};
    async function suena(){
      sonando?.();sonando=para;b.disabled=true;
      try{await audio().resume();datos??=await audio().decodeAudioData(await blob.arrayBuffer());dura=datos.duration||dura}catch{b.disabled=false;para();t.textContent='No suena';return}
      b.disabled=false;if(sonando!==para)return;if(va>=dura-.05)va=0;fuente=audio().createBufferSource();fuente.buffer=datos;fuente.connect(audio().destination);
      fuente.onended=()=>{va=0;para();t.textContent=reloj(dura)};desde=audio().currentTime-va;fuente.start(0,va);cara(true);sigue();
    }
    b.addEventListener('click',()=>fuente?para():suena());
    c.addEventListener('click',e=>{const r=c.getBoundingClientRect(),toca=!!fuente;if(toca)para();va=dura*Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));pinta();t.textContent=reloj(va);if(toca)suena()});
    cara(false);pinta();return nodo('div',null,'notavoz',b,c,t);
  }

  // ---------- El micrófono ----------
  // op: capa (dónde sale el círculo), barra (el formulario), modo(), antes() deja o no grabar, fin(nota), aviso(texto)
  function microfono(op){
    const b=nodo('button',null,'micro',icono('mic'));b.type='button';let g=null;
    const pie='Grabar una nota de voz';b.setAttribute('aria-label',pie);b.title='Mantenga oprimido para grabar o toque una vez';
    function monta(){
      const [ca,xa]=lienzo('anillovoz',150,150),[co,xo]=lienzo('vivavoz',110,26),grande=nodo('b','0:00'),estado=nodo('small','Grabando'),chico=nodo('span','0:00','tiempovoz'),pista=nodo('p','‹ Deslice para cancelar · Suba para dejar fijo','deslice'),cand=nodo('span',null,'candado',icono('candado'));
      const quita=nodo('button','Cancelar','quitavoz');quita.type='button';quita.addEventListener('click',()=>acaba(false));
      const capa=nodo('div',null,'capavoz',nodo('div',null,'relojvoz',ca,nodo('div',null,'',grande,estado)),pista,cand),barra=nodo('div',null,'barravoz',nodo('i'),chico,co,quita);
      op.capa.append(capa);op.barra.prepend(barra);op.barra.classList.add('graba');
      return {capa,barra,quita,xa,xo,grande,estado,chico,pista,cand};
    }
    function fija(){if(!g||g.fijo)return;g.fijo=true;b.style.removeProperty('--sube');g.v.capa.classList.add('fija');g.v.barra.classList.add('fija');g.v.estado.textContent='Manos libres';b.replaceChildren(icono('sube'));b.classList.add('envia');b.setAttribute('aria-label','Enviar la nota de voz');vibra(20)}
    const vibra=n=>{if(navigator.userActivation?.hasBeenActive)navigator.vibrate?.(n)};
    async function empieza(fijo){
      if(g)return;const yo=g={inicio:0,niveles:[],fijo:false,v:null,modo:op.modo(),dicho:'',trozos:[]};if(!yo.modo){g=null;return}
      try{
        if(yo.modo==='audio'){
          const flujo=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
          if(g!==yo){flujo.getTracks().forEach(x=>x.stop());return}
          yo.flujo=flujo;await audio().resume();yo.fuente=audio().createMediaStreamSource(flujo);yo.oido=audio().createAnalyser();yo.oido.fftSize=1024;yo.fuente.connect(yo.oido);
          const tipo=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(x=>MediaRecorder.isTypeSupported(x));
          yo.rec=new MediaRecorder(flujo,{...(tipo&&{mimeType:tipo}),audioBitsPerSecond:32000});yo.rec.ondataavailable=e=>e.data.size&&yo.trozos.push(e.data);
          if(g!==yo){suelta(yo);return}
          yo.rec.start();flujo.getTracks()[0].onended=()=>g===yo&&acaba(true);
        }else{
          const escucha=()=>{const v=yo.oye=new Oido(),antes=yo.dicho,desde=performance.now();yo.oyo=false;v.lang='es-CO';v.continuous=true;v.interimResults=true;
          // Algunos celulares repiten lo ya dicho en cada resultado: si el nuevo empieza igual, lo reemplaza
          v.onresult=r=>{const l=[];for(const x of r.results){const t=x[0].transcript.trim();if(l.length&&t.toLowerCase().startsWith(l.at(-1).toLowerCase()))l.pop();if(t)l.push(t)}yo.dicho=[antes,...l].filter(Boolean).join(' ');yo.empuje=1};
          v.onerror=x=>{if(x.error==='not-allowed'||x.error==='service-not-allowed')yo.error='permiso';else if(x.error==='network')yo.error='red'};
          // En muchos celulares el dictado se apaga con cada pausa: mientras siga grabando, vuelve a escuchar
          v.onend=()=>{yo.oyo=true;if(yo.espera)return yo.espera();if(g!==yo)return;yo.cortes=performance.now()-desde<400?(yo.cortes||0)+1:0;if(yo.error||yo.cortes>3)return void acaba(!yo.error);setTimeout(()=>{if(g===yo)try{escucha()}catch{acaba(true)}},120)};v.start()};escucha();
        }
      }catch(e){if(g===yo)g=null;suelta(yo);op.aviso(/NotAllowed|Security/.test(e.name)?'No hay permiso para usar el micrófono. Actívelo en su navegador o escriba su pregunta.':'No se encontró un micrófono. Escriba su pregunta.');return}
      yo.inicio=performance.now();yo.v=monta();b.classList.add('grabando');vibra(15);if(fijo||yo.solto)fija();
      const datos=yo.oido&&new Uint8Array(yo.oido.fftSize);let ultimo=0;
      (function cuadro(ahora){
        if(g!==yo)return;const s=(performance.now()-yo.inicio)/1000;
        if(performance.now()-ultimo>45){ultimo=performance.now();let n;
          if(datos){yo.oido.getByteTimeDomainData(datos);let q=0;for(const d of datos)q+=(d-128)**2;n=Math.min(1,Math.sqrt(q/datos.length)/128*5)}
          else{yo.empuje=(yo.empuje||0)*.9;n=.12+.08*Math.sin(s*5)+yo.empuje*.5*Math.random()}
          yo.niveles.push(n);anillo(yo.v.xa,yo.niveles);onda(yo.v.xo,110,26,Array.from({length:26},(_,i)=>yo.niveles.at(i-26)||0),1,'#fff','#fff')}
        const t=reloj(s);if(yo.v.grande.textContent!==t)yo.v.grande.textContent=yo.v.chico.textContent=t;
        if(s>=MAX)return void acaba(true);requestAnimationFrame(cuadro);
      })();
    }
    function suelta(x){x.flujo?.getTracks().forEach(t=>{t.onended=null;t.stop()});x.fuente?.disconnect();if(x.oye&&!x.oyo)try{x.oye.abort()}catch{/* ya había parado */}}
    async function acaba(manda){
      const x=g;if(!x)return;g=null;const dura=(performance.now()-x.inicio)/1000;
      x.v?.capa.remove();x.v?.barra.remove();op.barra.classList.remove('graba');b.classList.remove('grabando','envia');b.style.removeProperty('--sube');b.replaceChildren(icono('mic'));b.setAttribute('aria-label',pie);
      if(x.rec&&x.rec.state!=='inactive')await new Promise(r=>{x.rec.onstop=r;x.rec.stop()});
      if(x.oye&&!x.oyo&&manda)await new Promise(r=>{x.espera=r;try{x.oye.stop()}catch{r()}setTimeout(r,2500)});
      suelta(x);if(!manda){if(x.error)op.aviso(x.error==='permiso'?'No hay permiso para usar el micrófono. Actívelo en su navegador o escriba su pregunta.':'Para dictar se necesita internet.');return}
      if(x.modo==='dictado')return x.dicho?op.fin({texto:x.dicho}):op.aviso('No se oyó nada. Acérquese al micrófono e intente de nuevo.');
      if(dura<.7||Math.max(0,...x.niveles)<.03)return op.aviso('No se oyó nada. Acérquese al micrófono e intente de nuevo.');
      op.fin({blob:new Blob(x.trozos,{type:x.rec.mimeType||'audio/webm'}),dura,niveles:x.niveles});
    }
    // Un toque corto deja la grabación fija; oprimido, manda al soltar
    let x0=0,y0=0,bajo=0,aqui=false;
    b.addEventListener('pointerdown',e=>{if(e.button||g?.fijo||b.disabled)return;aqui=true;x0=e.clientX;y0=e.clientY;bajo=performance.now();if(!op.antes()){aqui=false;return}try{b.setPointerCapture(e.pointerId)}catch{/* sigue sin captura */}empieza(false)});
    b.addEventListener('pointermove',e=>{if(!aqui||!g?.v||g.fijo)return;const x=Math.min(0,e.clientX-x0),y=Math.min(0,e.clientY-y0);g.v.pista.style.setProperty('--x',x/2+'px');b.style.setProperty('--sube',Math.max(-46,y)+'px');if(x<-80){aqui=false;acaba(false);vibra(10)}else if(y<-45)fija()});
    const alza=()=>{if(!aqui)return;aqui=false;ctx?.resume();if(!g||g.fijo)return;if(!g.v){g.solto=true;return}if(performance.now()-bajo<450)fija();else acaba(true)};
    b.addEventListener('pointerup',alza);b.addEventListener('pointercancel',()=>{if(aqui){aqui=false;acaba(false)}});
    let recien=0;b.addEventListener('pointerdown',()=>{recien=g?.fijo?0:performance.now()});
    b.addEventListener('click',e=>{if(g?.fijo&&!(recien&&e.detail)){acaba(true);return}if(!e.detail&&!g&&op.antes())empieza(true)});
    b.addEventListener('contextmenu',e=>e.preventDefault());
    document.addEventListener('visibilitychange',()=>{if(document.hidden){acaba(false);sonando?.()}});
    return {boton:b,empieza:()=>empieza(true),cancela:()=>{acaba(false);sonando?.()},graba:()=>!!g};
  }
  return {modo,microfono,reproductor};
})();
