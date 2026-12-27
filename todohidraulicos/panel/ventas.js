// Ventas, cotizaciones y cuentas de dinero: devoluciones, saldo a favor, pago mixto, opciones de cotización, bancos y caja menor
let saldos=[];
// Si falla no avisa error: se llama después de guardar, y la persona podría creer que no se guardó y repetir el pago
async function traerSaldos(){try{saldos=await traer('/rest/v1/saldos?select=*&order=creado_en.desc,id')}catch{tostar('Quedó guardado, pero no se pudo actualizar el saldo. Recargue la página.')}}
const saldoDe=tel=>total(saldos.filter(s=>s.telefono===diez(tel)));
const OPCION={basica:'Básica',recomendada:'Recomendada',completa:'Completa'};

// ---------- El comprobante de una transferencia no se usa dos veces ----------
function sinRepetir(ref){
  const r=plano((ref||'').trim());if(!r)return true;
  const igual=x=>!x.anulado_en&&x.referencia&&plano(x.referencia)===r,p=pagos.find(igual),m=movimientos.find(igual),g=gastos.find(igual);
  const donde=p?`un pago de ${pesos(p.valor)} de ${ot(ordenes.find(o=>o.id===p.orden_id)||{numero:0})}`:m?`una venta de ${pesos(m.valor)} del ${fechaDia(enBogota(m.creado_en))}`:g?`un gasto de ${pesos(g.valor)} del ${fechaDia(g.fecha)}`:'';
  return !donde||confirm(`Ese número de comprobante ya se usó en ${donde}. ¿Guardar de todos modos?`);
}

// ---------- Devolver o cambiar algo que se vendió ----------
const devuelto=(m,k)=>total(retornos().filter(r=>r.venta_id===m.id),r=>r[k]);
const porDevolver=m=>m.tipo==='venta'&&!m.anulado_en?Math.round((m.cantidad-devuelto(m,'cantidad'))*100)/100:0;
const devueltoDe=l=>total(l,m=>devuelto(m,'valor'));
// Las ventas sin lo que el cliente devolvió: para saber qué y quién vende más
const vendidas=()=>ventas().map(m=>({...m,cantidad:porDevolver(m),valor:m.valor-devuelto(m,'valor')})).filter(m=>m.cantidad>0);
const medioDicho=l=>{const m=l[0];if(m.medio!=='mixto')return MEDIOS[m.medio];const s={};for(const x of l)for(const [k,v] of Object.entries(x.reparto||{}))s[k]=(s[k]||0)+v;return Object.entries(s).map(([k,v])=>`${MEDIOS[k]} ${pesos(v)}`).join(' + ')};
function devolverVenta(l){
  const con=l.filter(m=>porDevolver(m)>0),de=Object.fromEntries(con.map(m=>[m.id,`${producto(m.producto_id)?.nombre} (hasta ${numero(porDevolver(m))})`])),una=con[0];
  formulario('Devolver o cambiar',[['venta','Qué devuelve','lista',{de}],['cantidad','Cuánto devuelve','numero',{req:true,min:.01,paso:.01,valor:con.length===1?porDevolver(una):1}],['nota','Por qué lo devuelve','texto',{req:true,max:180,guia:'No era la medida'}],
    ['nuevo','Qué se lleva a cambio','texto',{lista:'lproductos'}],['cuantos','Cuánto se lleva','numero',{min:.01,paso:.01}],['medio','Cómo se le devuelve o cómo paga la diferencia','lista',{de:{...MEDIOS,saldo:MEDIOS.saldo}}],['telefono','Teléfono, si queda como saldo a favor','tel',{valor:una.telefono}]],async d=>{
    const m=con.find(x=>x.id===d.venta),queda=porDevolver(m),p=d.nuevo&&elegido(d.nuevo);
    if(d.cantidad>queda)throw noVale(`De ese producto se pueden devolver ${numero(queda)}.`);
    if(d.nota.length<3)throw noVale('Escriba por qué lo devuelve.');
    if(d.nuevo&&!p)throw noVale('Elija de la lista el producto que se lleva.');
    if(d.medio==='saldo'&&diez(d.telefono).length<7)throw noVale('Escriba el teléfono del cliente para guardarle el saldo.');
    const valor=d.cantidad===queda?m.valor-devuelto(m,'valor'):Math.floor(m.valor*d.cantidad/m.cantidad),n=d.cuantos||1,vale=p&&precioCant(p,m.cliente,n);
    if(!(valor>0))throw noVale('Esa cantidad no alcanza a tener valor.');
    if(p&&vale==null)throw noVale('Ese producto no tiene precio. Póngaselo primero en Inventario.');
    const comun={medio:d.medio,cliente:m.cliente,telefono:diez(d.telefono).length>6?diez(d.telefono):null},nueva=p?Math.round(vale*n):0,dif=nueva-valor;
    if(!confirm(p?`Devuelve ${pesos(valor)} y se lleva ${pesos(nueva)}. ${dif>0?'El cliente paga '+pesos(dif):dif<0?(d.medio==='saldo'?'Le quedan a favor ':'Se le devuelven ')+pesos(-dif):'No hay diferencia'}. ¿Guardar?`:`${d.medio==='saldo'?'Le quedan a favor':'Se le devuelven'} ${pesos(valor)}. ¿Guardar?`))throw noVale('No se guardó.');
    await api('POST','/rest/v1/movimientos',[{...comun,producto_id:m.producto_id,tipo:'retorno',cantidad:d.cantidad,valor,nota:d.nota,venta_id:m.id,grupo:null},...p?[{...comun,producto_id:p.id,tipo:'venta',cantidad:n,valor:nueva,nota:'Cambio de producto',venta_id:null,grupo:crypto.randomUUID()}]:[]]);
    await Promise.all([traerInventario().catch(()=>tostar('Quedó guardado. Recargue la página para ver el inventario al día.')),traerSaldos()]);if(G.open)fichaProducto(productoAbierto);
    tostar(p?'Cambio guardado. El inventario quedó al día.':'Devolución guardada. El producto volvió al inventario.');
  },{nota:'Lo que devuelve vuelve al inventario. Si llegó dañado, anótelo también en «Productos perdidos o dañados», en Listas.'});
}
function agruparVentas(l){const m=new Map();for(const x of l){const k=x.grupo||x.id;m.set(k,[...m.get(k)||[],x])}return [...m.values()]}
$('#buscarventa').addEventListener('click',()=>{
  const caja=el('div',{className:'lista'}),q=el('input',{type:'search',maxLength:80,autocomplete:'off'}),todas=agruparVentas(ventas());
  const pinta=()=>{const t=plano(q.value.trim()),l=todas.filter(v=>!t||plano([v[0].cliente,v[0].referencia,fechaDia(enBogota(v[0].creado_en)),...v.map(detalleVenta)].join(' ')).includes(t));
    caja.replaceChildren(...l.length?l.slice(0,30).map(v=>fichita(v[0].cliente||'Venta de mostrador',pesos(total(v)),[v.map(detalleVenta).join(' · '),`${momento(v[0].creado_en)} · ${medioDicho(v)}`,devueltoDe(v)&&'Devuelto: '+pesos(devueltoDe(v))],boton('Comprobante PDF',()=>{X.close();crearArchivo(()=>pdfVenta(v),$('#fallo'))}),...v.some(x=>porDevolver(x)>0)&&!v[0].porsubir?[boton('Devolver o cambiar',()=>{X.close();devolverVenta(v)})]:[])):[vacio('No hay ventas con esas palabras.')])};
  q.addEventListener('input',pinta);pinta();detalle('Ventas anteriores',[],[],el('label',{},'Cliente, producto, fecha o comprobante',q),caja);
});

