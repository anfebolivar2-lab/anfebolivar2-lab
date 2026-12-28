// Informes de gerencia que salen de lo que ya está guardado, y fotos listas para publicar

// ---------- Piezas que usan varios informes ----------
const filaBarra=(t,m,d,parte,...b)=>{const f=fichita(t,m,d,...b);f.append(barraDe(Math.max(0,Math.min(1,parte||0))));return f};
const plural=(n,uno,otros)=>`${numero(n)} ${n===1?uno:otros}`;
const gananciaDe=o=>(o.valor||0)-costosDe(o).todo;
const cobradas=t=>entregadasDe(t).filter(o=>o.valor!=null);
const diasDeTrabajo=o=>(new Date(o.entregada_en)-new Date(o.creada_en))/DIA;
const horasEntre=(a,b)=>Math.max(0,(new Date(b)-new Date(a))/36e5);

// ---------- Dinero ----------
ANALISIS.porservicio=['Ganancia por servicio','Cilindros, bombas, motores y lo demás: cuál deja más. No incluye salarios.',t=>{
  const m=new Map();for(const o of cobradas(t)){const k=deEquipo(`${o.equipo} ${o.falla||''}`),x=m.get(k)||{n:0,v:0,q:0};x.n++;x.v+=o.valor;x.q+=gananciaDe(o);m.set(k,x)}
  const l=[...m].sort((a,b)=>b[1].q-a[1].q),max=Math.max(1,...l.map(x=>x[1].q));
  return {cifras:[[l[0]?.[0]||'—','El que más deja'],[corto(total(l,x=>x[1].v)),'Valor de trabajos'],[cortoSigno(total(l,x=>x[1].q)),'Ganancia']],lista:l.map(([k,x])=>filaBarra(k,conSigno(x.q),[plural(x.n,'trabajo','trabajos'),`Valor ${pesos(x.v)}`,x.v?`Deja ${cienDe(x.q,x.v)} de cada 100 pesos`:''],x.q/max)),tabla:[['Servicio','Trabajos','Valor','Ganancia'],l.map(([k,x])=>[k,String(x.n),pesos(x.v),conSigno(x.q)])],nada:'No hay trabajos entregados con valor en este periodo.'};
}];
ANALISIS.conperdida=['Órdenes con pérdida','Trabajos donde los costos ya pasaron lo cobrado, aunque sigan en el taller.',()=>{
  const l=ordenes.filter(o=>o.estado!=='anulado'&&o.valor>0).map(o=>({o,c:costosDe(o)})).filter(x=>x.c.todo>x.o.valor).sort((a,b)=>b.c.todo-b.o.valor-a.c.todo+a.o.valor);
  return {cifras:[[l.length,'Con pérdida'],[l.filter(x=>enTaller(x.o)).length,'Todavía en el taller'],[corto(total(l,x=>x.c.todo-x.o.valor)),'Se ha perdido']],lista:l.slice(0,60).map(({o,c})=>fichita(`${ot(o)} · ${o.nombre}`,conSigno(o.valor-c.todo),[o.equipo,`Cobrado ${pesos(o.valor)} · Costos ${pesos(c.todo)}`,enTaller(o)&&'Aún puede hablar con el cliente antes de entregar.'],abrirOrden(o))),tabla:[['Orden','Cliente','Cobrado','Costos'],l.map(({o,c})=>[ot(o),o.nombre,pesos(o.valor),pesos(c.todo)])],nada:'Ningún trabajo tiene costos mayores que su valor.',fijo:true};
}];
ANALISIS.sincobrar=['Sin cobrar y sin entregar','Lo entregado que falta cobrar y lo que está en el taller y todavía no se cobra.',()=>{
  const d=deudas(),e=ordenes.filter(o=>enTaller(o)&&o.valor>0).map(o=>({o,saldo:o.valor-abonado(o.id)})).filter(x=>x.saldo>0).sort((a,b)=>b.saldo-a.saldo),sin=ordenes.filter(o=>enTaller(o)&&!o.valor).length;
  const f=(x,t)=>fichita(`${ot(x.o)} · ${x.o.nombre}`,pesos(x.saldo),[t,x.o.equipo],abrirOrden(x.o));
  return {cifras:[[corto(total(d,x=>x.saldo)),'Entregado sin cobrar'],[corto(total(e,x=>x.saldo)),'En el taller'],[sin,'Equipos sin precio']],lista:[...d.slice(0,40).map(x=>f(x,'Ya se entregó')),...e.slice(0,40).map(x=>f(x,TALLER[x.o.estado]))],tabla:[['Orden','Cliente','Está','Falta'],[...d.map(x=>[ot(x.o),x.o.nombre,'Entregado',pesos(x.saldo)]),...e.map(x=>[ot(x.o),x.o.nombre,TALLER[x.o.estado],pesos(x.saldo)])]],nada:'No hay nada pendiente por cobrar.',fijo:true};
}];
ANALISIS.anticipos=['Anticipos recibidos','Dinero que ya entró por equipos que todavía no se entregan, y pagos sin saber de quién son.',()=>{
  const l=ordenes.filter(enTaller).map(o=>({o,v:abonado(o.id)})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v),s=deTipo('sinidentificar');
  return {cifras:[[l.length,'Órdenes con anticipo'],[corto(total(l,x=>x.v)),'Dinero anticipado'],[s.length,'Pagos sin dueño']],lista:[...s.map(f=>fichita(f.titulo,pesos(+f.datos.valor||0),['Falta saber de quién es'],boton('Ver la lista',()=>abrirLista('sinidentificar')))),...l.map(({o,v})=>fichita(`${ot(o)} · ${o.nombre}`,pesos(v),[o.equipo,o.valor?`De ${pesos(o.valor)}`:'La orden no tiene precio'],abrirOrden(o)))],tabla:[['Orden','Cliente','Anticipo','Valor'],l.map(({o,v})=>[ot(o),o.nombre,pesos(v),o.valor?pesos(o.valor):'Sin precio'])],nada:'No hay anticipos sin entregar.',fijo:true};
}];
ANALISIS.gastoraro=['Gastos fuera de lo normal','Compara cada gasto con lo que suele gastar en la misma categoría en seis meses. Marca los que valen más del doble.',t=>{
  const lim=suma(t[0],-180),g=gastos.filter(x=>!x.anulado_en),l=gastosDe(t).map(x=>{const y=g.filter(z=>z.categoria===x.categoria&&z.id!==x.id&&z.fecha>=lim&&z.fecha<=t[1]).map(z=>z.valor);return {x,n:y.length,m:mediaDe(y)}}).filter(y=>y.n>=3&&y.x.valor>y.m*2).sort((a,b)=>b.x.valor/b.m-a.x.valor/a.m);
  return {cifras:[[l.length,'Para revisar'],[corto(total(l,y=>y.x.valor)),'Suman']],lista:l.map(({x,m})=>fichita(GASTO[x.categoria]||x.categoria,pesos(x.valor),[`${fechaDia(x.fecha)} · ${nombreDe(x.creado_por)||'Sin nombre'}`,x.nota,`Lo normal es ${pesos(Math.round(m))}`])),tabla:[['Fecha','Categoría','Valor','Lo normal'],l.map(({x,m})=>[fechaDia(x.fecha),GASTO[x.categoria]||x.categoria,pesos(x.valor),pesos(Math.round(m))])],nada:'Ningún gasto se sale de lo normal. Se necesitan al menos tres gastos anteriores de la misma categoría.'};
}];
ANALISIS.banco=['Hoja para el banco','Ventas, gastos y deudas de los últimos doce meses, para pedir un crédito. Sale en PDF y Excel. No reemplaza los estados financieros del contador.',()=>{
  const M=mesesAntes(12).map(m=>typeof m==='string'?m:m[0]).map(m=>m.slice(0,7)),f=M.map(m=>{const e=total(ingresos().filter(p=>diaDe(p).startsWith(m))),g=total(gastos.filter(x=>!x.anulado_en&&x.fecha.startsWith(m)));return [m,e,g]}),e=total(f,x=>x[1]),g=total(f,x=>x[2]),cob=total(deudas(),x=>x.saldo),deb=total(deTipo('porpagar'),x=>+x.datos.valor||0)+total(deTipo('prestamo'),x=>+x.datos.saldo||+x.datos.valor||0),inv=total(productos.filter(p=>p.activo),p=>p.existencia*(preciosDe(p.id).costo||0));
  const r=[['Recibido en doce meses',pesos(e)],['Gastado en doce meses',pesos(g)],['Queda',conSigno(e-g)],['Promedio recibido al mes',pesos(Math.round(e/12))],['Le deben los clientes',pesos(cob)],['Inventario a costo',pesos(Math.round(inv))],['Debe a proveedores y bancos',pesos(deb)]];
  return {cifras:[[corto(e),'Recibido en un año'],[cortoSigno(e-g),'Queda'],[corto(deb),'Debe']],lista:[...r.map(([t,v])=>fichita(t,v,[])),...f.map(([m,a,b])=>filaBarra(mayus(new Date(m+'-15').toLocaleDateString('es-CO',{month:'long',year:'numeric',timeZone:'UTC'})),pesos(a),[`Gastos ${pesos(b)}`],a/Math.max(1,...f.map(x=>x[1]))))],tabla:[['Dato','Valor'],[...r,...f.map(([m,a,b])=>[m,`Entró ${pesos(a)} · Salió ${pesos(b)}`])]],fijo:true};
}];

