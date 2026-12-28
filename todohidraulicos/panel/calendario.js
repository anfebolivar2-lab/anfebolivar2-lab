// Calendario para ver cualquier lista por fecha, y la × para quitar lo que se anotó por error
const diasDe={},marcasDe={};
const dias10=t=>t.length>10?enBogota(t):t;
// Deja lo que cae en los días escogidos. `f` dice la fecha, o las fechas, de cada cosa
function porDias(k,l,f,parte=''){
  (marcasDe[k]??=new Map()).set(parte,[l,f]);
  const r=diasDe[k];return r?l.filter(x=>[f(x)].flat().some(t=>t&&dias10(t)>=r.i&&dias10(t)<=r.z)):l;
}
const fechasFicha=f=>[f.fecha||f.creado_en,f.hasta];
const dichoDias=r=>r.i===r.z?largo(r.i):`Del ${fechaDia(r.i)} al ${fechaDia(r.z)}`;
const nadaPorDias=(k,t)=>vacio(diasDe[k]?'No hay nada en esas fechas. Toque la × del calendario para ver todo.':t);
// Un producto sale por el día en que se creó o en que entró, salió o se vendió
function porDiasProductos(k,l){
  let m;const de=p=>{if(!m){m=new Map();for(const x of movimientos)m.set(x.producto_id,[...m.get(x.producto_id)||[],x.creado_en])}return [p.creado_en,...m.get(p.id)||[]]};
  return porDias(k,l,de);
}
const CON_DIAS={todas:['#resultados',()=>buscar()],panelhoy:['#kanban',()=>pintarKanban()],taller:['#ordenes',()=>buscarOrden()],cartera:['#ultimospagos',()=>pintarCartera()],venta:['#lventas',()=>pintarVentas()],inventario:['#productos',()=>pintarInventario()],precios:['#lprecios',()=>pintarProductos()],pedidos:['#lpedidos',()=>pintarPedidos()],clientes:['#lclientes',()=>pintarClientes()],descuentos:['#ldescuentos',()=>pintarDescuentos()],recorridos:['#lrecorridos',()=>pintarRecorridos()],listas:['#llistas',()=>pintarListas()],buzon:['#lbuzon',()=>pintarServicio()],opiniones:['#lopiniones',()=>pintarOpiniones()],cambios:['#lcambios',()=>pintarCambios()],porvencer:['#porvencer>.titulo+*',()=>{pintarPendientes();pintarSeguimiento()}],automatico:['#lbitacora',()=>pintarAuto()],
  ...Object.fromEntries(['mantenimientos','compras','herramientas','metas','personal'].map(k=>[k,[`#${k}>.titulo+*`,()=>{pintarFichas();pintarGrupos()}]])),...Object.fromEntries(['interno','apartados','porpagar'].map(k=>[k,[`#${k} .grupo`,()=>pintarGrupos()]]))};
const barraDias={};
function pintarBarraDias(k){
  const r=diasDe[k],[b,x]=barraDias[k].children;b.lastChild.textContent=r?dichoDias(r):'Ver por fecha';b.classList.toggle('con',!!r);x.hidden=!r;
}
function ponerDias(k,r){if(r)diasDe[k]=r;else delete diasDe[k];pintarBarraDias(k);CON_DIAS[k][1]()}
function quitarDias(){for(const k in barraDias){delete diasDe[k];pintarBarraDias(k)}for(const k in marcasDe)delete marcasDe[k]}
const dibujoDias=()=>svg('svg',{viewBox:'0 0 24 24',width:20,height:20,'aria-hidden':'true'},svg('path',{d:'M4 6.5h16V20H4zM4 10.5h16M8 3.5v5M16 3.5v5M8 14h2M14 14h2M8 17h2'}));
for(const [k,[donde]] of Object.entries(CON_DIAS)){
  const b=boton('',()=>abrirDias(k)),x=boton('×',()=>{ponerDias(k,null);b.focus()});
  b.append(dibujoDias(),el('span'));x.setAttribute('aria-label','Quitar la fecha y ver todo');
  barraDias[k]=el('div',{className:'verdias'},b,x);
  // Va junto a los filtros de la pantalla. Si la lista tiene su propio encabezado, se queda sobre ella
  const antes=$(donde),fila=antes.matches('.grupo')?antes.querySelector('.elegir'):antes.parentElement.id!==k?null:[...document.querySelectorAll(`#${k}>.filtros,#${k}>.elegir,#${k}>.titulo`)].filter(x=>x.compareDocumentPosition(antes)&4).at(-1);
  if(!fila)antes.before(barraDias[k]);else if(!fila.matches('.titulo'))fila.append(barraDias[k]);
  else{let p=fila.querySelector(':scope>.par');if(!p)fila.append(p=el('div',{className:'par'}));p.append(barraDias[k])}
  pintarBarraDias(k);
}

