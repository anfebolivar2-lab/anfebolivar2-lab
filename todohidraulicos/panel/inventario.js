// Inventario: repuestos, aceites y filtros. La cantidad solo cambia con movimientos que guarda la base
const CLASES={repuesto:'Repuesto',aceite:'Aceite',filtro:'Filtro',otro:'Otro'};
const UNIDADES={unidad:['unidad','unidades'],juego:['juego','juegos'],metro:['metro','metros'],litro:['litro','litros'],cuarto:['cuarto','cuartos'],galon:['galón','galones'],balde:['balde','baldes'],tambor:['tambor','tambores'],kilo:['kilo','kilos']};
const MUEVE={entrada:'Entrada',salida:'Salida',devolucion:'Devolución',conteo:'Conteo',venta:'Venta',retorno:'Devolución de una venta'};
const numero=n=>n.toLocaleString('es-CO',{maximumFractionDigits:2});
const cuanto=(n,p)=>`${numero(n)} ${UNIDADES[p.unidad][n===1?0:1]}`;
const rotulo=p=>[p.nombre,p.marca,p.codigo].filter(Boolean).join(' · ');
const producto=id=>productos.find(p=>p.id===id);
const preciosDe=id=>precios.find(x=>x.producto_id===id)||{};
const porPedir=p=>p.activo&&(p.existencia===0||p.existencia<=minimoDe(p));
const pedido=()=>productos.filter(porPedir).sort((a,b)=>a.existencia-b.existencia);
const ventas=()=>movimientos.filter(m=>m.tipo==='venta'&&!m.anulado_en);
const detalleVenta=m=>{const p=producto(m.producto_id);return p?`${p.nombre}, ${cuanto(m.cantidad,p)}`:''};
// Todo el dinero que entra: pagos de órdenes y ventas de mostrador
// Lo pagado con saldo a favor no se cuenta otra vez: ese dinero ya había entrado. Las devoluciones en dinero restan el día en que se hacen
const partesDe=m=>m.medio==='mixto'?Object.entries(m.reparto).map(([medio,valor],i)=>({...m,medio,valor,cantidad:i?0:m.cantidad})):[m];
const retornos=()=>movimientos.filter(m=>m.tipo==='retorno');
const ingresos=()=>[...pagos.filter(p=>!p.anulado_en&&p.medio!=='saldo'),...ventas().filter(m=>m.medio!=='saldo').flatMap(partesDe).map(m=>({...m,orden_id:null,nota:detalleVenta(m)})),...retornos().filter(m=>m.medio!=='saldo').map(m=>({...m,orden_id:null,valor:-m.valor,cantidad:-m.cantidad,nota:'Devolución: '+detalleVenta(m)}))].sort((a,b)=>a.creado_en<b.creado_en?1:-1);
// Lo que lleva una orden: salidas menos devoluciones
function usados(id){
  const m=new Map();
  for(const x of movimientos)if(x.orden_id===id)m.set(x.producto_id,(m.get(x.producto_id)||0)+(x.tipo==='salida'?x.cantidad:-x.cantidad));
  return [...m].map(([k,n])=>[producto(k),Math.round(n*100)/100]).filter(([p,n])=>p&&n>0);
}
async function traerInventario(){
  const suyo=rol!=='tecnico';
  [productos,precios,movimientos]=await Promise.all([traer('/rest/v1/productos?select=*&order=nombre,id'),suyo?traer('/rest/v1/productos_precios?select=*&order=producto_id'):[],traer('/rest/v1/movimientos?select=*&order=creado_en.desc,id'),traerBodegas()]);
  porSubir.forEach(aplicarVenta);
}

const G=$('#producto'),FG=G.querySelector('#datosproducto'),FM=$('#mover2'),FW=$('#vender'),avisoG=G.querySelector('.error');
let productoAbierto=null;
for(const [s,o] of [[FG.tipo,CLASES],[$('#claseinv'),CLASES],[FG.unidad,UNIDADES]])s.append(...Object.entries(o).map(([k,v])=>el('option',{value:k,textContent:Array.isArray(v)?mayus(v[0]):v})));