// ---------- Ventas y clientes ----------
const vidaCliente=c=>{const o=c.ordenes.filter(x=>x.estado!=='anulado'),d=o.map(x=>enBogota(x.creada_en)).sort();return {c,o,v:total(o,x=>x.valor||0)+total(c.pedidos.filter(p=>p.estado==='entregado'),p=>p.total||0),q:total(o.filter(x=>x.valor!=null),gananciaDe),desde:d[0]}};
ANALISIS.vidacliente=['Valor de cada cliente en el tiempo','Todo lo que ha dejado cada cliente desde que llegó.',()=>{
  const l=losClientesTodos().map(vidaCliente).filter(x=>x.v>0).sort((a,b)=>b.v-a.v).slice(0,60);
  return {cifras:[[l.length,'Clientes con compras'],[l.length?corto(mediaDe(l.map(x=>x.v))):'—','Promedio por cliente']],lista:l.map(({c,o,v,q,desde})=>filaBarra(c.nombre,pesos(v),[plural(o.length,'equipo','equipos')+(desde?` · desde ${fechaDia(desde)}`:''),`Ganancia aproximada ${conSigno(q)}`],v/l[0].v,boton('Ver cliente',()=>verCliente(c)))),tabla:[['Cliente','Desde','Equipos','Total','Ganancia'],l.map(({c,o,v,q,desde})=>[c.nombre,desde?fechaDia(desde):'',String(o.length),pesos(v),conSigno(q)])],nada:'Todavía no hay clientes con valor guardado.',fijo:true};
}];
const losQuePesan=l=>{const s=total(l,x=>x[1]);let a=0;const r=[];for(const x of l){if(a>=s*.8)break;a+=x[1];r.push([...x,x[1]/s])}return r};
ANALISIS.pesan=['Los pocos que más pesan','Clientes y servicios que juntos traen el 80 % de las ventas del periodo.',t=>{
  const o=recibidasDe(t).filter(x=>x.valor>0),n=new Map(o.map(x=>[quien(x),x.nombre])),c=[...agrupar(o,quien,x=>x.valor)].sort(mayorA),s=[...agrupar(o,x=>deEquipo(`${x.equipo} ${x.falla||''}`),x=>x.valor)].sort(mayorA),pc=losQuePesan(c),ps=losQuePesan(s);
  return {cifras:[[`${pc.length} de ${c.length}`,'Clientes que sostienen'],[ps.length,'Servicios que sostienen'],[pc[0]?cienDe(pc[0][2],1)+' %':'—','Pesa el primero']],lista:[...pc.map(([k,v,p])=>filaBarra(n.get(k),pesos(v),['Cliente · '+cienDe(p,1)+' % de las ventas'],p)),...ps.map(([k,v,p])=>filaBarra(k,pesos(v),['Servicio · '+cienDe(p,1)+' % de las ventas'],p))],tabla:[['Quién','Tipo','Valor','Parte'],[...pc.map(([k,v,p])=>[n.get(k),'Cliente',pesos(v),cienDe(p,1)+' %']),...ps.map(([k,v,p])=>[k,'Servicio',pesos(v),cienDe(p,1)+' %'])]],nada:'No hay órdenes con valor en este periodo.'};
}];
ANALISIS.embudo=['De la consulta al pago','Cuántas personas pasan de cada paso al siguiente.',t=>{
  const v=visitas.filter(x=>enTramo(enBogota(x.creada_en||x.creado_en||x.fecha),t)),o=recibidasDe(t),ids=new Set(o.map(x=>x.id)),z=new Set(cotizas.filter(c=>ids.has(c.orden_id)).map(c=>c.orden_id)),a=new Set(cotizas.filter(c=>ids.has(c.orden_id)&&c.estado==='aprobada').map(c=>c.orden_id)),e=o.filter(x=>x.estado==='entregado'),p=e.filter(x=>x.valor>0&&abonado(x.id)>=x.valor);
  const l=[['Visitas pedidas',v.length],['Equipos recibidos',o.length],['Con cotización',z.size],['Cotización aprobada',a.size],['Entregados',e.length],['Pagados del todo',p.length]],max=Math.max(1,...l.map(x=>x[1]));
  return {cifras:[[o.length,'Equipos'],[cienDe(a.size,z.size)+' %','Aprueban la cotización'],[cienDe(p.length,e.length)+' %','Pagan del todo']],lista:l.map(([k,n],i)=>filaBarra(k,String(n),[i>1&&l[i-1][1]?`${cienDe(n,l[i-1][1])} % del paso anterior`:''],n/max)),tabla:[['Paso','Cantidad'],l.map(([k,n])=>[k,String(n)])],nada:''};
}];
ANALISIS.promocion=['Efecto de una promoción','Ventas de mostrador antes, durante y después de cada descuento, con la misma cantidad de días.',()=>{
  const h=HOY(),v=(i,z)=>total(ventas().filter(m=>enTramo(enBogota(m.creado_en),[i,z])),m=>m.valor||0),l=descuentos.filter(d=>d.desde<=h).map(d=>{const z=d.hasta&&d.hasta<h?d.hasta:h,n=Math.max(1,Math.min(90,diasEntre(d.desde,z)+1)),fin=suma(d.desde,n-1),des=[suma(fin,1),suma(fin,n)];return {d,n,a:v(suma(d.desde,-n),suma(d.desde,-1)),b:v(d.desde,fin),c:des[1]<=h?v(...des):null}}).slice(0,30);
  return {cifras:[[l.length,'Promociones'],[l.filter(x=>x.b>x.a).length,'Subieron las ventas']],lista:l.map(({d,n,a,b,c})=>{const m=Math.max(1,a,b,c||0),f=filaBarra(d.nombre||d.titulo||'Descuento',`${d.porcentaje} %`,[`${plural(n,'día','días')} desde ${fechaDia(d.desde)}`,`Antes: ${pesos(a)}`],a/m);f.append(el('small',{textContent:'Durante: '+pesos(b)}),barraDe(b/m),el('small',{textContent:'Después: '+(c==null?'todavía no se completa':pesos(c))}));if(c!=null)f.append(barraDe(c/m));return f}),tabla:[['Promoción','Antes','Durante','Después'],l.map(({d,a,b,c})=>[d.nombre||d.titulo||`${d.porcentaje} %`,pesos(a),pesos(b),c==null?'—':pesos(c)])],nada:'No hay descuentos guardados.',fijo:true};
}];
ANALISIS.municipiosnuevos=['Municipios nuevos','La primera vez que pidieron una visita desde cada municipio.',t=>{
  const m=new Map();for(const v of [...visitas].sort((a,b)=>a.fecha<b.fecha?-1:1)){const k=municipioDe(v);if(k){const x=m.get(k)||{f:v.fecha,q:v.nombre,n:0};x.n++;m.set(k,x)}}
  const l=[...m].sort((a,b)=>a[1].f<b[1].f?1:-1),n=l.filter(x=>enTramo(x[1].f,t));
  return {cifras:[[n.length,'Nuevos en el periodo'],[l.length,'Municipios en total']],lista:l.map(([k,x])=>fichita(k,enTramo(x.f,t)?'Nuevo':'',[`Primera vez: ${fechaDia(x.f)} · ${x.q}`,plural(x.n,'visita','visitas')])),tabla:[['Municipio','Primera vez','Visitas'],l.map(([k,x])=>[k,fechaDia(x.f),String(x.n)])],nada:'Las visitas todavía no tienen municipio en la dirección.'};
}];
ANALISIS.aniversarios=['Aniversarios de clientes','Clientes que cumplen años trabajando con ustedes en los próximos 30 días.',()=>{
  const h=HOY(),l=losClientesTodos().map(vidaCliente).filter(x=>x.desde).map(x=>{let a=+h.slice(0,4),d=`${a}${x.desde.slice(4)}`;if(d<h)d=`${++a}${x.desde.slice(4)}`;return {...x,d,n:a-+x.desde.slice(0,4)}}).filter(x=>x.n>0&&diasEntre(h,x.d)<=30).sort((a,b)=>a.d<b.d?-1:1);
  return {cifras:[[l.length,'En los próximos 30 días']],lista:l.map(({c,d,n})=>fichita(c.nombre,fechaDia(d),[`Cumple ${plural(n,'año','años')} con ustedes`],wa(c.telefono,`Hola, ${c.nombre}. En TODOHIDRAULICOS cumplimos ${plural(n,'año','años')} trabajando con usted. Gracias por su confianza.`))),tabla:[['Cliente','Fecha','Años'],l.map(({c,d,n})=>[c.nombre,fechaDia(d),String(n)])],nada:'Nadie cumple un año o más en los próximos 30 días.',fijo:true};
}];
const TEMAVOZ={'Demora en la entrega':/demor|tard|esper|lent|incumpl/,'Precio':/precio|caro|cost|barat|cobr/,'Atención':/atenci|amabl|trato|groser|atend/,'Calidad del trabajo':/calidad|bien hecho|excelente|da[ñn]|volvi[oó]|mal\b|fall|garant/,'Comunicación':/avis|llam|respond|inform|contest/};
ANALISIS.vozcliente=['Lo que más dicen los clientes','Agrupa por palabras las opiniones y las quejas del periodo.',t=>{
  const l=[...calificaciones.filter(c=>c.comentario&&enTramo(enBogota(c.creado_en),t)).map(c=>({t:c.comentario,malo:c.estrellas<4})),...pqr.filter(q=>['queja','reclamo','sugerencia'].includes(q.clase)&&enTramo(enBogota(q.creado_en),t)).map(q=>({t:q.mensaje||q.texto||'',malo:true}))].filter(x=>x.t),g=Object.entries(TEMAVOZ).map(([k,r])=>[k,l.filter(x=>r.test(plano(x.t)))]).filter(x=>x[1].length).sort((a,b)=>b[1].length-a[1].length);
  return {cifras:[[l.length,'Comentarios'],[l.filter(x=>x.malo).length,'Para mejorar'],[g[0]?.[0]||'—','Lo que más se repite']],lista:g.map(([k,x])=>filaBarra(k,plural(x.length,'vez','veces'),[`${x.filter(y=>y.malo).length} para mejorar`,...x.slice(0,2).map(y=>`«${y.t.slice(0,140)}»`)],x.length/g[0][1].length)),tabla:[['Tema','Veces','Para mejorar'],g.map(([k,x])=>[k,String(x.length),String(x.filter(y=>y.malo).length)])],nada:'No hay comentarios escritos en este periodo.'};
}];