// ---------- Descuento por cantidad: queda el mejor precio, no se suman ----------
const dtoCantidad=(p,c)=>Math.max(0,...deTipo('descuentocantidad').filter(f=>f.titulo===rotulo(p).slice(0,120)&&c>=f.datos.desde).map(f=>f.datos.porcentaje));
function precioCant(p,cliente,c){const base=precioHoy(p,cliente),v=preciosDe(p.id).precio,d=dtoCantidad(p,c);return base==null||!d?base:Math.min(base,Math.max(1,Math.round(v*(1-d/100))))}
for(const [caja,sumar,f] of [['#itemsv',()=>totalV(),$('#fventa')],['#itemsp',()=>totalP(),FP]]){
  // Si la persona escribió otro precio a mano, se respeta
  const ajusta=(r,nuevo)=>{const p=elegido(r.querySelector('.d').value),v=r.querySelector('.v'),q=p&&precioCant(p,f.cliente.value,+r.querySelector('.c').value||0);if(!p||q==null)return;if(nuevo||+v.value===+r.dataset.auto||+v.value===precioHoy(p,f.cliente.value)){v.value=q;r.dataset.auto=q}};
  $(caja).addEventListener('input',e=>{if(e.target.matches('.c')){ajusta(e.target.closest('.renglon'));sumar()}});
  $(caja).addEventListener('change',e=>{if(e.target.matches('.d')){ajusta(e.target.closest('.renglon'),true);sumar()}});
  f.cliente.addEventListener('change',()=>{[...$(caja).children].forEach(r=>ajusta(r));sumar()});
}

// ---------- Redondear ----------
for(const [donde,caja,sumar] of [['#redondeov','#itemsv',()=>totalV()],['#redondeop','#itemsp',()=>totalP()],['#redondeoz','#renglones',()=>totalZ()]])
  $(donde).append(...[100,1000].map(n=>boton('Redondear a '+numero(n),()=>{for(const i of $(caja).querySelectorAll('.v'))if(+i.value)i.value=Math.max(n,Math.round(i.value/n)*n);sumar()})));

// ---------- Vender más rápido: los más vendidos, repetir y dejar en espera ----------
function cargarVenta(l,cliente=''){
  const caja=$('#itemsv');FVR.cliente.value=cliente;caja.replaceChildren();let faltan=0;
  for(const i of l){const p=producto(i.p);if(!p?.activo){faltan++;continue}const r=otraV(),v=i.v??precioCant(p,cliente,i.c);r.querySelector('.d').value=rotulo(p);r.querySelector('.c').value=i.c;r.querySelector('.v').value=v??'';if(v===precioCant(p,cliente,i.c))r.dataset.auto=v}
  if(!caja.children.length)otraV();totalV();if(faltan)tostar(`${faltan} ${faltan===1?'producto ya no está':'productos ya no están'} en el inventario.`);
}
$('#repetirventa').addEventListener('click',()=>{
  const l=agruparVentas(ventas().filter(m=>!m.pedido_id))[0];if(!l){tostar('Todavía no hay ventas para repetir.');return}
  cargarVenta(l.map(m=>({p:m.producto_id,c:m.cantidad})),l[0].cliente||'');tostar('Copiada con los precios de hoy. Revise y guarde.');
});
$('#dejarespera').addEventListener('click',async()=>{
  const a=FVR.querySelector('.error'),l=itemsV().filter(i=>i.p);if(!l.length){a.textContent='Agregue un producto antes de dejarla en espera.';return}
  const cliente=FVR.cliente.value.trim();
  if(await intentar(()=>guardarFicha(null,{tipo:'ventaespera',titulo:cliente.length>1?cliente:'Venta de las '+hora(new Date()),datos:{items:l,cliente,sede:miSede()}}),'',a)){FVR.reset();a.textContent='';tostar('Quedó en espera. Ya puede atender a otra persona.')}
});
function pintarMostrador(){
  if(rol==='tecnico'||!tiene('inventario'))return;
  const d=suma(HOY(),-60),l=[...agrupar(vendidas().filter(m=>diaDe(m)>=d),m=>m.producto_id)].sort(mayorA).map(([id])=>producto(id)).filter(p=>p?.activo&&p.existencia>0).slice(0,6);
  $('#masvendidos').hidden=!l.length;
  $('#masvendidos').replaceChildren(...l.map(p=>boton(p.nombre,()=>{
    const filas=[...$('#itemsv').children],ya=filas.find(r=>elegido(r.querySelector('.d').value)?.id===p.id);
    if(ya)ya.querySelector('.c').value=+ya.querySelector('.c').value+1;
    else{const r=filas.find(r=>!r.querySelector('.d').value.trim())||(filas.length<30&&otraV());if(!r)return;r.querySelector('.d').value=rotulo(p);r.querySelector('.d').dispatchEvent(new Event('change',{bubbles:true}))}
    if(ya)ya.querySelector('.c').dispatchEvent(new Event('input',{bubbles:true}));totalV();
  })));
  const e=deTipo('ventaespera').filter(f=>enSede(f.datos)===miSede());$('#enespera').hidden=!e.length;
  const cerrar=(f,como)=>guardarFicha(f,{estado:'cerrada',datos:{...f.datos,como}});
  $('#lespera').replaceChildren(...e.map(f=>fichita(f.titulo,pesos(total(f.datos.items,i=>Math.round(i.c*i.v))),[f.datos.items.map(i=>producto(i.p)?.nombre).filter(Boolean).join(', '),`${momento(f.creado_en)} · ${nombreDe(f.creado_por)}`],
    boton('Seguir con esta venta',async()=>{if(itemsV().some(i=>i.p)&&!confirm('Hay otra venta empezada. ¿Cambiarla por esta?'))return;if(await intentar(()=>cerrar(f,'Retomada'),''))cargarVenta(f.datos.items,f.datos.cliente||'')},'fuerte'),boton('Quitar',()=>confirm('¿Quitar esta venta en espera?')&&intentar(()=>cerrar(f,'Quitada'),'Quitada.'),'peligro'))));
  const c=new Map();for(const s of saldos)c.set(s.telefono,{t:s.telefono,n:c.get(s.telefono)?.n||s.cliente,v:(c.get(s.telefono)?.v||0)+s.valor});
  const f=[...c.values()].filter(x=>x.v>0).sort((a,b)=>b.v-a.v);
  $('#lsaldos').replaceChildren(...f.length?f.map(x=>fichita(x.n||x.t,pesos(x.v),x.t,boton('Ver de dónde sale',()=>detalle('Saldo de '+(x.n||x.t),[['Saldo a favor',pesos(x.v)]],[],el('div',{className:'lista'},...saldos.filter(s=>s.telefono===x.t).map(s=>fichita(s.motivo,conSigno(s.valor),`${momento(s.creado_en)} · ${nombreDe(s.creado_por)}`))))))):[vacio('Nadie tiene saldo a favor.')]);
}
MODULOS.push([pintarMostrador,[]]);

