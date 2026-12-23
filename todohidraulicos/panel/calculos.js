// Ayudas que calculan con lo que ya está guardado: ruta, kilómetros, conteo, proveedores, retenciones, banco y resumen de la semana

// ---------- Resumen de la semana pasada, de lunes a domingo ----------
ANALISIS.semana=['Resumen de la semana pasada','De lunes a domingo. Se compara con la semana anterior.',()=>{
  const [i]=tramo('semana',HOY()),una=n=>{
    const a=suma(i,-7*n),z=suma(a,6),en=x=>!!x&&enBogota(x)>=a&&enBogota(x)<=z;
    return {a,z,entro:total(ingresos().filter(p=>en(p.creado_en))),gasto:total(gastos.filter(g=>!g.anulado_en&&g.fecha>=a&&g.fecha<=z)),llegaron:ordenes.filter(o=>o.estado!=='anulado'&&en(o.creada_en)).length,salieron:ordenes.filter(o=>o.estado==='entregado'&&en(o.entregada_en)).length,visitas:visitas.filter(v=>v.estado==='terminada'&&v.fecha>=a&&v.fecha<=z).length};
  },s=una(1),b=una(2),filas=[['Dinero recibido',pesos(s.entro),pesos(b.entro)],['Gastos',pesos(s.gasto),pesos(b.gasto)],['Equipos recibidos',String(s.llegaron),String(b.llegaron)],['Equipos entregados',String(s.salieron),String(b.salieron)],['Visitas terminadas',String(s.visitas),String(b.visitas)],['Equipos atrasados hoy',String(ordenes.filter(atrasada).length),''],['Le deben a la empresa hoy',pesos(total(deudas(),x=>x.saldo)),'']];
  const titulo=`Semana del ${fechaDia(s.a)} al ${fechaDia(s.z)}`;
  return {fijo:true,cifras:[[corto(s.entro),'Recibido'],[corto(s.gasto),'Gastos'],[s.salieron,'Entregados'],[s.visitas,'Visitas']],lista:filas.map(([t,x,y])=>fichita(t,x,y?['Semana anterior: '+y]:[])),tabla:[['Dato','Esta semana','Semana anterior'],filas],nada:'',
    botones:[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent([`TODOHIDRAULICOS · ${titulo}`,'',...filas.map(([t,x])=>`${t}: ${x}`)].join('\n')))]};
}];
opciones($('#cualanalisis'),Object.fromEntries(Object.entries(ANALISIS).map(([k,x])=>[k,x[0]])));

