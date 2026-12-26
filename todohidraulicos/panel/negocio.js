// Más análisis: dinero, ventas, inventario, taller y control. Todo sale de lo que ya está guardado; no cambia la base
const cienDe=(a,b)=>b?Math.round(a/b*100):0;
const conSigno=v=>(v<0?'−':'')+pesos(Math.abs(v));
const cortoSigno=v=>(v<0?'−':'')+corto(Math.abs(v));
const enTramo=(d,[i,z])=>!!d&&d>=i&&d<=z;
const diaDe=x=>enBogota(x.creado_en);
const mediaDe=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:0;
const unDecimal=n=>n.toLocaleString('es-CO',{maximumFractionDigits:1});
const enDias=n=>`${unDecimal(n)} ${n===1?'día':'días'}`;
const mayorA=(a,b)=>b[1]-a[1];
const agrupar=(l,clave,valor=()=>1)=>{const m=new Map();for(const x of l){const k=clave(x);if(k!=null&&k!=='')m.set(k,(m.get(k)||0)+valor(x))}return m};
const gastosDe=t=>gastos.filter(g=>!g.anulado_en&&enTramo(g.fecha,t));
const ingresosDe=t=>ingresos().filter(p=>enTramo(diaDe(p),t));
const recibidasDe=t=>ordenes.filter(o=>o.estado!=='anulado'&&enTramo(enBogota(o.creada_en),t));
const entregadasDe=t=>ordenes.filter(o=>o.estado==='entregado'&&enTramo(o.entregada_en&&enBogota(o.entregada_en),t));
// Lo que costó lo vendido en el mostrador
const costoVendido=l=>l.reduce((a,m)=>a+m.cantidad*(preciosDe(m.producto_id).costo||0),0);
// Un grupo de barras: [nombre, número, cómo se ve, detalle, botones]
function enBarras(l,nada){const max=Math.max(1,...l.map(x=>Math.abs(x[1])));return {lista:l.map(([t,v,ve,d,...b])=>{const f=fichita(t,ve,d||[],...b);f.querySelector('.cabeza').after(barraDe(Math.max(0,v)/max));return f}),nada}}
const paresDe=l=>l.map(x=>[x[0],x[2]]);
// Los últimos meses completos, del más viejo al más nuevo
const mesesAntes=(n,f=HOY())=>Array.from({length:n},(_,k)=>tramo('mes',masMeses(f.slice(0,8)+'01',k-n)));
const gastoFijo=g=>['arriendo','servicios','nomina'].includes(g.categoria);