// ---------- Inventario ----------
ANALISIS.apartado=['Apartado para pedidos','Separa lo que ya tiene dueño de lo que se puede vender.',()=>{
  const m=new Map();for(const p of pedidos)if(p.estado==='pendiente')for(const i of p.items||[]){const x=m.get(i.p)||{c:0,q:[]};x.c+=i.c;x.q.push(pd(p));m.set(i.p,x)}
  const l=[...m].map(([id,x])=>({p:producto(id),...x})).filter(x=>x.p).map(x=>({...x,libre:x.p.existencia-x.c})).sort((a,b)=>a.libre-b.libre);
  return {cifras:[[l.length,'Productos apartados'],[l.filter(x=>x.libre<0).length,'No alcanzan']],lista:l.map(({p,c,q,libre})=>fichita(p.nombre,libre<0?'Faltan '+cuanto(-libre,p):'Libres '+cuanto(libre,p),[`Hay ${cuanto(p.existencia,p)} · apartados ${cuanto(c,p)}`,'Pedidos: '+q.slice(0,6).join(', ')],boton('Ver producto',()=>fichaProducto(p.id)))),tabla:[['Producto','Hay','Apartado','Libre'],l.map(({p,c,libre})=>[rotulo(p),cuanto(p.existencia,p),cuanto(c,p),numero(libre)])],nada:'No hay pedidos pendientes con productos.',fijo:true};
}];
ANALISIS.contarprimero=['Qué contar primero','Pone arriba lo costoso, lo que más se mueve y lo que lleva más tiempo sin contar.',()=>{
  const m=consumo(),h=HOY(),u=new Map();for(const x of movimientos)if(x.tipo==='conteo'&&!x.anulado_en){const d=enBogota(x.creado_en);if(d>(u.get(x.producto_id)||''))u.set(x.producto_id,d)}
  const l=productos.filter(p=>p.activo&&p.existencia>0).map(p=>{const v=p.existencia*(preciosDe(p.id).costo||0),d=u.has(p.id)?diasEntre(u.get(p.id),h):null;return {p,v,d,r:(v/1e5+(m.get(p.id)||0))*Math.min(6,(d??180)/30)}}).sort((a,b)=>b.r-a.r).slice(0,40);
  return {cifras:[[l.filter(x=>x.d===null).length,'Nunca contados'],[corto(total(l.slice(0,10),x=>x.v)),'Valen los diez primeros']],lista:l.map(({p,v,d})=>fichita(p.nombre,cuanto(p.existencia,p),[`Vale ${pesos(Math.round(v))}`,d===null?'Nunca se ha contado':`Contado hace ${plural(d,'día','días')}`],boton('Contar',()=>fichaProducto(p.id)))),tabla:[['Producto','Hay','Vale','Último conteo'],l.map(({p,v,d})=>[rotulo(p),cuanto(p.existencia,p),pesos(Math.round(v)),d===null?'Nunca':`Hace ${d} días`])],nada:'No hay productos con existencia.',fijo:true};
}];
ANALISIS.portecnicousa=['Repuestos por técnico','Lo que sacó cada técnico para sus órdenes, comparado con el promedio por trabajo.',t=>{
  const de=new Map(ordenes.map(o=>[o.id,o])),m=new Map();for(const x of movimientos)if(x.orden_id&&!x.anulado_en&&x.tipo==='salida'&&enTramo(enBogota(x.creado_en),t)){const o=de.get(x.orden_id);if(!o)continue;const k=nombreDe(o.tecnico_id)||'Sin asignar',y=m.get(k)||{v:0,o:new Set()};y.v+=x.cantidad*(preciosDe(x.producto_id).costo||0);y.o.add(o.id);m.set(k,y)}
  const l=[...m].map(([k,y])=>[k,y.v,y.o.size,y.v/y.o.size]).sort((a,b)=>b[3]-a[3]),pr=l.length?total(l,x=>x[1])/total(l,x=>x[2]):0;
  return {cifras:[[corto(pr),'Promedio por trabajo'],[l.filter(x=>x[3]>pr*1.5).length,'Usan mucho más']],lista:l.map(([k,v,n,q])=>filaBarra(k,pesos(Math.round(q))+' por trabajo',[plural(n,'trabajo','trabajos'),`En total ${pesos(Math.round(v))}`,q>pr*1.5&&'Usa bastante más que el promedio. Mire si sus trabajos son más grandes.'],q/l[0][3])),tabla:[['Técnico','Trabajos','Total','Por trabajo'],l.map(([k,v,n,q])=>[k,String(n),pesos(Math.round(v)),pesos(Math.round(q))])],nada:'No hay repuestos usados en órdenes en este periodo.'};
}];
ANALISIS.asegurado=['Valor para el seguro','Cuánto hay en bodega a costo, para comparar con lo que cubre la póliza.',()=>{
  const l=[...agrupar(productos.filter(p=>p.activo),p=>CLASES[p.tipo]||'Otros',p=>p.existencia*(preciosDe(p.id).costo||0))].filter(x=>x[1]>0).sort(mayorA),s=total(l,x=>x[1]),sin=productos.filter(p=>p.activo&&p.existencia>0&&!preciosDe(p.id).costo).length;
  return {cifras:[[corto(s),'Vale el inventario'],[sin,'Productos sin costo']],lista:l.map(([k,v])=>filaBarra(k,pesos(Math.round(v)),[cienDe(v,s)+' % del total'],v/l[0][1])),tabla:[['Clase','Valor'],[...l.map(([k,v])=>[k,pesos(Math.round(v))]),['Total',pesos(Math.round(s))]]],botones:[boton('Ver los seguros',()=>abrirLista('seguro'))],nada:'Los productos todavía no tienen costo.',fijo:true};
}];
ANALISIS.compraanual=['Compra para el próximo año','Lo que salió en los últimos doce meses menos lo que ya hay.',()=>{
  const lim=suma(HOY(),-365),m=new Map();for(const x of movimientos)if(!x.anulado_en&&enBogota(x.creado_en)>=lim&&['venta','salida','devolucion','retorno'].includes(x.tipo))m.set(x.producto_id,(m.get(x.producto_id)||0)+(x.tipo==='devolucion'||x.tipo==='retorno'?-x.cantidad:x.cantidad));
  const l=[...m].map(([id,n])=>({p:producto(id),n})).filter(x=>x.p?.activo&&x.n>0).map(x=>{const f=Math.max(0,Math.ceil(x.n-x.p.existencia));return {...x,f,v:f*(preciosDe(x.p.id).costo||0)}}).sort((a,b)=>b.v-a.v);
  return {cifras:[[l.filter(x=>x.f).length,'Productos por comprar'],[corto(total(l,x=>x.v)),'Costo aproximado']],lista:l.slice(0,80).map(({p,n,f,v})=>fichita(p.nombre,f?'Compre '+cuanto(f,p):'Alcanza',[`Salieron ${cuanto(Math.round(n*10)/10,p)} · hay ${cuanto(p.existencia,p)}`,v>0&&`Cuesta ${pesos(Math.round(v))}`])),tabla:[['Producto','Salieron','Hay','Comprar','Costo'],l.map(({p,n,f,v})=>[rotulo(p),numero(Math.round(n*10)/10),numero(p.existencia),numero(f),pesos(Math.round(v))])],nada:'Todavía no hay salidas para calcular.',fijo:true};
}];
ANALISIS.unproveedor=['Depender de un proveedor','Avisa cuando más de la mitad de las compras del año se le hacen a uno solo.',()=>{
  const c=fichas.filter(f=>f.tipo==='compra'&&f.estado!=='anulada'&&enBogota(f.creado_en)>=suma(HOY(),-365)),l=[...agrupar(c,f=>f.titulo.trim(),valorCompra)].filter(x=>x[1]>0).sort(mayorA),s=total(l,x=>x[1]),k=l[0]?l[0][1]/s:0;
  return {cifras:[[l.length,'Proveedores'],[cienDe(k,1)+' %','Se le compra al primero'],[k>.5?'Riesgo':'Bien','Dependencia']],lista:l.map(([t,v],i)=>filaBarra(t,pesos(v),[cienDe(v,s)+' % de las compras',!i&&k>.5&&'Busque otro proveedor de respaldo.'],v/s)),tabla:[['Proveedor','Compras','Parte'],l.map(([t,v])=>[t,pesos(v),cienDe(v,s)+' %'])],botones:[boton('Proveedores de respaldo',()=>abrirLista('respaldoprov'))],nada:'No hay compras guardadas en el último año.',fijo:true};
}];

