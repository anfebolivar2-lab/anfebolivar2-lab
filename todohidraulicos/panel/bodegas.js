// Varias bodegas, foto de cada producto y entrar con la huella
let bodegas=[],enBodega=[],traslados=[];
// ---------- Bodegas: la principal es todo lo que no esté en otra ----------
const nombreBodega=id=>id?bodegas.find(b=>b.id===id)?.nombre||'Otra bodega':'Principal';
const hayEn=(p,id)=>id?enBodega.find(x=>x.bodega_id===id&&x.producto_id===p.id)?.cantidad||0:Math.round((p.existencia-enBodega.reduce((a,x)=>a+(x.producto_id===p.id?x.cantidad:0),0))*100)/100;
const listaBodegas=()=>[null,...bodegas.filter(b=>b.activa).map(b=>b.id)];
async function traerBodegas(){
  [bodegas,enBodega,traslados]=await Promise.all([traer('/rest/v1/bodegas?select=*&order=nombre,id'),traer('/rest/v1/existencias_bodega?select=*&cantidad=gt.0&order=bodega_id,producto_id'),rol==='tecnico'?[]:api('GET','/rest/v1/traslados?select=*&order=creado_en.desc,id&limit=300')]);
}
function pintarBodegas(p){
  const d=$('#dbodegas'),f=$('#trasladar'),hay=p?.activo&&!desconectado&&bodegas.length>0;d.hidden=!hay;if(!hay)return;
  $('#prbodegas').replaceChildren(...listaBodegas().map(b=>fichita(nombreBodega(b),cuanto(hayEn(p,b),p))));
  f.hidden=rol==='tecnico';f.reset();for(const k of ['de','a'])f[k].replaceChildren(...listaBodegas().map(b=>el('option',{value:b||'',textContent:nombreBodega(b)})));
  f.de.value=listaBodegas().find(b=>hayEn(p,b)>0)||'';f.a.value=listaBodegas().find(b=>(b||'')!==f.de.value)||'';
  $('#prtraslados').replaceChildren(...traslados.filter(t=>t.producto_id===p.id).slice(0,10).map(t=>fichita(`${nombreBodega(t.de)} → ${nombreBodega(t.a)}`,cuanto(t.cantidad,p),[[momento(t.creado_en),nombreDe(t.creado_por)].filter(Boolean).join(' · '),t.nota])));
}
$('#trasladar').addEventListener('submit',e=>{
  e.preventDefault();const f=e.currentTarget,p=producto(productoAbierto),de=f.de.value||null,a=f.a.value||null,cantidad=+f.cantidad.value;
  if(de===a){avisoG.textContent='Escoja dos bodegas distintas.';return}
  if(cantidad>hayEn(p,de)){avisoG.textContent=`En ${nombreBodega(de)} solo hay ${cuanto(hayEn(p,de),p)}.`;return}
  enG(async()=>{await api('POST','/rest/v1/traslados',{producto_id:p.id,de,a,cantidad,nota:f.nota.value.trim()||null});await traerBodegas()},`Pasó a ${nombreBodega(a)}.`);
});
function verBodegas(){
  const deAqui=id=>productos.filter(p=>p.activo&&hayEn(p,id)>0),suyo=rol!=='tecnico';
  const nueva=b=>formulario(b?'Cambiar nombre':'Bodega nueva',[['nombre','Nombre de la bodega','texto',{req:true,max:60,valor:b?.nombre}]],async d=>{
    if(plano(d.nombre)==='principal')throw Object.assign(new Error('bodega_principal'),{estado:400});
    try{if(b)await cambiarFila('bodegas',b.id,{nombre:d.nombre});else await api('POST','/rest/v1/bodegas',{nombre:d.nombre})}catch(e){throw e.codigo==='23505'?Object.assign(new Error('bodega_repetida'),{estado:400}):e}
    await traerBodegas();verBodegas();
  },{nota:b?'':'Por ejemplo: camioneta, contenedor o segundo piso.'});
  const cambiar=(b,activa)=>intentar(async()=>{await cambiarFila('bodegas',b.id,{activa});await traerBodegas();verBodegas()},activa?'Bodega abierta.':'Bodega cerrada.');
  detalle('Bodegas',[],suyo?[boton('Crear bodega',()=>nueva(),'fuerte')]:[],el('p',{className:'nota',textContent:'Las ventas y los repuestos de las órdenes salen de la Principal. Para pasar un producto, ábralo y toque «Bodegas».'}),el('div',{className:'lista'},...[null,...bodegas.map(b=>b.id)].map(id=>{
    const b=bodegas.find(x=>x.id===id),l=deAqui(id);
    return fichita(nombreBodega(id),b&&!b.activa?'Cerrada':`${l.length} ${l.length===1?'producto':'productos'}`,[],...[...l.length?[boton('Ver qué hay',()=>detalle('En '+nombreBodega(id),l.slice(0,300).map(p=>[p.nombre,cuanto(hayEn(p,id),p)]),[boton('Volver',verBodegas)]))]:[],...suyo&&b?[boton('Cambiar nombre',()=>nueva(b)),b.activa?boton('Cerrar bodega',()=>l.length?tostar(AVISOS.bodega_con_producto):confirm(`¿Cerrar la bodega ${b.nombre}? Su historial queda guardado.`)&&cambiar(b,false),'peligro'):boton('Abrir de nuevo',()=>cambiar(b,true))]:[]]);
  })));
}
$('#verbodegas').addEventListener('click',verBodegas);