Object.assign(ANALISIS,{
  utilidad:['Ganancia del mes','Todo lo que entró menos los gastos anotados y el costo de lo que se vendió. Si falta anotar un gasto, la ganancia se ve más alta de lo que es.',t=>{
    const e=ingresosDe(t),v=e.filter(x=>x.producto_id),g=gastosDe(t),cv=costoVendido(v),entra=total(e),sale=total(g)+cv,q=entra-sale,sin=v.filter(m=>preciosDe(m.producto_id).costo==null).length;
    const l=[['Pagos de trabajos',total(e)-total(v),1],['Ventas de mostrador',total(v),1],['Costo de lo vendido',cv,-1],...[...agrupar(g,nombreGasto,x=>x.valor)].sort(mayorA).map(([k,n])=>[k,n,-1])].filter(x=>x[1]);
    return {cifras:[[corto(entra),'Entró'],[corto(sale),'Salió'],[cortoSigno(q),q<0?'Pérdida':'Ganancia'],[cienDe(q,entra)+' %','Le queda']],...enBarras(l.map(([k,n,s])=>[k,n,(s<0?'− ':'')+pesos(n),[s>0?'Entró':'Salió']]),'No hay dinero anotado en este periodo.'),
      botones:sin?[el('small',{textContent:`${sin} ${sin===1?'venta no tiene':'ventas no tienen'} costo guardado: la ganancia real es menor.`})]:[],tabla:[['Concepto','Valor'],[...l.map(([k,n,s])=>[k,(s<0?'− ':'')+pesos(n)]),...l.length?[['Queda',conSigno(q)]]:[]]]};
  }],
  salud:['Salud del negocio','Cinco luces para mirar rápido cómo va el mes. Se comparan con los tres meses anteriores.',()=>{
    const t=tramo('mes',HOY()),e=total(ingresosDe(t)),g=total(gastosDe(t)),avance=+HOY().slice(8)/+t[1].slice(8),antes=mediaDe(mesesAntes(3).map(m=>total(ingresosDe(m))))*avance,d=deudas(),venc=d.filter(x=>x.atraso).reduce((a,x)=>a+x.saldo,0),debe=d.reduce((a,x)=>a+x.saldo,0),act=ordenes.filter(enTaller),tarde=act.filter(atrasada).length,ped=pedido().length,activos=productos.filter(p=>p.activo).length;
    const luz=(n,verde,amarilla)=>n<=verde?0:n<=amarilla?1:2,l=[
      ['Ventas',antes?luz(-e/antes,-.95,-.75):e?0:1,antes?`Va en ${cienDe(e,antes)} % de lo normal a esta altura del mes`:'Todavía no hay meses anteriores para comparar'],
      ['Gastos',e?luz(g/e,.6,.85):g?2:1,e?`Se ha gastado ${cienDe(g,e)} % de lo que entró`:'Todavía no ha entrado dinero este mes'],
      ['Cartera',debe?luz(venc/debe,.2,.5):0,debe?`${cienDe(venc,debe)} % de lo que le deben ya venció`:'Nadie debe nada'],
      ['Entregas a tiempo',act.length?luz(tarde/act.length,.1,.3):0,`${tarde} de ${act.length} equipos están atrasados`],
      ['Inventario',activos?luz(ped/activos,.1,.3):1,activos?`${ped} de ${activos} productos están por pedir`:'Todavía no hay productos cargados']],NOM=['Bien','Cuidado','Atender'];
    return {cifras:[0,1,2].map(k=>[l.filter(x=>x[1]===k).length,NOM[k]]),lista:l.map(([k,n,x])=>{const f=fichita(k,NOM[n],[x]);f.classList.add('neg-luz','neg-'+['verde','amarilla','roja'][n]);return f}),tabla:[['Tema','Estado','Por qué'],l.map(([k,n,x])=>[k,NOM[n],x])],fijo:true};
  }],
  equilibrio:['Cuánto debe vender para no perder','Suma arriendo, servicios y nómina de los últimos tres meses y le resta lo que cuestan los productos y materiales.',()=>{
    const M=mesesAntes(3).filter(m=>gastosDe(m).length||ingresosDe(m).length),fijos=mediaDe(M.map(m=>total(gastosDe(m).filter(gastoFijo)))),e=mediaDe(M.map(m=>total(ingresosDe(m)))),vari=mediaDe(M.map(m=>total(gastosDe(m).filter(g=>!gastoFijo(g)))+costoVendido(ingresosDe(m).filter(x=>x.producto_id)))),margen=e?1-vari/e:0,meta=margen>0?Math.round(fijos/margen):0,va=total(ingresosDe(tramo('mes',HOY())));
    if(!M.length||!fijos)return {cifras:[],lista:[],tabla:[[''],[]],nada:'Anote el arriendo, los servicios y la nómina de al menos un mes completo para hacer la cuenta.',fijo:true};
    if(!meta)return {cifras:[[corto(fijos),'Gastos fijos al mes']],lista:[],tabla:[[''],[]],nada:'Los materiales y productos le están costando más de lo que entra. Así ninguna venta alcanza: revise precios y gastos.',fijo:true};
    const l=[['Gastos fijos al mes',pesos(fijos)],['De cada $ 100.000 que entran, le quedan',pesos(Math.round(margen*1e5))],['Debe recibir al mes',pesos(meta)],['Debe recibir por día de trabajo (26 días)',pesos(Math.round(meta/26))]];
    const f=fichita('Este mes',`${cienDe(va,meta)} %`,[va>=meta?'Ya cubrió los gastos del mes.':`Le faltan ${pesos(meta-va)} para cubrir los gastos.`]);f.querySelector('.cabeza').after(barraDe(va/meta));
    return {cifras:[[corto(meta),'Debe recibir al mes'],[corto(va),'Lleva este mes']],lista:[f,...l.map(([k,v])=>fichita(k,v,[]))],tabla:[['Concepto','Valor'],l],fijo:true};
  }],
  escenarios:['¿Qué pasa si las ventas cambian?','Usa el promedio de los últimos tres meses completos. Los gastos fijos no cambian; los demás suben o bajan con las ventas.',()=>{
    const M=mesesAntes(3).filter(m=>ingresosDe(m).length);if(!M.length)return {cifras:[],lista:[],tabla:[[''],[]],nada:'Hace falta al menos un mes completo con ventas.',fijo:true};
    const e=mediaDe(M.map(m=>total(ingresosDe(m)))),f=mediaDe(M.map(m=>total(gastosDe(m).filter(gastoFijo)))),v=mediaDe(M.map(m=>total(gastosDe(m).filter(g=>!gastoFijo(g)))+costoVendido(ingresosDe(m).filter(x=>x.producto_id))));
    const l=[-30,-20,-10,0,10,20,30].map(k=>{const q=Math.round((e-v)*(1+k/100)-f);return [k?`Si las ventas ${k<0?'bajan':'suben'} ${Math.abs(k)} %`:'Como va hoy',q,Math.round(e*(1+k/100))]});
    return {cifras:[[corto(e),'Entra al mes'],[corto(f),'Gastos fijos'],[corto(v),'Gastos que cambian']],lista:l.map(([t,q,x])=>fichita(t,conSigno(q),[`Entrarían ${pesos(x)}`,q<0?'Tendría pérdida':'Le quedaría esa ganancia'])),tabla:[['Escenario','Entra','Queda'],l.map(([t,q,x])=>[t,pesos(x),conSigno(q)])],fijo:true};
  }],
  impuestos:['Ahorro para impuestos','Una guía para separar dinero cada semana. El porcentaje exacto se lo da su contador.',t=>{
    const e=ingresosDe(t),P=[5,10,15,19],l=P.map(p=>[`Si separa ${p} %`,pesos(Math.round(total(e)*p/100))]);
    return {cifras:[[corto(total(e)),'Recibido']],lista:e.length?l.map(([k,v])=>fichita(k,v,[])):[],tabla:[['Porcentaje','Separar'],e.length?l:[]],nada:'No ha entrado dinero en este periodo.'};
  }],
  flujo:['¿Alcanza el dinero?','Lo que espera recibir y lo que debe pagar en los próximos 30 días. Solo cuenta lo que está anotado.',()=>{
    const h=HOY(),z=suma(h,30),entra=[...deudas().filter(x=>x.vence<=z).map(x=>[x.vence<h?h:x.vence,`Cobrar a ${x.o.nombre}`,x.saldo]),...ordenes.filter(o=>o.estado==='listo'&&o.valor>abonado(o.id)).map(o=>[h,`Entregar ${ot(o)} de ${o.nombre}`,o.valor-abonado(o.id)])],sale=deTipo('porpagar').filter(f=>f.hasta&&f.hasta<=z).map(f=>[f.hasta<h?h:f.hasta,'Pagar a '+f.titulo,-(Number(f.datos.valor)||0)]).filter(x=>x[2]);
    let q=0;const l=[...entra,...sale].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:b[2]-a[2]).map(x=>[...x,q+=x[2]]),peor=Math.min(0,...l.map(x=>x[3]));
    return {cifras:[[corto(entra.reduce((a,x)=>a+x[2],0)),'Por recibir'],[corto(-sale.reduce((a,x)=>a+x[2],0)),'Por pagar'],[cortoSigno(q),'Diferencia'],[peor<0?corto(-peor):'$0','Necesita tener']],lista:l.map(([f,t,v,s])=>fichita(t,conSigno(v),[f===h?'Hoy':fechaDia(f),`Después de esto: ${conSigno(s)}`])),tabla:[['Fecha','Qué es','Valor','Va quedando'],l.map(([f,t,v,s])=>[fechaDia(f),t,conSigno(v),conSigno(s)])],nada:'No hay cobros ni pagos anotados para los próximos 30 días.',fijo:true};
  }],
  porcliente:['Ganancia por cliente','Lo que dejó cada cliente después de restar repuestos, gastos y otros talleres.',t=>{
    const m=new Map();for(const o of entregadasDe(t).filter(o=>o.valor!=null)){const k=quien(o),c=m.get(k)||{n:o.nombre,v:0,c:0,q:0};c.v+=o.valor;c.c+=costosDe(o).todo;c.q++;m.set(k,c)}
    const l=[...m.values()].sort((a,b)=>(b.v-b.c)-(a.v-a.c));
    return {cifras:[[l.length,'Clientes'],[cortoSigno(l.reduce((a,x)=>a+x.v-x.c,0)),'Ganancia total']],...enBarras(l.map(x=>[x.n,x.v-x.c,conSigno(x.v-x.c),[`${x.q} ${x.q===1?'trabajo':'trabajos'} · Pagó ${pesos(x.v)} · Costó ${pesos(x.c)}`]]),'No hay trabajos entregados con valor en este periodo.'),tabla:[['Cliente','Trabajos','Ganancia'],l.map(x=>[x.n,String(x.q),conSigno(x.v-x.c)])]};
  }],
  dificiles:['Deudas difíciles de cobrar','Saldos con más de 60 días de atraso.',()=>{
    const l=porCliente(deudas().filter(x=>x.atraso>60)).sort((a,b)=>b.atraso-a.atraso);
    return {cifras:[[l.length,'Clientes'],[corto(l.reduce((a,x)=>a+x.saldo,0)),'Dinero en riesgo']],lista:l.map(x=>fichita(x.nombre,pesos(x.saldo),[`${x.atraso} días de atraso`,x.lista.map(y=>ot(y.o)).join(', ')],ir('Cobrar por WhatsApp',cobrar(x)))),tabla:[['Cliente','Atraso','Saldo'],l.map(x=>[x.nombre,x.atraso+' días',pesos(x.saldo)])],nada:'No hay deudas con más de 60 días.',fijo:true};
  }],
  confirmar:['Transferencias por revisar','Pagos por transferencia o Nequi de los últimos siete días, para compararlos con su banco.',()=>{
    const l=ingresos().filter(p=>['transferencia','nequi'].includes(p.medio)&&diaDe(p)>=suma(HOY(),-7));
    return {cifras:[[l.length,'Pagos'],[corto(total(l)),'Deben estar en el banco']],lista:l.map(p=>{const o=ordenes.find(x=>x.id===p.orden_id);return fichita(o?`${ot(o)} · ${o.nombre}`:p.cliente||'Venta de mostrador',pesos(p.valor),[`${MEDIOS[p.medio]} · ${momento(p.creado_en)}`,p.nota,nombreDe(p.creado_por)&&'Lo recibió '+nombreDe(p.creado_por)])}),tabla:[['Fecha','Medio','Valor'],l.map(p=>[momento(p.creado_en),MEDIOS[p.medio],pesos(p.valor)])],nada:'No hay transferencias en los últimos siete días.',fijo:true};
  }],
  repetidos:['Gastos y pagos repetidos','El mismo valor anotado dos veces el mismo día. Puede estar bien, pero vale la pena mirarlo.',t=>{
    const busca=(l,k)=>{const m=new Map();for(const x of l){const c=k(x);m.set(c,[...m.get(c)||[],x])}return [...m.values()].filter(x=>x.length>1)};
    const g=busca(gastosDe(t),x=>[x.fecha,x.categoria,x.valor]+''),p=busca(pagos.filter(x=>!x.anulado_en&&enTramo(diaDe(x),t)),x=>[diaDe(x),x.orden_id,x.valor]+''),l=[...g.map(x=>['Gasto: '+GASTO[x[0].categoria],x[0].valor,x.length,x[0].fecha,x]),...p.map(x=>['Pago: '+ot(ordenes.find(o=>o.id===x[0].orden_id)||{numero:0}),x[0].valor,x.length,diaDe(x[0]),x])];
    return {cifras:[[l.length,'Por revisar'],[corto(l.reduce((a,x)=>a+x[1]*(x[2]-1),0)),'Valor en duda']],lista:l.map(([k,v,n,f,x])=>fichita(k,pesos(v),[`Está ${n} veces el ${fechaDia(f)}`,x.map(y=>nombreDe(y.creado_por)).filter((y,i,a)=>y&&a.indexOf(y)===i).join(', '),x.map(y=>y.nota).filter(Boolean).join(' · ')])),tabla:[['Qué','Fecha','Veces','Valor'],l.map(([k,v,n,f])=>[k,fechaDia(f),String(n),pesos(v)])],nada:'No hay valores repetidos en este periodo.'};
  }],
  raros:['Movimientos para revisar','Pagos, ventas y gastos anulados, y ventas por debajo del costo.',t=>{
    const l=[...pagos.filter(p=>p.anulado_en&&enTramo(enBogota(p.anulado_en),t)).map(p=>[p.anulado_en,'Pago anulado',p.valor,ot(ordenes.find(o=>o.id===p.orden_id)||{numero:0}),p.creado_por]),...movimientos.filter(m=>m.tipo==='venta'&&m.anulado_en&&enTramo(enBogota(m.anulado_en),t)).map(m=>[m.anulado_en,'Venta anulada',m.valor,detalleVenta(m),m.creado_por]),...gastos.filter(g=>g.anulado_en&&enTramo(enBogota(g.anulado_en),t)).map(g=>[g.anulado_en,'Gasto anulado',g.valor,GASTO[g.categoria],g.creado_por]),
      ...ventas().filter(m=>enTramo(diaDe(m),t)&&m.cantidad*(preciosDe(m.producto_id).costo||0)>m.valor).map(m=>[m.creado_en,'Venta por debajo del costo',m.valor,`${detalleVenta(m)}. Costó ${pesos(m.cantidad*preciosDe(m.producto_id).costo)}`,m.creado_por])].sort((a,b)=>a[0]<b[0]?1:-1);
    return {cifras:[[l.length,'Movimientos'],[corto(l.reduce((a,x)=>a+x[2],0)),'Valor']],lista:l.map(([f,k,v,d,q])=>fichita(k,pesos(v),[d,momento(f),nombreDe(q)&&'Lo registró '+nombreDe(q)])),tabla:[['Fecha','Qué pasó','Detalle','Valor'],l.map(([f,k,v,d])=>[momento(f),k,d,pesos(v)])],nada:'No hay nada raro en este periodo.'};
  }],
  hora:['Ventas por hora y por día','Todo el dinero que entró, según la hora en que se registró.',t=>{
    const e=ingresosDe(t),b=x=>new Date(+new Date(x.creado_en)-5*36e5),D=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],h=[...agrupar(e,x=>b(x).getUTCHours(),x=>x.valor)].sort((a,c)=>a[0]-c[0]),d=[...agrupar(e,x=>b(x).getUTCDay(),x=>x.valor)].sort(mayorA),H=n=>`${n%12||12} ${n<12?'a. m.':'p. m.'}`,l=[...d.map(([k,v])=>[D[k],v,pesos(v)]),...h.map(([k,v])=>[`${H(k)} a ${H((k+1)%24)}`,v,pesos(v)])],mejor=[...h].sort(mayorA)[0];
    return {cifras:[[d[0]?D[d[0][0]]:'Sin datos','Mejor día'],[mejor?H(mejor[0]):'Sin datos','Mejor hora']],...enBarras(l,'No ha entrado dinero en este periodo.'),tabla:[['Cuándo','Recibido'],paresDe(l)]};
  }],
  vendedores:['Ventas por persona','Ventas de mostrador que registró cada quien.',t=>{
    const m=new Map();for(const v of vendidas().filter(x=>enTramo(diaDe(x),t))){const k=nombreDe(v.creado_por)||'Sin nombre',c=m.get(k)||{v:0,n:new Set()};c.v+=v.valor;c.n.add(v.grupo||v.id);m.set(k,c)}
    const l=[...m].map(([k,c])=>[k,c.v,pesos(c.v),[`${c.n.size} ${c.n.size===1?'venta':'ventas'} · Promedio ${pesos(Math.round(c.v/c.n.size))}`]]).sort(mayorA);
    return {cifras:[[l.length,'Personas'],[corto(l.reduce((a,x)=>a+x[1],0)),'Vendido']],...enBarras(l,'No hay ventas de mostrador en este periodo.'),tabla:[['Persona','Vendido'],paresDe(l)]};
  }],
  juntos:['Productos que se venden juntos','Salieron en la misma venta. Sirve para ofrecer el filtro cuando compran el aceite.',t=>{
    const g=new Map();for(const v of ventas().filter(x=>x.grupo&&enTramo(diaDe(x),t)))g.set(v.grupo,(g.get(v.grupo)||new Set()).add(v.producto_id));
    const m=new Map();for(const s of g.values()){const a=[...s].sort();a.forEach((x,i)=>a.slice(i+1).forEach(y=>m.set(x+'|'+y,(m.get(x+'|'+y)||0)+1)))}
    const l=[...m].sort(mayorA).slice(0,40).map(([k,n])=>[k.split('|').map(i=>producto(i)?.nombre||'Producto').join(' + '),n,`${n} ${n===1?'vez':'veces'}`]);
    return {cifras:[[g.size,'Ventas de varios productos'],[l.length,'Parejas']],...enBarras(l,'No hay ventas con varios productos en este periodo.'),tabla:[['Productos','Veces'],paresDe(l)]};
  }],
  ganadas:['Cotizaciones ganadas y perdidas','Según la respuesta guardada en cada cotización.',t=>{
    const c=cotizas.filter(x=>enTramo(enBogota(x.creada_en),t)),de=e=>c.filter(x=>x.estado===e),si=de('aceptada'),no=de('rechazada');
    return {cifras:[[c.length,'Enviadas'],[si.length,'Aceptadas'],[cienDe(si.length,si.length+no.length)+' %','Ganadas'],[corto(total(si,x=>x.total)),'Valor ganado']],...enBarras(c.length?Object.entries(COTIZA).map(([k,n])=>[n==='Enviada'?'Sin respuesta':n,de(k).length,String(de(k).length),[pesos(total(de(k),x=>x.total))]]):[],'No hay cotizaciones en este periodo.'),tabla:[['Respuesta','Cantidad','Valor'],c.length?Object.entries(COTIZA).map(([k,n])=>[n==='Enviada'?'Sin respuesta':n,String(de(k).length),pesos(total(de(k),x=>x.total))]):[]]};
  }],
  porvencerse:['Cotizaciones por vencer','Las que siguen sin respuesta, de la que vence primero a la última.',()=>{
    const l=cotizas.filter(x=>x.estado==='enviada').map(x=>({x,o:ordenes.find(o=>o.id===x.orden_id),f:suma(enBogota(x.creada_en),x.dias)})).filter(y=>y.o&&enTaller(y.o)).sort((a,b)=>a.f<b.f?-1:1);
    return {cifras:[[l.length,'Sin respuesta'],[l.filter(y=>y.f<HOY()).length,'Vencidas'],[corto(total(l,y=>y.x.total)),'Valor en espera']],lista:l.map(({x,o,f})=>fichita(`${cz(x)} · ${o.nombre}`,pesos(x.total),[`${o.equipo} · vence el ${fechaDia(f)}`,cuando(f)],wa(o.telefono,`Hola, ${o.nombre}. Le escribimos de TODOHIDRAULICOS. La cotización ${cz(x)} por ${pesos(x.total)} ${f<HOY()?'venció':'vence'} el ${fechaDia(f)}. ¿Seguimos con el trabajo?`),abrirOrden(o))),tabla:[['Cotización','Cliente','Vence','Valor'],l.map(({x,o,f})=>[cz(x),o.nombre,fechaDia(f),pesos(x.total)])],nada:'Todas las cotizaciones tienen respuesta.',fijo:true};
  }],
  ausentes:['Clientes que no han vuelto','Clientes sin ningún equipo, visita ni pedido en los últimos seis meses.',()=>{
    const m=new Map(),pon=(x,n,f)=>{const k=quien(x),c=m.get(k);if(!c||c.f<f)m.set(k,{n,t:x.telefono,f,v:c?.v||0});};
    ordenes.filter(o=>o.estado!=='anulado').forEach(o=>pon(o,o.nombre,enBogota(o.creada_en)));visitas.forEach(v=>pon(v,v.nombre,v.fecha));pedidos.forEach(p=>pon(p,p.cliente,p.fecha));
    const lim=masMeses(HOY(),-6),l=[...m.values()].filter(x=>x.f<lim).sort((a,b)=>a.f<b.f?1:-1);
    return {cifras:[[m.size,'Clientes'],[l.length,'No han vuelto']],lista:l.map(x=>fichita(x.n,`Hace ${Math.round(diasEntre(x.f,HOY())/30)} meses`,['Última vez: '+fechaDia(x.f)],wa(x.t,`Hola, ${x.n}. Le escribimos de TODOHIDRAULICOS. ¿Cómo va su máquina? Si necesita una revisión o un repuesto, con gusto le ayudamos.`))),tabla:[['Cliente','Teléfono','Última vez'],l.map(x=>[x.n,x.t,fechaDia(x.f)])],nada:'Todos sus clientes han venido en los últimos seis meses.',fijo:true};
  }],
  nuevos:['Clientes nuevos','La primera vez que cada cliente trajo un equipo, mes a mes.',(_,f)=>{
    const m=new Map();for(const o of ordenes.filter(x=>x.estado!=='anulado')){const k=quien(o),d=enBogota(o.creada_en);if(!m.has(k)||m.get(k)>d)m.set(k,d)}
    const a=f.slice(0,4),l=[...agrupar([...m.values()].filter(d=>d.startsWith(a)),d=>d.slice(0,7))].sort((x,y)=>x[0]<y[0]?-1:1).map(([k,n])=>[mesDicho(k+'-01'),n,String(n)]);
    return {cifras:[[l.reduce((x,y)=>x+y[1],0),'Nuevos en '+a],[m.size,'Clientes en total']],...enBarras(l,'No hubo clientes nuevos en '+a+'.'),tabla:[['Mes','Clientes nuevos'],paresDe(l)]};
  }],
  pronostico:['Pronóstico de ventas','Un cálculo sencillo con el promedio de los últimos tres meses y el mismo mes del año pasado. No es una promesa.',()=>{
    const M=mesesAntes(3),v=M.map(m=>total(ingresosDe(m))),con=v.filter(Boolean);if(!con.length)return {cifras:[],lista:[],tabla:[[''],[]],nada:'Hace falta al menos un mes completo con ventas.',fijo:true};
    const h=HOY(),base=mediaDe(con),l=[0,1,2].map(k=>{const f=masMeses(h.slice(0,8)+'01',k),x=total(ingresosDe(tramo('mes',masMeses(f,-12))));return [mesDicho(f),Math.round(x?(base*2+x)/3:base),x]});
    return {cifras:[[corto(l[0][1]),'Esperado este mes'],[corto(total(ingresosDe(tramo('mes',h)))),'Lleva este mes']],...enBarras([...M.map((m,i)=>[mesDicho(m[0]),v[i],pesos(v[i]),['Real']]),...l.map(([n,x,p])=>[n,x,pesos(x),['Pronóstico',p?'El año pasado: '+pesos(p):'']])],''),tabla:[['Mes','Tipo','Valor'],[...M.map((m,i)=>[mesDicho(m[0]),'Real',pesos(v[i])]),...l.map(([n,x])=>[n,'Pronóstico',pesos(x)])]],fijo:true};
  }],
  abc:['Productos A, B y C','Los A son pocos y traen el 80 % de las ventas: nunca deben faltar. Los C casi no mueven dinero.',t=>{
    const m=[...agrupar(vendidas().filter(x=>enTramo(diaDe(x),t)),x=>x.producto_id,x=>x.valor)].sort(mayorA),s=m.reduce((a,x)=>a+x[1],0);let ac=0;
    const l=m.map(([k,v])=>{const c=ac<s*.8?'A':ac<s*.95?'B':'C';ac+=v;const p=producto(k);return [p?.nombre||'Producto',v,pesos(v),[`Clase ${c}`,p&&'Hay '+cuanto(p.existencia,p)],c]});
    return {cifras:['A','B','C'].map(c=>[l.filter(x=>x[4]===c).length,'Clase '+c]),...enBarras(l.map(x=>x.slice(0,4)),'No hay ventas de productos en este periodo.'),tabla:[['Producto','Clase','Vendido'],l.map(x=>[x[0],x[4],x[2]])]};
  }],
  alcanza:['Para cuántos días alcanza','Según lo que salió en los últimos 90 días.',()=>{
    const m=consumo(),l=productos.filter(p=>p.activo&&m.get(p.id)>0).map(p=>({p,d:Math.floor(p.existencia/(m.get(p.id)/90))})).sort((a,b)=>a.d-b.d);
    return {cifras:[[l.filter(x=>x.d<15).length,'Menos de 15 días'],[l.filter(x=>x.d>=15&&x.d<45).length,'De 15 a 45 días'],[l.filter(x=>x.d>=45).length,'Más de 45 días']],lista:l.map(({p,d})=>fichita(p.nombre,d?enDias(d):'Se acabó',[`Hay ${cuanto(p.existencia,p)} · salen ${unDecimal(m.get(p.id)/3)} al mes`])),tabla:[['Producto','Hay','Alcanza'],l.map(({p,d})=>[rotulo(p),cuanto(p.existencia,p),d?enDias(d):'Se acabó'])],nada:'Todavía no hay salidas de productos para hacer la cuenta.',fijo:true};
  }],
  incompletos:['Productos incompletos','Les falta el precio, el costo, el código o el lugar donde se guardan.',()=>{
    const l=productos.filter(p=>p.activo).map(p=>({p,f:[preciosDe(p.id).precio==null&&'precio',preciosDe(p.id).costo==null&&'costo',!p.codigo&&'código',!p.ubicacion&&'ubicación'].filter(Boolean)})).filter(x=>x.f.length).sort((a,b)=>b.f.length-a.f.length);
    return {cifras:[['precio','Sin precio'],['costo','Sin costo'],['código','Sin código'],['ubicación','Sin ubicación']].map(([k,t])=>[l.filter(x=>x.f.includes(k)).length,t]),lista:l.map(({p,f})=>fichita(p.nombre,`Faltan ${f.length}`,['Falta: '+f.join(', ')],boton('Completar',()=>fichaProducto(p.id)))),tabla:[['Producto','Le falta'],l.map(({p,f})=>[rotulo(p),f.join(', ')])],nada:'Todos los productos están completos.',fijo:true};
  }],
  parecidos:['Productos repetidos','Nombres casi iguales. Si son el mismo, pase las unidades a uno y retire el otro.',()=>{
    const m=new Map();for(const p of productos.filter(x=>x.activo)){const k=plano(p.nombre).split(/[^a-z0-9]+/).filter(w=>w&&!['de','para','el','la','x'].includes(w)).sort().join(' ');m.set(k,[...m.get(k)||[],p])}
    const l=[...m.values()].filter(x=>x.length>1);
    return {cifras:[[l.length,'Grupos parecidos']],lista:l.map(x=>fichita(x[0].nombre,`${x.length} iguales`,x.map(p=>`${rotulo(p)}: hay ${cuanto(p.existencia,p)}`),...x.slice(0,4).map((p,i)=>boton('Abrir '+(i+1),()=>fichaProducto(p.id))))),tabla:[['Producto','Repetidos'],l.map(x=>[x[0].nombre,x.map(rotulo).join('; ')])],nada:'No hay productos repetidos.',fijo:true};
  }],
  conteo:['Conteo sorpresa de hoy','Cinco productos distintos cada día. Cuéntelos y corrija si no coinciden.',()=>{
    const n=+HOY().replace(/-/g,''),peso=p=>{let h=n;for(const c of p.id)h=(h*31+c.charCodeAt(0))>>>0;return h},l=productos.filter(p=>p.activo&&p.existencia>0).sort((a,b)=>peso(a)-peso(b)).slice(0,5);
    return {cifras:[[l.length,'Para contar hoy']],lista:l.map(p=>fichita(p.nombre,cuanto(p.existencia,p),[p.ubicacion?'Está en '+p.ubicacion:'Sin ubicación anotada'],boton('Abrir',()=>fichaProducto(p.id)))),tabla:[['Producto','Lugar','Debe haber','Contado'],l.map(p=>[rotulo(p),p.ubicacion||'',cuanto(p.existencia,p),'________'])],nada:'No hay productos con existencia.',fijo:true};
  }],
  quienmueve:['Movimientos de inventario por persona','Entradas, salidas, conteos y ventas que hizo cada quien.',t=>{
    const m=new Map();for(const x of movimientos.filter(y=>!y.anulado_en&&enTramo(diaDe(y),t))){const k=nombreDe(x.creado_por)||'Sin nombre',c=m.get(k)||{};c[x.tipo]=(c[x.tipo]||0)+1;m.set(k,c)}
    const l=[...m].map(([k,c])=>[k,Object.values(c).reduce((a,b)=>a+b,0),c]).sort(mayorA).map(([k,n,c])=>[k,n,String(n),[Object.entries(c).map(([x,y])=>`${MUEVE[x]}: ${y}`).join(' · ')]]);
    return {cifras:[[l.length,'Personas'],[l.reduce((a,x)=>a+x[1],0),'Movimientos']],...enBarras(l,'No hay movimientos en este periodo.'),tabla:[['Persona','Movimientos','Detalle'],l.map(x=>[x[0],x[2],x[3][0]])]};
  }],
  prioridad:['Qué arreglar primero','Ordena los equipos por urgencia, fecha prometida y días en el taller.',()=>{
    const h=HOY(),l=ordenes.filter(o=>enTaller(o)&&o.estado!=='listo').map(o=>{const d=o.prometida?diasEntre(h,o.prometida):null,e=diasEntre(enBogota(o.creada_en),h);return {o,p:({normal:0,urgente:40,emergencia:80})[o.prioridad]+(d==null?0:d<0?40+Math.min(30,-d*3):d<=2?25:d<=5?10:0)+Math.min(20,e),d,e}}).sort((a,b)=>b.p-a.p);
    return {cifras:[[l.length,'Por terminar'],[l.filter(x=>x.d!=null&&x.d<0).length,'Atrasados'],[l.filter(x=>x.o.prioridad!=='normal').length,'Urgentes']],lista:l.map(({o,d,e},i)=>fichita(`${i+1}. ${ot(o)} · ${o.nombre}`,PRIORIDAD[o.prioridad],[[o.equipo,o.marca].filter(Boolean).join(' '),`${TALLER[o.estado]} · lleva ${enDias(e)}`,d==null?'Sin fecha prometida':d<0?`Atrasado ${enDias(-d)}`:d===0?'Se prometió para hoy':`Se entrega en ${enDias(d)}`,nombreDe(o.tecnico_id)||'Sin técnico'],abrirOrden(o))),tabla:[['Orden','Equipo','Estado','Prometida'],l.map(({o})=>[ot(o)+' · '+o.nombre,o.equipo,TALLER[o.estado],fechaDia(o.prometida)])],nada:'No hay equipos por terminar.',fijo:true};
  }],
  etapas:['Dónde se acumulan los equipos','Cuántos equipos hay en cada etapa y cuánto llevan en el taller.',()=>{
    const h=HOY(),l=PASOS.slice(0,4).map(e=>{const x=ordenes.filter(o=>o.estado===e);return [TALLER[e],x.length,String(x.length),[x.length?`Llevan en promedio ${enDias(mediaDe(x.map(o=>diasEntre(enBogota(o.creada_en),h))))} en el taller`:'']]}),todos=l.reduce((a,x)=>a+x[1],0),mas=[...l].sort(mayorA)[0];
    return {cifras:[[todos,'En el taller'],[todos?mas[0]:'Ninguna','Donde hay más']],...enBarras(todos?l:[],'No hay equipos en el taller.'),tabla:[['Etapa','Equipos'],todos?paresDe(l):[]],fijo:true};
  }],
  tiempos:['Tiempo de entrega y cumplimiento','Días desde que se recibe hasta que se entrega, y cuántos salieron en la fecha prometida.',t=>{
    const s=entregadasDe(t),d=o=>diasEntre(enBogota(o.creada_en),enBogota(o.entregada_en)),con=s.filter(o=>o.prometida),ok=con.filter(o=>enBogota(o.entregada_en)<=o.prometida),m=new Map();for(const o of s)m.set(o.equipo,[...m.get(o.equipo)||[],d(o)]);
    const l=[...m].map(([k,x])=>[k,mediaDe(x),enDias(mediaDe(x)),[`${x.length} ${x.length===1?'equipo entregado':'equipos entregados'}`]]).sort(mayorA);
    return {cifras:[[s.length,'Entregados'],[enDias(mediaDe(s.map(d))),'Promedio'],[con.length?cienDe(ok.length,con.length)+' %':'Sin fechas','A tiempo']],...enBarras(l,'No hay equipos entregados en este periodo.'),tabla:[['Equipo','Entregados','Promedio'],l.map(x=>[x[0],String(m.get(x[0]).length),x[2]])]};
  }],
  maquinas:['Máquinas más atendidas','Por tipo de equipo y por marca.',t=>{
    const s=recibidasDe(t),e=[...agrupar(s,o=>o.equipo)].sort(mayorA),b=[...agrupar(s,o=>o.marca&&mayus(o.marca.trim()))].sort(mayorA),l=[...e.map(([k,n])=>[k,n,String(n),['Equipo']]),...b.map(([k,n])=>[k,n,String(n),['Marca']])];
    return {cifras:[[s.length,'Recibidos'],[e[0]?.[0]||'Sin datos','El más común']],...enBarras(l,'No se recibieron equipos en este periodo.'),tabla:[['Nombre','Tipo','Veces'],l.map(x=>[x[0],x[3][0],x[2]])]};
  }],
  portecnico:['Trabajos por técnico','Lo que entregó cada técnico, cuánto tardó y cuántos cumplió.',t=>{
    const m=new Map();for(const o of entregadasDe(t)){const k=nombreDe(o.tecnico_id)||'Sin técnico';m.set(k,[...m.get(k)||[],o])}
    const l=[...m].map(([k,x])=>{const c=x.filter(o=>o.prometida),ok=c.filter(o=>enBogota(o.entregada_en)<=o.prometida).length;return [k,x.length,String(x.length),[`Promedio ${enDias(mediaDe(x.map(o=>diasEntre(enBogota(o.creada_en),enBogota(o.entregada_en)))))}`,c.length&&`Cumplió la fecha en ${ok} de ${c.length}`]]}).sort(mayorA);
    return {cifras:[[l.length,'Técnicos'],[l.reduce((a,x)=>a+x[1],0),'Entregados']],...enBarras(l,'No hay equipos entregados en este periodo.'),tabla:[['Técnico','Entregados','Promedio'],l.map(x=>[x[0],x[2],x[3][0].replace('Promedio ','')])]};
  }],
  promedio:['Valor promedio por orden','Cuánto deja cada trabajo entregado, según su tamaño.',t=>{
    const s=entregadasDe(t).filter(o=>o.valor>0),v=s.map(o=>o.valor).sort((a,b)=>a-b),R=[['Menos de $ 500.000',0,5e5],['De $ 500.000 a $ 2 millones',5e5,2e6],['De $ 2 a $ 5 millones',2e6,5e6],['Más de $ 5 millones',5e6,1/0]],l=s.length?R.map(([k,a,b])=>{const x=v.filter(n=>n>=a&&n<b);return [k,x.length,String(x.length),[pesos(x.reduce((p,q)=>p+q,0))]]}):[];
    return {cifras:[[s.length,'Órdenes'],[corto(Math.round(mediaDe(v))),'Promedio'],[corto(v[Math.floor(v.length/2)]||0),'La de la mitad']],...enBarras(l,'No hay trabajos entregados con valor en este periodo.'),tabla:[['Tamaño','Órdenes','Valor'],l.map(x=>[x[0],x[2],x[3][0]])]};
  }],
  ocupacion:['Días más ocupados','Equipos recibidos y visitas según el día de la semana.',t=>{
    const D=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],d=f=>new Date(f).getUTCDay(),o=recibidasDe(t),v=visitas.filter(x=>x.estado!=='cancelada'&&enTramo(x.fecha,t)),l=[1,2,3,4,5,6,0].map(k=>{const a=o.filter(x=>d(enBogota(x.creada_en))===k).length,b=v.filter(x=>d(x.fecha)===k).length;return [D[k],a+b,String(a+b),[`${a} equipos · ${b} visitas`]]}).filter(x=>x[1]);
    return {cifras:[[o.length,'Equipos'],[v.length,'Visitas'],[[...l].sort(mayorA)[0]?.[0]||'Sin datos','El más ocupado']],...enBarras(l,'No hay equipos ni visitas en este periodo.'),tabla:[['Día','Total','Detalle'],l.map(x=>[x[0],x[2],x[3][0]])]};
  }]
});
// El selector queda por temas para encontrar rápido cada análisis
const TEMAS_ANALISIS={'Dinero':['salud','semana','utilidad','ganancia','porcliente','equilibrio','escenarios','flujo','esperado','impuestos','pronostico','dificiles','anio'],'Ventas y clientes':['ganadas','porvencerse','perdidas','vendedores','hora','juntos','nuevos','ausentes'],'Taller':['prioridad','etapas','tiempos','portecnico','promedio','maquinas','ocupacion','pausas','fallas','reingresos'],'Inventario':['pedido','alcanza','abc','quietos','costos','conteo','incompletos','parecidos','quienmueve'],'Control':['confirmar','repetidos','raros']};
function temasAnalisis(){$('#cualanalisis').replaceChildren(...Object.entries(TEMAS_ANALISIS).map(([t,l])=>el('optgroup',{label:t},...l.filter(k=>ANALISIS[k]).map(k=>el('option',{value:k,textContent:ANALISIS[k][0]})))))}
temasAnalisis();