// ---------- Ruta: la parada más cercana primero ----------
function paradasDe(){
  const f=$('#fecharuta').value||HOY(),q=rol==='tecnico'?'':$('#quienruta').value,mio=x=>x.fecha===f&&(!q||x.responsable_id===q);
  return [...visitas.filter(x=>mio(x)&&x.estado==='confirmada').map(x=>({t:x.nombre,d:`Visita de las ${HORAS[x.hora]}`,h:x.hora,l:x.lugar,latitud:x.latitud,longitud:x.longitud,equipo:x.equipo,falla:x.falla})),...pedidos.filter(x=>mio(x)&&x.estado==='pendiente'&&x.direccion).map(x=>({t:x.cliente,d:'Entrega '+pd(x),l:x.direccion,latitud:null,longitud:null}))];
}
const puntoDe=x=>x.latitud!=null?`${x.latitud},${x.longitud}`:x.l+', Huila, Colombia';
function ordenarParadas(desde,l){
  const quedan=l.filter(x=>x.latitud!=null),sinGps=l.filter(x=>x.latitud==null),o=[];let aqui=desde;
  while(quedan.length){let m=0;quedan.forEach((x,i)=>{if(metros(aqui,x)<metros(aqui,quedan[m]))m=i});const [x]=quedan.splice(m,1);o.push({...x,km:metros(aqui,x)/1000});aqui=x}
  return [...o,...sinGps];
}
$('#ordenarruta').addEventListener('click',async e=>{
  const b=e.currentTarget,l=paradasDe();if(!l.length){tostar('No hay visitas confirmadas ni entregas para ese día.');return}
  b.disabled=true;let g;try{g=await leerGps()}catch{tostar(SINGPS)}b.disabled=false;if(!g)return;
  const o=ordenarParadas(g,l),van=o.slice(0,10).map(puntoDe),horas=o.filter(x=>x.h).map(x=>x.h),choca=horas.some((h,i)=>i&&h<horas[i-1]);
  detalle('Ruta más corta',[],[ir('Abrir en Google Maps',`https://www.google.com/maps/dir/?api=1&origin=${g.latitud},${g.longitud}&destination=${encodeURIComponent(van.at(-1))}${van.length>1?'&waypoints='+encodeURIComponent(van.slice(0,-1).join('|')):''}`)],
    el('p',{className:'nota',textContent:(choca?'Atención: este orden no coincide con las horas acordadas. Avise a los clientes antes de cambiarlo. ':'')+'La distancia es en línea recta. Las direcciones sin GPS quedan de últimas.'}),
    el('div',{className:'lista'},...o.map((x,i)=>fichita(`${i+1}. ${x.t}`,x.km!=null?`${numero(Math.round(x.km*10)/10)} km`:'Sin GPS',[x.d,x.l]))));
});
// Qué llevar: lo básico, y los repuestos que le sirven a cada máquina según «Herramientas y compatibles»
const LLEVAR=['Caja de herramientas','Manómetros y acoples','Mangueras y racores de repuesto','Aceite hidráulico','Sellos y empaques','Trapos y recipiente para el aceite usado','Casco, guantes, gafas y botas','Botiquín y extintor','Celular cargado y documentos del vehículo'];
$('#quellevar').addEventListener('click',()=>{
  const f=$('#fecharuta').value||HOY(),v=paradasDe().filter(x=>x.equipo),k='th-llevar-'+f;let ya;try{ya=new Set(JSON.parse(sessionStorage.getItem(k)||'[]'))}catch{ya=new Set()}
  const sirve=[...new Set(v.flatMap(x=>deTipo('compatible').filter(c=>{const m=plano(c.titulo),q=plano(x.equipo);return m.includes(q)||q.includes(m)}).map(c=>c.datos.producto)))],l=[...LLEVAR,...sirve];
  detalle('Lista para llevar',[['Día',fechaDia(f)],['Visitas',v.map(x=>`${x.t}: ${x.equipo}`).join(', ')]],[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(`Lista para llevar el ${fechaDia(f)}\n\n`+l.map(x=>'☐ '+x).join('\n')))],
    ...l.map(t=>{const c=el('input',{type:'checkbox',checked:ya.has(t)});c.addEventListener('change',()=>{if(c.checked)ya.add(t);else ya.delete(t);sessionStorage.setItem(k,JSON.stringify([...ya]))});return el('label',{className:'permiso'},c,el('span',{textContent:t}))}));
});
// Ayuda en carretera o en una finca: primero la línea de emergencias, y la ubicación por WhatsApp
$('#pedirayuda').addEventListener('click',()=>{
  const p=el('p',{className:'nota',textContent:'Buscando su ubicación…'}),caja=el('div',{className:'par'});
  const poner=t=>caja.replaceChildren(ir('Enviar aviso por WhatsApp','https://wa.me/573158540467?text='+encodeURIComponent(t)));
  const yo=$('#yo').textContent||'del equipo';poner(`NECESITO AYUDA. Soy ${yo}. No pude leer mi ubicación.`);
  detalle('Pedir ayuda',[],[ir('Llamar al 123','tel:123'),ir('Llamar a la oficina','tel:+573208542694')],caja,p);
  leerGps().then(g=>{poner(`NECESITO AYUDA. Soy ${yo}. Estoy aquí: https://www.google.com/maps?q=${g.latitud},${g.longitud}`);p.textContent=`Ubicación lista (±${g.precision_m} m). El mensaje se envía cuando usted lo confirme en WhatsApp.`},()=>{p.textContent=SINGPS});
});

