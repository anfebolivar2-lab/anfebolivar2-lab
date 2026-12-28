// Módulos del menú: panel del taller, registros, pedidos, ruta, clientes, descuentos, gastos, recorridos y cuentas de pago
let pedidos=[],descuentos=[],gastos=[],recorridos=[],cuentasPago=[];
const GASTO={combustible:'Combustible',peajes:'Peajes y parqueo',viaticos:'Viáticos',repuestos:'Repuestos y materiales',herramienta:'Herramienta',nomina:'Nómina',arriendo:'Arriendo',servicios:'Servicios',otro:'Otro'};
const BANCO={ahorros:'Cuenta de ahorros',corriente:'Cuenta corriente',nequi:'Nequi',daviplata:'Daviplata',llave:'Llave Bre-B',otro:'Otro',enlace:'Enlace de pago en línea'};
const PEDIDO={pendiente:'Pendiente',entregado:'Entregado',anulado:'Anulado'};
const pd=p=>'PED-'+String(p.numero).padStart(4,'0');
const jefe=()=>rol==='administrador',total=(l,f=x=>x.valor)=>l.reduce((a,x)=>a+f(x),0);
const opciones=(s,o,...antes)=>{const v=s.value;s.replaceChildren(...antes,...Object.entries(o).map(([k,t])=>el('option',{value:k,textContent:t})));if([...s.options].some(x=>x.value===v))s.value=v};
const gente=()=>Object.fromEntries(equipo.filter(e=>e.id&&e.activo).map(e=>[e.id,e.nombre||e.correo]));
// Mapa de Google dentro del panel: satélite, calles o el camino. El tráfico en vivo se abre en Google Maps
function mapaGoogle(lugar,desde){
  const gps=/^-?[\d.]+,-?[\d.]+$/.test(lugar),q=encodeURIComponent(lugar),base='https://www.google.com/maps?hl=es&output=embed&';
  const marco=el('iframe',{className:'google',title:'Mapa de Google',referrerPolicy:'no-referrer',allowFullscreen:true}),tipos=[['Satélite',`q=${q}&t=h&z=18`],['Mapa',`q=${q}&t=m&z=17`],...desde?[['Camino',`saddr=${encodeURIComponent(desde)}&daddr=${q}`]]:[]];
  const b=tipos.map(([t,u])=>boton(t,()=>{marco.src=base+u;b.forEach(x=>x.setAttribute('aria-pressed',x.textContent===t))}));
  b[0].click();
  return el('div',{className:'mapagoogle'},el('div',{className:'par'},...b,...gps?[ir('Ver tráfico',`https://www.google.com/maps/@?api=1&map_action=map&center=${q}&zoom=16&layer=traffic`)]:[]),marco);
}
const comoLlegar=l=>ir('Cómo llegar','https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(l));
const verMapa=(titulo,lugar,datos=[])=>detalle(titulo,datos,[comoLlegar(lugar)],mapaGoogle(lugar));
let reloj=0;
function tostar(t){$('#toast').textContent=t;clearTimeout(reloj);reloj=setTimeout(()=>{$('#toast').textContent=''},5000)}
async function intentar(hacer,texto,donde=null){
  const di=t=>donde?donde.textContent=t:tostar(t);
  if(donde)di('Guardando…');
  try{await hacer();pintar();di(texto);return true}catch(e){di(e.codigo==='23514'||e.codigo==='23502'?'Revise los datos.':mensaje(e));return false}
}
async function traerModulos(){
  const T1=(n,o,si=true)=>si?traer(`/rest/v1/${n}?select=*&order=${o}`):[],suyo=rol!=='tecnico';
  let a;[saldos,pedidos,descuentos,gastos,recorridos,cuentasPago,a,fichas,calificaciones,portales,cambios,pqr]=await Promise.all([T1('saldos','creado_en.desc,id',suyo),T1('pedidos','numero.desc',suyo),T1('descuentos','desde.desc,id',suyo),T1('gastos','fecha.desc,creado_en.desc,id'),T1('recorridos','inicio.desc,id'),T1('cuentas_pago','banco,id',suyo),traer('/rest/v1/actas?select=*&tipo=not.in.(recibe,entrega,desarme,acuerdo)&order=creado_en.desc,id'),T1('fichas','creado_en.desc,id'),T1('calificaciones','creado_en.desc,id',suyo),T1('portales','id',suyo),jefe()?api('GET','/rest/v1/cambios?select=*&order=id.desc&limit=500'):[],T1('pqr','numero.desc',suyo)]);
  // Las firmas pesan más: se piden solo al abrir cada orden o visita
  actas=[...a,...actas.filter(x=>['recibe','entrega','desarme','acuerdo'].includes(x.tipo))];
}
function limpiarModulos(){saldos=[];bodegas=[];enBodega=[];traslados=[];pedidos=[];descuentos=[];gastos=[];recorridos=[];cuentasPago=[];actas=[];fichas=[];calificaciones=[];portales=[];cambios=[];pqr=[];antesDespues=null;factor=null;$('#formulario').close();pararGps();$('#detalle').close();document.querySelectorAll('.propio').forEach(f=>f.reset());donde=null}

// ---------- PDF y Excel de cualquier lista ----------
const SACA={
  registros:()=>({titulo:'Registros',cols:[['Fecha',95],['Tipo',80],['Detalle',245],['Quién',95]],filas:losRegistros().map(r=>[momento(r.en),r.tipo,r.texto,r.quien])}),
  pedidos:()=>({titulo:'Pedidos',cols:[['Pedido',60],['Fecha',62],['Cliente',140],['Teléfono',83],['Estado',75],['Total',95,'$']],filas:losPedidos().map(p=>[pd(p),fechaDia(p.fecha),p.cliente,p.telefono,PEDIDO[p.estado],p.total])}),
  clientes:()=>({titulo:'Clientes',cols:[['Cliente',170],['Teléfono',90],['Equipos',55,'n'],['Visitas',55,'n'],['Pedidos',55,'n'],['Debe',90,'$']],filas:clientesVistos().map(c=>[c.nombre,c.telefono,c.ordenes.length,c.visitas.length,c.pedidos.length,c.debe])}),
  productos:()=>({titulo:'Productos y precios',cols:[['Producto',185],['Clase',60],['Código',75],['Costo',65,'$'],['Precio',65,'$'],['Con descuento',65,'$']],filas:losProductos().map(p=>[p.nombre+(p.marca?' · '+p.marca:''),CLASES[p.tipo],p.codigo,preciosDe(p.id).costo??'',preciosDe(p.id).precio??'',precioHoy(p)??''])}),
  gastos:()=>({titulo:'Gastos',cols:[['Fecha',62],['Tipo',105],['Quién',100],['Medio',75],['Nota',93],['Valor',80,'$']],filas:losGastos().map(g=>[fechaDia(g.fecha),nombreGasto(g),nombreDe(g.creado_por)||$('#yo').textContent,MEDIOS[g.medio],g.nota,g.valor])})
};
async function sacarPdf({titulo,cols,filas}){
  const {H,fin}=await documento(titulo,fechaDia(HOY()),[['Registros',String(filas.length)]]),ver=(v,t)=>v===''||v==null?'':t==='$'?pesos(v):t==='n'?numero(v):v,ult=cols.length-1;
  const plata=cols.map((c,i)=>c[2]==='$'&&cols[ult][2]==='$'&&i===ult);
  if(filas.length)H.tabla(cols.map(([t,w,k])=>({t,w,...(k&&{a:'d'})})),[...filas.map(f=>f.map((v,i)=>ver(v,cols[i][2]))),...plata[ult]&&titulo!=='Productos y precios'?[{total:cols.map((c,i)=>i===ult?pesos(filas.reduce((a,f)=>a+Number(f[i]||0),0)):i?'':'Total')}]:[]]);else H.parrafo('No hay datos para mostrar.');
  return fin(`TODOHIDRAULICOS-${plano(titulo).replace(/[^a-z0-9]+/g,'-')}-${HOY()}`);
}
// Un Excel sencillo: título, encabezados y filas, con pesos y filtros
function sacarExcel({titulo,cols,filas}){
  const x=t=>String(t??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const letra=i=>String.fromCharCode(65+i),z=letra(cols.length-1),texto=(r,v,s)=>`<c r="${r}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  const cuerpo=filas.map((f,n)=>`<row r="${n+4}">${f.map((v,i)=>typeof v==='number'?`<c r="${letra(i)}${n+4}" s="${cols[i][2]==='$'?4:3}"><v>${v}</v></c>`:v==null||v===''?`<c r="${letra(i)}${n+4}" s="3"/>`:texto(letra(i)+(n+4),v,3)).join('')}</row>`).join('');
  const hoja=`${CAB}<worksheet xmlns="${NS}spreadsheetml/2006/main"><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${Math.round(c[1]/5)+4}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1" ht="28" customHeight="1">${texto('A1',`TODOHIDRAULICOS · ${titulo} · ${fechaDia(HOY())}`,1)}</row><row r="3">${cols.map((c,i)=>texto(letra(i)+3,c[0],2)).join('')}</row>${cuerpo}</sheetData><autoFilter ref="A3:${z}${filas.length+3}"/></worksheet>`;
  const borde='<border><left/><right/><top/><bottom style="thin"><color rgb="FFDDD6C2"/></bottom></border>',fmt=(n,f,r,b)=>`<xf numFmtId="${n}" fontId="${f}" fillId="${r}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="${b}"/></xf>`;
  const estilos=`${CAB}<styleSheet xmlns="${NS}spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;\\ #,##0"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="15"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF101B30"/></patternFill></fill></fills><borders count="2"><border/>${borde}</borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf xfId="0"/>${fmt(0,1,0,0)}${fmt(0,2,2,0)}${fmt(0,0,0,1)}${fmt(164,0,0,1)}</cellXfs></styleSheet>`;
  const rel=(...l)=>`${CAB}<Relationships xmlns="${NS}package/2006/relationships">${l.map(([t,r],i)=>`<Relationship Id="rId${i+1}" Type="${REL}/${t}" Target="${r}"/>`).join('')}</Relationships>`,tipo='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  return new File(comprimir([['[Content_Types].xml',`${CAB}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipo}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}styles+xml"/></Types>`],['_rels/.rels',rel(['officeDocument','xl/workbook.xml'])],['xl/workbook.xml',`${CAB}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="Datos" sheetId="1" r:id="rId1"/></sheets></workbook>`],['xl/_rels/workbook.xml.rels',rel(['worksheet','worksheets/sheet1.xml'],['styles','styles.xml'])],['xl/styles.xml',estilos],['xl/worksheets/sheet1.xml',hoja]]),`TODOHIDRAULICOS-${plano(titulo).replace(/[^a-z0-9]+/g,'-')}-${HOY()}.xlsx`,{type:tipo+'sheet'});
}
document.querySelectorAll('[data-saca]').forEach(b=>b.addEventListener('click',()=>crearArchivo(async()=>(b.dataset.como==='pdf'?sacarPdf:sacarExcel)(SACA[b.dataset.saca]()),$('#fallo'))));
document.querySelectorAll('.imprime').forEach(b=>b.addEventListener('click',()=>print()));

// Ventana con el detalle de un cliente, un recorrido o una ayuda
const X=$('#detalle');
function detalle(titulo,datos,botones,...cuerpo){
  atendiendo=null;$('#dtitulo').textContent=titulo;X.querySelector('dl').replaceChildren(...datos.filter(d=>d[1]).map(([t,d])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:d}))));
  X.querySelector('.par').replaceChildren(...botones);$('#dcuerpo').replaceChildren(...cuerpo);if(!X.open)X.showModal();
}

