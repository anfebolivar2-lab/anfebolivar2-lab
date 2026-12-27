// Almacén, compras, ventas y agenda: costo promedio, ruta de alistamiento, ventanilla, cierre para contar, compras por autorizar, folletos y horas prometidas
const campoL=(t,...n)=>el('label',{},t,...n),numeroI=(v,o={})=>el('input',{type:'number',step:'any',min:0,value:v??'',...o});
const elegirDe=(l,rot,puestos=()=>false)=>{const c=el('div',{className:'am-marcas'}),k=l.map(x=>{const i=el('input',{type:'checkbox',checked:puestos(x)});c.append(el('label',{className:'am-op'},i,el('span',{textContent:rot(x)})));return [i,x]});return {caja:c,van:()=>k.filter(([i])=>i.checked).map(([,x])=>x)}};

// ---------- Costo promedio: lo que costaron las unidades que quedan, de la compra más nueva hacia atrás ----------
function costoPromedio(p){
  let falta=p.existencia,suma1=0,n=0;const c=fichas.filter(f=>f.tipo==='compra'&&f.estado==='cerrada').sort((a,b)=>a.creado_en<b.creado_en?1:-1);
  for(const f of c)for(const i of f.datos.items||[])if(i.p===p.id&&falta>0&&i.v>0){const k=Math.min(falta,i.c);suma1+=k*i.v;n+=k;falta-=k}
  return n?{costo:Math.round(suma1/n),de:n}:null;
}
ANALISIS.costopromedio=['Costo promedio','Lo que costó en promedio lo que hay hoy en el almacén, cuando se ha comprado a distinto precio.',()=>{
  const l=productos.filter(p=>p.activo&&p.existencia>0).map(p=>({p,c:costoPromedio(p),a:preciosDe(p.id).costo})).filter(x=>x.c&&x.a!=null&&Math.abs(x.c.costo-x.a)>=1).sort((a,b)=>Math.abs(b.c.costo-b.a)*b.p.existencia-Math.abs(a.c.costo-a.a)*a.p.existencia);
  return {cifras:[[l.length,'Con costo distinto'],[cortoSigno(total(l,x=>(x.c.costo-x.a)*x.p.existencia)),'Diferencia en el inventario']],lista:l.slice(0,80).map(x=>fichita(x.p.nombre,pesos(x.c.costo),[`Costo anotado: ${pesos(x.a)}`,`Promedio de ${cuanto(x.c.de,x.p)} que quedan de las últimas compras`],boton('Abrir para cambiarlo',()=>fichaProducto(x.p.id)))),tabla:[['Producto','Hay','Costo anotado','Costo promedio'],l.map(x=>[rotulo(x.p),numero(x.p.existencia),pesos(x.a),pesos(x.c.costo)])],nada:'El costo anotado coincide con el promedio de sus compras.',fijo:true};
}];