// ---------- La ventana: un toque es un día; dos toques, de un día a otro ----------
const DD=$('#calendario');let cualDias='',mesDias='',tomaDias=null,mitadDias=false,cuentaDias=new Map();
function abrirDias(k){
  cualDias=k;tomaDias=diasDe[k]?{...diasDe[k]}:null;mitadDias=false;mesDias=(tomaDias?.z||HOY()).slice(0,7);
  cuentaDias=new Map();for(const [l,f] of marcasDe[k]?.values()||[])for(const x of l)for(const d of new Set([f(x)].flat().filter(Boolean).map(dias10)))cuentaDias.set(d,(cuentaDias.get(d)||0)+1);
  pintarDias();DD.showModal();
}
function pintarDias(){
  const [a,m]=mesDias.split('-').map(Number),uno=new Date(Date.UTC(a,m-1,1)),celdas=[],r=tomaDias;
  $('#dmes').textContent=mayus(fecha(uno,{month:'long'}))+' '+a;
  for(let k=(uno.getUTCDay()+6)%7;k;k--)celdas.push(el('span'));
  for(let f=uno;f.getUTCMonth()===m-1;f=new Date(+f+DIA)){
    const c=clave(f),n=cuentaDias.get(c),en=!!r&&c>=r.i&&c<=r.z,b=boton(String(f.getUTCDate()),()=>{
      if(mitadDias&&tomaDias){tomaDias=c<tomaDias.i?{i:c,z:tomaDias.i}:{i:tomaDias.i,z:c};mitadDias=false}else{tomaDias={i:c,z:c};mitadDias=true}
      pintarDias();$(`#ddias [data-dia="${c}"]`).focus();
    },[c===HOY()&&'eshoy',n&&'hay',en&&(c===r.i||c===r.z)&&'punta'].filter(Boolean).join(' '));
    b.dataset.dia=c;b.setAttribute('aria-pressed',en);b.setAttribute('aria-label',largo(c)+(n?`, ${n} ${n===1?'anotación':'anotaciones'}`:''));celdas.push(b);
  }
  $('#ddias').replaceChildren(...celdas);
  $('#ddicho').textContent=r?dichoDias(r)+(mitadDias?'. Toque otro día para ver varios.':''):'Toque un día. Para ver varios, toque el primero y el último.';
  $('#dver').disabled=!r;
}
const correrDias=n=>{const [a,m]=mesDias.split('-').map(Number);mesDias=clave(new Date(Date.UTC(a,m-1+n,1))).slice(0,7);pintarDias()};
$('#dantes').addEventListener('click',()=>correrDias(-1));$('#ddespues').addEventListener('click',()=>correrDias(1));
const usarDias=r=>{DD.close();ponerDias(cualDias,r)};
$('#dver').addEventListener('click',()=>usarDias(tomaDias));
$('#datajos').append(...[['Hoy',h=>({i:h,z:h})],['Ayer',h=>({i:clave(new Date(+new Date(h)-DIA)),z:clave(new Date(+new Date(h)-DIA))})],['Esta semana',h=>{const i=lunesDe(h);return {i,z:clave(new Date(+new Date(i)+6*DIA))}}],['Este mes',h=>{const [a,m]=h.split('-').map(Number);return {i:h.slice(0,8)+'01',z:clave(new Date(Date.UTC(a,m,0)))}}],['Todo',()=>null]].map(([t,f])=>boton(t,()=>usarDias(f(HOY())))));
// En cualquier casilla de fecha, tocarla abre el calendario del aparato
document.addEventListener('click',e=>{const i=e.target;if(i.matches?.('input[type=date]')&&!i.disabled&&!i.readOnly)try{i.showPicker()}catch{/* el navegador lo abre a su manera */}});

// ---------- La × ----------
const ES_QUITAR=/^(Quitar|Anular( pago| venta)?)$/;
// El único renglón que queda no se borra: se vacía, para poder escribir otro producto
function quitarRenglon(r,sumar){
  const caja=r.parentElement;
  if(caja.children.length>1){const s=r.nextElementSibling||r.previousElementSibling;r.remove();s.querySelector('button').focus()}
  else{r.querySelectorAll('input').forEach(i=>{i.value=i.matches('.c')?'1':''});delete r.dataset.auto;r.querySelector('.d').focus()}
  sumar?.();tostar('Producto quitado.');
}
function quitarProducto(p){
  if(!confirm(`¿Quitar «${p.nombre}» del inventario?${p.existencia?` Todavía hay ${cuanto(p.existencia,p)}.`:''} No se borra: queda en «Retirados» y puede volver a activarlo.`))return;
  const x=preciosDe(p.id);intentar(guardarProducto({...p,costo:x.costo,precio:x.precio,activo:false}),'Producto quitado. Si fue por error, búsquelo en Inventario, en «Retirados».');
}
const activarProducto=p=>{const x=preciosDe(p.id);return intentar(guardarProducto({...p,costo:x.costo,precio:x.precio,activo:true}),'El producto volvió al inventario.')};
function anularTodaVenta(v){
  if(!confirm(`¿Anular esta venta de ${pesos(total(v))}? Lo vendido vuelve al inventario y la venta queda guardada como anulada.`))return;
  intentar(async()=>{await api('PATCH',`/rest/v1/movimientos?id=in.(${v.map(m=>m.id).join(',')})`,{anulado_en:new Date().toISOString()});await Promise.all([traerInventario(),traerSaldos()])},'Venta anulada. Los productos volvieron al inventario.');
}
function devolverUsado(o,p,n){
  if(!confirm(`¿Quitar «${p.nombre}» de esta orden? ${mayus(cuanto(n,p))} vuelve al inventario.`))return;
  intentar(async()=>{await mover({producto_id:p.id,orden_id:o.id,tipo:'devolucion',cantidad:n})},'Quitado de la orden. Volvió al inventario.').then(()=>{if(ordenAbierta===o.id)pintarUsados(o)});
}