// ---------- Panel: los equipos por etapa ----------
function pintarKanban(){
  opciones($('#quienpanel'),gente(),el('option',{value:'',textContent:'Todos'}),el('option',{value:'nadie',textContent:'Sin asignar'}));
  const q=$('#quienpanel').value,l=porDias('panelhoy',ordenes,o=>o.creada_en).filter(o=>!q||(q==='nadie'?!o.tecnico_id:o.tecnico_id===q));
  $('#kanban').replaceChildren(...PASOS.slice(0,4).map(p=>{const x=l.filter(o=>o.estado===p);return el('div',{'data-paso':p},el('h2',{},TALLER[p],el('span',{textContent:x.length})),el('div',{className:'lista'},...x.length?x.slice(0,30).map(o=>{const t=tarjetaOrden(o);t.draggable=true;t.dataset.orden=o.id;return t}):[vacio('Sin equipos.')]))}));
}

// ---------- Registros: todo lo que ha pasado ----------
function losRegistros(){
  const r=[],pon=(en,tipo,texto,id,abrir)=>en&&r.push({en,tipo,texto,quien:nombreDe(id),abrir}),de=new Map(ordenes.map(o=>[o.id,o]));
  for(const o of ordenes){const a=()=>fichaOrden(o.id);pon(o.creada_en,'Equipo',`${ot(o)} recibido: ${o.equipo} de ${o.nombre}`,o.creada_por,a);pon(o.entregada_en,'Equipo',`${ot(o)} entregado a ${o.nombre}`,null,a)}
  for(const v of visitas)pon(v.creada_en,'Visita',`${v.nombre} pidió visita para el ${fechaDia(v.fecha)}`,v.creada_por,()=>ficha(v.id));
  for(const p of pagos){const o=de.get(p.orden_id);pon(p.creado_en,'Pago',`${pesos(p.valor)} de ${o?.nombre||''} (${o?ot(o):''})${p.anulado_en?', anulado':''}`,p.creado_por,o&&(()=>fichaOrden(o.id)))}
  for(const c of cotizas){const o=de.get(c.orden_id);pon(c.creada_en,'Cotización',`${cz(c)} por ${pesos(c.total)} para ${o?.nombre||''}`,c.creada_por,o&&(()=>fichaOrden(o.id)))}
  for(const p of pedidos)pon(p.creado_en,'Pedido',`${pd(p)} de ${p.cliente} por ${pesos(p.total)}, ${PEDIDO[p.estado].toLowerCase()}`,p.creado_por);
  for(const m of movimientos){const p=producto(m.producto_id);if(p)pon(m.creado_en,'Inventario',`${MUEVE[m.tipo]}: ${p.nombre}, ${cuanto(m.cantidad,p)}${m.anulado_en?' (anulada)':''}`,m.creado_por,()=>fichaProducto(p.id))}
  for(const g of gastos)pon(g.creado_en,'Gasto',`${nombreGasto(g)}: ${pesos(g.valor)}${g.anulado_en?', anulado':''}`,g.creado_por);
  const t=$('#tiporegistro').value,f=$('#fecharegistro').value,q=plano($('#buscarregistro').value.trim());
  return r.filter(x=>(!t||x.tipo===t)&&(!f||enBogota(x.en)===f)&&(!q||plano(x.texto+' '+x.quien).includes(q))).sort((a,b)=>a.en<b.en?1:-1);
}
function pintarRegistros(){
  if(!jefe())return;
  const l=losRegistros();
  $('#registrosl').replaceChildren(...l.length?l.slice(0,60).map(r=>fichita(r.texto,r.tipo,[momento(r.en),r.quien].filter(Boolean).join(' · '),...r.abrir?[boton('Abrir',r.abrir)]:[])):[vacio('No hay registros con esos datos.')]);
  $('#masregistros').textContent=l.length>60?`Se muestran los 60 más recientes de ${l.length}. El PDF y el Excel los llevan todos.`:'';
}