// ---------- Alistar varios productos caminando menos ----------
function rutaAlistar(){
  const h=HOY(),pend=deTipo('pidealmacen').filter(f=>!f.datos.ventanilla),ped=pedidos.filter(p=>p.estado==='pendiente'&&p.fecha<=suma(h,1));
  const l=[...ped.flatMap(p=>(p.items||[]).map(i=>({p:producto(i.p),c:i.c,para:'Pedido de '+p.cliente}))),...pend.map(f=>{const q=plano(f.titulo),p=productos.find(x=>plano(rotulo(x))===q||plano(x.nombre)===q||x.codigo&&plano(x.codigo)===q);return {p,c:+f.datos.cantidad||1,t:f.titulo,para:(o=>o?ot(o):'Taller')(ordenes.find(o=>o.id===f.datos.orden))}})];
  const orden=(a,b)=>String(a.p?.ubicacion||'zzz').localeCompare(String(b.p?.ubicacion||'zzz'),'es',{numeric:true});l.sort(orden);
  let antes=null;const caja=el('div',{className:'am-marcas'});
  for(const x of l){const u=x.p?.ubicacion||'Sin ubicación';if(u!==antes){caja.append(el('h3',{textContent:u}));antes=u}caja.append(el('label',{className:'am-op'},el('input',{type:'checkbox'}),el('span',{textContent:`${x.p?cuanto(x.c,x.p)+' de '+rotulo(x.p):`${numero(x.c)} de ${x.t||'producto retirado'}`} · ${x.para}${x.p&&x.p.existencia<x.c?`. Ojo: hay ${numero(x.p.existencia)}`:''}`})))}
  detalle('Ruta para alistar',[['Productos',String(l.length)],['Paradas',String(new Set(l.map(x=>x.p?.ubicacion||'')).size)]],[],...l.length?[el('p',{className:'nota',textContent:'Siga el orden de los estantes, de arriba hacia abajo. Marque lo que ya tiene.'}),caja]:[vacio('No hay pedidos para hoy o mañana ni repuestos pedidos por el taller.')]);
}
// ---------- Ventanilla: el técnico pide, el almacén alista y avisa ----------
{
  const mas=FICHA.pidealmacen.mas,ver1=FICHA.pidealmacen.ver;
  FICHA.pidealmacen.mas=f=>[...f.estado==='activa'&&!f.datos.ventanilla&&oficina()?[boton('Está listo en ventanilla',()=>intentar(()=>guardarFicha(f,{datos:{...f.datos,ventanilla:new Date().toISOString()}}),`Listo. A ${nombreDe(f.creado_por)||'quien lo pidió'} le sale en su inicio.`),'fuerte')]:[],...mas?.(f)||[]];
  FICHA.pidealmacen.ver=f=>{const [m,d]=ver1(f);return [m,[...d,f.estado==='activa'&&f.datos.ventanilla&&'En ventanilla desde '+momento(f.datos.ventanilla)]]};
  const antes=pintarCartelera;pintarCartelera=function(){
    antes();const c=$('#porleer');if(!c||!rol||!miId)return;const l=deTipo('pidealmacen').filter(f=>f.creado_por===miId&&f.datos.ventanilla);
    if(l.length){c.prepend(...l.slice(0,4).map(f=>fichita('Ya puede recoger en ventanilla','',[`${numero(+f.datos.cantidad||1)} de ${f.titulo}`],boton('Ya lo recogí',()=>intentar(()=>guardarFicha(f,{estado:'cerrada'}),'Anotado.')))));c.hidden=false}
  };
}
// ---------- Congelar un día para contar sin que las ventas cambien los números ----------
function existenciaEn(p,t){
  const l=movimientos.filter(m=>m.producto_id===p.id&&!m.anulado_en).sort((a,b)=>a.creado_en<b.creado_en?-1:1),a=l.filter(m=>m.creado_en<=t).at(-1);if(a&&a.queda!=null)return a.queda;
  const d=l.find(m=>m.creado_en>t);if(!d)return p.existencia;if(d.tipo==='conteo'||d.queda==null)return null;return d.queda-(['entrada','devolucion','retorno'].includes(d.tipo)?d.cantidad:-d.cantidad);
}
function cierreContar(f){
  const t=f.creado_en,l=productos.filter(p=>p.activo&&p.creado_en<=t).sort((a,b)=>String(a.ubicacion||'zzz').localeCompare(String(b.ubicacion||'zzz'),'es',{numeric:true})),v={...f.datos.contado},q=el('input',{type:'search',autocomplete:'off'}),caja=el('div',{className:'lista'}),av=el('p',{className:'nota'});av.setAttribute('role','status');
  const cuenta=()=>{const k=Object.keys(v),d=k.filter(id=>{const p=producto(id),e=p&&existenciaEn(p,t);return e!=null&&+v[id]!==e});av.textContent=`Contados ${k.length} de ${l.length}. Con diferencia: ${d.length}.`};
  const pinta=()=>{const z=plano(q.value.trim());caja.replaceChildren(...l.filter(p=>!z||plano(rotulo(p)+' '+(p.ubicacion||'')).includes(z)).slice(0,60).map(p=>{const e=existenciaEn(p,t),i=numeroI(v[p.id]),n=fichita(p.nombre,e==null?'Sin dato':cuanto(e,p),[p.ubicacion,p.codigo]),r=el('p',{className:'nota'}),dif=()=>{r.textContent=v[p.id]==null||e==null?'':+v[p.id]===e?'Cuadra':`Diferencia: ${conSignoN(+v[p.id]-e)}`};i.addEventListener('input',()=>{if(i.value==='')delete v[p.id];else v[p.id]=+i.value;dif();cuenta()});dif();n.append(campoL('Contado',i),r);return n}))};
  q.addEventListener('input',pinta);pinta();cuenta();
  detalle(f.titulo,[['Los números son los de',momento(t)]],[boton('Guardar lo contado',()=>{if(JSON.stringify(v).length>7000){tostar('Son muchos productos para un solo cierre. Termine este y abra otro.');return}intentar(()=>guardarFicha(f,{datos:{...f.datos,contado:v}}),'Guardado. Puede seguir después.')},'fuerte'),boton('Diferencias en PDF',()=>crearArchivo(async()=>{const {H,fin}=await documento('Diferencias del conteo',fechaDia(enBogota(t)),[['Cierre',f.titulo],['Corte',momento(t)]]);H.tabla([{t:'Producto',w:230},{t:'Debía haber',w:90},{t:'Contado',w:90},{t:'Diferencia',w:105}],Object.entries(v).map(([id,n])=>[producto(id),n]).filter(([p,n])=>p&&existenciaEn(p,t)!==n).map(([p,n])=>[rotulo(p),numero(existenciaEn(p,t)??0),numero(n),conSignoN(n-(existenciaEn(p,t)??0))]));return fin('Diferencias-conteo')}))],el('p',{className:'nota',textContent:'Aunque se siga vendiendo, estos números no cambian. Para corregir el inventario use «Conteo» en cada producto.'}),av,campoL('Buscar producto o estante',q),caja);
}
const conSignoN=n=>(n>0?'+':'')+numero(Math.round(n*100)/100);
FICHA.cierreinv.mas=(a=>f=>[...f.estado==='activa'?[boton('Contar',()=>cierreContar(f),'fuerte')]:[],...a?.(f)||[]])(FICHA.cierreinv.mas);