// ---------- Taller y equipo ----------
const porSemana=()=>{const i=suma(HOY(),-56);return ordenes.filter(o=>o.estado==='entregado'&&o.entregada_en&&enBogota(o.entregada_en)>=i).length/8};
const quienesReparan=()=>equipo.filter(e=>e.id&&e.activo&&repara(e));
ANALISIS.capacidad=['Capacidad del taller','Cuántos trabajos caben esta semana según lo que han entregado en ocho semanas.',()=>{
  const r=porSemana(),l=ordenes.filter(o=>enTaller(o)&&o.estado!=='listo'),s=r?l.length/r:null,b=quienesReparan().map(e=>({n:nombreDe(e.id),c:cargaDe(e.id)})).sort((a,b)=>b.c-a.c),max=Math.max(1,...b.map(x=>x.c)),pr=mediaDe(b.map(x=>x.c));
  return {cifras:[[unDecimal(r),'Entregan por semana'],[l.length,'Por terminar'],[s===null?'—':unDecimal(s),'Semanas de trabajo'],[l.filter(o=>!o.tecnico_id).length,'Sin técnico']],lista:b.map(x=>filaBarra(x.n,plural(x.c,'equipo','equipos'),[x.c>pr*1.5&&x.c>2?'Tiene demasiado':x.c<pr*.5||!x.c?'Está libre para recibir más':'Bien'],x.c/max)),tabla:[['Técnico','Equipos'],b.map(x=>[x.n,String(x.c)])],nada:'No hay técnicos creados.',fijo:true};
}];
ANALISIS.enriesgo=['Trabajos que podrían atrasarse','Entrega en tres días o menos y todavía les falta, o están en pausa.',()=>{
  const h=HOY(),l=ordenes.filter(o=>enTaller(o)&&o.estado!=='listo'&&o.prometida&&o.prometida>=h).map(o=>{const d=diasEntre(h,o.prometida),q=PASOS.length-1-PASOS.indexOf(o.estado),p=pausaDe(o),y=[p&&'En pausa: '+(PAUSA[p.datos.motivo]||'sin motivo'),!o.tecnico_id&&'No tiene técnico',d<=3&&q>1&&`Le faltan ${q-1} pasos y quedan ${plural(d,'día','días')}`].filter(Boolean);return {o,d,y}}).filter(x=>x.y.length).sort((a,b)=>a.d-b.d);
  return {cifras:[[l.length,'En riesgo'],[ordenes.filter(atrasada).length,'Ya atrasados']],lista:l.map(({o,d,y})=>fichita(`${ot(o)} · ${o.nombre}`,d?`En ${plural(d,'día','días')}`:'Hoy',[o.equipo,...y],abrirOrden(o))),tabla:[['Orden','Cliente','Entrega','Por qué'],l.map(({o,y})=>[ot(o),o.nombre,fechaDia(o.prometida),y.join('. ')])],nada:'Ningún trabajo está en riesgo de atrasarse.',fijo:true};
}];
ANALISIS.justicia=['Comparar técnicos con justicia','Compara el tiempo de cada trabajo con lo que suele tardar ese mismo tipo de equipo. Así el que recibe lo difícil no sale perdiendo.',t=>{
  const T=o=>deEquipo(`${o.equipo} ${o.falla||''}`),todas=ordenes.filter(o=>o.estado==='entregado'&&o.entregada_en),n=new Map(Object.entries(Object.groupBy?Object.groupBy(todas,T):todas.reduce((a,o)=>((a[T(o)]??=[]).push(o),a),{})).map(([k,l])=>[k,Math.max(.25,mediaDe(l.map(diasDeTrabajo)))]));
  const m=new Map();for(const o of entregadasDe(t))if(o.tecnico_id){const x=m.get(o.tecnico_id)||[];x.push(Math.max(.1,diasDeTrabajo(o))/n.get(T(o)));m.set(o.tecnico_id,x)}
  const l=[...m].map(([id,x])=>[nombreDe(id),x.length,mediaDe(x)]).sort((a,b)=>a[2]-b[2]);
  return {cifras:[[l.length,'Técnicos'],[l[0]?.[0]||'—','El más ágil para lo que recibe']],lista:l.map(([k,c,r])=>fichita(k,r<=.9?'Más rápido':r>=1.1?'Más lento':'Normal',[plural(c,'trabajo','trabajos'),`Tarda el ${Math.round(r*100)} % del tiempo normal`,c<3&&'Son pocos trabajos: todavía no es justo comparar.'])),tabla:[['Técnico','Trabajos','Del tiempo normal'],l.map(([k,c,r])=>[k,String(c),Math.round(r*100)+' %'])],nada:'No hay entregas con técnico en este periodo.'};
}];
ANALISIS.muerto=['Tiempo muerto','Horas que los equipos esperaron por repuestos, por el cliente o por otra causa.',t=>{
  const l=actas.filter(a=>a.tipo==='pausa'&&!a.anulado_en&&enTramo(enBogota(a.creado_en),t)).map(a=>({a,h:horasEntre(a.creado_en,a.datos.fin||new Date().toISOString())})),g=[...agrupar(l,x=>PAUSA[x.a.datos.motivo]||'Otro motivo',x=>x.h)].sort(mayorA),o=[...agrupar(l,x=>x.a.orden_id,x=>x.h)].sort(mayorA).slice(0,15).map(([id,h])=>[ordenes.find(x=>x.id===id),h]).filter(x=>x[0]),d=h=>h>=48?`${unDecimal(h/24)} días`:`${unDecimal(h)} horas`;
  return {cifras:[[d(total(l,x=>x.h)),'Tiempo perdido'],[g[0]?.[0]||'—','La causa principal']],lista:[...g.map(([k,h])=>filaBarra(k,d(h),[],h/g[0][1])),...o.map(([x,h])=>fichita(`${ot(x)} · ${x.equipo}`,d(h),[x.nombre],abrirOrden(x)))],tabla:[['Causa','Horas'],g.map(([k,h])=>[k,unDecimal(h)])],nada:'No hay pausas anotadas en este periodo.'};
}];
ANALISIS.quecambio=['¿Qué cambió desde ayer?','Compara hoy con ayer y muestra solo lo que es distinto.',()=>{
  const h=HOY(),y=suma(h,-1),n=(l,f)=>[l.filter(x=>f(x)===h),l.filter(x=>f(x)===y)],ing=ingresos(),dia=k=>x=>x[k]&&enBogota(x[k]),v=ordenes.filter(o=>o.estado!=='anulado');
  const F=[['Equipos recibidos',...n(v,dia('creada_en')).map(l=>l.length)],['Equipos entregados',...n(v,dia('entregada_en')).map(l=>l.length)],['Dinero que entró',...n(ing,diaDe).map(l=>total(l)),1],['Gastos',...n(gastos.filter(g=>!g.anulado_en),g=>g.fecha).map(l=>total(l)),1],['Pedidos',...n(pedidos,dia('creado_en')).map(l=>l.length)],['Visitas del día',...n(visitas.filter(x=>x.estado!=='cancelada'),x=>x.fecha).map(l=>l.length)],['Equipos atrasados',v.filter(atrasada).length,v.filter(o=>enTaller(o)&&o.prometida&&o.prometida<y).length],['Opiniones',...n(calificaciones,dia('creado_en')).map(l=>l.length)]].filter(x=>x[1]!==x[2]);
  const P=(n,d)=>d?pesos(n):String(n);
  return {cifras:[[F.length,'Cosas distintas']],lista:F.map(([t,a,b,d])=>fichita(t,(a>b?'Subió ':'Bajó ')+P(Math.abs(a-b),d),[`Hoy: ${P(a,d)}`,`Ayer: ${P(b,d)}`])),tabla:[['Dato','Hoy','Ayer'],F.map(([t,a,b,d])=>[t,P(a,d),P(b,d)])],nada:'Todo va igual que ayer.',fijo:true};
}];
ANALISIS.mejormes=['Comparar con su mejor mes','Pone el mes actual al lado del mes en que más dinero entró en dos años.',()=>{
  const h=HOY().slice(0,7),m=new Map();for(const p of ingresos()){const k=diaDe(p).slice(0,7);if(k>=suma(HOY(),-730).slice(0,7))m.set(k,(m.get(k)||0)+p.valor)}
  const b=[...m].filter(x=>x[0]!==h).sort(mayorA)[0];if(!b)return {cifras:[],lista:[],tabla:[['Dato','Valor'],[]],nada:'Se necesita al menos un mes completo con ingresos.',fijo:true};
  const de=k=>{const o=ordenes.filter(x=>x.estado!=='anulado'&&enBogota(x.creada_en).startsWith(k)),e=ordenes.filter(x=>x.estado==='entregado'&&x.entregada_en&&enBogota(x.entregada_en).startsWith(k));return {'Dinero que entró':m.get(k)||0,'Equipos recibidos':o.length,'Equipos entregados':e.length,'Valor promedio por orden':Math.round(mediaDe(e.filter(x=>x.valor).map(x=>x.valor))),'Clientes distintos':new Set(o.map(quien)).size,'Ventas de mostrador':ventas().filter(x=>enBogota(x.creado_en).startsWith(k)).length,'Gastos':total(gastos.filter(x=>!x.anulado_en&&x.fecha.startsWith(k)))}},A=de(h),B=de(b[0]),P=(k,n)=>/Dinero|Valor|Gastos/.test(k)?pesos(n):numero(n),N=mayus(new Date(b[0]+'-15').toLocaleDateString('es-CO',{month:'long',year:'numeric',timeZone:'UTC'}));
  return {cifras:[[N,'Su mejor mes'],[corto(b[1]),'Entró ese mes'],[cienDe(A['Dinero que entró'],b[1])+' %','Lleva este mes']],lista:Object.keys(A).map(k=>filaBarra(k,P(k,A[k]),[`${N}: ${P(k,B[k])}`],B[k]?A[k]/B[k]:0)),tabla:[['Dato','Este mes',N],Object.keys(A).map(k=>[k,P(k,A[k]),P(k,B[k])])],fijo:true};
}];
TEMAS_ANALISIS.Dinero.push('porservicio','conperdida','sincobrar','anticipos','gastoraro','banco','quecambio','mejormes');
TEMAS_ANALISIS['Ventas y clientes'].push('embudo','vidacliente','pesan','promocion','municipiosnuevos','aniversarios','vozcliente');
TEMAS_ANALISIS.Inventario.push('apartado','contarprimero','portecnicousa','asegurado','compraanual','unproveedor');
TEMAS_ANALISIS.Taller.push('capacidad','enriesgo','justicia','muerto');temasAnalisis();
const verAnalisis=k=>{ver('analisis');analisisDe=k;pintarAnalisis();scrollTo(0,0)};