// ---------- Cómo paga la venta: una parte y otra, o con saldo ----------
const VR=$('#fventa'),MEDIOS_MX=['efectivo','transferencia','nequi','tarjeta'];
$('#mixto').append(...MEDIOS_MX.map(k=>el('label',{},MEDIOS[k],el('input',{type:'number',inputMode:'numeric',min:0,max:999999999,step:1,name:'mx_'+k}))));
const leerMixto=()=>Object.fromEntries(MEDIOS_MX.map(k=>[k,+VR['mx_'+k].value||0]).filter(x=>x[1]>0));
function verMedio(){
  const m=VR.medio.value;$('#mixto').hidden=m!=='mixto';$('#dtelv').hidden=m!=='saldo';$('#drefv').hidden=m==='efectivo'||m==='saldo';
  if(m==='saldo'&&!VR.telefono.value){const c=buscarContacto('nombre',VR.cliente.value);if(c)VR.telefono.value=c.telefono}
  decirSaldo();totalV();
}
function decirSaldo(){$('#saldov').textContent=VR.medio.value==='saldo'&&diez(VR.telefono.value).length>6?`Saldo a favor: ${pesos(saldoDe(VR.telefono.value))}`:''}
VR.telefono.addEventListener('input',decirSaldo);
function faltaMixto(t){if(VR.medio.value!=='mixto')return;const f=t-total(Object.values(leerMixto()),v=>v);$('#saldov').textContent=!t||!f?'':f>0?`Faltan ${pesos(f)} por repartir.`:`Se pasa por ${pesos(-f)}.`}
// Lo que va en cada renglón de la venta además del producto. Devuelve null si la persona no confirma
function pagoVenta(t){
  const m=VR.medio.value,mas={},ref=VR.referencia.value.trim();
  if(m==='mixto'){const r=leerMixto();if(total(Object.values(r),v=>v)!==t)throw noVale('Las partes del pago deben sumar '+pesos(t)+'.');mas.reparto=r}
  if(m==='saldo'){const x=diez(VR.telefono.value);if(x.length<7)throw noVale('Escriba el teléfono del cliente.');if(saldoDe(x)<t)throw noVale(`Tiene ${pesos(saldoDe(x))} a favor: no alcanza. Use primero el saldo en una venta aparte.`);mas.telefono=x}
  if(ref&&!$('#drefv').hidden){if(!sinRepetir(ref))return null;mas.referencia=ref}
  return mas;
}
// Reparte el pago entre los renglones, sin decimales y sin que sobre nada
function repartir(valores,reparto){
  if(!reparto)return null;const quedan=Object.entries(reparto);
  return valores.map(v=>{const r={};while(v>0&&quedan.length){const q=quedan[0],x=Math.min(v,q[1]);r[q[0]]=(r[q[0]]||0)+x;v-=x;q[1]-=x;if(!q[1])quedan.shift()}return r});
}