// ---------- Foto del producto ----------
async function fotoChica(archivo){
  const b=await createImageBitmap(archivo),k=Math.min(1,800/Math.max(b.width,b.height)),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)}),x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);b.close();
  for(const q of [.8,.6,.4]){const j=await new Promise(s=>c.toBlob(s,'image/jpeg',q));if(j&&j.size<=524288)return j}
  throw Object.assign(new Error('foto_mala'),{estado:400});
}
function pintarFoto(p){
  const m=$('#prfoto');m.replaceChildren();$('#fotoproducto').hidden=!p?.activo||rol==='tecnico'||desconectado;if(!p)return;
  $('#ponerfoto').textContent=p.foto?'Cambiar la foto':'Poner una foto';$('#quitarfoto').hidden=!p.foto;
  if(p.foto&&!desconectado)fetch(BD+'/storage/v1/object/public/productos/'+p.foto).then(r=>r.ok?r.blob():Promise.reject()).then(b=>dibujar(b,500)).then(c=>{if(productoAbierto!==p.id||producto(p.id)?.foto!==p.foto)return;c.setAttribute('role','img');c.setAttribute('aria-label','Foto de '+p.nombre);m.replaceChildren(c)},()=>{});
}
async function cambiarFoto(p,foto){await api('POST','/rest/v1/rpc/foto_producto',{p_id:p.id,p_foto:foto});productos=productos.map(x=>x.id===p.id?{...x,foto}:x)}
$('#ponerfoto').addEventListener('click',()=>$('#archivofoto').click());
$('#archivofoto').addEventListener('change',e=>{
  const a=e.target.files[0],p=producto(productoAbierto);e.target.value='';if(!a||!p)return;
  enG(async()=>{let j;try{j=await fotoChica(a)}catch{throw Object.assign(new Error('foto_mala'),{estado:400})}const n=crypto.randomUUID()+'.jpg';await api('POST','/storage/v1/object/productos/'+n,j);await cambiarFoto(p,n)},p.publicado?'Foto guardada. Ya sale en la tienda.':'Foto guardada.');
});
$('#quitarfoto').addEventListener('click',()=>{const p=producto(productoAbierto);if(confirm('¿Quitar la foto de este producto?'))enG(()=>cambiarFoto(p,null),'Foto quitada.')});