// ---------- Compras: autorizar con foto y precio, revisar antes de pagar y pedir con formato ----------
const fotoProducto=async(p,ancho=300)=>{if(!p?.foto)return null;const r=await fetch(BD+'/storage/v1/object/public/productos/'+p.foto);if(!r.ok)return null;return dibujar(await r.blob(),ancho)};
function comprasPorAutorizar(){
  const l=deTipo('compra').filter(porAprobar);
  detalle('Compras por autorizar',[['Pendientes',String(l.length)]],[],...l.length?l.map(f=>{
    const n=fichita(f.titulo,pesos(valorCompra(f)),[f.datos.nota,f.creado_por&&'La pidió '+(nombreDe(f.creado_por)||'el equipo')]),c=el('div',{className:'am-items'});
    for(const i of f.datos.items||[]){const p=producto(i.p),a=p&&preciosDe(p.id).costo,x=el('div',{className:'am-item'},el('p',{textContent:`${p?rotulo(p):'Producto'}: ${numero(i.c)} a ${pesos(i.v)}. ${a?i.v>a?`Subió ${numero(Math.round((i.v/a-1)*100))} % frente al costo de hoy.`:i.v<a?`Bajó ${numero(Math.round((1-i.v/a)*100))} %.`:'Igual que siempre.':''}${p?` Hay ${cuanto(p.existencia,p)}.`:''}`}));fotoProducto(p).then(k=>{if(k){k.setAttribute('role','img');k.setAttribute('aria-label','Foto de '+p.nombre);x.prepend(k)}}).catch(()=>{});c.append(x)}
    n.append(c,el('div',{className:'am-botones'},boton('Autorizar',()=>intentar(()=>guardarFicha(f,{datos:{...f.datos,aprobada:true}}),'Autorizada.').then(ok=>ok&&comprasPorAutorizar()),'fuerte'),boton('No autorizar',()=>formulario('No autorizar la compra',[['motivo','Por qué','texto',{req:true,max:200}]],d=>guardarFicha(f,{estado:'anulada',datos:{...f.datos,nota:('No autorizada: '+d.motivo+'. '+(f.datos.nota||'')).slice(0,300)}})),'peligro')));return n;
  }):[vacio(deTipo('limitecompra').length?'No hay compras esperando su permiso.':'Primero ponga el límite en Listas, «Compras que usted debe aprobar».')]);
}
function revisarPago(f){
  const c=fichas.filter(x=>x.tipo==='compra'&&x.estado!=='anulada'&&plano(x.titulo)===plano(f.titulo)).sort((a,b)=>Math.abs(new Date(a.fecha||a.creado_en)-new Date(f.fecha))-Math.abs(new Date(b.fecha||b.creado_en)-new Date(f.fecha))).slice(0,12);
  if(!c.length){tostar('No hay compras anotadas a ese proveedor.');return}
  const s=el('select'),r=el('div');opciones(s,Object.fromEntries(c.map(x=>[x.id,`${fechaDia(x.fecha||enBogota(x.creado_en))} · ${pesos(valorCompra(x))} · ${x.estado==='cerrada'?'Recibida':'Sin recibir'}`])));
  const pinta=()=>{const x=c.find(y=>y.id===s.value),p=valorCompra(x),rec=x.estado==='cerrada'?p:0,v=+f.datos.valor||0,iva=Math.round(p*1.19),bien=x.estado==='cerrada'&&[p,iva].some(n=>Math.abs(n-v)<=Math.max(1000,n*.005));
    r.replaceChildren(...[['Lo que se pidió',pesos(p)],['Lo que llegó',rec?pesos(rec):'Todavía nada'],['Lo que cobra la factura',pesos(v)]].map(([a,b])=>el('p',{},el('b',{textContent:a+': '}),b)),el('p',{className:bien?'am-bien':'error',textContent:bien?'Coincide'+(Math.abs(iva-v)<Math.abs(p-v)?' con el IVA incluido':'')+'. Puede pagarla.':x.estado!=='cerrada'?'No pague todavía: la mercancía no se ha recibido.':`No coincide: hay ${pesos(Math.abs(v-p))} de diferencia (con IVA serían ${pesos(iva)}). Pregúntele al proveedor antes de pagar.`}),el('ul',{},...(x.datos.items||[]).map(i=>el('li',{textContent:`${numero(i.c)} de ${producto(i.p)?rotulo(producto(i.p)):'producto'} a ${pesos(i.v)}`}))))};
  s.addEventListener('change',pinta);pinta();detalle('Revisar antes de pagar',[['Proveedor',f.titulo],['Factura',f.datos.numero]],[],campoL('Cuál compra es',s),r);
}
FICHA.facturaprov.mas=(a=>f=>[...f.estado!=='anulada'?[boton('Revisar antes de pagar',()=>revisarPago(f),'fuerte')]:[],...a?.(f)||[]])(FICHA.facturaprov.mas);
function pedirPorWa(){
  const l=pedido().slice(0,60),pr=deTipo('proveedor');if(!l.length){tostar('No hay productos por pedir.');return}if(!pr.length){tostar('Primero agregue un proveedor en Compras.');return}
  const s=el('select'),filas=l.map(p=>({p,m:el('input',{type:'checkbox'}),c:numeroI(Math.max(1,Math.ceil((minimoDe(p)||1)*2-p.existencia)))})),t=el('textarea',{rows:8,maxLength:3000}),z=el('div',{className:'am-botones'});opciones(s,Object.fromEntries(pr.map(p=>[p.id,p.titulo])));
  const arma=()=>{const v=filas.filter(f=>f.m.checked);t.value=`Buen día. Le escribimos de TODOHIDRAULICOS S.A.S., Neiva.\nPor favor cotícenos:\n\n${v.map((f,i)=>`${i+1}. ${f.p.nombre}\n   Referencia: ${f.p.codigo||'sin referencia'}${f.p.marca?' · Marca: '+f.p.marca:''}\n   Cantidad: ${cuanto(+f.c.value||1,f.p)}`).join('\n')}\n\nDíganos valor con IVA, tiempo de entrega y forma de pago. Gracias.`;enlaza()},enlaza=()=>{const p=pr.find(x=>x.id===s.value);z.replaceChildren(wa(p.datos.telefono,t.value))};
  for(const f of filas){f.m.addEventListener('change',arma);f.c.addEventListener('input',arma)}s.addEventListener('change',enlaza);t.addEventListener('input',enlaza);filas.slice(0,3).forEach(f=>{f.m.checked=true});arma();
  detalle('Pedir por WhatsApp',[],[],campoL('Proveedor',s),el('div',{className:'am-marcas'},...filas.map(f=>el('div',{className:'am-pide'},el('label',{className:'am-op'},f.m,el('span',{textContent:`${rotulo(f.p)}. Hay ${cuanto(f.p.existencia,f.p)}`})),campoL('Pedir',f.c)))),campoL('Mensaje',t),z);
}
// ---------- Reserva con anticipo ----------
FICHA.reservaanticipo.mas=(a=>f=>{const p=productos.find(x=>rotulo(x)===f.titulo);return [...f.estado==='activa'?[boton('Recibo del anticipo',()=>crearArchivo(async()=>{const d=f.datos,{H,P,fin}=await documento('Reserva con anticipo',fechaDia(f.fecha||enBogota(f.creado_en)),[['Cliente',d.cliente],['Teléfono',d.telefono],['Producto',f.titulo],['Cantidad',numero(+d.cantidad||1)],['Anticipo recibido',pesos(+d.anticipo||0)],...p&&preciosDe(p.id).precio?[['Falta por pagar',pesos(Math.max(0,preciosDe(p.id).precio*(+d.cantidad||1)-(+d.anticipo||0)))]]:[],['Se guarda hasta',fechaDia(f.hasta)]]);H.parrafo('El producto queda separado hasta la fecha indicada. Presente este recibo al recogerlo.');firmas(P,H,['Recibe por TODOHIDRAULICOS','El cliente'],[miFirma()]);return fin('Reserva-'+plano(f.datos.cliente).replace(/\W+/g,'-'))}),'fuerte'),wa(f.datos.telefono||'',`Hola, ${f.datos.cliente}. Le tenemos separado: ${f.titulo}, hasta el ${fechaDia(f.hasta)}. Recibimos ${pesos(+f.datos.anticipo||0)} de anticipo. TODOHIDRAULICOS.`)]:[],...a?.(f)||[]]})(FICHA.reservaanticipo.mas);