function pintarInventario(){
  $('#lproductos').replaceChildren(...productos.filter(p=>p.activo).map(p=>el('option',{value:rotulo(p)})));
  const suyo=rol!=='tecnico',act=productos.filter(p=>p.activo),mesHoy=HOY().slice(0,7);
  const valor=act.reduce((a,p)=>a+p.existencia*(preciosDe(p.id).costo||0),0),vendido=vendidas().filter(m=>enBogota(m.creado_en).slice(0,7)===mesHoy).reduce((a,m)=>a+m.valor,0);
  $('#cifrasinv').replaceChildren(...[[act.length,'Productos'],[pedido().length,'Por pedir'],...suyo?[[corto(valor),'Valor a costo'],[corto(vendido),'Vendido este mes']]:[]].map(([n,t])=>el('div',{},el('b',{textContent:n}),t)));
  const q=plano($('#buscarinv').value.trim()),c=$('#claseinv').value,e=$('#estadoinv').value;
  const l=porDiasProductos('inventario',productos).filter(p=>(e==='retirado'?!p.activo:p.activo&&(!e||(e==='pedir'?porPedir(p):e==='web'?p.publicado:e==='noweb'?!p.publicado:p.existencia===0)))&&(!c||p.tipo===c)&&q.split(/\s+/).every(w=>plano([p.nombre,p.codigo,p.marca,p.ubicacion,CLASES[p.tipo]].join(' ')).includes(w)));
  $('#productos').replaceChildren(...l.length?l.slice(0,100).map(p=>{
    const f=fichita(p.nombre,cuanto(p.existencia,p),[[CLASES[p.tipo],p.marca,p.codigo,p.ubicacion].filter(Boolean).join(' · '),suyo&&p.publicado&&'Sale en la tienda de la página',suyo&&preciosDe(p.id).precio!=null&&`Precio de venta: ${pesos(preciosDe(p.id).precio)}`],...suyo?[boton('Abrir',()=>fichaProducto(p.id)),...p.activo&&p.existencia?[boton('Vender',()=>{fichaProducto(p.id);$('#dvender').open=true;FW.cantidad.focus()})]:[],p.activo?boton('Quitar',()=>quitarProducto(p)):boton('Volver a activar',()=>activarProducto(p))]:[]);
    if(porPedir(p))f.children[0].after(el('i',{className:'senal',textContent:p.existencia?'Por pedir':'Agotado'}));
    return f;
  }):[nadaPorDias('inventario',productos.length?'No hay productos con esos datos.':'Todavía no hay productos.')]);
  botonTienda(l,e);
  $('#masinv').textContent=l.length>100?`Se muestran 100 de ${l.length}. Use el buscador para ver los demás.`:'';
}
for(const s of ['#buscarinv','#claseinv','#estadoinv'])$(s).addEventListener('input',pintarInventario);