// ---------- Calculadoras ----------
Object.assign(CALCULA,{
  'Contratar a otra persona':[['c:Lo que cuesta al mes (pesos)','e:Trabajos que haría al mes','g:Lo que deja cada trabajo (pesos)'],v=>{if(!(v.c>0&&v.g>0))return falta1('Escriba el costo y lo que deja cada trabajo.');const q=v.e*v.g-v.c;return [['Para pagarse debe hacer',`${numero(Math.ceil(v.c/v.g))} trabajos al mes`],[q<0?'Le faltaría al mes':'Le quedaría al mes',pesos(Math.abs(q))],['Hoy entregan',`${unDecimal(porSemana()*4.3)} trabajos al mes`]]}],
  'Fabricar o comprar':[['m:Material (pesos)','h:Horas de torno','v:Valor de la hora (pesos)','o:Otros costos (pesos)','p:Precio del proveedor (pesos)','n:Cuántas piezas'],v=>{if(!(v.p>0&&v.m+v.h*v.v>0))return falta1('Escriba el precio del proveedor y los costos del torno.');const f=v.m+v.h*v.v+v.o,n=v.n||1;return [['Fabricar una',pesos(Math.round(f))],['Comprar una',pesos(v.p)],['Le conviene',f<v.p?'Fabricarla':f>v.p?'Comprarla':'Cuesta lo mismo'],['Ahorra',pesos(Math.round(Math.abs(f-v.p)*n))]]}],
});
TEMACALC['Negocio']=['Contratar a otra persona','Fabricar o comprar',...['Costo real de un empleado','En cuánto se paga una máquina','Costo de una hora de máquina'].filter(k=>{for(const l of Object.values(TEMACALC)){const i=l.indexOf(k);if(i>=0)l.splice(i,1)}return CALCULA[k]})];