// ---------- Costo por kilómetro del mes ----------
$('#costokm').addEventListener('click',async e=>{
  const b=e.currentTarget,[i,z]=tramo('mes',HOY()),r=recorridos.filter(x=>x.fin&&enBogota(x.inicio)>=i&&enBogota(x.inicio)<=z).slice(0,100);
  b.disabled=true;let km=0;
  try{
    const l=r.length?await traer(`/rest/v1/ubicaciones?select=recorrido_id,latitud,longitud,precision_m&recorrido_id=in.(${r.map(x=>x.id).join()})&order=recorrido_id,tomada_en,id`):[];
    const s=l.filter(p=>p.precision_m==null||p.precision_m<=200);s.forEach((p,k)=>{if(k&&s[k-1].recorrido_id===p.recorrido_id)km+=metros(s[k-1],p)/1000});
  }catch(x){tostar(mensaje(x));b.disabled=false;return}
  b.disabled=false;
  const de=c=>total(gastos.filter(g=>!g.anulado_en&&g.categoria===c&&g.fecha>=i&&g.fecha<=z)),c=de('combustible'),p=de('peajes');
  detalle('Costo por kilómetro',[['Periodo',`${fechaDia(i)} al ${fechaDia(z)}`],['Recorridos terminados',String(r.length)],['Kilómetros con GPS',numero(Math.round(km*10)/10)],['Combustible',pesos(c)],['Peajes y parqueo',pesos(p)],['Cada kilómetro cuesta',km>=1?pesos((c+p)/km):'Todavía no hay kilómetros suficientes']],[],el('p',{className:'nota',textContent:'Solo cuenta los kilómetros que se recorrieron con «Compartir mi recorrido». Si faltan recorridos, el costo sale más alto de lo real.'}));
});

// ---------- Conteo del inventario por zonas ----------
$('#contarzona').addEventListener('click',()=>{
  const act=productos.filter(p=>p.activo),zonas=[...new Set(act.map(p=>p.ubicacion||''))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));if(!act.length){tostar('Todavía no hay productos.');return}
  const s=el('select',{},...zonas.map(t=>el('option',{value:t,textContent:`${t||'Sin lugar escrito'} (${act.filter(p=>(p.ubicacion||'')===t).length})`}))),lista=el('div',{className:'lista'}),nota=el('p',{className:'nota'});nota.setAttribute('role','status');
  let campos=[];
  const pinta=()=>{nota.textContent='';campos=act.filter(p=>(p.ubicacion||'')===s.value).map(p=>({p,i:el('input',{type:'number',inputMode:'decimal',min:'0',max:'99999',step:'0.01',placeholder:'Contado'})}));lista.replaceChildren(...campos.map(({p,i})=>el('label',{},rotulo(p),i)))};
  s.addEventListener('change',pinta);pinta();
  const guarda=boton('Guardar conteo',async()=>{
    const l=campos.filter(x=>x.i.value!=='');if(!l.length){nota.textContent='Escriba cuánto contó de al menos un producto.';return}
    if(l.some(x=>!x.i.checkValidity())){nota.textContent='Revise las cantidades.';return}
    guarda.disabled=true;let n=0,igual=0;const dif=[];
    try{for(const {p,i} of l){const hay=producto(p.id).existencia,c=+i.value;if(c===hay)igual++;else{await mover({producto_id:p.id,tipo:'conteo',cantidad:c,nota:('Conteo por zona: '+(s.value||'sin lugar')).slice(0,200)});n++;dif.push(`${p.nombre}: había ${numero(hay)}, se contó ${numero(c)}`)}i.value=''}nota.textContent=`${igual} ${igual===1?'cuadró':'cuadraron'} y ${n} ${n===1?'se corrigió':'se corrigieron'}. ${dif.join('. ')}`}
    catch(x){nota.textContent=`Se guardaron ${n}. ${mensaje(x)}`}
    guarda.disabled=false;pintar();
  },'fuerte');
  detalle('Contar por zonas',[],[],el('div',{className:'lista'},el('label',{},'Dónde está contando',s)),el('p',{className:'nota',textContent:'Escriba lo que contó. Lo que deje vacío no cambia.'}),lista,el('div',{className:'par ajusta'},guarda),nota);
});