// ---------- Folleto con productos escogidos ----------
function folleto(){
  const l=productos.filter(p=>p.activo&&p.existencia>0).sort((a,b)=>a.nombre.localeCompare(b.nombre)),e=elegirDe(l,p=>`${rotulo(p)}${preciosDe(p.id).precio?' · '+pesos(preciosDe(p.id).precio):''}`,p=>!!p.foto&&p.publicado),t=el('input',{maxLength:60,value:[3,4,5,10,11,12].includes(+HOY().slice(5,7))?'Prepárese para las lluvias':'Lista para la temporada seca'}),v=el('input',{type:'checkbox',checked:true}),q=el('input',{type:'search'});
  q.addEventListener('input',()=>{const z=plano(q.value);[...e.caja.children].forEach(x=>{x.hidden=!plano(x.textContent).includes(z)})});
  detalle('Folleto de temporada',[],[boton('Hacer el folleto',()=>{const s=e.van();if(!s.length||s.length>24){tostar('Escoja entre 1 y 24 productos.');return}crearArchivo(async()=>{
    const {P,H,fin}=await documento('Catálogo',t.value||'Temporada',[]);H.titulo(t.value||'Temporada');const W2=248;
    for(let i=0;i<s.length;i+=2){H.cabe(190);const y=H.y;for(const [j,p] of s.slice(i,i+2).entries()){const x=42+j*(W2+15);P.caja(x,y,W2,176,'#f6f4ee');const c=await fotoProducto(p,500).catch(()=>null);if(c){const f=await fotoPdf(c),k=Math.min((W2-16)/f.w,104/f.h);P.foto(f,x+(W2-f.w*k)/2,y+8,f.w*k,f.h*k)}P.texto(p.nombre,x+10,y+130,{t:10.5,n:true,max:W2-20});P.texto([p.marca,p.codigo].filter(Boolean).join(' · '),x+10,y+145,{t:8.5,c:'#4f5a67',max:W2-20});if(v.checked&&preciosDe(p.id).precio)P.texto(pesos(preciosDe(p.id).precio),x+10,y+164,{t:13,n:true})}H.y=y+190}
    H.parrafo('Precios sujetos a cambio y a existencias. Pida por WhatsApp al 315 854 0467. Calle 2 No. 3-06 Esquina, Neiva, Huila.');return fin('Catalogo-TODOHIDRAULICOS')})},'fuerte')],campoL('Título',t),el('label',{className:'am-op'},v,el('span',{textContent:'Mostrar los precios'})),campoL('Buscar',q),e.caja);
}