// ---------- Cierre del día: todo lo de hoy en una pantalla, listo para enviar ----------
function datosCierre(f=HOY()){
  const e=ingresos().filter(p=>diaDe(p)===f),g=gastos.filter(x=>!x.anulado_en&&x.fecha===f),man=suma(f,1),c=cajaDe(f);
  return {f,e,g,c,medios:[...agrupar(e,x=>MEDIOS[x.medio],x=>x.valor)].sort(mayorA),
    filas:[['Dinero recibido',pesos(total(e))],['Gastos',pesos(total(g))],['Queda del día',conSigno(total(e)-total(g))],['Efectivo que debe haber entrado',conSigno(c.entro-c.salio)],['Equipos recibidos',String(ordenes.filter(o=>o.estado!=='anulado'&&enBogota(o.creada_en)===f).length)],['Equipos entregados',String(ordenes.filter(o=>o.estado==='entregado'&&o.entregada_en&&enBogota(o.entregada_en)===f).length)],['Ventas de mostrador',String(new Set(ventas().filter(m=>diaDe(m)===f).map(m=>m.grupo||m.id)).size)],['Visitas terminadas',String(visitas.filter(v=>v.fecha===f&&v.estado==='terminada').length)]],
    falta:[[ordenes.filter(o=>o.estado==='listo').length,'equipos listos sin entregar'],[ordenes.filter(atrasada).length,'equipos atrasados'],[visitas.filter(v=>v.fecha===man&&viva(v)).length,'visitas para mañana'],[visitas.filter(v=>v.estado==='solicitada').length,'visitas por confirmar'],[pedidos.filter(p=>p.estado==='pendiente').length,'pedidos por entregar'],[pedido().length,'productos por pedir']].filter(x=>x[0])};
}
function verCierre(){
  const d=datosCierre(),t=[`TODOHIDRAULICOS. Resumen del ${fechaDia(d.f)}`,...d.filas.map(([k,v])=>`${k}: ${v}`),...d.medios.length?['','Por medio de pago:',...d.medios.map(([k,v])=>`${k}: ${pesos(v)}`)]:[],...d.falta.length?['','Queda pendiente:',...d.falta.map(([n,x])=>`${n} ${x}`)]:[]].join('\n');
  detalle('Cierre del día',d.filas,[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(t)),boton('PDF',()=>crearArchivo(()=>pdfCierre(d),$('#fallo')))],
    ...d.medios.map(([k,v])=>fichita(k,pesos(v),[])),el('h3',{textContent:'Para mañana'}),...d.falta.length?d.falta.map(([n,x])=>fichita(mayus(x),String(n),[])):[vacio('No queda nada pendiente.')]);
}
async function pdfCierre(d){
  const {H,fin}=await documento('Cierre del día',fechaDia(d.f),[['Fecha',fechaDia(d.f)]]);
  H.titulo('El día');H.tabla([{t:'Concepto',w:360},{t:'Valor',w:155,a:'d',n:true}],d.filas);
  if(d.medios.length){H.titulo('Por medio de pago');H.tabla([{t:'Medio',w:360},{t:'Valor',w:155,a:'d',n:true}],d.medios.map(([k,v])=>[k,pesos(v)]))}
  if(d.falta.length){H.titulo('Queda pendiente');H.tabla([{t:'Qué',w:360},{t:'Cantidad',w:155,a:'d',n:true}],d.falta.map(([n,x])=>[mayus(x),String(n)]))}
  return fin(`TODOHIDRAULICOS-cierre-${d.f}`);
}
$('#vercierre').addEventListener('click',verCierre);