// ---------- Comparar proveedores por el costo de cada compra recibida ----------
$('#compararprov').addEventListener('click',()=>{
  const m=new Map();
  for(const f of fichas.filter(x=>x.tipo==='compra'&&x.estado!=='anulada').sort((a,b)=>a.creado_en<b.creado_en?-1:1))for(const i of f.datos.items||[])if(i.v>0&&producto(i.p)){const x=m.get(i.p)||new Map();x.set(f.titulo,{v:i.v,en:f.creado_en});m.set(i.p,x)}
  const l=[...m].map(([p,x])=>({p:producto(p),o:[...x].map(([t,y])=>({t,...y})).sort((a,b)=>a.v-b.v)})).sort((a,b)=>b.o.length-a.o.length||a.p.nombre.localeCompare(b.p.nombre,'es'));
  detalle('Comparar proveedores',[],[],el('p',{className:'nota',textContent:'Se compara el último costo que cobró cada proveedor en las compras guardadas.'}),el('div',{className:'lista'},...l.length?l.slice(0,100).map(({p,o})=>fichita(rotulo(p),pesos(o[0].v),[o.length>1?`Más barato: ${o[0].t}. Ahorra ${pesos(o.at(-1).v-o[0].v)} por ${UNIDADES[p.unidad][0]}.`:'Solo lo ha comprado en un sitio.',...o.map(x=>`${x.t}: ${pesos(x.v)} (${fechaDia(enBogota(x.en))})`)])):[vacio('Todavía no hay compras con costo.')]));
});

// ---------- IVA y retenciones: los porcentajes los pone la empresa ----------
$('#retenciones').addEventListener('click',()=>{
  let v;try{v=JSON.parse(localStorage.getItem('th-retenciones'))||{}}catch{v={}}
  const c=(k,t,x={})=>{const i=el('input',{type:'number',inputMode:'decimal',min:'0',max:'100',step:'0.001',value:v[k]??'',...x});return [k,i,el('label',{},t,i)]},l=[c('base','Valor antes de IVA',{max:'99999999999',step:'1',value:''}),c('iva','IVA (%)',{value:v.iva??19}),c('fuente','Retención en la fuente (%)'),c('reteiva','Retención de IVA (% del IVA)'),c('ica','Retención de ICA (por mil)')],sale=el('dl',{});sale.setAttribute('aria-live','polite');
  const calcula=()=>{
    const d=Object.fromEntries(l.map(([k,i])=>[k,+i.value||0]));if(l.some(([,i])=>!i.checkValidity())){sale.replaceChildren(vacio('Revise los números.'));return}
    const iva=Math.round(d.base*d.iva/100),f=Math.round(d.base*d.fuente/100),r=Math.round(iva*d.reteiva/100),a=Math.round(d.base*d.ica/1000);
    localStorage.setItem('th-retenciones',JSON.stringify({iva:d.iva,fuente:d.fuente,reteiva:d.reteiva,ica:d.ica}));
    sale.replaceChildren(...[['IVA',iva],['Total de la factura',d.base+iva],['Retención en la fuente','−'+pesos(f)],['Retención de IVA','−'+pesos(r)],['Retención de ICA','−'+pesos(a)],['Lo que le pagan',d.base+iva-f-r-a]].map(([t,x])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:typeof x==='number'?pesos(x):x}))));
  };
  for(const [,i] of l)i.addEventListener('input',calcula);
  detalle('IVA y retenciones',[],[],el('div',{className:'lista'},...l.map(x=>x[2])),sale,el('p',{className:'nota',textContent:'Los porcentajes dependen del trabajo, del cliente y del municipio. Pídaselos a su contador. Este celular los recuerda para la próxima vez.'}));calcula();
});