// ---------- Agenda: hora de llegada, combinar salidas y dónde hay más trabajo ----------
const HORAFIN=(h,m)=>{const t=+h.slice(0,2)*60+ +h.slice(3)+m;return `${Math.floor(t/60)%12||12}:${String(Math.round(t%60/15)*15%60).padStart(2,'0')} ${t<720?'a. m.':'p. m.'}`};
function horaPrometida(){
  const h=HOY(),l=visitas.filter(v=>v.fecha===h&&v.estado==='confirmada').sort((a,b)=>a.hora<b.hora?-1:1);
  // El atraso sale de las visitas de hoy del mismo técnico: hora real de llegada contra la hora puesta
  const atraso=v=>{const a=l.filter(x=>x.responsable_id===v.responsable_id&&x.hora<v.hora).concat(visitas.filter(x=>x.fecha===h&&x.estado==='terminada'&&x.responsable_id===v.responsable_id)).map(x=>{const y=actas.find(z=>z.visita_id===x.id&&z.tipo==='llegada'&&!z.anulado_en);return y&&(new Date(y.creado_en)-new Date(`${h}T${x.hora}:00-05:00`))/6e4}).filter(x=>x!=null&&x>-60&&x<300);return a.length?Math.max(0,a.at(-1)):0};
  detalle('Hora prometida de llegada',[['Visitas de hoy',String(l.length)]],[],...l.length?l.map(v=>{const m=atraso(v),r=`entre las ${HORAFIN(v.hora,m)} y las ${HORAFIN(v.hora,m+60)}`;return fichita(`${v.nombre} · ${HORAS[v.hora]||v.hora}`,m>=15?`Va ${Math.round(m)} min tarde`:'A tiempo',[v.lugar,'Llegada: '+r],wa(v.telefono,`Hola, ${v.nombre}. Hoy nuestro técnico llega ${r}. Le avisamos si algo cambia. TODOHIDRAULICOS.`))}):[vacio('No hay visitas confirmadas para hoy.')]);
}
const MUNIHUILA={'Neiva':[2.93,-75.28],'Pitalito':[1.85,-76.05],'Garzón':[2.2,-75.63],'La Plata':[2.39,-75.89],'Campoalegre':[2.69,-75.33],'Rivera':[2.78,-75.26],'Palermo':[2.89,-75.44],'Aipe':[3.22,-75.24],'Villavieja':[3.22,-75.22],'Tello':[3.07,-75.14],'Baraya':[3.15,-75.05],'Algeciras':[2.52,-75.32],'Hobo':[2.58,-75.45],'Gigante':[2.39,-75.55],'Yaguará':[2.66,-75.52],'Tesalia':[2.49,-75.73],'Timaná':[1.97,-75.93],'San Agustín':[1.88,-76.27],'Isnos':[1.93,-76.22],'Acevedo':[1.8,-75.89]};
const muniDe=t=>{const x=' '+plano(t).replace(/[^a-z]+/g,' ')+' ';return Object.keys(MUNIHUILA).find(m=>m!=='Neiva'&&x.includes(' '+plano(m)+' '))||(x.includes(' neiva ')?'Neiva':null)};
ANALISIS.combinar=['Combinar visitas y entregas','Visitas y pedidos de los próximos siete días que van para el mismo lado: una sola salida para las dos cosas.',()=>{
  const h=HOY(),f=suma(h,7),v=visitas.filter(x=>['solicitada','confirmada'].includes(x.estado)&&x.fecha>=h&&x.fecha<=f),p=pedidos.filter(x=>x.estado==='pendiente'&&x.fecha>=h&&x.fecha<=f),l=[];
  for(const x of v)for(const y of p){const a=muniDe(x.lugar),b=muniDe(y.direccion);if(a&&a===b&&Math.abs(new Date(x.fecha)-new Date(y.fecha))<=2*DIA)l.push({x,y,a})}
  return {cifras:[[l.length,'Salidas que se pueden unir'],[v.length,'Visitas'],[p.length,'Entregas']],lista:l.map(({x,y,a})=>fichita(`${a}: ${x.nombre} y ${y.cliente}`,x.fecha===y.fecha?'El mismo día':'Días cercanos',[`Visita el ${fechaDia(x.fecha)}, ${HORAS[x.hora]||x.hora}`,`Pedido PD-${String(y.numero).padStart(4,'0')} para el ${fechaDia(y.fecha)}`,x.fecha!==y.fecha&&'Pregunte si puede mover una de las dos.'],wa(y.telefono,`Hola, ${y.cliente}. El ${fechaDia(x.fecha)} vamos para ${a}. ¿Le queda bien recibir ese día su pedido? TODOHIDRAULICOS.`))),tabla:[['Municipio','Visita','Entrega'],l.map(({x,y,a})=>[a,`${x.nombre}, ${fechaDia(x.fecha)}`,`${y.cliente}, ${fechaDia(y.fecha)}`])],nada:'No hay visitas y entregas que vayan para el mismo municipio en estos días.',fijo:true};
}];
ANALISIS.mapacalor=['Dónde hay más trabajo','Visitas por municipio en el periodo, para planear las rutas.',t=>{
  const m=new Map();for(const v of visitas.filter(v=>enTramo(v.fecha,t)&&v.estado!=='cancelada')){const k=muniDe(v.lugar)||'Sin municipio';m.set(k,(m.get(k)||0)+1)}
  const l=[...m].sort((a,b)=>b[1]-a[1]),max=Math.max(1,...l.map(x=>x[1]));
  return {cifras:[[l[0]?.[0]||'—','Donde más van'],[total(l,x=>x[1]),'Visitas'],[l.length,'Lugares']],lista:[...l.some(([k])=>MUNIHUILA[k])?[mapaCalor(l,max)]:[],...l.map(([k,n])=>filaBarra(k,plural(n,'visita','visitas'),[k==='Sin municipio'&&'Escriba el municipio en el lugar de la visita para verlo en el mapa.'],n/max))],tabla:[['Municipio','Visitas'],l.map(([k,n])=>[k,String(n)])],nada:'No hay visitas en este periodo.'};
}];
function mapaCalor(l,max){
  const X1=o=>30+(o+76.45)/1.4*340,Y=a=>20+(3.35-a)/1.65*340,s=svg('svg',{class:'am-mapa',viewBox:'0 0 440 380',role:'img','aria-label':'Mapa del Huila: '+l.map(([k,n])=>`${k} ${n}`).join(', ')});
  s.append(svg('path',{class:'am-rio',d:'M'+[[1.85,-76.3],[1.95,-76],[2.1,-75.75],[2.3,-75.65],[2.55,-75.5],[2.75,-75.37],[2.93,-75.31],[3.22,-75.23]].map(([a,o])=>X1(o)+' '+Y(a)).join('L')}));
  for(const [k,n] of l){const c=MUNIHUILA[k];if(!c)continue;s.append(svg('circle',{class:'am-calor',cx:X1(c[1]),cy:Y(c[0]),r:9+n/max*26,'fill-opacity':(.3+n/max*.5).toFixed(2)}),(x=>{x.textContent=`${k} (${n})`;return x})(svg('text',{x:X1(c[1])+12,y:Y(c[0])+4})))}
  return s;
}
// ---------- A qué hora contesta cada cliente ----------
FICHA.llamada.mas=(a=>f=>[...f.estado==='activa'&&escribe('llamada')?[['Contestó',true],['No contestó',false]].map(([t,ok])=>boton(t,()=>intentar(()=>guardarFicha(f,{datos:{...f.datos,intentos:[...f.datos.intentos||[],[new Date().toISOString(),ok]].slice(-20)}}),ok?'Anotado. Así se sabe a qué hora llamarlo.':'Anotado. Se le propondrá otra hora.'))):[],...mejorHora(f.datos.telefono)?[el('span',{className:'nota',textContent:mejorHora(f.datos.telefono)})]:[],...a?.(f)||[]])(FICHA.llamada.mas);
function mejorHora(tel){
  const k=diez(tel),fr=[['temprano, de 8 a 10',8,10],['a media mañana, de 10 a 12',10,12],['al mediodía, de 12 a 2',12,14],['por la tarde, de 2 a 4',14,16],['al final de la tarde, de 4 a 6',16,18]],n=fr.map(()=>0),pon=(t,v)=>{const h=new Date(+new Date(t)-5*36e5).getUTCHours(),i=fr.findIndex(x=>h>=x[1]&&h<x[2]);if(i>=0)n[i]+=v};if(k.length<7)return '';
  for(const f of fichas)if(f.tipo==='llamada'&&diez(f.datos.telefono)===k)for(const [t,ok] of f.datos.intentos||[])pon(t,ok?3:-2);
  for(const o of ordenes)if(diez(o.telefono)===k)pon(o.creada_en,1);for(const q of pqr)if(diez(q.telefono)===k)pon(q.creada_en,1);for(const v of visitas)if(diez(v.telefono)===k&&v.creada_en)pon(v.creada_en,1);
  const m=Math.max(...n);return m>=2?`Mejor llamarlo ${fr[n.indexOf(m)][0]}.`:'';
}
// ---------- Clientes embajadores ----------
ANALISIS.embajadores=['Clientes embajadores','Los que más recomiendan la empresa y cuántos de sus recomendados ya vinieron.',()=>{
  const m=new Map();for(const q of pqr.filter(q=>q.clase==='referido')){const k=diez(q.telefono),x=m.get(k)||{n:q.nombre,t:q.telefono,r:0,v:0};x.r++;if(ordenes.some(o=>diez(o.telefono)===diez(q.datos?.telefono||'')))x.v++;m.set(k,x)}
  const l=[...m.values()].sort((a,b)=>b.v-a.v||b.r-a.r),idea=x=>x.v>=3?'Regálele una revisión gratis y pídale permiso para nombrarlo cliente embajador.':x.v?'Déle un descuento en su próximo trabajo.':'Déle las gracias por WhatsApp.';
  return {cifras:[[l.length,'Recomiendan'],[total(l,x=>x.r),'Personas recomendadas'],[total(l,x=>x.v),'Ya vinieron']],lista:l.map(x=>fichita(x.n,plural(x.r,'recomendado','recomendados'),[x.v?`${x.v} ya ${x.v===1?'vino':'vinieron'} al taller`:'Todavía ninguno ha venido',idea(x)],wa(x.t,`Hola, ${x.n}. Gracias por recomendar a TODOHIDRAULICOS. Su confianza vale mucho para nosotros.`))),tabla:[['Cliente','Recomendó','Vinieron'],l.map(x=>[x.n,String(x.r),String(x.v)])],nada:'Nadie ha recomendado todavía. Los clientes lo hacen desde su cuenta, en «Recomendar a alguien».',fijo:true};
}];
TEMAS_ANALISIS['Ventas y clientes'].push('embajadores');for(const [k,...l] of [[/inventario|almac|compra/i,'costopromedio'],[/taller|agenda|trabajo/i,'combinar','mapacalor']])TEMAS_ANALISIS[Object.keys(TEMAS_ANALISIS).find(t=>k.test(t))||Object.keys(TEMAS_ANALISIS)[0]].push(...l);