// ---------- Pagos: saldo, descuento por pronto pago, varias órdenes y acuerdo ----------
const PG=$('#pagar');
const otrosDelPago=f=>({referencia:f.referencia.value.trim()||null,cuenta_id:f.medio.value!=='efectivo'&&f.medio.value!=='saldo'&&f.cuenta.value||null});
const debePor=tel=>ordenes.filter(o=>diez(o.telefono)===diez(tel)&&o.estado!=='anulado'&&o.valor>abonado(o.id)).map(o=>({o,saldo:o.valor-abonado(o.id)})).sort((a,b)=>a.o.numero-b.o.numero);
function pagarVarias(tel){
  const l=debePor(tel);if(!l.length){tostar('Este cliente no debe nada.');return}
  const debe=total(l,x=>x.saldo),s=saldoDe(tel);
  formulario('Recibir un pago',[['valor','Cuánto paga','numero',{req:true,min:1,max:debe,valor:debe}],['medio','Medio de pago','lista',{de:s>0?{...MEDIOS,saldo:`Saldo a favor (${pesos(s)})`}:MEDIOS}],['referencia','N.º del comprobante','texto',{max:60}],['nota','Nota','texto',{max:200}]],async d=>{
    if(!sinRepetir(d.referencia))throw noVale('No se guardó.');
    if(d.medio==='saldo'&&d.valor>s)throw noVale('El saldo a favor es de '+pesos(s)+'.');
    let queda=d.valor;const grupo=crypto.randomUUID(),filas=[];
    for(const x of l){const v=Math.min(queda,x.saldo);if(v>0)filas.push({orden_id:x.o.id,valor:v,medio:d.medio,nota:d.nota,referencia:d.referencia,grupo});queda-=v}
    if(queda)throw noVale('Está pagando más de lo que debe.');
    pagos.unshift(...await api('POST','/rest/v1/pagos',filas));if(d.medio==='saldo')await traerSaldos();
    if(T.open)pintarDinero();tostar(`Pago guardado en ${filas.map(f=>ot(ordenes.find(o=>o.id===f.orden_id))).join(', ')}.`);
  },{nota:`Debe ${pesos(debe)} en ${l.map(x=>ot(x.o)).join(', ')}. El pago cubre primero la orden más antigua.`});
}
const acuerdoDe=o=>firmaDe(suyas(o),'acuerdo');
// Cada cuota con lo que falta. Los pagos hechos después de firmar cubren primero las cuotas más viejas
function cuotasDe(o,a){
  const d=a.datos,base=Math.floor(d.valor/d.cuotas);let pago=total(suyosPagos(o.id).filter(p=>p.creado_en>a.creado_en));
  return Array.from({length:d.cuotas},(_,i)=>{const v=i===d.cuotas-1?d.valor-base*(d.cuotas-1):base,x=Math.min(pago,v);pago-=x;const f=masMeses(d.primera,i),dias=v>x?Math.max(0,diasEntre(f,HOY())):0;return {n:i+1,f,v,falta:v-x,dias,interes:Math.round((v-x)*d.tasa/100*dias/30)}});
}
function hacerAcuerdo(o){
  const debe=o.valor-abonado(o.id);
  formulario('Acuerdo de pago',[['nombre','Quién firma','texto',{req:true,valor:o.nombre}],['cuotas','En cuántas cuotas','lista',{de:Object.fromEntries([1,2,3,4,5,6,7,8,9,10,11,12,18,24].map(n=>[n,n===1?'1 cuota':n+' cuotas mensuales'])),valor:3}],['primera','Primera cuota','fecha',{req:true,valor:masMeses(HOY(),1)}],['tasa','Interés al mes si se atrasa (%)','numero',{req:true,min:0,max:2,paso:.1,valor:0}],['trazo','Me comprometo a pagar en estas fechas. Firme con el dedo','firma']],async d=>{
    if(d.primera<HOY())throw noVale('La primera cuota no puede ser en una fecha pasada.');
    await nuevaActa('acuerdo',o,null,{...d,cuotas:+d.cuotas,valor:debe});if(T.open)pintarDinero();tostar('Acuerdo firmado y guardado.');
  },{nota:`Debe ${pesos(debe)}. El interés solo se calcula si el cliente firma aquí, y no puede pasar de la tasa de usura del mes. Pregúntele a su contador antes de cobrarlo.`});
}
async function pdfAcuerdo(o,a){
  const d=a.datos,{P,H,fin}=await documento('Acuerdo de pago',ot(o),[...deOrden(o),['Fecha del acuerdo',momento(a.creado_en)],['Valor que se acuerda',pesos(d.valor)]]);
  H.parrafo(`${d.nombre} reconoce que debe ${pesos(d.valor)} a TODOHIDRAULICOS S.A.S. por el trabajo de la orden ${ot(o)} y se compromete a pagarlo así:`);
  H.titulo('Cuotas');H.tabla([{t:'Cuota',w:115},{t:'Fecha',w:200},{t:'Valor',w:200,a:'d',n:true}],[...cuotasDe(o,a).map(c=>[String(c.n),fechaDia(c.f),pesos(c.v)]),{total:['Total','',pesos(d.valor)]}]);
  H.parrafo(d.tasa?`Si una cuota se atrasa, se cobra un interés de ${numero(d.tasa)} % al mes sobre lo que falte de esa cuota, por los días de atraso, sin pasar de la tasa máxima que permite la ley.`:'Este acuerdo no cobra intereses.');
  firmas(P,H,['Firma del cliente','Por TODOHIDRAULICOS'],[a,suFirma(a.creado_por)]);return fin(`${ot(o)}-acuerdo-de-pago`);
}
function trasDinero(o,p){
  const s=saldoDe(o.telefono),op=PG.medio.querySelector('[value=saldo]'),l=[];op.hidden=op.disabled=s<=0;if(s<=0&&PG.medio.value==='saldo')PG.medio.value='efectivo';
  const cu=bancos();$('#dcuentapago').hidden=cu.length<2;opciones(PG.cuenta,Object.fromEntries(cu.map(f=>[f.id,f.titulo])),el('option',{value:'',textContent:'Según el medio de pago'}));
  const falta=o.valor==null?0:o.valor-p,viva=o.estado!=='anulado'&&falta>0;
  if(s>0)l.push(el('p',{textContent:`El cliente tiene ${pesos(s)} de saldo a favor. Escoja «Saldo a favor» como medio de pago para usarlo.`}));
  const c=cotizas.find(x=>x.orden_id===o.id&&x.estado==='aceptada'),dto=c?.condiciones?.dto;
  if(viva&&dto&&o.valor===c.total){
    const limite=suma(o.entregada_en?enBogota(o.entregada_en):HOY(),c.condiciones.dtodias),menos=Math.round(c.total*dto/100);
    if(limite>=HOY()&&menos<=falta)l.push(fichita('Descuento por pagar pronto','− '+pesos(menos),[`Si paga hoy todo, son ${pesos(falta-menos)}.`,o.entregada_en&&'Vale hasta el '+fechaDia(limite)],boton('Aplicar el descuento',()=>confirm(`¿Bajar el valor del trabajo a ${pesos(o.valor-menos)}? Hágalo solo cuando el cliente vaya a pagar todo.`)&&intentar(async()=>{const n=await cambiarFila('ordenes',o.id,{valor:o.valor-menos});ordenes=ordenes.map(x=>x.id===o.id?n:x);if(ordenAbierta===o.id){$('#ovalor').value=n.valor;pintarDinero()}},'Descuento aplicado.'))));
  }
  const a=acuerdoDe(o);
  if(a){
    const q=cuotasDe(o,a),v=q.filter(x=>x.dias),n=q.find(x=>x.falta),i=total(q,x=>x.interes);
    l.push(fichita('Acuerdo de pago',pesos(a.datos.valor),[`${a.datos.cuotas===1?'1 cuota':a.datos.cuotas+' cuotas'}. Firmó ${a.datos.nombre} el ${fechaDia(enBogota(a.creado_en))}`,n?`Sigue la cuota ${n.n}: ${pesos(n.falta)} el ${fechaDia(n.f)}`:'Pagado completo',v.length&&`${v.length} ${v.length===1?'cuota atrasada':'cuotas atrasadas'}`,i>0&&`Interés acordado hasta hoy: ${pesos(i)}. Si lo va a cobrar, súmelo al valor del trabajo`],boton('PDF del acuerdo',()=>crearArchivo(()=>pdfAcuerdo(o,a)))));
  }
  const b=[];if(viva&&!a)b.push(boton('Acuerdo de pago con firma',()=>hacerAcuerdo(o)));if(viva&&debePor(o.telefono).length>1)b.push(boton('Un pago para varias órdenes',()=>pagarVarias(o.telefono)));
  $('#masdinero').replaceChildren(...l,...b.length?[el('div',{className:'par ve-botones'},...b)]:[]);
}