// ---------- Descuentos ----------
const vigente=d=>d.activo&&d.desde<=HOY()&&(!d.hasta||d.hasta>=HOY());
const descuentoDe=p=>descuentos.filter(d=>vigente(d)&&(!d.clase||d.clase===p.tipo)).sort((a,b)=>b.porcentaje-a.porcentaje)[0];
function precioHoy(p,cliente){const v=preciosDe(p.id).precio,d=Math.max(descuentoDe(p)?.porcentaje||0,tarifaDe(cliente));return v==null?null:Math.max(1,Math.round(v*(1-d/100)))}
const FD=$('#fdescuento');
opciones(FD.clase,CLASES,el('option',{value:'',textContent:'Todos los productos'}));
function pintarDescuentos(){
  const l=porDias('descuentos',descuentos,d=>[d.desde,d.hasta]);
  $('#ldescuentos').replaceChildren(...l.length?l.map(d=>fichita(d.nombre,numero(d.porcentaje)+' %',[d.clase?CLASES[d.clase]:'Todos los productos',`Desde el ${fechaDia(d.desde)}${d.hasta?' hasta el '+fechaDia(d.hasta):''}`,vigente(d)?'Vigente':d.activo?'Fuera de fecha':'Apagado'],boton(d.activo?'Apagar':'Encender',()=>intentar(async()=>{const [n]=await api('PATCH','/rest/v1/descuentos?id=eq.'+d.id,{activo:!d.activo});descuentos=descuentos.map(x=>x.id===d.id?n:x)},'Descuento actualizado.')))):[nadaPorDias('descuentos','Todavía no hay descuentos.')]);
}
FD.addEventListener('submit',e=>{e.preventDefault();crear(FD,'/rest/v1/descuentos',{nombre:FD.nombre.value.trim(),porcentaje:+FD.porcentaje.value,clase:FD.clase.value||null,desde:FD.desde.value,hasta:FD.hasta.value||null},n=>{descuentos.unshift(n);pintar();tostar('Descuento creado.')})});

// ---------- Productos: precios y ganancia ----------
function losProductos(){const q=plano($('#buscarproducto').value.trim());return porDiasProductos('precios',productos).filter(p=>p.activo&&q.split(/\s+/).every(w=>plano([p.nombre,p.marca,p.codigo,CLASES[p.tipo]].join(' ')).includes(w)))}
function pintarProductos(){
  if(rol==='tecnico')return;
  const l=losProductos();
  $('#lprecios').replaceChildren(...l.length?l.slice(0,100).map(p=>{
    const {costo,precio}=preciosDe(p.id),d=descuentoDe(p),h=precioHoy(p);
    return fichita(p.nombre,h==null?'Sin precio':pesos(h),[[CLASES[p.tipo],p.marca,p.codigo].filter(Boolean).join(' · '),d&&precio!=null&&`Antes ${pesos(precio)}. ${d.nombre}: ${numero(d.porcentaje)} % menos`,costo!=null&&h!=null&&`Costo ${pesos(costo)}. ${h>=costo?'Gana':'Pierde'} ${pesos(Math.abs(h-costo))} por ${UNIDADES[p.unidad][0]}`],boton('Cambiar',()=>{fichaProducto(p.id);$('#ddatos').open=true}),boton('Quitar',()=>quitarProducto(p)));
  }):[nadaPorDias('precios',productos.length?'No hay productos con esos datos.':'Todavía no hay productos.')]);
}
$('#productonuevo2').addEventListener('click',()=>fichaProducto());

// ---------- Clientes ----------
function losClientes(){
  const m=new Map(),de=(x,nombre)=>{const k=quien(x);if(!m.has(k))m.set(k,{clave:k,nombre,telefono:x.telefono,visitas:[],ordenes:[],pedidos:[],debe:0,ultimo:''});return m.get(k)},toca=(c,t,n)=>{if(t>c.ultimo){c.ultimo=t;c.nombre=n}};
  for(const o of ordenes){const c=de(o,o.nombre);c.ordenes.push(o);toca(c,o.creada_en,o.nombre)}
  for(const v of visitas){const c=de(v,v.nombre);c.visitas.push(v);toca(c,v.creada_en,v.nombre)}
  for(const p of pedidos){const c=de(p,p.cliente);c.pedidos.push(p);toca(c,p.creado_en,p.cliente)}
  for(const x of deudas()){const c=m.get(quien(x.o));if(c)c.debe+=x.saldo}
  const q=plano($('#buscarcliente').value.trim()),n=q.replace(/\D/g,'');
  return [...m.values()].filter(c=>!q||plano(c.nombre).includes(q)||n.length>3&&c.clave.includes(n)).sort((a,b)=>a.ultimo<b.ultimo?1:-1);
}
function verCliente(c){
  const abre=(t,d,l,f)=>fichita(t,d,l,boton('Abrir',()=>{X.close();f()}));
  detalle(c.nombre,[['Teléfono',c.telefono],['Correo',[...c.ordenes,...c.visitas].find(x=>x.correo)?.correo],['Debe',c.debe?pesos(c.debe):''],['Saldo a favor',saldoDe(c.telefono)?pesos(saldoDe(c.telefono)):'']],[ir('Llamar','tel:+'+celular(c.telefono)),ir('Escribir por WhatsApp','https://wa.me/'+celular(c.telefono)),boton('Hacer pedido',()=>{X.close();nuevoPedido(c)}),boton('Cuenta en línea',()=>portalDe(c.nombre,c.telefono)),...debePor(c.telefono).length?[boton('Recibir un pago',()=>pagarVarias(c.telefono))]:[],boton('Unir con otro',()=>unirCliente(c))],
    el('div',{className:'lista'},...c.ordenes.map(o=>abre(`${ot(o)} · ${o.equipo}`,TALLER[o.estado],momento(o.creada_en),()=>fichaOrden(o.id))),...c.visitas.map(v=>abre('Visita · '+v.equipo,NOMBRES[v.estado],`${fechaDia(v.fecha)} · ${HORAS[v.hora]}`,()=>ficha(v.id))),...c.pedidos.map(p=>fichita(pd(p),pesos(p.total),`${PEDIDO[p.estado]} · ${fechaDia(p.fecha)}`))));
}
const clientesVistos=()=>porDias('clientes',losClientes(),c=>[...c.ordenes.map(o=>o.creada_en),...c.visitas.map(v=>v.fecha),...c.pedidos.map(p=>p.creado_en)]);
function pintarClientes(){
  if(rol==='tecnico')return;
  const l=clientesVistos(),n=(x,u,v)=>x.length&&`${x.length} ${x.length===1?u:v}`;
  $('#lclientes').replaceChildren(...l.length?l.slice(0,60).map(c=>fichita(c.nombre,c.debe?'Debe '+pesos(c.debe):'',[c.telefono,[n(c.ordenes,'equipo','equipos'),n(c.visitas,'visita','visitas'),n(c.pedidos,'pedido','pedidos')].filter(Boolean).join(' · ')],boton('Ver historial',()=>verCliente(c)),ir('WhatsApp','https://wa.me/'+celular(c.telefono)))):[nadaPorDias('clientes','No hay clientes con esos datos.')]);
  $('#masclientes').textContent=l.length>60?`Se muestran 60 de ${l.length}. Use el buscador para ver los demás.`:'';
}