// ---------- Mensaje a los dueños de una marca ----------
function mensajeMarca(){
  const m=[...agrupar(ordenes.filter(o=>o.estado!=='anulado'&&o.marca?.trim()),o=>mayus(plano(o.marca.trim())))].sort(mayorA);if(!m.length){tostar('Las órdenes todavía no tienen marca.');return}
  const s=el('select',{},...m.map(([k,n])=>el('option',{value:k,textContent:`${k} (${n})`}))),t=el('textarea',{rows:4,maxLength:600,value:'Tenemos repuestos y mantenimiento para su máquina. ¿Le agendamos una revisión?'}),c=el('div',{className:'lista'});
  const pinta=()=>{const u=new Map();for(const o of ordenes)if(o.marca&&mayus(plano(o.marca.trim()))===s.value&&celular(o.telefono))u.set(celular(o.telefono),o);c.replaceChildren(...[...u.values()].slice(0,80).map(o=>fichita(o.nombre,'',[[o.equipo,o.modelo].filter(Boolean).join(' ')],wa(o.telefono,`Hola, ${o.nombre}. Le escribimos de TODOHIDRAULICOS. ${t.value.trim()}`))))};
  s.addEventListener('change',pinta);t.addEventListener('input',pinta);pinta();
  detalle('Escribir a los dueños de una marca',[],[],el('label',{},'Marca de la máquina',s),el('label',{},'Mensaje',t),el('p',{className:'nota',textContent:'WhatsApp se abre con cada cliente y usted lo envía. Escriba solo a quien aceptó recibir mensajes.'}),c);
}