// ---------- Cotizaciones: opciones, versiones, condiciones y fotos ----------
let fotosZ=[],deZ={};
const nombreCz=c=>[cz(c),c.nivel&&OPCION[c.nivel],c.version>1&&'versión '+c.version].filter(Boolean).join(' · ');
const vistaCz=c=>c.vistas?`El cliente la abrió ${c.vistas===1?'una vez':numero(c.vistas)+' veces'}. La primera, ${momento(c.vista_en)}`:c.estado==='enviada'&&c.creada_en>='2026-12-24'&&'El cliente no la ha abierto';
const condicionesDe=c=>{const d=c.condiciones||{};return [['Tiempo de entrega',d.plazo],['Garantía',d.garantia],['Forma de pago',d.pago],['Descuento por pagar pronto',d.dto&&`${numero(d.dto)} % si paga todo en los ${d.dtodias} días siguientes a la entrega`],['Preparada por',d.autores]].filter(x=>x[1])};
function abrirCotiza(base=null,como=''){
  const o=orden1(),c=base?.condiciones||{},guardadas=(()=>{try{return JSON.parse(localStorage.getItem('th-condiciones'))||{}}catch{return {}}})();
  FZ.reset();FZ.querySelector('.error').textContent='';$('#renglones').replaceChildren();fotosZ=[];ponerExtrasZ(base);deZ=como==='version'?{version_de:base.id,grupo:base.grupo}:como==='opcion'?{grupo:base.grupo}:{};
  for(const i of base?.items||[null]){const r=renglon();if(i){r.querySelector('.d').value=i.d;r.querySelector('.c').value=i.c;r.querySelector('.v').value=i.v}}
  if(base){FZ.iva.value=base.iva;FZ.dias.value=base.dias;FZ.nota.value=base.nota||''}
  for(const k of ['plazo','garantia','pago'])FZ[k].value=(base?c:guardadas)[k]||'';FZ.dto.value=c.dto||'';FZ.dtodias.value=c.dtodias||'';
  const otra=gente();delete otra[miId];opciones(FZ.autor,otra,el('option',{value:'',textContent:'Nadie más'}));FZ.autor.closest('label').hidden=!Object.keys(otra).length;
  const usados2=cotizas.filter(x=>base?.grupo&&x.grupo===base.grupo&&x.estado==='enviada').map(x=>x.nivel);FZ.nivel.value=como==='version'?base.nivel||'':como==='opcion'?Object.keys(OPCION).find(k=>!usados2.includes(k))||'':'';FZ.nivel.disabled=como==='version';
  $('#czmas').open=!!base;$('#cztitulo').textContent={version:'Nueva versión de '+(base&&cz(base)),opcion:'Otra opción para el cliente'}[como]||'Cotización';$('#czpara').textContent=`${o.nombre} · ${ot(o)} · ${o.equipo}`;pintarFotosZ();totalZ();Z.showModal();
  if(base)traerFotosCz(base).then(l=>{if(Z.open){fotosZ=l.map(f=>({renglon:f.renglon,texto:f.texto,imagen:f.imagen}));pintarFotosZ()}}).catch(()=>{});
}
const traerFotosCz=c=>api('GET',`/rest/v1/cotizaciones_fotos?select=*&cotizacion_id=eq.${c.id}&order=renglon.nullslast,creada_en`);
const bytesDe=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
async function fotoCotiza(archivo){
  for(const [ancho,q] of [[800,.7],[640,.6],[480,.5],[360,.4]]){const t=(await dibujar(archivo,ancho)).toDataURL('image/jpeg',q).split(',')[1];if(t.length<=120000)return t}
  throw noVale('Esa foto pesa mucho. Pruebe con otra.');
}
function pintarFotosZ(){
  $('#agregarfotocz').hidden=fotosZ.length>=4;
  $('#lfotoscz').replaceChildren(...fotosZ.map((f,i)=>{
    const c=el('canvas',{className:'ve-foto'}),s=el('select');c.setAttribute('role','img');c.setAttribute('aria-label','Foto '+(i+1));createImageBitmap(new Blob([bytesDe(f.imagen)],{type:'image/jpeg'})).then(b=>{c.width=b.width;c.height=b.height;c.getContext('2d').drawImage(b,0,0)}).catch(()=>{});
    opciones(s,Object.fromEntries(itemsZ().map((x,j)=>[j,`${j+1}. ${x.d||'Sin descripción'}`])),el('option',{value:'',textContent:'Todo el trabajo'}));s.value=f.renglon??'';s.addEventListener('change',()=>{f.renglon=s.value===''?null:+s.value});
    const t=el('input',{maxLength:120,autocomplete:'off',value:f.texto||''});t.addEventListener('input',()=>{f.texto=t.value.trim()||null});
    return el('div',{className:'fichita'},c,el('label',{},'De qué renglón es',s),el('label',{},'Qué muestra (opcional)',t),boton('Quitar foto',()=>{fotosZ.splice(i,1);pintarFotosZ()}));
  }));
}
$('#agregarfotocz').addEventListener('click',()=>$('#fotocz').click());
$('#renglones').addEventListener('change',e=>{if(e.target.matches('.d')&&fotosZ.length)pintarFotosZ()});
$('#fotocz').addEventListener('change',async e=>{
  const a=FZ.querySelector('.error'),l=[...e.target.files].slice(0,4-fotosZ.length);e.target.value='';a.textContent='';
  try{for(const f of l)fotosZ.push({renglon:null,texto:null,imagen:await fotoCotiza(f)})}catch(x){a.textContent=x.texto||'No se pudo abrir esa foto. Pruebe con otra.'}
  pintarFotosZ();
});
function guardarCotiza(o,items){
  const a=FZ.querySelector('.error'),t=k=>FZ[k].value.trim()||undefined,dto=+FZ.dto.value||0,dtodias=+FZ.dtodias.value||0,nivel=FZ.nivel.value||null;
  if(!!dto!==!!dtodias){$('#czmas').open=true;a.textContent='Para el descuento por pagar pronto escriba el porcentaje y los días.';return}
  const viva=cotizas.find(x=>x.orden_id===o.id&&x.estado==='enviada'&&x.nivel),grupo=nivel?deZ.grupo||viva?.grupo||crypto.randomUUID():null;
  if(nivel&&cotizas.some(x=>x.grupo===grupo&&x.estado==='enviada'&&x.nivel===nivel&&x.id!==deZ.version_de)){a.textContent=`Ya hay una opción «${OPCION[nivel]}» sin responder. Escoja otra o use «Nueva versión» en esa cotización.`;return}
  const otro=nombreDe(FZ.autor.value),condiciones=JSON.parse(JSON.stringify({plazo:t('plazo'),garantia:t('garantia'),pago:t('pago'),autores:otro?[nombreDe(miId)||miNombre,otro].filter(Boolean).join(' y ').slice(0,250):undefined,...dto?{dto,dtodias}:{}})),fotos=fotosZ.map(f=>({...f,renglon:f.renglon<items.length?f.renglon:null}));
  const suman=extrasZ(); // antes de guardar: al guardar se vacía el formulario
  localStorage.setItem('th-condiciones',JSON.stringify({plazo:condiciones.plazo,garantia:condiciones.garantia,pago:condiciones.pago}));
  crear(FZ,'/rest/v1/cotizaciones',{orden_id:o.id,items,iva:+FZ.iva.value,dias:+FZ.dias.value,nota:FZ.nota.value.trim()||null,nivel,grupo,condiciones,...deZ.version_de?{version_de:deZ.version_de}:{}},async c=>{
    if(deZ.version_de)cotizas=cotizas.map(x=>x.id===deZ.version_de&&x.estado==='enviada'?{...x,estado:'reemplazada'}:x);
    cotizas.unshift(c);Z.close();pintarDinero();
    if(suman.length)try{await api('POST','/rest/v1/cotizaciones_extra',suman.map(x=>({cotizacion_id:c.id,...x})))}catch{tostar('La cotización quedó guardada, pero los adicionales no. Haga una nueva versión para ponerlos.')}
    if(fotos.length)try{await api('POST','/rest/v1/cotizaciones_fotos',fotos.map(f=>({cotizacion_id:c.id,...f})))}catch{tostar('La cotización quedó guardada, pero las fotos no subieron. Haga una nueva versión para ponerlas.')}
    crearArchivo(()=>pdfCotizacion(c,o));
  });
}
function botonesCz(c,o){
  const abierta=c.estado==='enviada';
  return [...abierta||c.estado==='rechazada'?[boton('Nueva versión',()=>abrirCotiza(c,'version'))]:[],...abierta&&c.nivel&&cotizas.filter(x=>x.grupo===c.grupo&&x.estado==='enviada').length<3?[boton('Otra opción',()=>abrirCotiza(c,'opcion'))]:[],boton('Duplicar',()=>duplicarCotiza(c)),...tiene('pedidos')&&tiene('inventario')?[boton('Pasar a pedido',()=>aPedido(c,o))]:[]];
}
function duplicarCotiza(c){
  const l=ordenes.filter(o=>enTaller(o)||o.id===c.orden_id);
  formulario('Duplicar cotización',[['orden','Para qué orden','lista',{de:Object.fromEntries(l.map(o=>[o.id,`${ot(o)} · ${o.nombre} · ${o.equipo}`])),valor:c.orden_id}]],async d=>{setTimeout(()=>{if(ordenAbierta!==d.orden)fichaOrden(d.orden);abrirCotiza({...c,grupo:null,nivel:null})})},{boton:'Copiar',nota:'Se abre una copia para que la revise antes de guardarla.'});
}
function aPedido(c,o){
  const l=c.items.map(i=>[productos.find(p=>p.activo&&rotulo(p).slice(0,160)===i.d),i]),si=l.filter(x=>x[0]);
  if(!si.length){tostar('Ninguno de los renglones es un producto del inventario.');return}
  T.close();nuevoPedido({nombre:o.nombre,telefono:o.telefono});$('#itemsp').replaceChildren();
  for(const [p,i] of si){const r=filaP();r.querySelector('.d').value=rotulo(p);r.querySelector('.c').value=i.c;r.querySelector('.v').value=Math.round(i.v*(1+c.iva/100))}
  FP.nota.value='De la cotización '+cz(c);totalP();if(si.length<l.length)avisoP.textContent='No se pasaron, porque no son productos del inventario: '+l.filter(x=>!x[0]).map(x=>x[1].d).join(', ')+'.';
}
async function fotosEnPdf(P,H,c){
  const l=await traerFotosCz(c).catch(()=>[]);if(!l.length)return;
  H.titulo('Fotos del daño',230);
  const fotos=await Promise.all(l.map(async f=>{const datos=bytesDe(f.imagen),b=await createImageBitmap(new Blob([datos],{type:'image/jpeg'})),i=c.items[f.renglon];return {w:b.width,h:b.height,datos,t:[f.texto,i&&`${i.d}: ${pesos(Math.round(i.c*i.v))}`].filter(Boolean).join(' · ')}}));
  fotos.forEach((f,i)=>{if(i%2===0)H.cabe(196);const x=M+(i%2)*263,k=Math.min(252/f.w,170/f.h);P.caja(x,H.y,252,170,'#f3f1ea');P.imagen(f,x+(252-f.w*k)/2,H.y+(170-f.h*k)/2,f.w*k,f.h*k);if(f.t)P.texto(f.t,x,H.y+182,{t:8,c:GRIS,max:250});if(i%2||i===fotos.length-1)H.y+=196});
}