// ---------- Pedidos ----------
const PZ=$('#pedido'),FP=PZ.querySelector('form'),avisoP=FP.querySelector('.error');
function losPedidos(){const e=$('#estadopedido').value,q=plano($('#buscarpedido').value.trim());return porDias('pedidos',pedidos,p=>[p.fecha,p.creado_en]).filter(p=>(!e||p.estado===e)&&(!q||plano([pd(p),p.cliente,p.telefono,p.direccion].join(' ')).includes(q)))}
const itemsDe=p=>p.items.map(i=>[producto(i.p),i.c,i.v]).filter(x=>x[0]);
function cambiarPedido(p,datos,texto){return intentar(async()=>{const [n]=await api('PATCH','/rest/v1/pedidos?id=eq.'+p.id,datos);pedidos=pedidos.map(x=>x.id===p.id?n:x);if(datos.estado)await traerInventario()},texto)}
function fichaPedido(p){
  const medio=el('select',{'aria-label':'Medio de pago de '+pd(p)});opciones(medio,MEDIOS);
  const f=fichita(`${pd(p)} · ${p.cliente}`,pesos(p.total),[`${PEDIDO[p.estado]}${p.estado==='entregado'?' el '+momento(p.entregado_en)+' · '+MEDIOS[p.medio]:' · Entregar el '+fechaDia(p.fecha)}`,itemsDe(p).map(([x,c])=>`${cuanto(c,x)} de ${x.nombre}`).join(', '),p.direccion,nombreDe(p.responsable_id)&&'Lleva: '+nombreDe(p.responsable_id),p.nota],
    ...p.estado==='pendiente'?[medio,boton('Entregar y cobrar',()=>cambiarPedido(p,{estado:'entregado',medio:medio.value},'Pedido entregado. Se descontó del inventario.'),'fuerte')]:[],
    boton('PDF',()=>crearArchivo(()=>pdfPedido(p),$('#fallo'))),ir('WhatsApp',`https://wa.me/${celular(p.telefono)}?text=`+encodeURIComponent(`Hola, ${p.cliente}. Le escribimos de TODOHIDRAULICOS por su pedido ${pd(p)} de ${pesos(p.total)}.`)),
    ...p.estado==='pendiente'||p.estado==='entregado'&&jefe()?[boton('Anular',()=>confirm(p.estado==='entregado'?'¿Anular este pedido? Los productos vuelven al inventario y la venta queda anulada.':'¿Anular este pedido? Queda guardado como anulado.')&&cambiarPedido(p,{estado:'anulado'},'Pedido anulado.'),'peligro')]:[]);
  if(p.estado==='anulado')f.classList.add('anulado');
  return f;
}
function pintarPedidos(){
  if(rol==='tecnico')return;
  const mes=HOY().slice(0,7),pe=pedidos.filter(p=>p.estado==='pendiente'),en=pedidos.filter(p=>p.estado==='entregado'&&enBogota(p.entregado_en).slice(0,7)===mes),l=losPedidos();
  cifras('#cifraspedidos',[[pe.length,'Pendientes'],[pe.filter(p=>p.fecha<=HOY()).length,'Para hoy o atrasados'],[en.length,'Entregados este mes'],[corto(total(en,p=>p.total)),'Vendido en pedidos']]);
  // No se repinta mientras alguien está eligiendo el medio de pago
  if(!document.activeElement.matches('#lpedidos select'))$('#lpedidos').replaceChildren(...l.length?l.slice(0,60).map(fichaPedido):[nadaPorDias('pedidos','No hay pedidos para mostrar.')]);
  $('#recientesp').replaceChildren(...pedidos.length?pedidos.slice(0,5).map(p=>fichita(`${pd(p)} · ${p.cliente}`,pesos(p.total),`${PEDIDO[p.estado]} · Entrega: ${fechaDia(p.fecha)}`)):[vacio('Todavía no hay pedidos.')]);
  $('#lnombres').replaceChildren(...[...new Set([...ordenes,...visitas].map(x=>x.nombre).concat(pedidos.map(p=>p.cliente)))].map(n=>el('option',{value:n})));
}
const cifras=(id,l)=>$(id).replaceChildren(...l.map(([n,t])=>el('div',{},el('b',{textContent:n}),t)));
function filaP(caja=$('#itemsp'),sumar=totalP){
  const r=el('div',{className:'renglon'},el('label',{},'Producto',el('input',{className:'d',required:true,autocomplete:'off',list:'lproductos',placeholder:'Escriba y elija'})),el('label',{},'Cant.',el('input',{className:'c',type:'number',min:'0.01',max:'99999',step:'0.01',value:'1',required:true})),el('label',{},'Valor c/u',el('input',{className:'v',type:'number',inputMode:'numeric',min:'1',max:'999999999',step:'1',required:true})),boton('×',()=>quitarRenglon(r,sumar)));
  r.lastChild.setAttribute('aria-label','Quitar producto');caja.append(r);return r;
}
const elegido=t=>productos.find(x=>x.activo&&rotulo(x)===t.trim());
const itemsP=(caja=$('#itemsp'))=>[...caja.children].map(r=>({p:elegido(r.querySelector('.d').value)?.id,c:+r.querySelector('.c').value,v:+r.querySelector('.v').value}));
const totalP=()=>{$('#totalp').textContent='Total: '+pesos(total(itemsP(),i=>Math.round(i.c*i.v)))};
function nuevoPedido(c){
  FP.reset();avisoP.textContent='';$('#itemsp').replaceChildren();filaP();FP.fecha.value=HOY();FP.fecha.min=HOY();opciones(FP.responsable,gente(),el('option',{value:'',textContent:'Sin asignar'}));
  if(c){FP.cliente.value=c.nombre;FP.telefono.value=c.telefono}
  totalP();PZ.showModal();
}
$('#nuevopedido').addEventListener('click',()=>nuevoPedido());$('#nuevopedido2').addEventListener('click',()=>nuevoPedido());$('#otroitem').addEventListener('click',()=>{if($('#itemsp').children.length<30)filaP().querySelector('input').focus()});
FP.cliente.addEventListener('change',()=>{const c=!FP.telefono.value&&[...ordenes,...visitas].find(x=>x.nombre===FP.cliente.value.trim());if(c){FP.telefono.value=c.telefono;if(c.lugar&&!FP.direccion.value)FP.direccion.value=c.lugar}});
for(const [s,sumar,quien] of [['#itemsp',()=>totalP(),()=>FP.cliente.value],['#itemsv',()=>totalV(),()=>FVR.cliente.value]])$(s).addEventListener('change',e=>{const p=e.target.matches('.d')&&elegido(e.target.value),v=p&&precioHoy(p,quien());if(v!=null&&v!==false)e.target.closest('.renglon').querySelector('.v').value=v;sumar()});
$('#itemsp').addEventListener('input',totalP);
FP.addEventListener('submit',async e=>{
  e.preventDefault();
  const items=itemsP(),b=FP.querySelector('.fuerte'),fe=FP.fecha.value;
  if(items.some(i=>!i.p)){avisoP.textContent='Elija cada producto de la lista.';return}
  if(b.disabled)return;b.disabled=true;
  const dato=k=>FP[k].value.trim()||null;
  if(await intentar(async()=>{const n=await api('POST','/rest/v1/pedidos',enEntregas({cliente:dato('cliente'),telefono:dato('telefono'),direccion:dato('direccion'),fecha:fe,responsable_id:dato('responsable'),nota:dato('nota'),items},+FP.entregas.value||1,+FP.cadacuanto.value||7));pedidos.unshift(...n.sort((x,y)=>y.numero-x.numero))},'',avisoP)){PZ.close();tostar('Pedido guardado.')}
  b.disabled=false;
});
async function pdfPedido(p){
  const {P,H,fin}=await documento('Pedido',pd(p),[['Cliente',p.cliente],['Teléfono',p.telefono],['Dirección',p.direccion],['Fecha de entrega',fechaDia(p.fecha)],['Estado',PEDIDO[p.estado]],['Medio de pago',p.medio&&MEDIOS[p.medio]]]);
  H.titulo('Productos');H.tabla([{t:'Producto',w:265},{t:'Cantidad',w:80,a:'d'},{t:'Valor unitario',w:85,a:'d'},{t:'Total',w:85,a:'d',n:true}],[...itemsDe(p).map(([x,c,v])=>[rotulo(x),cuanto(c,x),pesos(v),pesos(Math.round(c*v))]),{total:['Total','','',pesos(p.total)]}]);
  if(p.nota){H.titulo('Nota');H.parrafo(p.nota)}
  if(p.estado==='pendiente')pdfCuentas(H);
  H.parrafo('Este documento no es una factura.',{t:8.5,c:GRIS});
  firmaPropia(P,H,p.creado_por,'Vendedor');
  return fin(`${pd(p)}-TODOHIDRAULICOS`);
}