// ---------- Precio según la ganancia y cambio de precios en grupo ----------
// Redondea hacia arriba a la centena: nunca queda por debajo de la ganancia pedida
const precioCon=(costo,g)=>Math.ceil(costo/(1-g/100)/100)*100;
$('#precioganancia').addEventListener('click',()=>{
  const c=+FG.costo.value;if(!(c>0)){avisoG.textContent='Escriba primero el costo del producto.';FG.costo.focus();return}
  formulario('Precio según la ganancia',[['g','Ganancia que quiere (%)','numero',{req:true,min:1,max:90,valor:30}]],d=>{const g=+d.g;if(!(g>=1&&g<=90))throw Object.assign(new Error('ganancia'),{estado:400,codigo:'23514'});FG.precio.value=precioCon(c,g);avisoG.textContent=`Con ${numero(g)} % de ganancia el precio es ${pesos(precioCon(c,g))}. Toque «Guardar» para dejarlo.`});
});

// ---------- Ocultar los valores en la pantalla y cierre por inactividad ----------
const guardaLocal=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch{/* este navegador no deja guardar */}};
const leeLocal=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
function taparValores(si){document.body.classList.toggle('neg-tapado',si);const b=$('#tapar');b.setAttribute('aria-checked',si);b.querySelector('small').textContent=si?'El dinero está tapado':'Tapa el dinero cuando otra persona mira su pantalla';guardaLocal('th-tapado',si?'1':'')}
$('#tapar').addEventListener('click',()=>taparValores(!document.body.classList.contains('neg-tapado')));
taparValores(leeLocal('th-tapado')==='1');
let ultimoToque=Date.now();
for(const e of ['pointerdown','keydown','scroll'])addEventListener(e,()=>{ultimoToque=Date.now()},{passive:true,capture:true});
const IN=$('#inactividad');IN.value=leeLocal('th-inactividad')||'0';
IN.addEventListener('change',()=>{guardaLocal('th-inactividad',IN.value==='0'?'':IN.value);ultimoToque=Date.now();tostar(IN.value==='0'?'La sesión no se cerrará sola.':`La sesión se cerrará tras ${IN.value} minutos sin uso.`)});
// No se cierra mientras haya algo guardado en el celular sin enviar
function revisarQuieto(){const m=+IN.value;if(m&&sesion&&!$('#panel').hidden&&!porSubir.length&&Date.now()-ultimoToque>m*6e4)cerrarSesion('Se cerró la sesión porque nadie estaba usando el panel. Entre de nuevo.')}
setInterval(revisarQuieto,2e4);document.addEventListener('visibilitychange',()=>{if(!document.hidden)revisarQuieto()});