// ---------- Un pedido en varias entregas ----------
function enEntregas(p,n,dias){
  if(n<2)return p;
  return Array.from({length:n},(_,k)=>({...p,fecha:suma(p.fecha,k*dias),nota:[`Entrega ${k+1} de ${n}`,p.nota].filter(Boolean).join('. ').slice(0,300),items:p.items.map(i=>{const u=Number.isInteger(i.c)?1:.01,t=Math.round(i.c/u),b=Math.floor(t/n)+(k<t%n?1:0);return {...i,c:Math.round(b*u*100)/100}}).filter(i=>i.c>0)})).filter(x=>x.items.length);
}

// ---------- Gastos: categoría propia, soporte, vehículo y de qué cuenta salió ----------
const nombreGasto=g=>g.detalle||GASTO[g.categoria];
const SOPORTE={factura:'Factura',recibo:'Recibo',no:'Sin soporte'};
const masDelGasto=g=>[g.soporte&&SOPORTE[g.soporte]+(g.referencia?' '+g.referencia:''),g.vehiculo_id&&'Vehículo '+(fichas.find(f=>f.id===g.vehiculo_id)?.titulo||''),g.cuenta_id&&'De '+nombreCuenta(g.cuenta_id)].filter(Boolean).join(' · ');
function trasGastos(){
  opciones(FG2.categoria,{...GASTO,...Object.fromEntries(deTipo('categoriagasto').map(f=>[`${f.datos.grupo}|${f.titulo.slice(0,60)}`,f.titulo]))});
  const v=Object.fromEntries(deTipo('vehiculo').map(f=>[f.id,f.titulo])),c=Object.fromEntries(cuentasDinero().map(f=>[f.id,f.titulo]));
  $('#dvehiculo').hidden=!Object.keys(v).length;opciones(FG2.vehiculo,v,el('option',{value:'',textContent:'Ninguno'}));
  $('#dcuentagasto').hidden=!Object.keys(c).length;opciones(FG2.cuenta,c,el('option',{value:'',textContent:'Según el medio de pago'}));
}
const delGasto=f=>{const [categoria,...d]=f.categoria.value.split('|');return {categoria,detalle:d.join('|')||null,soporte:f.soporte.value,referencia:f.referencia.value.trim()||null,vehiculo_id:f.vehiculo.value||null,cuenta_id:f.cuenta.value||null}};

