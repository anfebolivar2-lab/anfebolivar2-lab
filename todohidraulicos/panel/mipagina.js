// Mi página: administración cambia los textos y las fotos de la página principal. Lo original se lee de la página misma
const PARTESWEB={portada:'Portada',sistemas:'Sistemas de trabajo',nosotros:'Nosotros',servicios:'Servicios',repuestos:'Repuestos y taller',portafolio:'Portafolio',calidad:'Calidad',trabajos:'Trabajos',ayuda:'Ayuda',sedes:'Sedes',visita:'Agendar visita',preguntas:'Preguntas',contacto:'Contacto'};
let piezasWeb=null,bajandoWeb=false,abiertasWeb=new Set(['portada']);
const limpioWeb=t=>t.replace(/\s+/g,' ').trim();
async function traerPiezasWeb(){
  const r=await fetch('/todohidraulicos/index.html',{cache:'no-cache',signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error('pagina');
  const d=new DOMParser().parseFromString(await r.text(),'text/html'),l=[];
  for(const e of d.querySelectorAll('[data-pt],[data-pf]')){
    const foto=e.dataset.pf,k=foto||e.dataset.pt,s=!foto&&/^H/.test(e.tagName)&&e.querySelector('span'),p={k,foto:!!foto,parte:k.split('-')[0],nombre:e.dataset.n};
    if(foto)p.src=e.getAttribute('src');else{p.dorado=s?limpioWeb(s.textContent):null;s&&s.remove();p.texto=limpioWeb(e.textContent)}
    l.push(p);
  }
  if(!l.length)throw new Error('pagina');return l;
}
const puestoWeb=p=>fichas.find(f=>f.tipo===(p.foto?'fotoweb':'textoweb')&&f.titulo===p.k);
const activoWeb=p=>{const f=puestoWeb(p);return f?.estado==='activa'?f:null};
const guardarWeb=(p,datos)=>{const f=puestoWeb(p);return f?guardarFicha(f,{datos,estado:'activa'}):guardarFicha(null,{tipo:p.foto?'fotoweb':'textoweb',titulo:p.k,datos})};
const volverWeb=p=>boton('Volver a lo original',()=>confirm(`¿Quitar el cambio de «${p.nombre}» y mostrar otra vez lo original?`)&&intentar(()=>guardarFicha(activoWeb(p),{estado:'anulada'}),'La página muestra otra vez lo original.'));
function cambiarTextoWeb(p){
  const a=activoWeb(p)?.datos,largo=p.texto.length>70,titulo=p.dorado!=null;
  formulario('Cambiar: '+p.nombre,[['texto',titulo?'Primera parte, en blanco':'Texto',largo?'largo':'texto',{req:true,max:largo?Math.min(900,Math.max(300,p.texto.length*2)):120,valor:a?.texto??p.texto}],...titulo?[['dorado','Segunda parte, en amarillo','texto',{max:80,valor:a?a.dorado:p.dorado}]]:[]],
    async d=>{if(d.texto.length<2)throw noVale('Escriba el texto.');await guardarWeb(p,titulo?{texto:d.texto,dorado:d.dorado}:{texto:d.texto});tostar('Publicado. Ya sale en la página.')},{boton:'Publicar en la página',nota:'Lo ve todo el mundo. No escriba datos de clientes.'});
}
// La foto se achica en el celular para que la página siga rápida
async function achicarWeb(archivo){
  const b=await createImageBitmap(archivo),k=Math.min(1,1400/Math.max(b.width,b.height)),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)});c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();
  let j;for(const q of [.8,.65,.5,.35]){j=await new Promise(s=>c.toBlob(s,'image/jpeg',q));if(j&&j.size<=350000)break}
  if(!j||j.size>2097152)throw noVale('Esa foto pesa mucho. Escoja otra.');return [j,c];
}
function cambiarFotoWeb(p){
  const i=el('input',{type:'file',accept:'image/*'});
  i.addEventListener('change',async()=>{
    if(!i.files[0])return;let j,c;try{[j,c]=await achicarWeb(i.files[0])}catch(x){tostar(x.texto||'Ese archivo no se pudo abrir como foto. Escoja otra.');return}
    const que=el('input',{maxLength:120,autocomplete:'off',placeholder:'Ejemplo: técnico reparando una bomba'}),aviso=el('p',{className:'error'});aviso.setAttribute('role','status');c.setAttribute('role','img');c.setAttribute('aria-label','Así se ve la foto nueva');
    let subida=null;
    const pub=boton('Publicar en la página',async()=>{
      pub.disabled=true;
      const bien=await intentar(async()=>{if(!subida){const n=crypto.randomUUID()+'.jpg';await api('POST','/storage/v1/object/trabajos/'+n,j);subida=n}await guardarWeb(p,{foto:subida,que:que.value.trim()||null})},'Publicada. Ya sale en la página.',aviso);
      if(bien){X.close();tostar('Publicada. Ya sale en la página.')}else pub.disabled=false;
    },'fuerte');
    detalle('Foto nueva: '+p.nombre,[],[pub,boton('Cancelar',()=>X.close())],el('div',{className:'fotonueva'},c),el('label',{},'Qué se ve en la foto (opcional)',que),el('p',{className:'nota',textContent:'La página la recorta para que quepa. Si salen personas, pídales permiso antes.'}),aviso);
  });i.click();
}
function filaWeb(p){
  const a=activoWeb(p),cuerpo=p.foto?el('img',{src:a?'/todohidraulicos/foto-web/'+a.datos.foto:p.src,alt:a?.datos.que||'',loading:'lazy'}):el('p',{},a?.datos.texto??p.texto,...(a?a.datos.dorado:p.dorado)?[' ',el('b',{textContent:a?a.datos.dorado:p.dorado})]:[]);
  return el('article',{className:'pieza'+(p.foto?' confoto':'')},el('div',{className:'cabeza'},el('b',{textContent:(p.foto?'Foto: ':'')+p.nombre}),a?el('span',{className:'etiqueta',textContent:'Cambiado'}):''),cuerpo,
    el('div',{className:'par'},(b=>{b.setAttribute('aria-label',(p.foto?'Cambiar foto: ':'Cambiar texto: ')+p.nombre);return b})(boton(p.foto?'Cambiar foto':'Cambiar texto',()=>p.foto?cambiarFotoWeb(p):cambiarTextoWeb(p))),...a?[volverWeb(p)]:[]));
}
function pintarMiPagina(){
  if(vista!=='mipagina'||!jefe())return;
  const caja=$('#partespagina');
  if(!piezasWeb){
    if(bajandoWeb)return;bajandoWeb=true;$('#fallopagina').textContent='Leyendo la página…';
    traerPiezasWeb().then(l=>{piezasWeb=l;$('#fallopagina').textContent=''},()=>{$('#fallopagina').textContent='No se pudo leer la página. Revise el internet y vuelva a entrar aquí.'}).finally(()=>{bajandoWeb=false;if(piezasWeb)pintarMiPagina()});return;
  }
  const q=plano($('#buscarpagina').value.trim()),l=piezasWeb.filter(p=>!q||plano([p.nombre,PARTESWEB[p.parte],p.texto,p.dorado,activoWeb(p)?.datos.texto].join(' ')).includes(q));
  $('#fallopagina').textContent=l.length?'':'No hay nada con ese nombre.';
  caja.replaceChildren(...Object.entries(PARTESWEB).map(([k,t])=>{
    const suyas=l.filter(p=>p.parte===k);if(!suyas.length)return null;
    const n=suyas.filter(activoWeb).length,d=el('details',{className:'caja',open:!!q||abiertasWeb.has(k)},el('summary',{textContent:`${t} · ${suyas.length}${n?` · ${n} con cambios`:''}`}),el('div',{className:'piezas'},...suyas.map(filaWeb)));
    d.addEventListener('toggle',()=>{if(q)return;d.open?abiertasWeb.add(k):abiertasWeb.delete(k)});return d;
  }).filter(Boolean));
}
$('#buscarpagina').addEventListener('input',pintarMiPagina);
MODULOS.push([pintarMiPagina,[]]);