// ---------- Mi ruta ----------
function pintarRuta(){
  const s=$('#quienruta'),f=$('#fecharuta').value||HOY();
  if(rol!=='tecnico')opciones(s,gente(),el('option',{value:'',textContent:'Todos'}));
  const q=rol==='tecnico'?'':s.value;
  const v=visitas.filter(x=>x.fecha===f&&(x.estado==='confirmada'||x.estado==='terminada')&&(!q||x.responsable_id===q)).sort(orden),p=pedidos.filter(x=>x.estado==='pendiente'&&x.direccion&&x.fecha===f&&(!q||x.responsable_id===q));
  const lugar=x=>x.latitud!=null?`${x.latitud},${x.longitud}`:(x.lugar||x.direccion)+', Huila, Colombia',paradas=[...v.filter(x=>x.estado==='confirmada'),...p].map(lugar).slice(0,10);
  $('#abrirruta').replaceChildren(...paradas.length>1?[ir(`Abrir la ruta completa (${paradas.length} paradas)`,`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(paradas.at(-1))}&waypoints=${encodeURIComponent(paradas.slice(0,-1).join('|'))}`)]:[]);
  $('#lruta').replaceChildren(...v.length+p.length?[...v.map(x=>fichita(`${HORAS[x.hora]} · ${x.nombre}`,NOMBRES[x.estado],[x.equipo,x.lugar||'Ubicación GPS','Falla: '+x.falla,nombreDe(x.responsable_id)?'Va: '+nombreDe(x.responsable_id):rol!=='tecnico'&&'Sin asignar'],boton('Ver mapa',()=>verMapa(x.nombre||x.cliente,lugar(x),[['Lugar',x.lugar||x.direccion]])),comoLlegar(lugar(x)),ir('Llamar','tel:+'+celular(x.telefono)),boton('Atender',()=>atender(x),'fuerte'),...rol==='tecnico'?[]:[boton('Abrir',()=>ficha(x.id))])),...p.map(x=>fichita(`Entrega · ${x.cliente}`,pd(x),[itemsDe(x).map(([y,c])=>`${cuanto(c,y)} de ${y.nombre}`).join(', '),x.direccion,nombreDe(x.responsable_id)?'Va: '+nombreDe(x.responsable_id):'Sin asignar'],boton('Ver mapa',()=>verMapa(x.nombre||x.cliente,lugar(x),[['Lugar',x.lugar||x.direccion]])),comoLlegar(lugar(x)),ir('Llamar','tel:+'+celular(x.telefono))))]:[vacio(rol==='tecnico'?'No tiene visitas asignadas para este día.':'No hay visitas confirmadas ni entregas para este día.')]);
}
$('#fresponsable').addEventListener('change',e=>poner({responsable_id:e.target.value||null},'Responsable guardado.'));