// ---------- Bancos y caja menor ----------
const cuentasDinero=()=>deTipo('cuentadinero').sort((a,b)=>a.titulo<b.titulo?-1:1),bancos=()=>cuentasDinero().filter(f=>f.datos.clase!=='menor');
const nombreCuenta=id=>id==='caja'?'la caja':fichas.find(f=>f.id===id)?.titulo||'otra cuenta';
const RECIBE=['transferencia','nequi','tarjeta','otro'];
FICHA.cuentadinero={uno:'Cuenta',otros:'Bancos y caja menor',nueva:'Agregar cuenta',campos:f=>[['clase','Qué es','lista',{de:{banco:'Banco, Nequi o Daviplata',menor:'Caja menor'},valor:f?.datos.clase}],['titulo','Nombre','texto',{req:true,max:60,guia:'Bancolombia ahorros',valor:f?.titulo}],['fecha','Contar desde','fecha',{req:true,valor:f?.fecha||HOY()}],['inicial','Cuánto tenía ese día, al empezar','numero',{req:true,max:999999999999,valor:f?.datos.inicial??0}],...RECIBE.map(k=>['m_'+k,'Aquí entra y sale lo pagado con: '+MEDIOS[k],'si',{valor:f?.datos['m_'+k]}]),['tope','Monto fijo, si es caja menor','numero',{valor:f?.datos.tope}]],
  arma:(d,f)=>{if(d.clase==='menor'){if(!d.tope)throw noVale('Escriba el monto fijo de la caja menor.');for(const k of RECIBE)d['m_'+k]=false}const otra=RECIBE.map(k=>[k,d['m_'+k]&&cuentasDinero().find(x=>x.id!==f?.id&&x.datos['m_'+k])]).find(x=>x[1]);if(otra)throw noVale(`«${MEDIOS[otra[0]]}» ya entra a la cuenta ${otra[1].titulo}. Déjelo en una sola.`);return d},ver:()=>['',[]]};
const cuentaDe=x=>x.cuenta_id||cuentasDinero().find(f=>f.datos['m_'+x.medio])?.id;
function movidoEn(f){
  const id=f.id,d=f.fecha,l=[...ingresos().filter(p=>enBogota(p.creado_en)>=d&&cuentaDe(p)===id).map(p=>({f:p.creado_en,v:p.valor,t:p.orden_id?ot(ordenes.find(o=>o.id===p.orden_id)||{numero:0}):p.nota,d:MEDIOS[p.medio]})),
    ...gastos.filter(g=>!g.anulado_en&&g.fecha>=d&&cuentaDe(g)===id).map(g=>({f:g.creado_en,v:-g.valor,t:nombreGasto(g),d:g.nota})),
    ...deTipo('trasladodinero').filter(x=>x.fecha>=d&&(x.datos.a===id||x.datos.de===id)).map(x=>({f:x.creado_en,v:x.datos.a===id?x.datos.valor:-x.datos.valor,t:x.datos.a===id?'Entró de '+nombreCuenta(x.datos.de):'Salió a '+nombreCuenta(x.datos.a),d:x.datos.soporte}))];
  return l.sort((a,b)=>a.f<b.f?1:-1);
}
const saldoCuenta=f=>f.datos.inicial+total(movidoEn(f),x=>x.v);
function pasarDinero(de='caja',a='',valor){
  const c={caja:'La caja (efectivo)',...Object.fromEntries(cuentasDinero().map(f=>[f.id,f.titulo]))};if(Object.keys(c).length<2){tostar('Primero agregue el banco o la caja menor.');return}
  formulario('Pasar dinero',[['de','Sale de','lista',{de:c,valor:de}],['a','Entra a','lista',{de:c,valor:a||Object.keys(c)[1]}],['valor','Cuánto','numero',{req:true,min:1,valor}],['fecha','Fecha','fecha',{req:true,valor:HOY()}],['soporte','N.º de la consignación o recibo','texto',{max:60}],['nota','Nota','texto',{max:200}]],async d=>{
    if(d.de===d.a)throw noVale('Escoja dos cuentas distintas.');if(d.fecha>HOY())throw noVale('La fecha no puede ser futura.');
    await guardarFicha(null,{tipo:'trasladodinero',titulo:`De ${nombreCuenta(d.de)} a ${nombreCuenta(d.a)}`.slice(0,120),fecha:d.fecha,datos:{de:d.de,a:d.a,valor:d.valor,soporte:d.soporte,nota:d.nota,sede:miSede()}});tostar('Listo. Quedó anotado.');
  },{nota:`Si sale de la caja, es la de ${SEDE[miSede()]}.`});
}
async function pdfTraslado(f){
  const {P,H,fin}=await documento('Comprobante de traslado de dinero',fechaDia(f.fecha),[['Sale de',mayus(nombreCuenta(f.datos.de))],['Entra a',mayus(nombreCuenta(f.datos.a))],['Valor',pesos(f.datos.valor)],['N.º de la consignación',f.datos.soporte],['Lo anotó',nombreDe(f.creado_por)]]);
  if(f.datos.nota){H.titulo('Nota');H.parrafo(f.datos.nota)}firmas(P,H,['Entrega','Recibe'],[suFirma(f.creado_por)]);return fin('Traslado-'+f.fecha);
}
function pintarCuentasDinero(){
  if(rol==='tecnico'||!tiene('gastos'))return;
  const l=cuentasDinero(),t=deTipo('trasladodinero').sort((a,b)=>a.creado_en<b.creado_en?1:-1);
  $('#nuevacuenta').hidden=!jefe();$('#notacuentas').textContent=jefe()?l.length?'El saldo sale de lo anotado aquí. Compárelo con el extracto del banco.':'Agregue sus bancos y la caja menor para ver cuánto hay en cada uno.':'El saldo solo lo ve la administración.';
  $('#lcuentasdinero').replaceChildren(...l.map(f=>{
    const menor=f.datos.clase==='menor',s=jefe()?saldoCuenta(f):null,falta=menor&&s!=null?f.datos.tope-s:0;
    return fichita(f.titulo,s==null?'':conSigno(s),[menor?`Caja menor de ${pesos(f.datos.tope)}`:RECIBE.filter(k=>f.datos['m_'+k]).map(k=>MEDIOS[k]).join(', ')||'Solo lo que se le asigne',falta>0&&`Se han gastado ${pesos(falta)}`],...jefe()?[boton('Ver movimientos',()=>{const m=movidoEn(f);detalle(f.titulo,[['Saldo',conSigno(s)],['Tenía al empezar',pesos(f.datos.inicial)],['Desde',fechaDia(f.fecha)]],[],el('div',{className:'lista'},...m.length?m.slice(0,100).map(x=>fichita(x.t,conSigno(x.v),[momento(x.f),x.d])):[vacio('Todavía no hay movimientos.')]))}),
      ...falta>0?[boton('Reembolsar',()=>pasarDinero('caja',f.id,falta),'fuerte')]:[],boton('Cambiar',()=>pedirFicha('cuentadinero',f)),boton('Quitar',()=>confirm(`¿Quitar «${f.titulo}»? No se borra: queda guardada como anulada.`)&&intentar(()=>guardarFicha(f,{estado:'anulada'}),'Quitada.'),'peligro')]:[]);
  }));
  $('#ltraslados').replaceChildren(...t.length?t.slice(0,30).map(f=>fichita(mayus(nombreCuenta(f.datos.de))+' → '+nombreCuenta(f.datos.a),pesos(f.datos.valor),[fechaDia(f.fecha)+' · '+nombreDe(f.creado_por),f.datos.soporte?'Soporte '+f.datos.soporte:'Sin número de soporte',f.datos.nota],boton('PDF',()=>crearArchivo(()=>pdfTraslado(f),$('#fallo'))),...jefe()?[boton('Anular',()=>confirm('¿Anular este traslado? No se borra: queda guardado como anulado.')&&intentar(()=>guardarFicha(f,{estado:'anulada'}),'Anulado.'),'peligro')]:[])):[vacio('Todavía no se ha pasado dinero.')]);
}
MODULOS.push([pintarCuentasDinero,[]]);
$('#pasardinero').addEventListener('click',()=>pasarDinero());$('#nuevacuenta').addEventListener('click',()=>pedirFicha('cuentadinero'));