function filaMovimiento(m,conProducto){
  const p=producto(m.producto_id),o=m.orden_id&&ordenes.find(x=>x.id===m.orden_id);
  const f=fichita(MUEVE[m.tipo]+(m.anulado_en?' (anulada)':''),m.valor!=null?pesos(m.valor):cuanto(m.cantidad,p),[[conProducto&&p.nombre,m.valor!=null&&cuanto(m.cantidad,p),`Quedaron ${numero(m.queda)}`].filter(Boolean).join(' · '),[momento(m.creado_en),nombreDe(m.creado_por)].filter(Boolean).join(' · '),o&&`${ot(o)} · ${o.nombre}`,[m.cliente,m.medio&&MEDIOS[m.medio]].filter(Boolean).join(' · '),m.nota],
    ...m.tipo==='venta'&&!m.anulado_en?[boton('Comprobante PDF',()=>crearArchivo(()=>pdfVenta(ventas().filter(v=>v===m||m.grupo&&v.grupo===m.grupo)),avisoG)),...porDevolver(m)>0&&!m.porsubir?[boton('Devolver o cambiar',()=>devolverVenta([m]))]:[],...rol==='administrador'&&!m.pedido_id&&!m.porsubir?[boton('Anular venta',()=>confirm('¿Anular esta venta? La cantidad vuelve al inventario y la venta queda guardada como anulada.')&&anularVenta(m),'peligro')]:[]]:[]);
  if(m.anulado_en)f.classList.add('anulado');
  return f;
}
function fichaProducto(id=null){
  const p=id&&producto(id),x=id?preciosDe(id):{};
  productoAbierto=id;avisoG.textContent='';FG.reset();FM.reset();FW.reset();
  $('#prtitulo').textContent=p?p.nombre:'Producto nuevo';$('#prhay').textContent=p?`Hay ${cuanto(p.existencia,p)}${p.minimo?`. Pedir cuando queden ${numero(p.minimo)}.`:'.'}`:'';
  if(p){for(const k of ['nombre','tipo','codigo','marca','ubicacion','unidad','minimo'])FG[k].value=p[k]??'';FG.costo.value=x.costo??'';FG.precio.value=x.precio??''}
  $('#prcantidad').hidden=!!p;FG.cantidad.disabled=!!p;FG.querySelector('.fuerte').textContent=p?'Guardar cambios':'Crear producto';
  for(const s of ['#dvender','#dmover','#dhistoria'])$(s).hidden=!p||(s!=='#dhistoria'&&!p.activo);
  $('#enlatienda').hidden=!p?.activo;$('#enlatienda').textContent=p?.publicado?'Quitar de la tienda de la página':'Mostrar en la tienda de la página';$('#retirar').hidden=!p;$('#retirar').textContent=p?.activo?'Retirar del inventario':'Volver a activar';
  G.querySelectorAll('details').forEach(d=>{d.open=false});$('#ddatos').open=!p;
  if(p)$('#prhistoria').replaceChildren(...movimientos.filter(m=>m.producto_id===id).slice(0,30).map(m=>filaMovimiento(m)));
  pintarBodegas(p);pintarFoto(p);masDeProducto(p);$('#dayudaproducto').hidden=!p;
  if(!G.open)G.showModal();
}
const falloG=e=>({'23505':'Ya hay un producto con ese nombre o ese código.','23514':'Revise los datos del producto.'}[e.codigo]||mensaje(e));
let guardandoG=false;
async function enG(hacer,texto){
  if(guardandoG)return;
  guardandoG=true;avisoG.textContent='Guardando…';
  try{const id=await hacer()||productoAbierto;pintar();fichaProducto(id);avisoG.textContent=texto}catch(e){avisoG.textContent=falloG(e)}
  guardandoG=false;
}
async function mover(datos){
  const [m]=await api('POST','/rest/v1/movimientos',datos);
  movimientos.unshift(m);productos=productos.map(p=>p.id===m.producto_id?{...p,existencia:m.queda}:p);
}
const guardarProducto=d=>async()=>{const id=await api('POST','/rest/v1/rpc/guardar_producto',{p:d});await traerInventario();return id};
const datosG=()=>{const d=Object.fromEntries([...new FormData(FG)].map(([k,v])=>[k,v.trim()||null]));for(const k of ['minimo','cantidad','costo','precio'])if(d[k])d[k]=+d[k];return {...d,id:productoAbierto,activo:producto(productoAbierto)?.activo??true}};
FG.addEventListener('submit',e=>{e.preventDefault();enG(guardarProducto(datosG()),productoAbierto?'Guardado.':'Producto creado.')});
$('#retirar').addEventListener('click',()=>{
  const p=producto(productoAbierto),x=preciosDe(p.id);
  if(!p.activo||confirm('¿Retirar este producto? No se borra: deja de salir en las listas y puede volver a activarlo.'))enG(guardarProducto({...p,costo:x.costo,precio:x.precio,activo:!p.activo}),p.activo?'Retirado.':'Activo otra vez.');
});
FM.addEventListener('submit',e=>{e.preventDefault();enG(()=>mover({producto_id:productoAbierto,tipo:FM.tipo.value,cantidad:+FM.cantidad.value,nota:FM.nota.value.trim()||null}),'Movimiento guardado.')});
// El valor se calcula con el precio, y se puede cambiar si hay descuento
FW.cantidad.addEventListener('input',()=>{const v=precioHoy(producto(productoAbierto));if(v!=null)FW.valor.value=Math.round(v*FW.cantidad.value)||''});
FW.addEventListener('submit',e=>{e.preventDefault();enG(()=>registrarVenta([{p:productoAbierto,c:+FW.cantidad.value,v:+FW.valor.value}],FW.medio.value,FW.cliente.value.trim()||null).then(()=>{}),'Venta guardada. El comprobante está en el historial.').then(()=>{if(avisoG.textContent.startsWith('Venta'))$('#dhistoria').open=true})});
const anularVenta=m=>enG(async()=>{await api('PATCH','/rest/v1/movimientos?id=eq.'+m.id,{anulado_en:new Date().toISOString()});await Promise.all([traerInventario(),traerSaldos()])},'Venta anulada. La cantidad volvió al inventario.');
$('#nuevoproducto').addEventListener('click',()=>fichaProducto());

