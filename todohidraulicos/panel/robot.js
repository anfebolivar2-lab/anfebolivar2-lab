// «No soy un robot»: frena a los programas que prueban muchas claves. Lo revisa Supabase, no esta página.
// La clave del sitio es pública (la secreta solo va en Supabase). Vacía: apagado
const CLAVE_ROBOT='0x4AAAAAAHBt5ce_OYni_cbj';
const RUTA_ROBOT=/^\/auth\/v1\/(token\?grant_type=password|recover|passkeys\/authentication\/options)/,FALLO_ROBOT='No se pudo confirmar que no es un robot. Intente de nuevo.';
let bajaRobot=null;
// El programa de Cloudflare solo se baja cuando hay que mostrar la casilla
const traerRobot=()=>bajaRobot??=new Promise((si,no)=>{
  const s=el('script',{src:'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',async:true}),mal=()=>{s.remove();bajaRobot=null;no(new Error('sin_robot'))};
  s.onload=()=>window.turnstile?si(window.turnstile):mal();s.onerror=mal;document.head.append(s);
});
// La casilla normal mide 300 de ancho; en pantallas angostas va la pequeña
const ponerRobot=(t,caja,al,mal)=>t.render(caja,{sitekey:CLAVE_ROBOT,language:'es',theme:$('#entrar').offsetParent||document.documentElement.classList.contains('claro')?'light':'dark',size:caja.clientWidth<300?'compact':'flexible',callback:al,'error-callback':()=>{mal?.();return true},'expired-callback':()=>al('')});
// En la entrada la casilla queda a la vista, lista antes de tocar «Entrar»
let casilla=null,permisoRobot='',esperaRobot=null;
function verRobot(){
  if(!CLAVE_ROBOT||casilla!==null)return;casilla='';$('#humano').hidden=false;
  traerRobot().then(t=>{casilla=ponerRobot(t,$('#humano'),v=>{permisoRobot=v;if(v)esperaRobot?.(v)})},()=>{casilla=null;$('#humano').hidden=true});
}
const conLimite=(p,ms)=>new Promise((si,no)=>{const r=setTimeout(()=>no(Object.assign(new Error('robot'),{estado:403,texto:'Marque la casilla para confirmar que no es un robot.'})),ms);p.then(v=>{clearTimeout(r);si(v)},x=>{clearTimeout(r);no(x)})});
async function permisoHumano(){
  let t;try{t=await traerRobot()}catch(x){if(await hayRed())throw Object.assign(x,{estado:403,texto:'No cargó la casilla «No soy un robot». Revise que nada la bloquee en su navegador e intente de nuevo.'});throw x}
  if($('#entrar').offsetParent){
    verRobot();
    try{return permisoRobot||await conLimite(new Promise(s=>{esperaRobot=s}),45000)}
    // Cada permiso sirve una sola vez
    finally{esperaRobot=null;permisoRobot='';if(casilla)setTimeout(()=>t.reset(casilla),0)}
  }
  // En lo demás se pregunta en un cuadro que se cierra solo
  const D=$('#robot'),caja=el('div');let id;D.querySelector('.casilla').replaceChildren(caja);D.showModal();
  try{return await conLimite(new Promise((si,no)=>{const mal=()=>no(Object.assign(new Error('robot'),{estado:403,texto:FALLO_ROBOT}));D.onclose=mal;id=ponerRobot(t,caja,v=>v&&si(v),mal)}),90000)}
  finally{D.onclose=null;if(id)t.remove(id);if(D.open)D.close()}
}
const conRobot=async(ruta,datos)=>CLAVE_ROBOT&&RUTA_ROBOT.test(ruta)?{...datos,gotrue_meta_security:{captcha_token:await permisoHumano()}}:datos;
addEventListener('DOMContentLoaded',()=>{new MutationObserver(()=>{if(!$('#entrada').hidden)verRobot()}).observe($('#entrada'),{attributes:true,attributeFilter:['hidden']});if(!$('#entrada').hidden)verRobot()});