// ---------- La firma de quien vende: es personal y solo sale en lo que esa persona hizo ----------
const miFirma=()=>deTipo('firmavendedor').find(f=>f.persona_id===miId);
// Sin fecha: la que tiene guardada es la del día en que dibujó la firma, no la del documento
const suFirma=quien=>{const f=quien===miId&&miFirma();return f?{datos:f.datos}:null};
function firmaPropia(P,H,quien,t){const f=suFirma(quien);if(f)firmas(P,H,[t],[f])}
// Si el trazo es muy largo se le quitan puntos: se ve igual y pesa menos
function trazoCorto(d){let t=d;while(t.length>6000){let i=0;t=t.replace(/L[^ML]*/g,x=>i++%2?x:'')}return t}
function pintarFirma(){
  const f=miFirma(),pide=()=>formulario('Su firma',[['nombre','Nombre como sale en los documentos','texto',{req:true,valor:f?.datos.nombre||nombreDe(miId)||miNombre}],['trazo','Firme con el dedo dentro del recuadro','firma']],d=>guardarFicha(f||null,{titulo:'Mi firma',datos:{nombre:d.nombre,trazo:trazoCorto(d.trazo)},...!f&&{tipo:'firmavendedor',persona_id:miId}}));
  $('#mifirma').replaceChildren(...f?[svg('svg',{class:'firma ve-firma',viewBox:'0 0 300 130',role:'img','aria-label':'Firma de '+f.datos.nombre},svg('path',{d:f.datos.trazo}))]:[],el('div',{className:'par'},boton(f?'Cambiar la firma':'Poner mi firma',pide),...f?[boton('No usarla más',()=>confirm('¿Dejar de usar su firma en los documentos?')&&intentar(()=>guardarFicha(f,{estado:'anulada'}),'Listo. Ya no sale.'))]:[]));
}
MODULOS.push([pintarFirma,[]]);

// ---------- Análisis ----------
Object.assign(ANALISIS,{
  sinsoporte:['Gastos sin soporte','Gastos que se marcaron sin factura ni recibo. Los gastos viejos no tienen ese dato y no salen aquí.',t=>{
    const g=gastosDe(t).filter(x=>x.soporte),l=g.filter(x=>x.soporte==='no').sort((a,b)=>b.valor-a.valor);
    return {cifras:[[l.length,'Sin soporte'],[corto(total(l)),'Suman'],[cienDe(total(l),total(g))+' %','De lo anotado']],lista:l.slice(0,60).map(x=>fichita(nombreGasto(x),pesos(x.valor),[`${fechaDia(x.fecha)} · ${nombreDe(x.creado_por)}`,x.nota])),nada:'Todo tiene soporte en este periodo.',tabla:[['Fecha','Gasto','Quién','Valor'],l.map(x=>[fechaDia(x.fecha),nombreGasto(x),nombreDe(x.creado_por),pesos(x.valor)])]};
  }],
  gastovehiculo:['Gastos por vehículo','Suma los gastos que se anotaron a cada vehículo.',t=>{
    const g=gastosDe(t).filter(x=>x.vehiculo_id),n=id=>fichas.find(f=>f.id===id)?.titulo||'Vehículo retirado',l=[...agrupar(g,x=>n(x.vehiculo_id),x=>x.valor)].sort(mayorA).map(([k,v])=>[k,v,pesos(v),[[...agrupar(g.filter(x=>n(x.vehiculo_id)===k),nombreGasto,x=>x.valor)].sort(mayorA).map(([c,q])=>`${c} ${pesos(q)}`).join(' · ')]]);
    return {cifras:[[l.length,l.length===1?'Vehículo':'Vehículos'],[corto(total(g)),'En total']],...enBarras(l,'Al anotar un gasto, escoja el vehículo.'),tabla:[['Vehículo','Gastos'],paresDe(l)]};
  }],
  devueltas:['Devoluciones de clientes','Lo que devolvieron y por qué.',t=>{
    const l=retornos().filter(m=>enTramo(diaDe(m),t));
    return {cifras:[[l.length,'Devoluciones'],[corto(total(l)),'Valor'],[corto(total(l.filter(m=>m.medio==='saldo'))),'Quedó como saldo']],lista:l.slice(0,60).map(m=>fichita(producto(m.producto_id)?.nombre||'Producto',pesos(m.valor),[m.nota,[m.cliente,MEDIOS[m.medio],momento(m.creado_en)].filter(Boolean).join(' · ')])),nada:'No hubo devoluciones en este periodo.',tabla:[['Fecha','Producto','Motivo','Valor'],l.map(m=>[fechaDia(diaDe(m)),producto(m.producto_id)?.nombre||'',m.nota,pesos(m.valor)])]};
  }]
});
TEMAS_ANALISIS.Dinero.push('sinsoporte','gastovehiculo');TEMAS_ANALISIS['Ventas y clientes'].push('devueltas');temasAnalisis();