// ---------- Gastos ----------
const FG2=$('#fgasto');let donde=null;
opciones(FG2.categoria,GASTO);opciones(FG2.medio,MEDIOS);
const leerGps=()=>new Promise((si,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>si({latitud:p.coords.latitude,longitud:p.coords.longitude,precision_m:Math.round(p.coords.accuracy)}),no,{enableHighAccuracy:true,timeout:15000,maximumAge:30000}):no());
const SINGPS='No se pudo leer la ubicación. Active el GPS y permita la ubicación en el navegador.';
function losGastos(){const [i,z]=tramo($('#periodogasto').value,$('#fechagasto').value||HOY());return gastos.filter(g=>!g.anulado_en&&g.fecha>=i&&g.fecha<=z&&(!$('#quiengasto').value||g.creado_por===$('#quiengasto').value))}
function barras(l,nombre){
  const m=new Map();for(const g of l){const k=nombre(g);m.set(k,(m.get(k)||0)+g.valor)}
  const o=[...m].sort((a,b)=>b[1]-a[1]);
  return o.length?o.map(([k,v])=>{const f=fichita(k,pesos(v),[]);f.append(svg('svg',{class:'barra',viewBox:'0 0 100 8',width:'100%',preserveAspectRatio:'none','aria-hidden':'true'},svg('rect',{width:Math.max(1,v/o[0][1]*100),height:8})));return f}):[vacio('Sin gastos en este periodo.')];
}
function pintarGastos(){
  const h=HOY(),vivos=gastos.filter(g=>!g.anulado_en),en=p=>{const [i,z]=tramo(p,h);return corto(total(vivos.filter(g=>g.fecha>=i&&g.fecha<=z)))};
  cifras('#cifrasgasto',[[en('dia'),'Hoy'],[en('semana'),'Esta semana'],[en('mes'),'Este mes'],[en('año'),'Este año']]);
  if(jefe())opciones($('#quiengasto'),gente(),el('option',{value:'',textContent:'Todos'}));
  const l=losGastos(),yo=g=>nombreDe(g.creado_por)||$('#yo').textContent||'Yo';
  $('#gastopersona').replaceChildren(...barras(l,yo));$('#gastotipo').replaceChildren(...barras(l,nombreGasto));
  if(jefe()){const [i,z]=tramo($('#periodogasto').value,$('#fechagasto').value||h),r=total(ingresos().filter(x=>enBogota(x.creado_en)>=i&&enBogota(x.creado_en)<=z)),g=total(l);$('#balance').textContent=$('#quiengasto').value?'':`En este periodo entraron ${pesos(r)} y se gastaron ${pesos(g)}. ${r>=g?'Quedan':'Faltan'} ${pesos(Math.abs(r-g))}.`}
  $('#lgastos').replaceChildren(...l.length?l.slice(0,60).map(g=>{const o=g.orden_id&&ordenes.find(x=>x.id===g.orden_id);return fichita(nombreGasto(g),pesos(g.valor),[`${fechaDia(g.fecha)} · ${yo(g)} · ${MEDIOS[g.medio]}`,o&&`${ot(o)} · ${o.nombre}`,masDelGasto(g),g.nota],...g.latitud!=null?[boton('Ver dónde fue',()=>verMapa(nombreGasto(g),`${g.latitud},${g.longitud}`,[['Fecha',fechaDia(g.fecha)],['Precisión',`${g.precision_m} m`]]))]:[],...jefe()?[boton('Anular',()=>confirm('¿Anular este gasto? Queda guardado como anulado.')&&intentar(async()=>{const [n]=await api('PATCH','/rest/v1/gastos?id=eq.'+g.id,{anulado_en:new Date().toISOString()});gastos=gastos.map(x=>x.id===g.id?n:x)},'Gasto anulado.'),'peligro')]:[])}):[vacio('Sin gastos en este periodo.')]);
  opciones(FG2.orden,Object.fromEntries(ordenes.filter(enTaller).map(o=>[o.id,`${ot(o)} · ${o.nombre}`])),el('option',{value:'',textContent:'Ninguno'}));
  trasGastos();
}
$('#gpsgasto').addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='Buscando ubicación…';try{donde=await leerGps();b.textContent=`Ubicación agregada (±${donde.precision_m} m) ✓`}catch{donde=null;b.textContent='Agregar ubicación GPS';FG2.querySelector('.error').textContent=SINGPS}b.disabled=false});
FG2.addEventListener('submit',e=>{e.preventDefault();if(!sinRepetir(FG2.referencia.value))return;crear(FG2,'/rest/v1/gastos',{fecha:FG2.fecha.value,...delGasto(FG2),valor:+FG2.valor.value,medio:FG2.medio.value,nota:FG2.nota.value.trim()||null,orden_id:FG2.orden.value||null,...donde},n=>{gastos.unshift(n);donde=null;$('#gpsgasto').textContent='Agregar ubicación GPS';FG2.fecha.value=HOY();pintar();tostar('Gasto guardado.')})});

// ---------- GPS y recorridos: solo mientras el empleado lo tenga activo ----------
let vigia=null,ultimo=0,pantalla=null;
function pararGps(){if(vigia!=null)navigator.geolocation.clearWatch(vigia);vigia=null;ultimo=0;pantalla?.release?.().catch(()=>{});pantalla=null}
const abierto=()=>recorridos.find(r=>r.persona_id===miId&&!r.fin);
function seguirGps(id){
  if(!navigator.geolocation){tostar(SINGPS);return}
  pararGps();
  vigia=navigator.geolocation.watchPosition(async p=>{
    if(Date.now()-ultimo<30000)return;
    ultimo=Date.now();
    try{await api('POST','/rest/v1/ubicaciones',{recorrido_id:id,latitud:p.coords.latitude,longitud:p.coords.longitude,precision_m:Math.round(p.coords.accuracy)});$('#estadogps').textContent=`Última ubicación enviada: ${momento(new Date())}.`}
    catch(e){ultimo=0;$('#estadogps').textContent=e.estado===403?'Este recorrido ya terminó.':'Sin conexión: se intentará de nuevo.';if(e.estado===403)pararGps()}
  },()=>{pararGps();pintarRecorridos();$('#estadogps').textContent=SINGPS},{enableHighAccuracy:true,maximumAge:10000,timeout:30000});
  navigator.wakeLock?.request('screen').then(w=>{if(vigia==null)w.release();else pantalla=w},()=>{});
  $('#estadogps').textContent='Buscando ubicación…';
}
async function empezarGps(){
  if(!confirm('Mientras el recorrido esté activo, administración verá su ubicación. Puede terminarlo cuando quiera. ¿Empezar?'))return;
  if(await intentar(async()=>{const [r]=await api('POST','/rest/v1/recorridos',{nota:$('#notagps').value.trim()||null});recorridos.unshift(r)},'Recorrido iniciado.')){$('#notagps').value='';seguirGps(recorridos[0].id);pintarRecorridos()}
}
const terminarGps=r=>intentar(async()=>{const [n]=await api('PATCH','/rest/v1/recorridos?id=eq.'+r.id,{fin:new Date().toISOString()});pararGps();recorridos=recorridos.map(x=>x.id===r.id?n:x);$('#estadogps').textContent=''},'Recorrido terminado.');
function metros(a,b){const g=Math.PI/180,x=(b.longitud-a.longitud)*g*Math.cos((a.latitud+b.latitud)/2*g),y=(b.latitud-a.latitud)*g;return Math.hypot(x,y)*6371000}
async function verRecorrido(r){
  let l;try{l=(await traer(`/rest/v1/ubicaciones?select=*&recorrido_id=eq.${r.id}&order=tomada_en,id`)).filter(p=>p.precision_m==null||p.precision_m<=200)}catch(e){tostar(mensaje(e));return}
  const fin=l.at(-1),km=l.slice(1).reduce((a,p,i)=>a+metros(l[i],p),0)/1000,datos=[['Salió',momento(r.inicio)],['Terminó',r.fin?momento(r.fin):'Sigue activo'],['Motivo',r.nota],['Distancia aproximada',l.length>1&&numero(Math.round(km*10)/10)+' km'],['Última ubicación',fin&&momento(fin.tomada_en)]];
  let dibujo=vacio('Este recorrido no tiene ubicaciones todavía.');
  if(l.length){
    const k=Math.cos(l[0].latitud*Math.PI/180),xs=l.map(p=>p.longitud*k),ys=l.map(p=>-p.latitud),x0=Math.min(...xs),y0=Math.min(...ys),t=Math.max(Math.max(...xs)-x0,Math.max(...ys)-y0,1e-4),pt=l.map((_,i)=>[20+(xs[i]-x0)/t*360,20+(ys[i]-y0)/t*200]);
    dibujo=svg('svg',{class:'mapa',viewBox:'0 0 400 240',role:'img','aria-label':'Dibujo del recorrido'},svg('polyline',{points:pt.map(p=>p.map(n=>n.toFixed(1)).join()).join(' ')}),svg('circle',{class:'sale',cx:pt[0][0],cy:pt[0][1],r:6}),svg('circle',{class:'llega',cx:pt.at(-1)[0],cy:pt.at(-1)[1],r:6}));
  }
  detalle(nombreDe(r.persona_id)||$('#yo').textContent||'Mi recorrido',datos,l.length?[comoLlegar(`${fin.latitud},${fin.longitud}`),...l.length>1?[ir('Abrir en Google Maps',`https://www.google.com/maps/dir/?api=1&origin=${l[0].latitud},${l[0].longitud}&destination=${fin.latitud},${fin.longitud}`)]:[]]:[],...l.length?[mapaGoogle(`${fin.latitud},${fin.longitud}`,l.length>1&&`${l[0].latitud},${l[0].longitud}`),el('h3',{textContent:'Recorrido guardado'})]:[],dibujo,el('p',{className:'nota',textContent:l.length?'Verde: donde empezó. Naranja: última ubicación.':''}));
}
function pintarRecorridos(){
  const r=abierto(),activo=vigia!=null;
  $('#compartiendo').classList.toggle('activo',activo);$('#labelgps').hidden=!!r;
  $('#tgps').textContent=activo?'Está compartiendo su ubicación':r?'Tiene un recorrido sin terminar':'Compartir mi recorrido';
  $('#botonesgps').replaceChildren(...r?[...activo?[]:[boton('Seguir compartiendo',()=>{seguirGps(r.id);pintarRecorridos()},'fuerte')],boton('Terminar recorrido',()=>terminarGps(r),'peligro')]:[boton('Empezar recorrido',empezarGps,'fuerte')]);
  const l=porDias('recorridos',recorridos,x=>x.inicio).slice(0,60);
  $('#lrecorridos').replaceChildren(...l.length?l.map(x=>fichita(nombreDe(x.persona_id)||$('#yo').textContent||'Mi recorrido',x.fin?'Terminado':'Activo',[momento(x.inicio)+(x.fin?' a '+momento(x.fin):''),x.nota],boton('Ver recorrido',()=>verRecorrido(x)))):[nadaPorDias('recorridos','Todavía no hay recorridos.')]);
}