// Productos usados en una orden
const FU=$('#usar');
function pintarUsados(o){
  $('#ousados').replaceChildren(...usados(o.id).map(([p,n])=>fichita(p.nombre,cuanto(n,p),[p.marca,p.codigo].filter(Boolean).join(' · '),...rol==='tecnico'&&o.estado==='entregado'||o.estado==='anulado'?[]:[boton('Quitar',()=>devolverUsado(o,p,n))])));
  FU.hidden=o.estado==='anulado'||rol==='tecnico'&&o.estado==='entregado';
}
FU.addEventListener('submit',async e=>{
  e.preventDefault();
  const v=e.submitter?.value||'salida',p=productos.find(x=>x.activo&&rotulo(x)===FU.producto.value.trim()),o=orden1();
  if(!p){dice('Elija un producto de la lista.');return}
  const b=FU.querySelectorAll('button');b.forEach(x=>{x.disabled=true});dice('Guardando…');
  try{
    await mover({producto_id:p.id,orden_id:o.id,tipo:v,cantidad:+FU.cantidad.value});
    FU.reset();pintar();if(ordenAbierta===o.id)pintarUsados(o);dice(v==='salida'?`Descontado del inventario. Quedan ${cuanto(producto(p.id).existencia,p)}.`:'Devuelto al inventario.');
  }catch(x){dice(mensaje(x))}
  b.forEach(x=>{x.disabled=false});
});
// En la cotización: al elegir un producto se llena su precio
$('#renglones').addEventListener('change',e=>{
  if(!e.target.matches('.d'))return;
  const p=productos.find(x=>rotulo(x)===e.target.value),v=p&&precioHoy(p);
  if(v!=null){e.target.closest('.renglon').querySelector('.v').value=v;totalZ()}
});
$('#traerusados').addEventListener('click',()=>{
  const l=usados(ordenAbierta);
  if(!l.length){FZ.querySelector('.error').textContent='Esta orden todavía no tiene productos usados.';return}
  for(const r of [...$('#renglones').children])if(!r.querySelector('.d').value.trim())r.remove();
  for(const [p,n] of l.slice(0,30-$('#renglones').children.length)){const r=renglon();r.querySelector('.d').value=rotulo(p).slice(0,160);r.querySelector('.c').value=n;r.querySelector('.v').value=preciosDe(p.id).precio??''}
  FZ.querySelector('.error').textContent='';totalZ();
});

async function pdfVenta(l){
  const m=l[0],{P,H,fin}=await documento('Comprobante de venta',fechaDia(enBogota(m.creado_en)),[['Cliente',m.cliente],['Fecha de venta',momento(m.creado_en)],['Medio de pago',medioDicho(l)],['N.º del comprobante',m.referencia]]);
  H.titulo('Producto');
  H.tabla([{t:'Descripción',w:315},{t:'Cantidad',w:100,a:'d'},{t:'Valor',w:100,a:'d',n:true}],[...l.map(x=>[x,producto(x.producto_id)]).map(([x,p])=>[rotulo(p),cuanto(x.cantidad,p),pesos(x.valor)]),{total:['Total','',pesos(total(l))]}]);
  const dv=retornos().filter(r=>l.some(x=>x.id===r.venta_id));
  if(dv.length){H.titulo('Devoluciones');H.tabla([{t:'Descripción',w:315},{t:'Cantidad',w:100,a:'d'},{t:'Valor',w:100,a:'d',n:true}],dv.map(r=>[`${rotulo(producto(r.producto_id))}. ${r.nota}`,cuanto(r.cantidad,producto(r.producto_id)),conSigno(-r.valor)]))}
  pieCodigo(H,'V',m.grupo||m.id);
  H.parrafo('Este comprobante no es una factura.',{t:8.5,c:GRIS});
  firmaPropia(P,H,m.creado_por,'Vendido por');
  return fin(`Venta-${enBogota(m.creado_en)}-TODOHIDRAULICOS`);
}
const columnasPedido=[{t:'Producto',w:205},{t:'Marca',w:80},{t:'Código',w:80},{t:'Hay',w:80,a:'d',n:true},{t:'Mínimo',w:70,a:'d'}];
const filaPedido=p=>[p.nombre,p.marca,p.codigo,cuanto(p.existencia,p),numero(p.minimo)];
async function pdfInventario(){
  const act=productos.filter(p=>p.activo),l=pedido(),{H,fin}=await documento('Inventario',fechaDia(HOY()),[['Productos',String(act.length)],['Por pedir',String(l.length)]]);
  if(l.length){H.titulo('Por pedir',90);H.tabla(columnasPedido,l.map(filaPedido))}
  for(const [k,t] of Object.entries(CLASES)){const x=act.filter(p=>p.tipo===k);if(x.length){H.titulo(`${t} (${x.length})`,90);H.tabla([{t:'Producto',w:175},{t:'Marca',w:75},{t:'Código',w:75},{t:'Ubicación',w:95},{t:'Hay',w:95,a:'d',n:true}],x.map(p=>[p.nombre,p.marca,p.codigo,p.ubicacion,cuanto(p.existencia,p)]))}}
  if(!act.length)H.parrafo('Todavía no hay productos.');
  return fin('TODOHIDRAULICOS-inventario-'+HOY());
}
$('#inventariopdf').addEventListener('click',()=>crearArchivo(pdfInventario,$('#avisoinv')));
