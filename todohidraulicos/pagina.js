// Lo que comparten las páginas públicas: leer en voz alta, ahorrar datos, hablar con cada área, novedades, y los datos que publica la empresa
'use strict';
const TH=(()=>{
  const $=(s,d=document)=>d.querySelector(s),RAIZ='/todohidraulicos',WA='https://wa.me/573158540467?text=';
  const nodo=(t,texto,clase='',...h)=>{const e=document.createElement(t);if(texto!=null)e.textContent=texto;if(clase)e.className=clase;e.append(...h.filter(Boolean));return e};
  const enlace=(t,href,clase='btn')=>{const a=nodo('a',t,clase);a.href=href;if(/^https/.test(href)){a.target='_blank';a.rel='noopener noreferrer'}return a};
  const wa=(t,texto,clase)=>enlace(t,WA+encodeURIComponent(texto),clase),plano=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const memoria={lee(k){try{return localStorage.getItem(k)}catch{return null}},pon(k,v){try{localStorage.setItem(k,v)}catch{/* el celular no deja guardar */}}};
  async function bd(funcion,datos={}){
    const r=await fetch(`${BD}/rest/v1/rpc/${funcion}`,{method:'POST',headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json'},body:JSON.stringify(datos),signal:AbortSignal.timeout(12000)}),t=r.status===204?null:await r.json();
    if(!r.ok)throw new Error(t.message);return t;
  }
  let pedido;const contenido=()=>pedido??=bd('contenido_pagina');
  const dia=f=>fecha(new Date(f.slice(0,10)),{day:'numeric',month:'long',year:'numeric'}),plata=n=>'$ '+Math.round(n).toLocaleString('es-CO');
  // Las fotos que sube la empresa se pintan en un lienzo: la página no carga imágenes de afuera
  async function foto(cajon,nombre,de,ancho=900){
    if(!/^[0-9a-f-]{36}\.jpg$/.test(nombre||''))throw 0;const r=await fetch(`${BD}/storage/v1/object/public/${cajon}/${nombre}`);if(!r.ok)throw 0;
    const b=await createImageBitmap(await r.blob()),k=Math.min(1,ancho/b.width),c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();c.setAttribute('role','img');c.setAttribute('aria-label',de);return c;
  }
  // Antes y después: una foto encima de la otra y una barra que se desliza
  async function comparar(caja){
    const l=await bd('trabajos_publicados');
    const f=(await Promise.all(l.map(async o=>{try{
      const [a,d]=await Promise.all([foto('trabajos',o.antes,'Antes: '+o.titulo),foto('trabajos',o.despues,'Después: '+o.titulo)]),m=nodo('div',null,'desliza'),r=document.createElement('input');
      r.type='range';r.min=0;r.max=100;r.value=50;r.setAttribute('aria-label','Deslice para comparar el antes y el después de '+o.titulo);const corte=nodo('i'),mueve=()=>{d.style.clipPath=`inset(0 0 0 ${r.value}%)`;corte.style.left=r.value+'%'};
      r.addEventListener('input',mueve);d.className='sobre';m.append(a,d,corte,nodo('span','Antes','rotulo'),nodo('span','Después','rotulo der'),r);mueve();return nodo('article',null,'',m,nodo('h3',o.titulo));
    }catch{return null}}))).filter(Boolean);
    caja.replaceChildren(...f);return f.length;
  }

  // ---------- Leer en voz alta ----------
  const voz=window.speechSynthesis;let leyendo=null;
  function callar(b){leyendo=null;voz.cancel();b.textContent='Escuchar la página';b.setAttribute('aria-pressed','false')}
  function leer(b){
    if(leyendo)return callar(b);
    const partes=[...$('main').querySelectorAll('h1,h2,h3,p,li,dt,dd,summary,legend')].filter(e=>e.getClientRects().length&&!e.closest('form,.utiles,.saltos,[aria-hidden=true]')&&!e.querySelector('p,li')).map(e=>e.innerText.trim()).filter(Boolean);
    const es=voz.getVoices().filter(v=>/^es/i.test(v.lang)),v=es.find(x=>/CO|419|MX|US/.test(x.lang))||es[0],turno=leyendo={};b.textContent='Callar';b.setAttribute('aria-pressed','true');
    // Por partes: los celulares cortan los textos largos
    const sigue=turno.sigue=i=>{turno.i=i;if(leyendo!==turno||turno.quieto)return;if(i>=partes.length)return callar(b);const u=new SpeechSynthesisUtterance(partes[i].slice(0,600));u.lang=v?.lang||'es-CO';if(v)u.voice=v;u.onend=()=>turno.i===i&&!turno.quieto&&sigue(i+1);u.onerror=()=>leyendo===turno&&turno.i===i&&!turno.quieto&&callar(b);voz.speak(u)};
    voz.cancel();sigue(0);
  }
  // ---------- La pestaña lo extraña: al irse cambian el título y el icono y la voz se pausa; al volver, todo sigue y sale un saludo ----------
  function extrana(){
    const icono=$('link[rel=icon]'),bueno=icono?.getAttribute('href'),triste=RAIZ+'/img/icono-triste.png?3';let titulo='',seFue=0,reloj;
    const conPedido=()=>{try{return JSON.parse(memoria.lee('th-pedido')||'[]').length>0}catch{return false}};
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){
        if(seFue)return;seFue=Date.now();titulo=document.title;document.title=conPedido()?'¡Vuelva! Su pedido lo espera':'¡Vuelva! Su máquina lo espera';if(icono)icono.href=triste;
        document.documentElement.classList.add('fuera');if(leyendo){leyendo.quieto=true;voz.cancel()}return;
      }
      if(!seFue)return;const rato=Date.now()-seFue;seFue=0;document.title=titulo;if(icono)icono.href=bueno;document.documentElement.classList.remove('fuera');
      if(leyendo?.quieto){leyendo.quieto=false;leyendo.sigue(leyendo.i)}
      if(rato<1500||document.querySelector('dialog[open]'))return;$('.volvio')?.remove();clearTimeout(reloj);
      const s=nodo('div',null,'volvio',nodo('b','¡Volvió!'),nodo('span',conPedido()?'Su pedido sigue guardado.':'¿En qué le ayudamos?'));s.setAttribute('role','status');document.body.append(s);
      reloj=setTimeout(()=>{s.classList.add('seva');setTimeout(()=>s.remove(),400)},3000);
    });
  }
  // ---------- Ahorro de datos: las fotos que faltan no se bajan hasta tocarlas ----------
  const ahorra=()=>memoria.lee('th-ahorro')==='1';
  function guardarFotos(){for(const i of document.querySelectorAll('main img[loading=lazy]')){if(i.complete&&i.naturalWidth)continue;
    const src=i.getAttribute('src'),ss=i.getAttribute('srcset'),av=i.parentNode.matches('picture')&&i.previousElementSibling;if(av)av.remove();i.removeAttribute('srcset');i.removeAttribute('src');const b=nodo('button','Ver foto'+(i.alt?': '+i.alt:''),'verfoto');b.type='button';if(i.closest('button,a')){i.hidden=true;continue}
    i.hidden=true;i.before(b);b.addEventListener('click',()=>{if(av)i.before(av);if(i.dataset.puesta)av?.remove();else if(ss)i.srcset=ss;i.src=i.dataset.puesta||src;i.loading='eager';i.hidden=false;b.remove()})}}
  // ---------- Los textos y las fotos que la empresa cambió en el panel. Lo último que se vio sale de una vez; si algo falla, queda lo original ----------
  function puesto(){
    const marcas=[...document.querySelectorAll('[data-pt]')],fotos=[...document.querySelectorAll('[data-pf]')];if(!marcas.length)return;
    const antes=new Map(),copia=e=>{if(!antes.has(e))antes.set(e,[...e.childNodes])},de=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:null;
    function texto(e,c){
      if(!c?.t){if(antes.has(e))e.replaceChildren(...antes.get(e));return}
      copia(e);const viejo=antes.get(e),l=[String(c.t)],s=viejo.find(n=>n.localName==='span');
      if(s&&c.d){l.push(viejo.some(n=>n.localName==='br')?document.createElement('br'):' ',nodo('span',c.d))}e.replaceChildren(...l);
    }
    function imagen(i,c){
      const grande=i.closest('.obra'),b=antes.get(i);
      if(!c||!/^[0-9a-f-]{36}\.jpg$/.test(c.f||'')){if(!b)return;antes.delete(i);delete i.dataset.puesta;if(b.av)i.before(b.av);if(b.ss)i.srcset=b.ss;i.alt=b.alt;if(!i.hidden)i.src=b.src;if(grande)grande.dataset.grande=b.grande;return}
      const u=`${RAIZ}/foto-web/${c.f}`;if(i.dataset.puesta===u)return;
      if(!b)antes.set(i,{src:i.getAttribute('src'),ss:i.getAttribute('srcset'),av:i.parentNode.matches('picture')?i.previousElementSibling:null,alt:i.alt,grande:grande?.dataset.grande});
      i.dataset.puesta=u;if(c.q&&!grande)i.alt=c.q;if(grande)grande.dataset.grande=u;if(i.hidden)return;
      antes.get(i).av?.remove();i.removeAttribute('srcset');i.addEventListener('error',()=>i.dataset.puesta===u&&imagen(i,null),{once:true});i.src=u;
    }
    const pon=d=>{for(const e of marcas)texto(e,de(d.textos,e.dataset.pt));for(const i of fotos)imagen(i,de(d.fotos,i.dataset.pf))};
    let ya=memoria.lee('th-puesto');if(ya)try{pon(JSON.parse(ya))}catch{ya=null}
    bd('textos_pagina').then(d=>{const n=JSON.stringify(d);if(n===ya||!ya&&n==='{"textos":{},"fotos":{}}')return;pon(d);memoria.pon('th-puesto',n)}).catch(()=>{});
  }
  // ---------- Barra de ayudas, y a quién escribir según el tema ----------
  function utiles(){
    const u=nodo('div',null,'utiles'),b=(t,hacer)=>{const x=nodo('button',t);x.type='button';x.addEventListener('click',()=>hacer(x));u.append(x);return x};
    if(voz){b('Escuchar la página',leer).setAttribute('aria-pressed','false');addEventListener('pagehide',()=>voz.cancel())}
    b(ahorra()?'Mostrar todas las fotos':'Ahorrar datos',()=>{memoria.pon('th-ahorro',ahorra()?'0':'1');location.reload()});
    const d=nodo('details',null,'temas',nodo('summary','Hablar con…'));for(const [t,x] of [['Ventas','Quiero hablar con ventas: '],['Taller','Quiero preguntar por un equipo en el taller: '],['Pagos','Quiero preguntar por un pago: ']])d.append(wa(t,'Hola, TODOHIDRAULICOS. '+x,''));u.append(d);
    const p=$('[data-utiles]');if(p)p.replaceWith(u);else $('main').prepend(u);
  }
  // ---------- Novedades: se abre una sola vez por cada aviso nuevo ----------
  async function novedades(){
    if(sessionStorage.getItem('th-nov'))return;const l=await bd('novedades_pagina');sessionStorage.setItem('th-nov','1');horariosEspeciales(l);if(!l.length)return;
    const n=l.find(x=>x.clase==='Feria o evento')||l[0],k=n.titulo+n.hasta;if(memoria.lee('th-vista')===k||document.querySelector('dialog[open]'))return;
    const v=nodo('aside',null,'novedad'+(n.clase==='Feria o evento'?' feria':''),nodo('small',n.clase==='Feria o evento'?'Lo esperamos':n.clase),nodo('b',n.titulo),nodo('p',n.texto)),c=nodo('button','Cerrar');c.type='button';v.setAttribute('aria-label','Novedad');
    c.addEventListener('click',()=>{memoria.pon('th-vista',k);v.remove()});v.append(nodo('div',null,'',wa('Preguntar',`Hola, TODOHIDRAULICOS. Vi esto en la página: ${n.titulo}.`,''),c));document.body.append(v);
  }
  // ---------- Asistente: el botón va siempre; lo demás se baja solo cuando el cliente lo abre ----------
  let tramite;
  function asistente(){
    const b=nodo('button',null,'abrechat',nodo('i'),nodo('span','¿Le ayudo?'));b.type='button';b.setAttribute('aria-label','¿Le ayudo? Abrir el asistente');b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','chat');let listo;
    const baja=()=>listo??=Promise.all([['link',{rel:'stylesheet',href:RAIZ+'/chat.css'}],['script',{src:RAIZ+'/voz.js'}],['script',{src:RAIZ+'/tramites.js'}],['script',{src:RAIZ+'/chat.js'}]].map(([t,x])=>new Promise((si,no)=>{const e=Object.assign(document.createElement(t),x);e.async=false;e.onload=si;e.onerror=()=>{e.remove();no()};document.head.append(e)}))).then(()=>CHAT.armar(b));
    const abre=async foco=>{b.disabled=true;try{await baja();b.disabled=false;CHAT.abrir(foco)}catch{b.disabled=false;listo=null;location.href=WA+encodeURIComponent('Hola, TODOHIDRAULICOS. ')}};
    b.addEventListener('click',()=>abre(true));document.body.append(b);tramite=async k=>{await abre(true);if(typeof CHAT!=='undefined')CHAT.tramite(k)};
    // En el computador sigue abierto al pasar de una página a otra
    try{if(innerWidth>=900&&JSON.parse(sessionStorage.getItem('th-chat'))?.abierto)abre(false)}catch{/* no había charla */}
  }
  // ---------- Cuántas veces se abre cada pantalla. No se guarda quién entra; un anuncio se reconoce por ?c=código ----------
  function contar(){
    if(navigator.webdriver)return;const una=r=>{const k='th-c'+r;if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1');bd('contar_visita',{p_ruta:r}).catch(()=>{})};
    una(location.pathname.replace(/^\/todohidraulicos/,'').replace(/(index)?(\.html)?\/?$/,'').toLowerCase()||'/');
    const c=(new URLSearchParams(location.search).get('c')||'').toLowerCase();if(/^[a-z0-9]{2,20}$/.test(c))una('/c-'+c);
  }
  // Desde qué parte de la página escriben por WhatsApp. Solo suma uno, sin guardar quién fue
  document.addEventListener('click',e=>{
    const a=e.target.closest?.('a[href^="https://wa.me"]');if(!a||navigator.webdriver)return;const limpio=t=>plano(t).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,24);
    const hoja1=limpio(location.pathname.replace(/^\/todohidraulicos/,''))||'inicio',parte=limpio(a.closest('#chat')?'asistente':a.matches('.wa-fijo')?'boton-fijo':a.closest('footer')?'pie':a.closest('.utiles')?'ayudas':a.closest('section[id]')?.id||'arriba');
    bd('contar_visita',{p_ruta:`/wa/${hoja1}/${parte}`}).catch(()=>{});
  },true);
  if(document.readyState==='complete')setTimeout(contar,800);else addEventListener('load',()=>setTimeout(contar,800));
  if(ahorra())guardarFotos();puesto();utiles();extrana();asistente();
  if(!$('.novedades'))setTimeout(()=>novedades().catch(()=>{}),2500);
  return {$,RAIZ,nodo,enlace,wa,plano,memoria,bd,contenido,dia,plata,foto,comparar,ahorra,tramite};
})();
