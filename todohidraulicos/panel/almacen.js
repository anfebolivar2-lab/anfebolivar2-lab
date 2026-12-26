// Ayudas de inventario y compras
// ---------- Mínimo por temporada, consejos, presentaciones y reemplazos ----------
let tempFichas=null,temporadas1=[];const temporadas=()=>tempFichas===fichas?temporadas1:(tempFichas=fichas,temporadas1=deTipo('temporada'));
const minimoDe=p=>{if(!temporadas().length)return p.minimo;const m=+HOY().slice(5,7),r=rotulo(p).slice(0,120);return Math.max(p.minimo,...temporadas().filter(f=>{const a=parseInt(f.datos.desde),b=parseInt(f.datos.hastames);return f.titulo===r&&(a<=b?m>=a&&m<=b:m>=a||m<=b)}).map(f=>+f.datos.minimo||0))};
const deProducto=(t,p)=>deTipo(t).filter(f=>f.titulo===rotulo(p).slice(0,120));
const quedaTambor=d=>Math.max(0,Math.round((d.capacidad-total(d.usos||[],u=>u.c))*100)/100);
const usarTambor=f=>formulario('Usar aceite de '+f.titulo,[['c','Litros','numero',{req:true,min:.01,max:99999,paso:.01}],['orden','Para qué orden','lista',{de:ordenesLibro(),vacio:'Ninguna',valor:''}]],async d=>{
  if(d.c>quedaTambor(f.datos))throw noVale(`Solo quedan ${numero(quedaTambor(f.datos))} litros.`);const v=f.datos.usos||[];if(v.length>=90)throw noVale('Ese tambor ya tiene muchos usos anotados. Ciérrelo y abra otro.');
  await guardarFicha(f,{datos:{...f.datos,usos:[...v,{c:d.c,o:d.orden||undefined,f:HOY()}]}});
});
FICHA.tamborabierto.dibuja=f=>[barraDe(quedaTambor(f.datos)/(+f.datos.capacidad||1)),...(f.datos.usos||[]).slice(-3).reverse().map(u=>el('small',{textContent:`${fechaDia(u.f)}: ${numero(u.c)} litros${u.o?' · '+(ordenes.find(o=>o.id===u.o)?ot(ordenes.find(o=>o.id===u.o)):'otra orden'):''}`}))];
// Lo que se agrega dentro de cada producto
function masDeProducto(p){
  const c=$('#ayudaproducto');c.replaceChildren();if(!p)return;const r=rotulo(p).slice(0,120),x=preciosDe(p.id);
  const maq=deTipo('compatible').filter(f=>plano(f.datos.producto)===plano(rotulo(p))),re=deProducto('descontinuado',p),pr=deProducto('presentacion',p),lug=cambios.filter(k=>k.tabla==='productos'&&k.despues&&'ubicacion' in k.despues&&k.cual?.includes(p.nombre)).slice(0,6);
  c.replaceChildren(...re.map(f=>{const n=elegido(f.datos.nuevo);return fichita('Descontinuado','',['Lo reemplaza: '+f.datos.nuevo,n&&'Hay '+cuanto(n.existencia,n),f.datos.nota],...n?[boton('Abrir el reemplazo',()=>fichaProducto(n.id))]:[])}),
    ...deProducto('notaproducto',p).map(f=>fichita('Consejo de instalación','',[f.datos.texto])),
    ...maq.length?[fichita('Le sirve a','',[maq.map(f=>f.titulo).join(', ')])]:[],...pr.map(f=>fichita(f.datos.nombre,f.datos.precio?pesos(f.datos.precio):'',[`Trae ${cuanto(+f.datos.trae,p)}`])),
    ...lug.length?[fichita('Dónde ha estado','',lug.map(k=>`${momento(k.en)}: de «${k.antes?.ubicacion||'sin lugar'}» a «${k.despues.ubicacion||'sin lugar'}»`))]:[],
    el('div',{className:'par ajusta'},boton('Kárdex PDF',()=>pedirKardex(p)),...oficina()?[boton('Crear uno parecido',()=>duplicar(p)),boton('Etiqueta de estante',()=>crearArchivo(()=>pdfEstante([p]),avisoG)),boton('Dice a qué máquina le sirve',()=>pedirFicha('compatible',null,{titulo:'',datos:{producto:rotulo(p)}})),
      ...['notaproducto','presentacion','descontinuado','temporada'].map(t=>boton(FICHA[t].uno,()=>pedirFicha(t,null,{titulo:r,datos:{}}))),...x.precio?[boton('Precio en dólares',()=>verDolar(p))]:[]]:[]));
}
function duplicar(p){const x=preciosDe(p.id);fichaProducto();for(const k of ['tipo','marca','ubicacion','unidad','minimo'])FG[k].value=p[k]??'';FG.nombre.value=p.nombre+' (copia)';FG.codigo.value='';FG.costo.value=x.costo??'';FG.precio.value=x.precio??'';FG.nombre.focus();FG.nombre.select();avisoG.textContent='Cambie el nombre y lo que sea distinto. Todavía no se ha guardado.'}
const PREFIJO={repuesto:'REP',aceite:'ACE',filtro:'FIL',otro:'OTR'};
function codigoNuevo(tipo,usados1=[]){const k=PREFIJO[tipo]||'OTR',n=Math.max(0,...[...productos.map(p=>p.codigo),...usados1].map(c=>+(String(c||'').match(new RegExp(`^${k}-(\\d+)$`))||[])[1]||0));return `${k}-${String(n+1).padStart(4,'0')}`}
$('#ponercodigo').addEventListener('click',()=>{if(FG.codigo.value.trim()&&!confirm('Ya tiene un código. ¿Cambiarlo?'))return;FG.codigo.value=codigoNuevo(FG.tipo.value)});
function codigosFaltantes(){
  const l=productos.filter(p=>p.activo&&!p.codigo);if(!l.length){tostar('Todos los productos tienen código.');return}
  detalle('Poner código a los que no tienen',[['Productos sin código',String(l.length)]],[boton(`Poner ${Math.min(l.length,100)} códigos`,async e=>{const b=e.currentTarget;b.disabled=true;const hechos=[];await intentar(async()=>{try{for(const p of l.slice(0,100)){const c=codigoNuevo(p.tipo,hechos);await api('POST','/rest/v1/rpc/guardar_producto',{p:{...p,codigo:c,costo:preciosDe(p.id).costo??null,precio:preciosDe(p.id).precio??null}});hechos.push(c);b.textContent=`${hechos.length} de ${Math.min(l.length,100)}…`}}finally{await traerInventario()}},'Códigos guardados.');X.close()},'fuerte')],el('p',{className:'nota',textContent:'Quedan como REP-0001, ACE-0001 y FIL-0001. No cambia los que ya tienen código.'}));
}
// ---------- Kárdex: entradas, salidas y saldo ----------
const pedirKardex=p=>formulario('Kárdex de '+p.nombre,[['desde','Desde','fecha',{req:true,valor:suma(HOY(),-90)}],['hastaf','Hasta','fecha',{req:true,valor:HOY()}]],async d=>{if(d.hastaf<d.desde)throw noVale('Revise las fechas.');setTimeout(()=>crearArchivo(()=>pdfKardex(p,d.desde,d.hastaf),avisoG),0)},{boton:'Crear PDF'});
async function pdfKardex(p,i,z){
  const l=movimientos.filter(m=>m.producto_id===p.id&&enBogota(m.creado_en)>=i&&enBogota(m.creado_en)<=z).reverse(),{H,fin}=await documento('Kárdex',p.codigo||p.nombre.slice(0,30),[['Producto',rotulo(p)],['Periodo',`${fechaDia(i)} al ${fechaDia(z)}`],['Existencia hoy',cuanto(p.existencia,p)]]);
  const entra=m=>['entrada','devolucion','retorno'].includes(m.tipo);H.titulo('Movimientos');
  if(!l.length)H.parrafo('No hubo movimientos en ese periodo.');else H.tabla([{t:'Fecha',w:95},{t:'Movimiento',w:195},{t:'Entra',w:70,a:'d'},{t:'Sale',w:70,a:'d'},{t:'Saldo',w:85,a:'d',n:true}],l.map(m=>{const o=ordenes.find(x=>x.id===m.orden_id);return [momento(m.creado_en),[MUEVE[m.tipo]+(m.anulado_en?' (anulada)':''),o&&ot(o),m.cliente,m.nota].filter(Boolean).join(' · ').slice(0,90),entra(m)?numero(m.cantidad):'',['salida','venta'].includes(m.tipo)?numero(m.cantidad):'',m.queda!=null?numero(m.queda):'']}));
  H.parrafo('«Conteo» deja el saldo en la cantidad que se contó. Una venta anulada devuelve la cantidad al inventario el día en que se anula.',{t:8.5,c:GRIS});return fin(`Kardex-${plano(p.codigo||p.nombre).replace(/\W+/g,'-')}-${HOY()}`);
}
async function pdfEstante(l){
  const P=lapiz();l.forEach((p,n)=>{const k=n%4;if(!k)P.nueva();const y=30+k*198;P.caja(30,y,535,182,'#11151b');P.caja(34,y+4,527,174,'#ffffff');P.caja(34,y+4,14,174,'#ffc400');P.texto(p.nombre,60,y+50,{t:26,n:true,max:480});P.texto([p.marca,CLASES[p.tipo]].filter(Boolean).join(' · '),60,y+75,{t:13,max:480});P.texto(p.ubicacion||'',60,y+150,{t:44,n:true,max:300});
    if(p.codigo){const q=codigoQR(p.codigo),t=88/q.length;q.forEach((f,i)=>f.forEach((v,j)=>v&&P.caja(455+j*t,y+72+i*t,t+.05,t+.05,'#000000')));P.texto(p.codigo,499,y+173,{t:10,a:'c',max:110})}});
  return archivoPdf(P,'Etiquetas de estante TODOHIDRAULICOS',`Etiquetas-estante-${HOY()}`);
}
const elegirVarios=(titulo,l,texto,hacer,bot)=>{const c=el('div',{className:'lista elegibles'},...l.slice(0,300).map(p=>el('label',{className:'permiso'},el('input',{type:'checkbox',value:p.id}),el('span',{textContent:texto(p)}))));detalle(titulo,[],[boton('Marcar todos',()=>c.querySelectorAll('input').forEach(x=>{x.checked=true})),boton(bot,()=>{const e=[...c.querySelectorAll(':checked')].map(x=>l.find(p=>p.id===x.value));if(!e.length){tostar('Marque al menos uno.');return}hacer(e)},'fuerte')],c)};
// ---------- Sacar varios con el lector ----------
function lectorVarios(o){
  const l=[],caja=el('div',{className:'lista'}),aviso=el('p',{className:'nota'});aviso.setAttribute('role','status');
  const pinta=()=>caja.replaceChildren(...l.map(x=>fichita(x.p.nombre,cuanto(x.c,x.p),['Hay '+cuanto(x.p.existencia,x.p)],boton('+1',()=>{x.c++;pinta()}),boton('−1',()=>{if(--x.c<=0)l.splice(l.indexOf(x),1);pinta()}))));
  const pone=c=>{const p=productos.find(y=>y.activo&&plano(y.codigo)===plano(c));if(!p){aviso.textContent=`Código ${c}: no hay un producto con ese código.`;return}const x=l.find(y=>y.p.id===p.id);if(x)x.c++;else l.push({p,c:1});aviso.textContent=p.nombre+' agregado.';pinta()};
  lectorCodigos(o?'Sacar para '+ot(o):'Pasar a la venta',[aviso,caja,el('div',{className:'par'},boton(o?'Sacar todo para la orden':'Pasar a la venta',async()=>{
    if(!l.length){aviso.textContent='Lea al menos un producto.';return}
    if(!o){X.close();ver('venta');cargarVenta(l.map(x=>({p:x.p.id,c:x.c})));return}
    const mal=l.find(x=>x.c>x.p.existencia);if(mal){aviso.textContent=`De ${mal.p.nombre} solo hay ${cuanto(mal.p.existencia,mal.p)}.`;return}
    const n=l.length;if(await intentar(async()=>{while(l.length){await mover({producto_id:l[0].p.id,orden_id:o.id,tipo:'salida',cantidad:l[0].c});l.shift();pinta()}},`${n} ${n===1?'producto descontado':'productos descontados'} del inventario.`)){pintar();X.close();if(ordenAbierta===o.id)pintarUsados(o)}
  },'fuerte'))],pone);
}
// ---------- Pedir precio a varios proveedores ----------
function preciosAVarios(){
  const l=pedido(),pr=deTipo('proveedor').filter(f=>f.datos.telefono);if(!pr.length){tostar('Primero anote proveedores con su teléfono.');return}
  const t=el('textarea',{rows:8,maxLength:3000,value:'Hola. Le escribimos de TODOHIDRAULICOS. ¿Nos cotiza estos productos, con precio y entrega?\n'+l.slice(0,40).map(p=>`• ${rotulo(p)}: ${cuanto(Math.max(1,Math.ceil(minimoDe(p)*2-p.existencia)),p)}`).join('\n')}),c=el('div',{className:'lista'}),pinta=()=>c.replaceChildren(...pr.map(f=>fichita(f.titulo,'',[f.datos.telefono],wa(f.datos.telefono,t.value))));
  t.addEventListener('input',pinta);pinta();detalle('Pedir precio a varios proveedores',[],[],el('label',{},'Mensaje para todos (lo puede cambiar)',t),c,el('p',{className:'nota',textContent:'Toque cada proveedor: se abre WhatsApp con el mismo mensaje.'}));
}
// ---------- Recibir una compra por partes, con diferencias ----------
function recibirPartes(f){
  const filas=f.datos.items.map(i=>({i,p:producto(i.p),c:el('input',{type:'number',min:'0',max:'99999',step:'0.01',value:i.c,inputMode:'decimal'}),v:el('input',{type:'number',min:'0',max:'999999999',step:'1',value:i.v,inputMode:'numeric'})})),falta=el('select',{},el('option',{value:'espera',textContent:'Lo que falta llega después'}),el('option',{value:'no',textContent:'Lo que falta ya no llega'})),aviso=el('p',{className:'error'});aviso.setAttribute('role','status');
  const b=boton('Recibir esto',async()=>{
    const l=filas.map(x=>({...x.i,c:+x.c.value,v:Math.round(+x.v.value)})),llego=l.filter(x=>x.c>0),resto=filas.map(x=>({...x.i,c:Math.round((x.i.c-x.c.value)*100)/100})).filter(x=>x.c>0);
    if(!llego.length){aviso.textContent='Escriba cuánto llegó.';return}if(l.some(x=>!(x.c>=0)||!(x.v>=0))){aviso.textContent='Revise las cantidades.';return}
    const dif=filas.filter(x=>+x.c.value!==x.i.c||+x.v.value!==x.i.v).map(x=>({p:x.i.p,pedida:x.i.c,llego:+x.c.value,antes:x.i.v,cobro:Math.round(+x.v.value)}));b.disabled=true;
    const ok=await intentar(async()=>{const nueva={tipo:'compra',titulo:f.titulo,fecha:f.fecha,datos:{...f.datos,aprobada:undefined,items:resto,nota:('Falta de la compra del '+fechaDia(enBogota(f.creado_en))+'. '+(f.datos.nota||'')).slice(0,300)}};await guardarFicha(f,{estado:'cerrada',datos:{...f.datos,items:llego,...dif.length?{diferencias:dif}:{}}});if(resto.length&&falta.value==='espera')await guardarFicha(null,nueva).catch(()=>{throw noVale('Se recibió, pero no se pudo anotar lo que falta. Haga otra compra con lo pendiente.')});await traerInventario()},resto.length?(falta.value==='espera'?'Recibido. Lo que falta quedó en otra compra.':'Recibido. Las diferencias quedaron anotadas.'):'Compra recibida.');
    b.disabled=false;if(ok)X.close();
  },'fuerte');
  detalle('¿Qué llegó? · '+f.titulo,[],[b],el('div',{className:'lista'},...filas.map(x=>el('div',{className:'fichita'},el('b',{textContent:rotulo(x.p||{nombre:'Producto'})}),el('small',{textContent:`Se pidieron ${numero(x.i.c)} a ${pesos(x.i.v)}`}),el('div',{className:'fila'},el('label',{},'Llegaron',x.c),el('label',{},'Costo de cada uno',x.v))))),el('label',{},'Si falta algo',falta),aviso);
}
const limiteCompra=()=>Math.min(Infinity,...deTipo('limitecompra').map(f=>+f.datos.valor||Infinity)),valorCompra=f=>total(f.datos.items||[],i=>i.c*i.v),porAprobar=f=>f.tipo==='compra'&&f.estado==='activa'&&!f.datos.aprobada&&valorCompra(f)>limiteCompra();
{const antes=FICHA.compra.mas;FICHA.compra.mas=f=>[...porAprobar(f)?jefe()?[boton('Aprobar la compra',()=>confirm(`¿Aprobar la compra a ${f.titulo} por ${pesos(valorCompra(f))}?`)&&intentar(()=>guardarFicha(f,{datos:{...f.datos,aprobada:true}}),'Compra aprobada. Ya se puede recibir.'),'fuerte')]:[el('small',{textContent:'Es una compra grande: falta que la administración la apruebe.'})]:[],...antes(f).filter(b=>!porAprobar(f)||jefe()||b.textContent!=='Ya llegó'),...!porAprobar(f)||jefe()?[boton('Llegó una parte',()=>recibirPartes(f))]:[],...botonesAdjunto(f)]}
function verDiferencias(){
  const l=fichas.filter(f=>f.tipo==='compra'&&f.datos.diferencias?.length&&f.estado!=='anulada').slice(0,60),t=x=>x.llego*(x.cobro-x.antes);
  detalle('Diferencias al recibir',[['Compras con diferencias',String(l.length)],['Se pagó de más',pesos(Math.max(0,Math.round(total(l.flatMap(f=>f.datos.diferencias),t))))]],[],el('div',{className:'lista'},...l.length?l.map(f=>fichita(f.titulo,fechaDia(enBogota(f.creado_en)),f.datos.diferencias.map(d=>{const p=producto(d.p);return [p?rotulo(p):'Producto',d.llego!==d.pedida&&`pedidas ${numero(d.pedida)}, llegaron ${numero(d.llego)}`,d.cobro!==d.antes&&`costo de ${pesos(d.antes)} a ${pesos(d.cobro)}`].filter(Boolean).join(': ')}))):[vacio('No hay diferencias anotadas.')]));
}
// ---------- Plano de estantes ----------
function verEstantes(){
  const caja=el('div',{className:'lista'}),q=el('input',{type:'search',maxLength:60,autocomplete:'off'}),pinta=()=>{
    const t=plano(q.value.trim()),m=new Map();for(const p of productos)if(p.activo&&(!t||plano(rotulo(p)+' '+(p.ubicacion||'')).includes(t))){const k=(p.ubicacion||'Sin lugar').trim();m.set(k,[...m.get(k)||[],p])}
    const l=[...m].sort((a,b)=>a[0]==='Sin lugar'?1:b[0]==='Sin lugar'?-1:a[0].localeCompare(b[0],'es',{numeric:true}));
    caja.replaceChildren(...l.length?l.slice(0,120).map(([k,x])=>{const d=el('details',{className:'li-tema',open:!!t},el('summary',{textContent:`${k} (${x.length})`}),...x.slice(0,60).map(p=>oficina()?boton(`${p.nombre} · ${cuanto(p.existencia,p)}`,()=>{X.close();fichaProducto(p.id)}):el('small',{textContent:`${p.nombre} · ${cuanto(p.existencia,p)}`})));return d}):[vacio('No se encontró.')])};
  q.addEventListener('input',pinta);pinta();detalle('Dónde está cada cosa',[],[boton('Etiquetas de estante',()=>elegirVarios('Etiquetas de estante',productos.filter(p=>p.activo),p=>rotulo(p),e=>crearArchivo(()=>pdfEstante(e),$('#fallo')),'Crear PDF'))],el('label',{},'Producto o estante',q),caja);
}
// ---------- Cambiar precios en grupo ----------
const cambiarPrecios=()=>{const marcas=[...new Set(productos.filter(p=>p.activo&&p.marca).map(p=>p.marca))].sort();formulario('Cambiar precios en grupo',[['clase','Clase','lista',{de:{'':'Todas',...CLASES},valor:''}],['marca','Marca','lista',{de:Object.fromEntries(marcas.map(m=>[m,m])),vacio:'Todas',valor:''}],['porcentaje','Porcentaje (use menos para bajar)','numero',{req:true,min:-90,max:300,paso:.1}],['redondeo','Redondear a','lista',{de:{1:'Sin redondear',100:'$ 100',500:'$ 500',1000:'$ 1.000'},valor:'100'}]],async d=>{
  if(!d.porcentaje)throw noVale('Escriba el porcentaje.');const r=+d.redondeo,l=productos.filter(p=>p.activo&&preciosDe(p.id).precio>0&&(!d.clase||p.tipo===d.clase)&&(!d.marca||p.marca===d.marca)).map(p=>({id:p.id,p,a:preciosDe(p.id).precio})).map(x=>({...x,n:Math.max(1,Math.round(x.a*(1+d.porcentaje/100)/r)*r)})).filter(x=>x.n!==x.a);
  if(!l.length)throw noVale('Ningún producto cambia con esos datos.');
  setTimeout(()=>elegirVarios(`Así quedan ${l.length} ${l.length===1?'precio':'precios'}`,l,x=>`${rotulo(x.p)}: de ${pesos(x.a)} a ${pesos(x.n)}${preciosDe(x.p.id).costo>=x.n?' · ¡queda por debajo del costo!':''}`,async e=>{if(!confirm(`¿Cambiar el precio de ${e.length} ${e.length===1?'producto':'productos'}? Los precios anteriores quedan en el historial de cambios.`))return;let k=0;await intentar(async()=>{try{for(const x of e){await api('POST','/rest/v1/rpc/guardar_producto',{p:{...x.p,costo:preciosDe(x.p.id).costo??null,precio:x.n}});k++}}catch(q){throw noVale(`Se cambiaron ${k} de ${e.length}. ${mensaje(q)}`)}finally{await traerInventario()}},'Precios cambiados.');X.close()},'Cambiar los marcados'),0);
},{boton:'Ver cómo quedan',nota:'Primero se muestra cómo quedan. No cambia nada hasta que usted confirme.'})};
// ---------- Lista de precios por marca ----------
const listaPrecios=()=>{const marcas=[...new Set(productos.filter(p=>p.activo&&p.marca).map(p=>p.marca))].sort();formulario('Lista de precios',[['marca','Marca','lista',{de:Object.fromEntries(marcas.map(m=>[m,m])),vacio:'Todas',valor:''}],['hay','Solo lo que hay','si',{}]],async d=>{const l=productos.filter(p=>p.activo&&preciosDe(p.id).precio>0&&(!d.marca||p.marca===d.marca)&&(!d.hay||p.existencia>0));if(!l.length)throw noVale('No hay productos con precio.');setTimeout(()=>crearArchivo(async()=>{const {H,fin}=await documento('Lista de precios',d.marca||'Todas las marcas',[['Fecha',fechaDia(HOY())],['Productos',String(l.length)]]);H.titulo(d.marca||'Productos');H.tabla([{t:'Producto',w:245},{t:'Marca',w:85},{t:'Código',w:90},{t:'Precio',w:95,a:'d',n:true}],l.map(p=>[p.nombre,p.marca||'',p.codigo||'',pesos(precioHoy(p))]));H.parrafo('Precios sujetos a cambio sin aviso y a la existencia del producto.',{t:8.5,c:GRIS});return fin(`Precios-${plano(d.marca||'todas').replace(/\W+/g,'-')}-${HOY()}`)},$('#fallo')),0)},{boton:'Crear PDF'})};
// ---------- Lista de compra del día ----------
function compraDelDia(){
  const a=deTipo('pidealmacen').map(f=>[`${f.titulo} (${numero(+f.datos.cantidad||1)})`,'Lo pide el taller'+(f.datos.orden&&ordenes.find(o=>o.id===f.datos.orden)?' para '+ot(ordenes.find(o=>o.id===f.datos.orden)):'')]),s=fichas.filter(f=>f.tipo==='pidecompra'&&f.estado==='activa').map(f=>[f.titulo,'Solicitud de compra']),b=pedido().map(p=>[`${rotulo(p)} (${cuanto(Math.max(1,Math.ceil(minimoDe(p)*2-p.existencia)),p)})`,p.existencia?'Queda poco':'Agotado']),v=new Set(),l=[...a,...s,...b].filter(x=>!v.has(plano(x[0]))&&v.add(plano(x[0]))),t='Lista de compra '+fechaDia(HOY())+':\n'+l.map(x=>'☐ '+x[0]).join('\n');
  detalle('Lista de compra del día',[['Cosas por traer',String(l.length)]],l.length?[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(t)),boton('PDF',()=>crearArchivo(()=>sacarPdf({titulo:'Lista de compra del día',cols:[['Qué traer',340],['Por qué',175]],filas:l}),$('#fallo')))]:[],el('div',{className:'lista elegibles'},...l.length?l.map(x=>el('label',{className:'permiso'},el('input',{type:'checkbox'}),el('span',{textContent:x.join(' · ')}))):[vacio('No hay nada por comprar hoy.')]));
}
// ---------- Vender por caja o galón ----------
function venderPresentacion(){
  const l=deTipo('presentacion').map(f=>[f,elegido(f.titulo)]).filter(x=>x[1]);if(!l.length){tostar('Primero cree una en «Cajas, galones y otras unidades».');return}
  formulario('Vender por caja o galón',[['cual','Presentación','lista',{de:Object.fromEntries(l.map(([f,p])=>[f.id,`${f.datos.nombre} de ${p.nombre} (${numero(+f.datos.trae)})`]))}],['n','Cuántas','numero',{req:true,min:1,max:999,valor:1}]],d=>{const [f,p]=l.find(x=>x[0].id===d.cual),c=Math.round(d.n*f.datos.trae*100)/100;if(c>p.existencia)throw noVale(`Solo hay ${cuanto(p.existencia,p)}.`);cargarVenta([...itemsV().filter(i=>i.p).map(i=>({...i})),{p:p.id,c,...f.datos.precio?{v:Math.round(f.datos.precio/f.datos.trae)}:{}}],FVR.cliente.value);ver('venta')},{boton:'Agregar a la venta'});
}
$('#ventacaja').addEventListener('click',venderPresentacion);$('#ventalector').addEventListener('click',()=>lectorVarios());
// Cuando el inventario dice que no hay, se cuenta y se corrige ahí mismo
function ofrecerConteo(l){
  const f=l.map(i=>[producto(i.p),total(l.filter(x=>x.p===i.p),x=>x.c)]).filter(([p,c])=>p&&c>p.existencia).filter((x,i,a)=>a.findIndex(y=>y[0].id===x[0].id)===i);if(!f.length)return;
  detalle('El inventario no alcanza',[],[],el('p',{textContent:'Según el panel no hay suficiente. Si usted sí lo tiene en la mano, cuente lo que hay y corrija.'}),el('div',{className:'lista'},...f.map(([p,c])=>fichita(p.nombre,'Hay '+cuanto(p.existencia,p),['Se necesitan '+cuanto(c,p)],boton('Contar y corregir',()=>formulario('Conteo de '+p.nombre,[['cantidad','Cuánto hay de verdad','numero',{req:true,min:0,max:99999,paso:.01}]],async d=>{await mover({producto_id:p.id,tipo:'conteo',cantidad:d.cantidad,nota:'Corrección al vender'});X.close()}))))));
}
// ---------- Fotos rápidas desde el estante ----------
function fotosEstante(){
  const l=productos.filter(p=>p.activo&&!p.foto);if(!l.length){tostar('Todos los productos tienen foto.');return}let i=0;
  const sigue=()=>{const p=l[i];if(!p){X.close();tostar('Listo. No quedan más por tomar.');return}detalle(`Foto ${i+1} de ${l.length}`,[['Producto',rotulo(p)],['Está en',p.ubicacion]],[boton('Tomar foto',()=>{const e=el('input',{type:'file',accept:'image/*',hidden:true});e.setAttribute('capture','environment');e.addEventListener('change',async()=>{e.remove();const a=e.files[0];if(a&&await intentar(async()=>{const j=await fotoChica(a),n=crypto.randomUUID()+'.jpg';await api('POST','/storage/v1/object/productos/'+n,j);await cambiarFoto(p,n)},'Foto guardada.')){i++;sigue()}});document.body.append(e);e.click()},'fuerte'),boton('Saltar',()=>{i++;sigue()}),boton('Terminar',()=>X.close())])};sigue();
}
// ---------- Precio en dólares, con la tasa oficial del día ----------
let dolar=null;
async function tasaDolar(){
  if(dolar?.dia===HOY())return dolar;
  const r=await fetch('https://www.datos.gov.co/resource/32sa-8pi3.json?$order=vigenciahasta%20DESC&$limit=1',{signal:AbortSignal.timeout(8000)}),[x]=await r.json(),v=+x?.valor;if(!(v>500&&v<20000))throw new Error('tasa');return dolar={dia:HOY(),v,hasta:x.vigenciahasta.slice(0,10)};
}
async function verDolar(p){
  let t=null;try{t=await tasaDolar()}catch{/* se escribe a mano */}
  const v=p&&precioHoy(p);cuadro(p?'Precio en dólares: '+p.nombre:'Precio en dólares',[['v','Valor en pesos',{valor:v||''}],['u','Valor en dólares, si va al revés'],['t','Tasa del día (pesos por dólar)',{valor:t?t.v:''}]],x=>x.t?[...x.v?[[`US$ ${(x.v/x.t).toLocaleString('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2})}`,'',[pesos(x.v)]]]:[],...x.u?[[pesos(Math.round(x.u*x.t)),'',[`US$ ${numero(x.u)}`]]]:[],...!x.v&&!x.u?['Escriba un valor.']:[]]:'Escriba la tasa del día.',t?`TRM oficial, vigente hasta el ${fechaDia(t.hasta)}. Fuente: datos.gov.co. La puede cambiar.`:'No se pudo consultar la tasa. Escríbala a mano.');
}
// ---------- Valor del inventario, mes a mes ----------
ANALISIS.valormes=['Valor del inventario por mes','Cuánto valía a costo al final de cada mes. Usa el costo de hoy de cada producto.',()=>{
  const m0=HOY().slice(0,8)+'01',meses=[5,4,3,2,1,0].map(n=>n?suma(masMeses(m0,1-n),-1):HOY()),hist=new Map();for(const m of movimientos)if(m.queda!=null)hist.set(m.producto_id,[...hist.get(m.producto_id)||[],m]);
  // Sin el movimiento de anular guardado, el saldo de ese día se calcula desde el siguiente movimiento
  const v=meses.map(d=>total(productos,p=>{const c=preciosDe(p.id).costo||0;if(!c||enBogota(p.creado_en)>d)return 0;if(d===HOY())return p.existencia*c;const u=(hist.get(p.id)||[]).find(m=>enBogota(m.creado_en)<=d);return (u?u.queda:0)*c})),max=Math.max(1,...v),n=d=>mayus(fecha(new Date(d),{month:'long',year:'numeric'}));
  return {cifras:[[corto(v[5]),'Vale hoy'],[v[4]?Math.round((v[5]/v[4]-1)*100)+' %':'—','Contra el mes pasado']],lista:meses.map((d,i)=>{const f=fichita(n(d),pesos(Math.round(v[i])),[]);f.append(barraDe(v[i]/max));return f}).reverse(),tabla:[['Mes','Valor a costo'],meses.map((d,i)=>[n(d),pesos(Math.round(v[i]))])],nada:'Todavía no hay productos con costo.',fijo:true};
}];
(TEMAS_ANALISIS['Inventario']??=[]).push('valormes');temasAnalisis();
// ---------- Nada sale sin orden ----------
const soloConOrden=()=>deTipo('ajuste').find(x=>x.titulo==='soloconorden');
$('#soloconorden').addEventListener('change',async e=>{const c=e.target,f=soloConOrden();if(!await intentar(()=>guardarFicha(f||null,{...!f&&{tipo:'ajuste',titulo:'soloconorden'},datos:{activa:c.checked}}),c.checked?'Encendido. Los empleados solo pueden sacar productos para una orden.':'Apagado.'))c.checked=!c.checked});
MODULOS.push([()=>{const c=$('#soloconorden');c.checked=!!soloConOrden()?.datos.activa;c.closest('label').hidden=!jefe()},[]]);
AYUDAS.push(
  ['Inventario','Sacar varios con el lector','Lea un código tras otro y descuéntelos juntos.',()=>conOrden('¿Para cuál orden?',lectorVarios,enTaller),()=>tiene('inventario')&&tiene('equipos')],
  ['Inventario','Dónde está cada cosa','Los estantes, con búsqueda.',verEstantes,()=>tiene('inventario')],
  ['Inventario','Fotos rápidas del estante','Tome la foto de los productos que no tienen, uno tras otro.',fotosEstante,conInv],
  ['Inventario','Poner código a los que no tienen','REP-0001, ACE-0001 y así.',codigosFaltantes,conInv],
  ['Inventario','Cambiar precios en grupo','Suba o baje un porcentaje a una marca o clase.',cambiarPrecios,()=>jefe()&&tiene('inventario')],
  ['Inventario','Lista de precios en PDF','Por marca, para enviarla al cliente.',listaPrecios,conInv],
  ['Inventario','Kárdex de un producto','Entradas, salidas y saldo.',()=>conProducto('¿De cuál producto?',pedirKardex),()=>tiene('inventario')],
  ['Inventario','Precio en dólares','Con la tasa oficial del día.',()=>verDolar(),oficina],
  ['Compras','Lista de compra del día','Todo lo que hay que traer en un viaje.',compraDelDia,()=>tiene('inventario')],
  ['Compras','Pedir precio a varios proveedores','El mismo mensaje para todos.',preciosAVarios,conInv],
  ['Compras','Diferencias al recibir','Faltantes y precios distintos.',verDiferencias,conInv]);
for(const [a,t,d] of [['Inventario','medidasello','Medidas para encontrar un sello.'],['Inventario','tamborabierto','Descuenta los litros que se usan.'],['Inventario','presentacion','Vender por caja, galón o unidad.'],['Inventario','recuperado','Separados de los nuevos.'],['Inventario','temporada','Más repuestos en los meses fuertes.'],['Inventario','descontinuado','Y con cuál se reemplazan.'],['Inventario','notaproducto','Consejos de instalación.'],['Compras','facturaprov','Con la foto o el PDF.'],['Compras','compraurgente','Cuánto costaron de más.'],['Compras','compraobra','Lo que se compró para cada obra.'],['Compras','limitecompra','Las compras grandes pasan primero por usted.']])deLista(a,t,d);
