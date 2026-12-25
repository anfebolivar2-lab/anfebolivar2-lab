// Destello del interruptor: solo cuando la persona lo enciende, no al abrir la pantalla
function brillar(s){s.classList.remove('brilla');void s.offsetWidth;s.classList.add('brilla');setTimeout(()=>s.classList.remove('brilla'),900)}
document.addEventListener('change',e=>{if(e.target.matches?.('input.sw.destello')&&e.target.checked)brillar(e.target)});

// Protección de la cuenta: avisa lo que la deja débil y lleva a arreglarlo
let claveDebil='',usuarioActual=null;
// La contraseña se revisa aquí mismo al entrar. Nunca se guarda ni se envía: solo se consulta un pedazo de su huella
async function revisarClave(secreto){
  claveDebil=secreto.length<12?'Su contraseña es corta. Use mínimo 12 letras o números.':'';
  if(!claveDebil&&await filtrada(secreto))claveDebil='Su contraseña ya apareció en robos de datos de otras páginas. Cámbiela hoy.';
  if(sesion)protegerCuenta();
}
async function cerrarOtras(){try{await pedir('POST','/auth/v1/logout?scope=others');return true}catch{return false}}
async function protegerCuenta(u=usuarioActual){
  usuarioActual=u;const caja=$('#proteccion');
  if(!sesion||!u||desconectado){caja.hidden=true;return}
  const l=[],doble=!!u.factors?.some(f=>f.status==='verified'),bd=$('#doble');if(doble&&bd.dataset.vista==='no')brillar(bd.querySelector('.sw'));bd.dataset.vista=doble?'si':'no';bd.setAttribute('aria-checked',doble);
  if(claveDebil)l.push([claveDebil,boton('Cambiar contraseña',()=>pedirClave('Cambiar contraseña'),'fuerte')]);
  const de=u.user_metadata?.clave_en||u.created_at?.slice(0,10);if(!claveDebil&&de&&de<masMeses(HOY(),-6))l.push([`Lleva más de seis meses con la misma contraseña (desde el ${fechaDia(de)}). Conviene cambiarla.`,boton('Cambiar contraseña',()=>pedirClave('Cambiar contraseña'),'fuerte')]);
  if(!doble&&jefe())l.push(['Falta la doble verificación. Con ella, nadie entra aunque sepa su contraseña.',boton('Activar doble verificación',()=>$('#doble').click(),'fuerte')]);
  if(l.length||jefe())try{
    const s=await api('POST','/rest/v1/rpc/mis_sesiones',{}),n=s.filter(x=>!x.actual).length;
    if(n>3)l.push([`Su cuenta está abierta en ${n} sesiones más. Cierre las que no usa.`,boton('Cerrar las demás',()=>confirm('¿Cerrar todas las demás sesiones? Este aparato sigue abierto y en los otros habrá que entrar de nuevo.')&&intentar(async()=>{if(!await cerrarOtras())throw new Error('no');await protegerCuenta()},'Se cerraron las demás sesiones.'))]);
  }catch{/* sin este dato igual se muestra lo demás */}
  if(!sesion)return;
  caja.hidden=!l.length;caja.replaceChildren(...l.length?[el('h2',{textContent:'Proteja la cuenta'}),...l.map(([t,b])=>el('div',{className:'pro-fila'},el('p',{textContent:t}),b))]:[]);
}
// Al activar o quitar la doble verificación se vuelve a revisar
$('#formulario').addEventListener('close',()=>{if(sesion&&!desconectado&&$('#fmtitulo').textContent==='Activar doble verificación')api('GET','/auth/v1/user').then(protegerCuenta,()=>{})});