// ---------- Respuestas amables para redes y Google ----------
const AMABLE={'Opinión buena':n=>[`¡Gracias, ${n}! Nos alegra que haya quedado contento con el trabajo. Aquí lo esperamos cuando nos necesite.`,`${n}, gracias por su confianza y por tomarse el tiempo de contarlo. Se lo compartimos a todo el equipo.`],'Opinión regular':n=>[`Gracias por contarnos, ${n}. Queremos mejorar: ¿nos escribe al WhatsApp 315 854 0467 con su número de orden para revisar qué pasó?`],'Opinión mala':n=>[`${n}, lamentamos lo que pasó. Queremos revisarlo con usted hoy mismo. Escríbanos al WhatsApp 315 854 0467 con su número de orden.`,`Gracias por avisarnos, ${n}. Esa no es la atención que queremos dar. Un responsable lo va a contactar para buscar una solución.`],'Pregunta de precio':n=>[`Hola, ${n}. El precio depende del equipo y del daño. Envíenos una foto al WhatsApp 315 854 0467 y le damos un valor.`],'Pregunta de dirección u horario':n=>[`Hola, ${n}. Estamos en Neiva: Calle 2 No. 3-06 Esquina y Sede Sur, Calle 4 Sur N.º 3A-07. En todohidraulicos.vercel.app están el mapa y el horario.`]};
function respuestasAmables(){
  const s=el('select',{},...Object.keys(AMABLE).map(k=>el('option',{textContent:k}))),i=el('input',{maxLength:60,autocomplete:'off'}),c=el('div',{className:'lista'}),pinta=()=>c.replaceChildren(...AMABLE[s.value](i.value.trim()||'§').map(t=>{const x=mayus(t.replace(/^§, /,'').replace(/,? §/,'')),f=fichita(x,'',[],boton('Copiar',()=>navigator.clipboard.writeText(x).then(()=>tostar('Texto copiado.'),()=>tostar('No se pudo copiar.'))));return f}));
  s.addEventListener('change',pinta);i.addEventListener('input',pinta);pinta();
  detalle('Responder comentarios',[],[],el('label',{},'Qué escribió la persona',s),el('label',{},'Nombre',i),c);
}

// ---------- Llamada guiada ----------
const GUIALLAMADA=['Saludar y decir su nombre y el de la empresa','Preguntar qué máquina tiene, marca y modelo','Preguntar qué está fallando y desde cuándo','Preguntar si la máquina está parada','Preguntar dónde está y si se puede traer','Ofrecer la visita técnica o el taller','Decir el siguiente paso y la hora en que lo vuelve a llamar','Confirmar el teléfono y dar las gracias'];
function llamadaGuiada(){
  const n=el('input',{maxLength:120,autocomplete:'off'}),q=el('textarea',{rows:3,maxLength:600}),p=el('p',{className:'nota'});p.setAttribute('role','status');const l=GUIALLAMADA.map(t=>el('input',{type:'checkbox'})),pinta=()=>{const k=l.filter(x=>x.checked).length;p.textContent=k===l.length?'Llamada completa.':`Van ${k} de ${l.length}.`};
  l.forEach(x=>x.addEventListener('change',pinta));pinta();
  detalle('Llamada guiada',[],[],el('label',{},'Cliente',n),el('div',{className:'lista ge-guia'},...GUIALLAMADA.map((t,i)=>el('label',{},l[i],el('span',{textContent:t})))),p,el('label',{},'Lo que dijo',q),el('div',{className:'par ajusta'},boton('Agendar la visita',()=>{X.close();altaVisita()},'fuerte'),boton('Copiar el resumen',()=>navigator.clipboard.writeText(`Llamada con ${n.value.trim()||'cliente'} · ${momento(new Date())}\n${q.value.trim()}\n${GUIALLAMADA.filter((_,i)=>!l[i].checked).map(t=>'Falta: '+t).join('\n')}`.trim()).then(()=>tostar('Resumen copiado.'),()=>tostar('No se pudo copiar.')))));
}