// ---------- Revisar el banco: cada consignación contra los pagos guardados ----------
const PLATAB=/valor|cr[eé]dito|abono|ingreso|consignaci/i;
function fechaBanco(t){
  if(typeof t==='number')return t>30000&&t<80000?clave(new Date(Date.UTC(1899,11,30)+Math.floor(t)*DIA)):null;
  let m=String(t).match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);if(m)m=[m[1],m[2],m[3]];else{m=String(t).match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);if(!m)return null;m=[m[3],m[2],m[1]]}
  const f=`${m[0]}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}`;return isNaN(new Date(f))||clave(new Date(f))!==f?null:f;
}
function cruzarBanco(filas){
  const c=filas.findIndex(f=>f.some(x=>/fecha/i.test(x))&&f.some(x=>PLATAB.test(x)));if(c<0)throw new Error('columnas');
  const cab=filas[c],kf=cab.findIndex(x=>/fecha/i.test(x)),kv=[/cr[eé]dito|abono|ingreso|consignaci/i,/valor/i].map(r=>cab.findIndex(x=>r.test(x))).find(k=>k>=0),kd=cab.findIndex(x=>/descrip|detalle|concepto|referencia/i.test(x));
  const l=filas.slice(c+1).map(f=>({f:fechaBanco(f[kf]??''),v:Math.round(aNumero(f[kv]??'')),d:kd<0?'':String(f[kd]??'')})).filter(x=>x.f&&x.v>0),libres=ingresos().filter(p=>p.medio!=='efectivo').map(p=>({p,f:enBogota(p.creado_en)}));
  for(const x of l){const o=libres.filter(y=>!y.usado&&y.p.valor===x.v&&Math.abs(diasEntre(x.f,y.f))<=3).sort((a,b)=>Math.abs(diasEntre(x.f,a.f))-Math.abs(diasEntre(x.f,b.f)))[0];if(o){o.usado=true;x.p=o.p}}
  const fs=l.map(x=>x.f).sort();return {l,faltan:libres.filter(y=>!y.usado&&fs.length&&y.f>=fs[0]&&y.f<=fs.at(-1))};
}
$('#revisarbanco').addEventListener('click',()=>$('#archivobanco').click());
$('#archivobanco').addEventListener('change',async e=>{
  const a=e.target.files[0];e.target.value='';if(!a)return;
  let r;try{r=cruzarBanco(await filasDe(a))}catch(x){tostar({columnas:'El archivo debe tener una columna «Fecha» y una «Valor» o «Crédito».',grande:'El archivo es muy grande. Descargue solo un mes.'}[x.message]||'No se pudo leer el archivo. Descárguelo del banco como Excel (.xlsx) o CSV.');return}
  const sin=r.l.filter(x=>!x.p),pinta=(l,n)=>el('div',{className:'lista'},...l.length?l.slice(0,100):[vacio(n)]);
  detalle('Revisar el banco',[['Entraron al banco',`${r.l.length} por ${pesos(total(r.l,x=>x.v))}`],['Coinciden con un pago',String(r.l.length-sin.length)]],[],
    el('p',{className:'nota',textContent:'Se comparan el valor exacto y la fecha, con 3 días de margen. El archivo no se guarda ni se cambia ningún pago.'}),
    el('h3',{textContent:`En el banco, sin pago guardado (${sin.length})`}),pinta(sin.map(x=>fichita(x.d||'Consignación',pesos(x.v),[fechaDia(x.f)])),'Todo lo del banco está guardado.'),
    el('h3',{textContent:`Guardados, sin aparecer en el banco (${r.faltan.length})`}),pinta(r.faltan.map(({p,f})=>{const o=ordenes.find(y=>y.id===p.orden_id);return fichita(o?`${ot(o)} · ${o.nombre}`:'Venta',pesos(p.valor),[`${fechaDia(f)} · ${MEDIOS[p.medio]}`],...o?[boton('Abrir '+ot(o),()=>{X.close();fichaOrden(o.id)})]:[])}),'Todos los pagos aparecen en el banco.'));
});
