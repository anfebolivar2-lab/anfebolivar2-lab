// Lectura de placas, copias automáticas, factura electrónica, fotos de antes y después e informe del mes
let antesDespues=null;

// ---------- Leer la placa con la cámara ----------
// El lector corre en el celular: la foto no se manda a ningún lado. Se carga solo la primera vez que se usa
const OCR='/todohidraulicos/panel/ocr';
let lectorPlaca=null;
async function prepararLector(){
  if(!window.Tesseract)await new Promise((si,no)=>{const s=el('script',{src:OCR+'/tesseract.min.js',onload:si,onerror:()=>{s.remove();no(new Error('red'))}});document.head.append(s)});
  const w=await Tesseract.createWorker('eng',1,{workerPath:OCR+'/worker.min.js',corePath:OCR+'/tesseract-core-simd-lstm.wasm.js',langPath:OCR,workerBlobURL:false});
  await w.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-./: '});
  return w;
}
async function leerPlaca(archivo){
  const b=await createImageBitmap(archivo),k=Math.min(2,1800/Math.max(b.width,b.height)),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)}),x=c.getContext('2d');
  x.drawImage(b,0,0,c.width,c.height);b.close();
  // En gris y con más contraste, que es como mejor se leen las placas grabadas
  const d=x.getImageData(0,0,c.width,c.height),p=d.data;let min=255,max=0;
  for(let i=0;i<p.length;i+=4){const g=p[i]*.3+p[i+1]*.59+p[i+2]*.11;p[i]=p[i+1]=p[i+2]=g;if(g<min)min=g;if(g>max)max=g}
  for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=(p[i]-min)/Math.max(1,max-min)*255;
  x.putImageData(d,0,0);
  const w=await (lectorPlaca??=prepararLector().catch(e=>{lectorPlaca=null;throw e})),{data}=await w.recognize(c);
  return {crudo:data.text,partes:partesPlaca(data.text),l:[...new Set((data.text.toUpperCase().match(/[A-Z0-9][A-Z0-9\-/.]{2,}/g)||[]).map(t=>t.replace(/[-/.]+$/,'')).filter(t=>/\d/.test(t)&&t.length>2))].slice(0,12)};
}
$('#leerplaca').addEventListener('click',()=>$('#fotoplaca').click());
$('#fotoplaca').addEventListener('change',async e=>{
  const a=e.target.files[0],b=$('#leerplaca');e.target.value='';if(!a||b.disabled)return;
  b.disabled=true;b.textContent='Leyendo… puede tardar un poco';
  try{
    const {l,partes}=await leerPlaca(a),hay=Object.entries(partes).filter(x=>x[1]),pon=(n,t)=>{$('#recibir').elements[n].value=t;tostar(n==='serie'?'Serie copiada.':'Modelo copiado.')};
    detalle('Lo que se leyó en la placa',hay.map(([k,v])=>[{marca:'Marca',modelo:'Modelo',serie:'Serie'}[k],v]),hay.length?[boton('Poner estos datos',()=>{for(const [k,v] of hay)FA[k].value=v;X.close();tostar('Datos puestos. Compárelos con la placa.')},'fuerte')]:[],el('div',{className:'lista'},...l.length?l.map(t=>fichita(t,'',null,boton('Es la serie',()=>pon('serie',t)),boton('Es el modelo',()=>pon('modelo',t)))):[vacio('No se pudo leer. Tome la foto de cerca, de frente y con buena luz.')],el('p',{className:'nota',textContent:'Compare siempre con la placa: puede confundir letras y números parecidos, como O y 0.'})));
  }catch{tostar('No se pudo leer la placa. Revise internet la primera vez, o escriba el número.')}
  b.disabled=false;b.textContent='Leer placa con la cámara';
});

// ---------- Copias automáticas ----------
$('#copias').addEventListener('click',async()=>{
  try{
    const l=await api('POST','/rest/v1/rpc/respaldos',{});
    detalle('Copias automáticas',[],[],el('div',{className:'lista'},...l.length?l.map(r=>fichita(momento(r.en),r.bytes<1048576?Math.ceil(r.bytes/1024)+' KB':numero(r.bytes/1048576)+' MB',null,boton('Descargar',()=>{X.close();crearArchivo(async()=>new File([JSON.stringify({empresa:'TODOHIDRAULICOS',fecha:r.en,datos:await api('POST','/rest/v1/rpc/respaldo',{p_id:r.id})})],`TODOHIDRAULICOS-respaldo-${enBogota(r.en)}.json`,{type:'application/json'}),$('#fallo'))}))):[vacio('Todavía no hay copias.')]));
  }catch(x){tostar(mensaje(x))}
});

