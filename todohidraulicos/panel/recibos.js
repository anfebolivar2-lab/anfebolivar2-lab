// Leer un recibo con la cámara: saca los productos, el IVA y el total, y llena el gasto. La foto no sale del celular

// Entiende 12.500 · 12,500 · 12.500,00 · 12,500.00 · 1.49
function valorLeido(t){
  let s=String(t).replace(/[^\d.,]/g,'').replace(/^[.,]+|[.,]+$/g,'');if(!/\d/.test(s))return null;
  const m=s.match(/[.,](\d{1,2})$/);let dec='';if(m){dec=m[1];s=s.slice(0,-m[0].length)}
  const n=+(s.replace(/[.,]/g,'')+(dec?'.'+dec:''));return Number.isFinite(n)?n:null;
}
const NOESPRODUCTO=/total|iva\b|impuesto|impoconsumo|consumo|efectivo|cambio|vuelto|recibid|entregad|tarjeta|debito|credito|nequi|daviplata|transferencia|ahorr|descuento|redondeo|propina|nit\b|tel\b|telefono|celular|cufe|cude|resolucion|factura|tiquete|ticket|recibo|fecha|hora|caja|cajer|cliente|cedula|direccion|autorizacion|gracias|regimen|vendedor|articulos|items|base\b|www|@/;
function entenderRecibo(texto){
  const L=texto.split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(x=>x.length>1),r={productos:[],total:null,subtotal:null,iva:null,fecha:null,numero:'',nit:'',comercio:''},totales=[];let cerrado=false;
  for(const x of L){
    const p=plano(x),v=x.match(/(?:^|\s)[$€]?\s*(\d[\d.,]*)\s*[A-Z*]?$/),n=v?valorLeido(v[1]):null,letras=(x.match(/[a-záéíóúñ]/gi)||[]).length;
    if(!r.nit){const m=p.match(/nit\.?\s*:?\s*([\d.\- ]{8,16})/);if(m)r.nit=m[1].trim()}
    if(!r.fecha){const a=x.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](20\d{2})\b/),b=x.match(/\b(20\d{2})[/\-.](\d{1,2})[/\-.](\d{1,2})\b/),f=a?[a[3],a[2],a[1]]:b?b.slice(1,4):null;if(f){const d=f.map(y=>y.padStart(2,'0')).join('-');if(+f[1]<13&&+f[2]<32&&d<=HOY()&&d>=suma(HOY(),-730))r.fecha=d}}
    if(!r.numero){const m=x.match(/(?:factura|fact|recibo|tiquete|ticket)\D{0,24}?\b([A-Z]{0,5}[- ]?\d{2,12})\b/i);if(m&&!/20\d\d$/.test(m[1]))r.numero=m[1].trim()}
    if(!r.comercio&&letras>=4&&!NOESPRODUCTO.test(p)&&n===null)r.comercio=x.replace(/[^\p{L}\d&.\- ]/gu,'').trim().slice(0,60);
    if(n===null)continue;
    if(/sub ?-?total/.test(p)){r.subtotal??=n;cerrado=true}
    else if(/\biva\b|impuesto|impoconsumo/.test(p)&&!/total/.test(p)){if(!/%\s*$/.test(x))r.iva=(r.iva||0)+n;cerrado=true}
    else if(/total/.test(p)&&!/articulos|items|productos|ahorr|iva/.test(p)){totales.push([/pagar/.test(p)?1:0,n]);cerrado=true}
    else if(!cerrado&&letras>=3&&n>0&&!NOESPRODUCTO.test(p)){
      let t=x.slice(0,v.index).trim(),c=1;const q=t.match(/\s(\d{1,4})\s*[xX*×]{1,2}\s*[$€]?[\d.,]*$/)||t.match(/^(\d{1,3})\s*[xX*]?\s+(?=\D)/)||t.match(/\s(\d{1,3})(?:\s+[$€]?[\d.,]{3,})?$/);if(q&&+q[1]>0){c=+q[1];t=(t.slice(0,q.index)+t.slice(q.index+q[0].length)).trim()}
      t=t.replace(/^[^\p{L}\d]+|[^\p{L}\d)]+$/gu,'');if((t.match(/\p{L}/gu)||[]).length>=3)r.productos.push({t:t.slice(0,60),c,v:n});
    }
  }
  totales.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);r.total=totales[0]?.[1]??null;const s=total(r.productos,x=>x.v);
  if(r.total===null&&r.productos.length)r.total=s+(r.iva&&r.subtotal?r.iva:0);
  // Las cuentas deben dar: así se sabe si leyó bien
  const cerca=(a,b)=>a!=null&&b!=null&&Math.abs(a-b)<=Math.max(1,b*.005);
  r.cuadra=r.productos.length>0&&(cerca(s,r.total)||cerca(s,r.subtotal)||cerca(s+(r.iva||0),r.total));
  return r;
}
async function leerRecibo(archivo){
  const b=await createImageBitmap(archivo),k=Math.min(2.5,2000/Math.max(b.width,b.height)),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)}),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0,c.width,c.height);b.close();
  const v=el('canvas',{width:Math.round(c.width*Math.min(1,700/c.width)),height:Math.round(c.height*Math.min(1,700/c.width))});v.getContext('2d').drawImage(c,0,0,v.width,v.height);
  const d=x.getImageData(0,0,c.width,c.height),p=d.data,h=new Uint32Array(256);for(let i=0;i<p.length;i+=4){const g=Math.round(p[i]*.3+p[i+1]*.59+p[i+2]*.11);p[i]=g;h[g]++}
  // Se estira el contraste sin contar el 2 % más oscuro ni el más claro
  const n=c.width*c.height*.02;let min=0,max=255;for(let s=0;min<250&&(s+=h[min])<n;)min++;for(let s=0;max>5&&(s+=h[max])<n;)max--;
  for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=Math.max(0,Math.min(255,(p[i]-min)/Math.max(1,max-min)*255));x.putImageData(d,0,0);
  const w=await (lectorPlaca??=prepararLector().catch(e=>{lectorPlaca=null;throw e}));
  await w.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'',preserve_interword_spaces:'1',user_defined_dpi:'300'});
  try{const {data}=await w.recognize(c);return {crudo:data.text,foto:v,seguro:Math.round(data.confidence||0),...entenderRecibo(data.text)}}
  finally{await w.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-./: ',preserve_interword_spaces:'0'})}
}
const TIPOGASTO=[['combustible',/gasolina|acpm|diesel|biodiesel|corriente|extra|terpel|texaco|primax|biomax|esso|mobil|estacion de servicio|\beds\b/],['peajes',/peaje|parqueadero|parking|invias|\bani\b/],['viaticos',/restaurante|almuerzo|desayuno|hotel|hospedaje|cafeteria|asadero|comida/],['herramienta',/taladro|pulidora|disco|broca|llave|destornillador|alicate/],['servicios',/energia|acueducto|internet|electrohuila|claro|movistar|gas domiciliario/],['repuestos',/repuesto|sello|empaque|oring|rodamiento|manguera|filtro|aceite|racor|tornillo|ferreteria|retenedor|soldadura/]];
const plataRecibo=n=>n==null?'No se leyó':Number.isInteger(n)?pesos(n):'$ '+n.toLocaleString('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2});
// Los gastos que ya tienen factura o recibo son el historial
const conSoporte=()=>gastos.filter(g=>!g.anulado_en&&(g.referencia||g.datos?.referencia||['factura','recibo'].includes(g.soporte||g.datos?.soporte))).sort((a,b)=>a.creado_en<b.creado_en?1:-1);
function verRecibo(r){
  const lista=el('div',{className:'rc-items'}),tot=el('input',{type:'number',inputMode:'decimal',min:'1',max:'999999999',step:'1',value:r.total!=null?Math.round(r.total):''}),lugar=el('input',{maxLength:60,autocomplete:'off',value:r.comercio}),fe=el('input',{type:'date',max:HOY(),value:r.fecha||HOY()}),num=el('input',{maxLength:40,autocomplete:'off',value:r.numero}),aviso=el('p',{className:'error'});aviso.setAttribute('role','status');
  const tipo=TIPOGASTO.find(([,x])=>x.test(plano(r.comercio+' '+r.productos.map(p=>p.t).join(' '))))?.[0]||'otro',ts=el('select',{},...Object.entries(GASTO).map(([k,t])=>el('option',{value:k,textContent:t,selected:k===tipo})));
  const pinta=()=>lista.replaceChildren(...r.productos.length?r.productos.map(p=>{const q=boton('×',()=>{r.productos=r.productos.filter(y=>y!==p);pinta()});q.setAttribute('aria-label','Quitar '+p.t);return el('div',{},el('span',{textContent:p.t}),el('small',{textContent:p.c+' ×'}),el('b',{textContent:plataRecibo(p.v)}),q)}):[vacio('No se leyeron los productos. El total sí lo puede escribir abajo.')]);pinta();
  const bien=r.cuadra&&r.seguro>=70,caja=el('div',{className:'rc-foto'},r.foto),estado=el('div',{className:'rc-estado '+(bien?'bien':'revise')},el('b',{textContent:bien?'✓':'!'}),el('span',{textContent:r.total==null&&!r.productos.length?'No se reconoció':bien?'Recibo leído':'Revise los datos'}),el('small',{textContent:'Seguridad de la lectura'}),el('strong',{textContent:r.seguro+' %'}));r.foto.setAttribute('role','img');r.foto.setAttribute('aria-label','Foto del recibo');
  const h=conSoporte(),mes=h.filter(g=>g.fecha.slice(0,7)===HOY().slice(0,7));
  detalle('Lector de recibos',[],[],el('div',{className:'rc-arriba'},caja,estado),el('h3',{textContent:'Lo que compró'}),lista,
    el('dl',{className:'rc-suma'},...[['Subtotal',r.subtotal],['IVA o impuesto',r.iva]].filter(x=>x[1]!=null).map(([t,v])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:plataRecibo(v)}))),el('div',{className:'rc-total'},el('dt',{textContent:'Total'}),el('dd',{textContent:plataRecibo(r.total)}))),
    el('p',{className:'nota',textContent:r.cuadra?'Los productos suman lo mismo que el recibo.':'La suma de los productos no da igual al total. Compare con el papel antes de guardar.'}),
    el('div',{className:'fila'},el('label',{},'Total a guardar',tot),el('label',{},'Fecha',fe)),el('div',{className:'fila'},el('label',{},'Dónde compró',lugar),el('label',{},'N.º de factura o recibo',num)),el('label',{},'Tipo de gasto',ts),aviso,
    el('div',{className:'par ajusta'},boton('Pasar al gasto',()=>{
      if(!tot.value||!tot.checkValidity()){aviso.textContent='Escriba el total del recibo, sin centavos.';return}if(!fe.value||!fe.checkValidity()){aviso.textContent='Revise la fecha.';return}
      FG2.valor.value=tot.value;FG2.fecha.value=fe.value;FG2.categoria.value=ts.value;FG2.categoria.dispatchEvent(new Event('change',{bubbles:true}));FG2.referencia.value=num.value.trim();FG2.soporte.value=num.value.trim()?'factura':'recibo';
      FG2.nota.value=[lugar.value.trim(),r.productos.map(p=>(p.c>1?p.c+' ':'')+p.t).join(', ')].filter(Boolean).join(': ').slice(0,200);X.close();FG2.scrollIntoView({block:'start'});tostar('Datos puestos. Revise y toque «Guardar gasto».')},'fuerte'),boton('Leer otro',()=>{X.close();$('#fotorecibo').click()})),
    el('h3',{textContent:'Recibos guardados'}),el('div',{className:'rc-resumen'},...[[numero(h.length),'Recibos'],[corto(total(mes)),'Este mes'],[h[0]?fechaDia(h[0].fecha):'—','El último']].map(([b,s])=>el('div',{},el('b',{textContent:b}),el('span',{textContent:s})))),
    el('div',{className:'lista'},...h.slice(0,5).map(g=>fichita(nombreGasto(g),pesos(g.valor),[fechaDia(g.fecha),g.nota]))));
}
{
  const b=el('button',{type:'button',className:'rc-boton',textContent:'Leer recibo con la cámara'}),f=el('input',{type:'file',accept:'image/*',id:'fotorecibo',hidden:true});b.setAttribute('aria-describedby','rc-nota');
  FG2.prepend(b,f,el('p',{id:'rc-nota',className:'nota',textContent:'Llena el gasto solo. La foto no sale de su celular.'}));b.addEventListener('click',()=>f.click());
  f.addEventListener('change',async()=>{const a=f.files[0];f.value='';if(!a||b.disabled)return;b.disabled=true;b.textContent='Leyendo… puede tardar un poco';try{verRecibo(await leerRecibo(a))}catch{tostar('No se pudo leer el recibo. Revise internet la primera vez, o escriba los datos.')}b.disabled=false;b.textContent='Leer recibo con la cámara'});
  AYUDAS.push(['Compras','Leer un recibo o factura','Tome la foto: saca los productos, el IVA y el total, y llena el gasto.',()=>{ver('gastos');scrollTo(0,0);b.focus()},()=>menuDe().includes('gastos')]);
}