$('#miubicacion').addEventListener('click',async e=>{
  const b=e.currentTarget;b.disabled=true;$('#estadogps').textContent='Buscando ubicación…';
  try{const g=await leerGps();$('#estadogps').textContent='';verMapa('Mi ubicación',`${g.latitud},${g.longitud}`,[['Precisión',g.precision_m+' m']])}catch{$('#estadogps').textContent=SINGPS}
  b.disabled=false;
});

// ---------- Cuentas de pago ----------
const FC=$('#fcuenta');opciones(FC.tipo,BANCO);
const textoCuentas=l=>'Cuentas de pago de TODOHIDRAULICOS:\n'+l.map(c=>`• ${c.banco} (${BANCO[c.tipo]}): ${c.numero}. Titular: ${c.titular}`).join('\n');
function pintarCuentas(){
  const a=cuentasPago.filter(c=>c.activa);
  $('#mandarcuentas').replaceChildren(...a.length?[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(textoCuentas(a)))]:[]);
  $('#lcuentas').replaceChildren(...cuentasPago.length?cuentasPago.map(c=>fichita(c.banco,c.activa?'':'Apagada',[BANCO[c.tipo],c.numero,'Titular: '+c.titular],boton('Copiar número',async()=>{try{await navigator.clipboard.writeText(c.numero);tostar('Número copiado.')}catch{tostar('No se pudo copiar.')}}),...jefe()?[boton(c.activa?'Apagar':'Encender',()=>intentar(async()=>{const [n]=await api('PATCH','/rest/v1/cuentas_pago?id=eq.'+c.id,{activa:!c.activa});cuentasPago=cuentasPago.map(x=>x.id===c.id?n:x)},'Cuenta actualizada.'))]:[])):[vacio('Todavía no hay cuentas de pago.')]);
}
FC.addEventListener('submit',e=>{e.preventDefault();if(FC.tipo.value==='enlace'&&!/^https:\/\/(checkout\.wompi\.co|checkout\.bold\.co|payco\.link|mpago\.li|link\.mercadopago\.com\.co)\/[\w/?=&.%-]+$/.test(FC.numero.value.trim())){FC.querySelector('.error').textContent='Pegue el enlace completo de Wompi, Bold, ePayco o Mercado Pago.';return}crear(FC,'/rest/v1/cuentas_pago',{banco:FC.banco.value.trim(),tipo:FC.tipo.value,numero:FC.numero.value.trim(),titular:FC.titular.value.trim()},n=>{cuentasPago.push(n);pintar();tostar('Cuenta guardada.')})});
function pdfCuentas(H){const a=cuentasPago.filter(c=>c.activa&&c.tipo!=='enlace'),e=cuentasPago.filter(c=>c.activa&&c.tipo==='enlace');if(e.length){H.titulo('Pago en línea',50);H.parrafo(e.map(c=>`${c.banco}: ${c.numero}`).join('\n'))}if(a.length){H.titulo('Dónde pagar',80);H.tabla([{t:'Banco',w:125},{t:'Tipo',w:120},{t:'Número',w:130,n:true},{t:'Titular',w:140}],a.map(c=>[c.banco,BANCO[c.tipo],c.numero,c.titular]))}}