// ---------- Factura electrónica: se hace gratis en la DIAN y aquí queda el número ----------
$('#datosfactura').addEventListener('click',async()=>{
  const o=orden1(),c=cotizas.find(x=>x.orden_id===o.id&&x.estado==='aceptada'),t=[`Orden: ${ot(o)}`,`Cliente: ${o.nombre}`,`Teléfono: ${o.telefono}`,o.correo&&`Correo: ${o.correo}`,`Equipo: ${[o.equipo,o.marca,o.modelo,o.serie].filter(Boolean).join(' ')}`,...c?[...c.items.map(i=>`- ${i.d}: ${numero(i.c)} x ${pesos(i.v)}`),c.iva&&`IVA: ${c.iva} %`]:[o.solucion&&`Trabajo: ${o.solucion}`],$('#ovalor').value&&`Total: ${pesos(+$('#ovalor').value)}`].filter(Boolean).join('\n');
  try{await navigator.clipboard.writeText(t);dice('Datos copiados. Péguelos en la página de la DIAN.')}catch{dice('No se pudo copiar.')}
});

// ---------- Antes y después ----------
async function pintarAntes(){
  if(!jefe()||vista!=='opiniones')return;
  if(!antesDespues){antesDespues=[];try{antesDespues=await api('GET','/rest/v1/antes_despues?select=*&order=creado_en.desc,id')}catch{antesDespues=null;return}}
  const foto=(r,t)=>{const f=el('figure',{},el('figcaption',{textContent:t}));fetch(BD+'/storage/v1/object/public/trabajos/'+r).then(x=>x.ok?x.blob():Promise.reject()).then(b=>dibujar(b,500)).then(c=>{c.setAttribute('role','img');c.setAttribute('aria-label','Foto: '+t);f.prepend(c)},()=>{});return f};
  $('#lantes').replaceChildren(...antesDespues.length?antesDespues.map(a=>{const f=fichita(a.titulo,a.visible?'Sale en la página':'Oculto',null,boton(a.visible?'Quitar de la página':'Mostrar en la página',()=>intentar(async()=>{const n=await cambiarFila('antes_despues',a.id,{visible:!a.visible});antesDespues=antesDespues.map(x=>x.id===n.id?n:x)},'Listo.')));f.insertBefore(el('div',{className:'comparar'},foto(a.antes,'Antes'),foto(a.despues,'Después')),f.lastChild);return f}):[vacio('Todavía no hay fotos de antes y después.')]);
}
document.querySelector('#menu [data-vista=opiniones]').addEventListener('click',pintarAntes);
const FAD=$('#fantes');
FAD.addEventListener('submit',async e=>{
  e.preventDefault();const b=FAD.querySelector('.fuerte');if(b.disabled)return;b.disabled=true;
  const ok=await intentar(async()=>{
    const r=[];for(const k of ['antes','despues']){const n=crypto.randomUUID()+'.jpg';await api('POST','/storage/v1/object/trabajos/'+n,await reducir(FAD[k].files[0]));r.push(n)}
    const [n]=await api('POST','/rest/v1/antes_despues',{titulo:FAD.titulo.value.trim(),antes:r[0],despues:r[1]});antesDespues=[n,...antesDespues||[]];
  },'Publicado en la página.',FAD.querySelector('.error'));
  if(ok)FAD.reset();b.disabled=false;
});

// ---------- Informe del mes que acaba de cerrar: sale en Inicio los primeros 7 días ----------
function pintarCierre(){
  const h=HOY(),c=$('#cierre');c.hidden=!jefe()||+h.slice(8)>7;if(c.hidden)return;
  const f=suma(h.slice(0,8)+'01',-1);
  c.replaceChildren(el('b',{textContent:'Ya está el informe del mes pasado'}),boton('Descargar PDF',()=>{$('#periodo').value='mes';$('#fechainicio').value=f;pintarInicio();const d=informeInicio();crearArchivo(()=>hacerPdf(d),$('#avisoinicio'))}));
}
MODULOS.push([pintarAntes,[]],[pintarCierre,[]]);