// ---------- Presentación en tableta: queda guardada para mostrarla sin internet ----------
const LAMINAS=[['equipo','Nuestro taller','Trabajamos en Neiva, Huila, desde enero del 2000.'],['retroexcavadora','Maquinaria pesada','Diagnóstico y reparación del sistema hidráulico, en el taller o donde esté la máquina.'],['motor','Motores diésel','Caterpillar, Perkins y Cummins.'],['bombas','Bombas y cilindros','Probamos cada pieza antes de entregarla.'],['oil-gas','Oil & Gas','Coiled Tubing, Well Testing, Wireline, Slickline y Flush By.'],['logo','Hablemos','WhatsApp 315 854 0467. Calle 2 No. 3-06 Esquina, Neiva.']];
async function laminas(){
  const c=await caches.open('th-presenta').catch(()=>null),trae=async n=>{const u=`../img/${n}.webp`;let r=await c?.match(u);if(!r){r=await fetch(u);if(!r.ok)throw 0;await c?.put(u,r.clone())}return dibujar(await r.blob(),1400)};
  const d=el('dialog',{className:'am-lamina'}),cuerpo=el('div'),l=[];let i=0;d.setAttribute('aria-label','Presentación de la empresa');
  for(const x of LAMINAS)try{l.push([await trae(x[0]),x])}catch{/* sin internet y sin copia: esa lámina no sale */}
  if(!l.length){tostar('Abra la presentación una vez con internet. Después sirve sin señal.');return}
  const pinta=()=>{const [k,[,t,s]]=l[i];k.setAttribute('role','img');k.setAttribute('aria-label',t);cuerpo.replaceChildren(k,el('div',{className:'am-pie'},el('h2',{textContent:t}),el('p',{textContent:s})))},mueve=n=>{i=(i+n+l.length)%l.length;pinta()};
  const cierra=boton('Cerrar',()=>d.close());d.append(cuerpo,el('div',{className:'am-mando'},boton('Anterior',()=>mueve(-1)),boton('Siguiente',()=>mueve(1),'fuerte'),cierra));document.body.append(d);d.addEventListener('close',()=>d.remove());d.addEventListener('keydown',e=>{if(e.key==='ArrowRight')mueve(1);if(e.key==='ArrowLeft')mueve(-1)});let x0=0;d.addEventListener('touchstart',e=>{x0=e.touches[0].clientX},{passive:true});d.addEventListener('touchend',e=>{const z=e.changedTouches[0].clientX-x0;if(Math.abs(z)>60)mueve(z<0?1:-1)});pinta();d.showModal();
}
AYUDAS.push(
  ['Almacén','Ruta para alistar','Los pedidos y repuestos por entregar, en el orden de los estantes.',rutaAlistar,()=>tiene('inventario')],
  ['Compras','Compras por autorizar','Con foto, precio y cuánto subió, para decidir desde el celular.',comprasPorAutorizar,jefe],
  ['Compras','Pedir por WhatsApp','Arma el mensaje al proveedor con referencias y cantidades.',pedirPorWa,()=>oficina()&&tiene('inventario')],
  ['Clientes','Folleto de temporada','Un catálogo en PDF con los productos que escoja.',folleto,()=>oficina()&&tiene('inventario')],
  ['Clientes','Presentación en tableta','Láminas de la empresa para mostrar a un cliente, aunque no haya señal.',laminas,()=>true],
  ['Agenda','Hora prometida de llegada','El rango de llegada de cada visita de hoy, según cómo va el técnico.',horaPrometida,()=>oficina()&&tiene('agenda')],
);