// ---------- Foto lista para publicar: siempre con fotos de verdad ----------
const FECHAS_FOTO={'Sin mensaje':['',''],'Trabajo de la semana':['Trabajo de la semana','Reparado y probado en nuestro taller'],'Navidad':['Feliz Navidad','Gracias por confiar en nosotros este año'],'Año nuevo':['Feliz año nuevo','Seguimos listos para que su máquina no se detenga'],'Día del Trabajo':['Feliz Día del Trabajo','A quienes mueven el país con sus manos'],'Día del Operador':['Feliz Día del Operador','A quienes manejan la máquina todos los días'],'Aniversario de la empresa':['Celebramos un año más','Gracias a nuestros clientes'],'Horario especial':['Horario especial','Escríbanos antes de venir']};
async function fotoParaPublicar(archivos){
  let l;try{l=await Promise.all(archivos.slice(0,2).map(a=>dibujar(a,1600)))}catch{tostar('No se pudo leer esa foto. Use JPG o PNG.');return}
  const W=1080,H=1080,limpia=el('canvas',{width:W,height:H}),c=el('canvas',{width:W,height:H}),g=c.getContext('2d'),tapadas=[],lg=await logoJpg(NEGRO).then(x=>createImageBitmap(new Blob([x.datos],{type:'image/jpeg'}))).catch(()=>null);
  {const q=limpia.getContext('2d'),w=W/l.length;l.forEach((f,i)=>{const k=Math.max(w/f.width,H/f.height),sw=w/k,sh=H/k;q.drawImage(f,(f.width-sw)/2,(f.height-sh)/2,sw,sh,i*w,0,w,H)});if(l.length>1){q.fillStyle='#fff';q.fillRect(W/2-3,0,6,H)}}
  const s=el('select',{},...Object.keys(FECHAS_FOTO).map(k=>el('option',{textContent:k,selected:l.length>1&&k==='Trabajo de la semana'}))),a=el('input',{maxLength:40,autocomplete:'off'}),b=el('input',{maxLength:70,autocomplete:'off'}),marco=el('div',{className:'nv-plano'},c),av=el('p',{className:'nota'});av.setAttribute('role','status');c.setAttribute('role','img');c.setAttribute('aria-label','Así queda la foto');
  const chico=el('canvas',{width:12,height:12}),pinta=()=>{
    g.drawImage(limpia,0,0);
    for(const [x,y] of tapadas){const r=70,z=chico.getContext('2d');z.drawImage(limpia,Math.max(0,x-r),Math.max(0,y-r),r*2,r*2,0,0,12,12);g.save();g.beginPath();g.arc(x,y,r,0,7);g.clip();g.imageSmoothingEnabled=false;g.drawImage(chico,Math.max(0,x-r),Math.max(0,y-r),r*2,r*2);g.restore();g.imageSmoothingEnabled=true}
    if(l.length>1)for(const [t,x] of [['Antes',24],['Después',W/2+24]]){g.font='700 34px system-ui,sans-serif';const w=g.measureText(t).width+36;g.fillStyle='rgba(11,15,23,.85)';g.fillRect(x,130,w,56);g.fillStyle='#fff';g.fillText(t,x+18,170)}
    const t=a.value.trim(),d=b.value.trim();if(t||d){const q=g.createLinearGradient(0,H-420,0,H);q.addColorStop(0,'rgba(11,15,23,0)');q.addColorStop(.55,'rgba(11,15,23,.85)');q.addColorStop(1,'rgba(11,15,23,.96)');g.fillStyle=q;g.fillRect(0,H-420,W,420);let n=84;do g.font=`800 ${n}px Archivo,system-ui,sans-serif`;while(g.measureText(t).width>W-96&&(n-=4)>30);g.fillStyle='#fff';g.fillText(t,48,H-120);n=38;do g.font=`500 ${n}px system-ui,sans-serif`;while(g.measureText(d).width>W-96&&(n-=2)>18);g.fillStyle='#ffd257';g.fillText(d,48,H-56)}
    if(lg){const w=190,h=w*lg.height/lg.width;g.fillStyle=NEGRO;g.fillRect(24,24,w+24,h+16);g.drawImage(lg,36,32,w,h)}
    av.textContent=tapadas.length?`Tapó ${plural(tapadas.length,'parte','partes')} de la foto.`:'Toque la foto donde haya una placa o un rostro para taparlo.';
  };
  const pone=()=>{[a.value,b.value]=FECHAS_FOTO[s.value];pinta()};s.addEventListener('change',pone);a.addEventListener('input',pinta);b.addEventListener('input',pinta);
  c.addEventListener('click',e=>{const r=c.getBoundingClientRect();tapadas.push([(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H]);pinta()});pone();
  const texto=()=>[a.value.trim(),b.value.trim(),'TODOHIDRAULICOS · Neiva, Huila','WhatsApp 315 854 0467 · todohidraulicos.vercel.app'].filter(Boolean).join('\n');
  detalle('Foto para publicar',[],[],el('label',{},'Mensaje de la foto',s),marco,av,el('div',{className:'par ajusta'},boton('Quitar lo último que tapó',()=>{tapadas.pop();pinta()})),el('label',{},'Título',a),el('label',{},'Texto pequeño',b),el('div',{className:'par ajusta'},boton('Crear la foto',()=>crearArchivo(async()=>new File([await new Promise(r=>c.toBlob(r,'image/jpeg',.92))],`TODOHIDRAULICOS-${HOY()}.jpg`,{type:'image/jpeg'}),av),'fuerte'),boton('Copiar el texto',()=>navigator.clipboard.writeText(texto()).then(()=>tostar('Texto copiado.'),()=>tostar('No se pudo copiar.')))),el('p',{className:'nota',textContent:'Pida permiso al cliente antes de publicar fotos de su máquina.'}));
}

AYUDAS.push(
  ['Clientes','Foto lista para publicar','Pone el logo, un mensaje (Navidad y otras fechas) y tapa placas o rostros. Con dos fotos arma el antes y el después.',()=>elegirArchivo('image/*',fotoParaPublicar,true),oficina],
  ['Clientes','Responder comentarios','Respuestas amables para Google y redes, según lo que escribió la persona.',respuestasAmables,oficina],
  ['Clientes','Llamada guiada','Las preguntas que no se pueden olvidar al hablar con un cliente.',llamadaGuiada,oficina],
  ['Clientes','Escribir a los dueños de una marca','Un mensaje para quienes tienen esa máquina.',mensajeMarca,oficina],
  ['Administración','Contratar a otra persona','Cuántos trabajos debe hacer para que se pague su sueldo.',()=>calculadoras('Contratar a otra persona'),jefe],
  ['Compras','Fabricar o comprar','Compara el costo del torno con el del proveedor.',()=>calculadoras('Fabricar o comprar'),oficina],
);