// ---------- Instalar, buscar actualización y actualizar ----------
let instalar=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instalar=e});
addEventListener('appinstalled',()=>{instalar=null;tostar('Aplicación instalada.')});
const APK='/todohidraulicos/app/TODOHIDRAULICOS.apk',MIA=$('meta[name=version]').content;
async function versionNueva(){
  const r=await fetch('/todohidraulicos/panel/version.json',{cache:'no-store'}),{version:v}=await r.json();
  if(!r.ok||!/^[\d.]+$/.test(v))throw 0;
  return v===MIA?'':v;
}
// Se actualiza sola al volver a la aplicación o cada 10 minutos. Si hay algo a medio escribir o una ventana abierta, espera para no perderlo.
let escribiendo=false,revisada=Date.now();
addEventListener('input',e=>{if(e.target.closest('form,dialog'))escribiendo=true},true);
addEventListener('click',e=>{if(e.target.matches('input[type=file]'))escribiendo=true},true);
addEventListener('reset',()=>{escribiendo=false},true);
async function ponerseAlDia(){
  if(document.hidden||!navigator.onLine||Date.now()-revisada<60000)return;
  revisada=Date.now();
  try{
    const v=await versionNueva();
    if(!v||sessionStorage.getItem('th-version')===v)return;
    if(escribiendo||armando||vigia!=null||document.querySelector('dialog[open]')){tostar('Hay una versión nueva. Toque «Buscar actualización» cuando termine.');return}
    sessionStorage.setItem('th-version',v);location.reload();
  }catch{/* sin conexión: se intenta después */}
}
document.addEventListener('visibilitychange',ponerseAlDia);setInterval(ponerseAlDia,600000);
// Ubicación de las sedes: administración se para en el sitio, revisa el punto en el mapa y lo guarda
const SEDES={neiva:['Comercial Neiva','Calle 2 # 3-06, Neiva, Huila, Colombia'],sur:['Sede Sur','Calle 4 Sur # 3A-07, Neiva, Huila, Colombia']};
async function guardarSede(s,g){
  try{await api('POST','/rest/v1/rpc/marcar_sede',{p_sede:s,p_latitud:g?+g.latitud.toFixed(6):null,p_longitud:g?+g.longitud.toFixed(6):null,p_precision:g?g.precision_m:null});tostar(g?'Listo. La página ya muestra esta ubicación.':'La página vuelve a usar la dirección escrita.');await ACCION.sedes()}
  catch(e){tostar(e.codigo==='23514'?'Ese punto queda fuera de Colombia. Revise el GPS e intente de nuevo.':mensaje(e))}
}
async function marcarSede(s,b){
  const t=b.textContent;b.disabled=true;b.textContent='Buscando ubicación…';let g;
  try{g=await leerGps()}catch{tostar(SINGPS)}
  b.disabled=false;b.textContent=t;if(!g)return;
  const lejos=g.precision_m>30;
  detalle('¿Este es el punto de '+SEDES[s][0]+'?',[['Precisión',`±${g.precision_m} m`],...lejos?[['Puede quedar corrido','Salga a la calle, espere unos segundos y toque «Medir otra vez».']]:[]],[boton('Guardar esta ubicación',e=>{e.currentTarget.disabled=true;guardarSede(s,g).finally(()=>{e.target.disabled=false})}),boton('Medir otra vez',e=>marcarSede(s,e.currentTarget))],mapaGoogle(`${g.latitud},${g.longitud}`));
}
const ACCION={
  async sedes(){
    let l;try{l=await api('GET','/rest/v1/sedes?select=sede,latitud,longitud,precision_m,marcada_en')}catch(e){tostar(mensaje(e));return}
    detalle('Ubicación de las sedes',[],[],el('p',{className:'nota',textContent:'Vaya hasta la sede, párese en la entrada y toque «Estoy aquí». Antes de guardar puede revisar el punto en el mapa.'}),...Object.entries(SEDES).map(([s,[n,d]])=>{
      const x=l.find(y=>y.sede===s),hay=x?.latitud!=null;
      return fichita(n,hay?'Marcada':'Por dirección',[d.replace(', Colombia',''),hay&&`Marcada el ${momento(x.marcada_en)}${x.precision_m!=null?` · ±${x.precision_m} m`:''}`],boton('Estoy aquí: marcar',e=>marcarSede(s,e.currentTarget)),boton('Ver en el mapa',()=>verMapa(n,hay?`${x.latitud},${x.longitud}`:d)),...hay?[boton('Usar la dirección',()=>{if(confirm('¿Quitar el punto marcado y volver a la dirección escrita?'))guardarSede(s)})]:[]);
    }));
  },
  async compartir(){
    const url=location.origin+'/app',text='Descargue la app de TODOHIDRAULICOS para Android (se actualiza sola)';
    // Con la imagen adjunta, WhatsApp la muestra grande y el enlace va debajo
    if(navigator.canShare)try{
      const r=await fetch('/todohidraulicos/img/compartir-app.jpg',{signal:AbortSignal.timeout(3000)}),files=[new File([await r.blob()],'todohidraulicos.jpg',{type:'image/jpeg'})];
      if(r.ok&&navigator.canShare({files})){await navigator.share({files,text:text+':\n'+url});return}
    }catch(e){if(e.name==='AbortError')return}
    if(navigator.share)try{await navigator.share({title:'TODOHIDRAULICOS',text,url});return}catch(e){if(e.name==='AbortError')return}
    detalle('Compartir TODOHIDRAULICOS',[['Enlace',url],['Quién puede entrar','Cualquiera ve el enlace, pero para entrar al panel necesita la cuenta que usted le cree en Empleados.']],[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(text+': '+url)),boton('Copiar enlace',async()=>{try{await navigator.clipboard.writeText(url);tostar('Enlace copiado.')}catch{tostar('No se pudo copiar. Mantenga el dedo sobre el enlace.')}})]);
  },
  async instalar(){
    if(matchMedia('(display-mode: standalone)').matches){tostar('La aplicación ya está instalada.');return}
    if(/Android/i.test(navigator.userAgent)){
      const a=el('a',{href:APK,download:'TODOHIDRAULICOS.apk'});document.body.append(a);a.click();a.remove();
      detalle('Instalar la aplicación',[['1. Abra el archivo','Se está descargando TODOHIDRAULICOS.apk. Al terminar, tóquelo en la notificación o en la carpeta Descargas.'],['2. Dé el permiso','La primera vez, el celular pide permiso para instalar aplicaciones desde el navegador. Actívelo y vuelva atrás.'],['3. Toque Instalar','Abra TODOHIDRAULICOS, entre con su correo y toque «Activar avisos» en Ajustes. Necesita tener Chrome.'],['Actualizaciones','La aplicación se actualiza sola. No tiene que descargar este archivo otra vez.']],[el('a',{className:'boton',href:APK,download:'TODOHIDRAULICOS.apk',textContent:'Descargar otra vez'})]);
      return;
    }
    if(instalar){const i=instalar;instalar=null;await i.prompt();return}
    detalle('Instalar la aplicación',[['En Android','Abra esta página en el celular y toque este mismo botón: se descarga la aplicación.'],['En iPhone','Abra esta página en Safari, toque Compartir y elija «Agregar a inicio».'],['En computador','En Chrome o Edge, toque el icono de instalar que sale en la barra de direcciones.']],[]);
  },
  async buscar(){
    try{
      const n=await versionNueva();
      if(!n)tostar(`Ya tiene la última versión (${MIA}).`);else if(confirm('Hay una versión nueva. ¿Actualizar ahora?'))location.reload();
    }catch{tostar('No se pudo buscar. Revise internet e intente de nuevo.')}
  },
  async actualizar(){if(desconectado){volverAInternet(true);return}tostar('Actualizando…');try{await cargar();tostar('Datos actualizados.')}catch(e){if(sesion)tostar(mensaje(e))}}
};
document.querySelectorAll('[data-accion]').forEach(b=>b.addEventListener('click',()=>ACCION[b.dataset.accion]()));

const MODULOS=[[pintarKanban,['#quienpanel']],[pintarRegistros,['#tiporegistro','#fecharegistro','#buscarregistro']],[pintarPedidos,['#estadopedido','#buscarpedido']],[pintarRuta,['#fecharuta','#quienruta']],[pintarClientes,['#buscarcliente']],[pintarProductos,['#buscarproducto']],[pintarDescuentos,[]],[pintarGastos,['#periodogasto','#fechagasto','#quiengasto']],[pintarRecorridos,[]],[pintarCuentas,[]]];
for(const [f,l] of MODULOS)for(const s of l)$(s).addEventListener('input',f);
function pintarModulos(){
  for(const s of ['#fecharuta','#fechagasto','#fechainicio'])if(!$(s).value)$(s).value=HOY();
  if(!FG2.fecha.value)FG2.fecha.value=HOY();if(!FD.desde.value)FD.desde.value=HOY();
  if(!$('#fechaanalisis').value)$('#fechaanalisis').value=HOY();
  for(const [f] of MODULOS)f();pintarAnalitica();pintarGrupos();pintarServicio();
}