// ---------- Entrar con la huella: la huella nunca sale del celular, solo una firma ----------
const HUELLA=!!(window.PublicKeyCredential&&navigator.credentials),a64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),de64=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const conIds=l=>(l||[]).map(x=>({...x,id:de64(x.id)})),marcaHuella=si=>{try{si?localStorage.setItem('th-huella','1'):localStorage.removeItem('th-huella')}catch{/* este navegador no guarda */}verHuella()};
function verHuella(){let si=false;try{si=HUELLA&&localStorage.getItem('th-huella')==='1'}catch{/* igual */}$('#conhuella').hidden=!HUELLA;$('#conhuella').dataset.lista=si?'1':''}
const falloHuella=x=>x.texto?x.texto:x.name==='NotAllowedError'||x.name==='AbortError'?'No se reconoció la huella o el rostro. Intente de nuevo.':x.name==='InvalidStateError'||x.codigo==='webauthn_credential_exists'?'Este celular ya está guardado para entrar con huella o rostro.':x.apagada?'La entrada con huella o rostro todavía no está activada.':x.estado===429?'Demasiados intentos. Espere unos minutos.':/^webauthn/.test(x.codigo)?'Ese acceso ya no sirve. Entre con la contraseña y guárdelo de nuevo.':x.estado?'No se pudo. Entre con la contraseña.':x.name==='NotSupportedError'||x.name==='SecurityError'?'Este celular no permite entrar con huella o rostro.':'No hay conexión. Para trabajar sin internet, entre con la contraseña.';
// La animación acompaña al celular: el que reconoce la huella o el rostro es el teléfono, no la página
const RO=$('#rostro');let cortarRostro=null;
const AVISOROSTRO={mira:'Ponga la huella o mire su celular',verifica:'Verificando…',listo:'Listo',mal:'No se pudo entrar'},pausaRostro=ms=>new Promise(s=>setTimeout(s,ms));
function verRostro(k){RO.dataset.paso=k;if(AVISOROSTRO[k])$('#rtexto').textContent=AVISOROSTRO[k];$('#rcancelar').hidden=k!=='mira';if(!RO.open)RO.showModal()}
function mirarRostro(){cortarRostro=new AbortController();verRostro('mira');return cortarRostro.signal}
async function malRostro(){if(RO.open&&RO.dataset.paso!=='marca'&&!cortarRostro?.signal.aborted){verRostro('mal');await pausaRostro(900)}RO.close()}
$('#rcancelar').addEventListener('click',()=>cortarRostro?.abort());
RO.addEventListener('cancel',e=>{e.preventDefault();if(RO.dataset.paso==='mira')cortarRostro?.abort()});
async function guardarHuella(clave){
  // Pide la contraseña: quien encuentre el panel abierto no puede dejar su propia huella
  const entra='/auth/v1/token?grant_type=password',datos=await conRobot(entra,{email:miCorreo,password:clave});
  const r=await fetch(BD+entra,{method:'POST',headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json'},body:JSON.stringify(datos),signal:AbortSignal.timeout(15000)});
  if(!r.ok){const robot=(await r.json().catch(()=>null))?.error_code==='captcha_failed';throw Object.assign(new Error(robot?'':r.status===400?'clave_mala':''),{estado:r.status,...(robot&&{texto:FALLO_ROBOT})})}
  const s=await r.json();fetch(BD+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:CLAVE_PUBLICA,Authorization:'Bearer '+s.access_token}}).catch(()=>{});
  try{
    const {challenge_id,options:o}=await api('POST','/auth/v1/passkeys/registration/options',{});
    const c=await navigator.credentials.create({signal:mirarRostro(),publicKey:{...o,challenge:de64(o.challenge),user:{...o.user,id:de64(o.user.id)},excludeCredentials:conIds(o.excludeCredentials),authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',requireResidentKey:true,userVerification:'required'}}});
    verRostro('verifica');await api('POST','/auth/v1/passkeys/registration/verify',{challenge_id,credential:{id:c.id,rawId:a64(c.rawId),type:c.type,authenticatorAttachment:c.authenticatorAttachment,clientExtensionResults:c.getClientExtensionResults(),response:{clientDataJSON:a64(c.response.clientDataJSON),attestationObject:a64(c.response.attestationObject),transports:c.response.getTransports?.()||[]}}});
    verRostro('listo');await pausaRostro(1000);RO.close();
  }catch(x){await malRostro();throw Object.assign(new Error('huella'),{estado:400,texto:falloHuella(x)})}
  marcaHuella(true);
}
const ponerHuella=()=>{formulario('Entrar con huella o rostro',[['clave','Su contraseña','texto',{req:true}]],async d=>{try{await guardarHuella(d.clave)}catch(x){if(x.texto)AVISOS.huella=x.texto;throw x}tostar('Listo. La próxima vez puede entrar con la huella o el rostro.')},{boton:'Activar en este celular',nota:'El celular le pide la huella, el rostro o el PIN. El rostro solo sale si su celular lo permite para claves de acceso. No lo active en un celular que usen varias personas.'});taparClaves('current-password')};
$('#huella').addEventListener('click',async()=>{
  if(!HUELLA){tostar('Este celular no permite entrar con huella o rostro.');return}
  let l;try{l=await api('GET','/auth/v1/passkeys')}catch(x){tostar(x.apagada?falloHuella(x):mensaje(x));return}
  if(!l.length){ponerHuella();return}
  detalle('Entrar con huella o rostro',[],[boton('Agregar este celular',ponerHuella,'fuerte')],el('p',{className:'nota',textContent:'Estos aparatos pueden entrar a su cuenta con huella o rostro. Si pierde uno, quítelo aquí y cierre su sesión en «Dispositivos conectados».'}),el('div',{className:'lista'},...l.map(k=>fichita(k.friendly_name||'Celular','',['Activado el '+momento(k.created_at),k.last_used_at&&'Último uso: '+momento(k.last_used_at)],...[boton('Quitar',()=>confirm('¿Quitar este acceso? Ese aparato tendrá que entrar con la contraseña.')&&intentar(async()=>{await api('DELETE','/auth/v1/passkeys/'+k.id);if(l.length===1)marcaHuella(false);X.close()},'Acceso quitado.'),'peligro')]))));
});
$('#conhuella').addEventListener('click',async e=>{
  const b=e.currentTarget,err=$('#entrar .error');err.textContent='';
  if(!b.dataset.lista){err.textContent='Primero entre con su contraseña. Después actívelo en Ajustes, «Entrar con huella o rostro».';return}
  b.disabled=true;
  try{
    guardar(null);
    const {challenge_id,options:o}=await pedir('POST','/auth/v1/passkeys/authentication/options',{});
    const c=await navigator.credentials.get({signal:mirarRostro(),publicKey:{...o,challenge:de64(o.challenge),allowCredentials:conIds(o.allowCredentials),userVerification:'required'}}),r=c.response;
    verRostro('verifica');const s=await pedir('POST','/auth/v1/passkeys/authentication/verify',{challenge_id,credential:{id:c.id,rawId:a64(c.rawId),type:c.type,authenticatorAttachment:c.authenticatorAttachment,clientExtensionResults:c.getClientExtensionResults(),response:{clientDataJSON:a64(r.clientDataJSON),authenticatorData:a64(r.authenticatorData),signature:a64(r.signature),userHandle:r.userHandle?a64(r.userHandle):undefined}}});
    guardar(s.session||s);vista='resumen';verRostro('listo');
    // Los datos se cargan mientras se ve la animación
    const carga=abrir();carga.catch(()=>{});await pausaRostro(900);if(RO.open)verRostro('marca');await Promise.all([carga,pausaRostro(1500)]);RO.close();
    if(sesion&&rol&&(await leerDe('cola').catch(()=>[])).length)tostar('Hay registros sin subir en este celular. Salga y entre con la contraseña para subirlos.');
  }catch(x){await malRostro();err.textContent=falloHuella(x)}
  b.disabled=false;
});
verHuella();
