// Análisis del negocio, dictado por voz, carga desde Excel, etiquetas con código, mapa del taller y apariencia
const costosDe=o=>{
  const u=usados(o.id),r=u.reduce((a,[p,n])=>a+n*(preciosDe(p.id).costo||0),0),g=total(gastos.filter(x=>x.orden_id===o.id&&!x.anulado_en)),e=suyas(o).filter(a=>a.tipo==='externo'&&!a.anulado_en).reduce((a,x)=>a+(x.datos.valor||0),0);
  return {r,g,e,sin:u.filter(([p])=>preciosDe(p.id).costo==null).length,todo:r+g+e};
};
const diasEntre=(a,b)=>Math.round((new Date(b)-new Date(a))/DIA);
const abrirOrden=o=>boton('Abrir '+ot(o),()=>fichaOrden(o.id));
// Palabras con las que se agrupan las fallas que escribe el equipo
const FALLA_DE={'Fugas de aceite':/fuga|gote|bota aceite|bot[oó] aceite|riega/,'Mangueras y acoples':/manguera|acople|racor/,'Cilindros y sellos':/cilindro|sello|empaque|v[aá]stago|camisa/,'Bomba hidráulica':/bomba/,'Sin fuerza o presión':/fuerza|presi[oó]n|lent[ao]|no levanta/,'Recalentamiento':/calien|recalien|temperatura/,'Motor':/motor|humo|arranc|prende|inyec/,'Eléctrico':/el[eé]ctric|bater[ií]a|luces|sensor|cable/,'Frenos':/fren/,'Ruidos o vibración':/ruido|suena|vibra/};
const enAnio=(l,dia,a)=>Array.from({length:12},(_,m)=>l.filter(x=>dia(x)?.slice(0,7)===`${a}-${String(m+1).padStart(2,'0')}`));
// Lo que salió de cada producto en los últimos 90 días, por ventas o por trabajos
function consumo(){
  const m=new Map(),lim=suma(HOY(),-90);
  for(const x of movimientos)if(!x.anulado_en&&enBogota(x.creado_en)>=lim&&['venta','salida','devolucion','retorno'].includes(x.tipo))m.set(x.producto_id,(m.get(x.producto_id)||0)+(x.tipo==='devolucion'||x.tipo==='retorno'?-x.cantidad:x.cantidad));
  return m;
}
const ANALISIS={
  ganancia:['Ganancia por trabajo','Valor del trabajo menos repuestos, gastos y otros talleres. No incluye salarios.',([i,z])=>{
    const l=ordenes.filter(o=>o.estado==='entregado'&&o.valor!=null&&enBogota(o.entregada_en)>=i&&enBogota(o.entregada_en)<=z).map(o=>{const c=costosDe(o);return {o,c,q:o.valor-c.todo}}).sort((a,b)=>b.q-a.q),v=l.reduce((a,x)=>a+x.o.valor,0),q=l.reduce((a,x)=>a+x.q,0);
    return {cifras:[[corto(v),'Valor de trabajos'],[corto(v-q),'Costos'],[(q<0?'−':'')+corto(Math.abs(q)),q<0?'Pérdida':'Ganancia'],[v?Math.round(q/v*100)+' %':'0 %','Margen']],
      lista:l.map(x=>fichita(`${ot(x.o)} · ${x.o.nombre}`,(x.q<0?'−':'')+pesos(Math.abs(x.q)),[x.o.equipo,`Valor ${pesos(x.o.valor)} · Costos ${pesos(x.c.todo)}`,x.c.sin&&'Hay productos sin costo: la cuenta está incompleta.'],abrirOrden(x.o))),
      tabla:[['Orden','Cliente','Valor','Costos','Ganancia'],l.map(x=>[ot(x.o),x.o.nombre,pesos(x.o.valor),pesos(x.c.todo),(x.q<0?'−':'')+pesos(Math.abs(x.q))])],nada:'No hay trabajos entregados con valor en este periodo.'};
  }],
  fallas:['Fallas más repetidas','Se agrupan por las palabras escritas en cada orden. Una orden puede contar en varias.',([i,z])=>{
    const l=ordenes.filter(o=>o.estado!=='anulado'&&enBogota(o.creada_en)>=i&&enBogota(o.creada_en)<=z),g=Object.entries(FALLA_DE).map(([t,r])=>[t,l.filter(o=>r.test(`${o.falla} ${o.diagnostico||''}`.toLowerCase()))]).filter(x=>x[1].length).sort((a,b)=>b[1].length-a[1].length);
    const comun=x=>{const m=new Map();for(const o of x)m.set(o.equipo,(m.get(o.equipo)||0)+1);return [...m].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,n])=>`${k} (${n})`).join(', ')};
    return {cifras:[[l.length,'Equipos recibidos'],[g.length,'Tipos de falla']],lista:g.map(([t,x])=>{const f=fichita(t,String(x.length),['Más en: '+comun(x)]);f.append(barraDe(x.length/g[0][1].length));return f}),tabla:[['Falla','Veces','Equipos'],g.map(([t,x])=>[t,String(x.length),comun(x)])],nada:'No hay fallas para agrupar en este periodo.'};
  }],
  anio:['Comparar con el año pasado','Dinero recibido y equipos entregados, mes a mes.',(_,f)=>{
    const a=+f.slice(0,4),d=x=>enBogota(x.creado_en),h=x=>x.entregada_en&&enBogota(x.entregada_en),en=ordenes.filter(o=>o.estado==='entregado'),[e1,e0]=[a,a-1].map(y=>enAnio(en,h,y)),[p1,p0]=[a,a-1].map(y=>enAnio(ingresos(),d,y).map(x=>total(x))),max=Math.max(1,...p1,...p0),s=l=>l.reduce((x,y)=>x+y,0);
    const nombre=m=>mayus(fecha(new Date(Date.UTC(a,m,1)),{month:'long'}));
    return {cifras:[[corto(s(p1)),'Recibido en '+a],[corto(s(p0)),'Recibido en '+(a-1)],[s(e1.map(x=>x.length)),'Entregados en '+a],[s(e0.map(x=>x.length)),'Entregados en '+(a-1)]],
      lista:p1.map((v,m)=>({v,m})).filter(({v,m})=>v||p0[m]||e1[m].length||e0[m].length).map(({v,m})=>{const x=fichita(nombre(m),cambio(v,p0[m])[0],[`${a}: ${pesos(v)} · ${e1[m].length} entregados`]);x.append(barraDe(v/max),el('small',{textContent:`${a-1}: ${pesos(p0[m])} · ${e0[m].length} entregados`}),barraDe(p0[m]/max));return x}),
      tabla:[['Mes',String(a),String(a-1)],p1.map((v,m)=>[nombre(m),pesos(v),pesos(p0[m])])],nada:'Todavía no hay datos para comparar.'};
  }],
  esperado:['Dinero esperado del mes','Lo que deben los clientes, lo que está listo para entregar y los contratos vigentes.',()=>{
    const fin=tramo('mes',HOY())[1],l=[...deudas().filter(x=>x.vence<=fin).map(x=>[`${ot(x.o)} · ${x.o.nombre}`,x.saldo,'Cartera. '+plazo(x),x.o]),
      ...ordenes.filter(o=>o.estado==='listo'&&o.valor>abonado(o.id)).map(o=>[`${ot(o)} · ${o.nombre}`,o.valor-abonado(o.id),'Listo para entregar',o]),
      ...deTipo('contrato').filter(f=>f.datos.valor&&f.fecha<=fin&&f.hasta>=HOY()).map(f=>[f.titulo,+f.datos.valor,'Contrato mensual. Revise si ya lo pagó'])].sort((a,b)=>b[1]-a[1]),s=t=>l.filter(x=>x[2].startsWith(t)).reduce((a,x)=>a+x[1],0);
    return {cifras:[[corto(s('')),'Esperado'],[corto(s('Cartera')),'Cartera'],[corto(s('Listo')),'Por entregar'],[corto(s('Contrato')),'Contratos']],lista:l.map(([t,v,d,o])=>fichita(t,pesos(v),[d],...o?[abrirOrden(o)]:[])),tabla:[['De quién','Por qué','Valor'],l.map(x=>[x[0],x[2],pesos(x[1])])],nada:'No hay dinero por recibir este mes.',fijo:true};
  }],
  reingresos:['Reingresos','La misma máquina (por serie o placa) volvió antes de 6 meses de haberse entregado.',([i,z])=>{
    const l=[];for(const o of ordenes){const s=plano(o.serie),d=enBogota(o.creada_en);if(!s||o.estado==='anulado'||d<i||d>z)continue;const x=ordenes.filter(y=>y.id!==o.id&&plano(y.serie)===s&&y.entregada_en&&y.entregada_en<o.creada_en).sort((a,b)=>a.entregada_en<b.entregada_en?1:-1)[0];if(x&&diasEntre(enBogota(x.entregada_en),d)<=180)l.push([o,x,diasEntre(enBogota(x.entregada_en),d)])}
    return {cifras:[[l.length,'Equipos que volvieron']],lista:l.map(([o,x,n])=>fichita(`${o.equipo} · ${o.nombre}`,`A los ${n} días`,['Antes: '+x.falla,'Ahora: '+o.falla,nombreDe(x.tecnico_id)&&'Lo había reparado '+nombreDe(x.tecnico_id)],abrirOrden(x),abrirOrden(o))),tabla:[['Equipo','Antes','Ahora','Días'],l.map(([o,x,n])=>[`${o.equipo} · ${o.nombre}`,ot(x),ot(o),String(n)])],nada:'Ninguna máquina volvió en este periodo.'};
  }],
  pedido:['Pedido sugerido','Según lo que salió en los últimos 90 días: alcanza para un mes más el mínimo.',()=>{
    const m=consumo(),l=productos.filter(p=>p.activo).map(p=>{const mes=Math.max(0,(m.get(p.id)||0)/3);return {p,mes,n:Math.ceil(mes+p.minimo-p.existencia)}}).filter(x=>x.n>0).sort((a,b)=>b.n*(preciosDe(b.p.id).costo||0)-a.n*(preciosDe(a.p.id).costo||0)),v=l.reduce((a,x)=>a+x.n*(preciosDe(x.p.id).costo||0),0);
    return {cifras:[[l.length,'Productos por pedir'],[corto(v),'Costo aproximado']],botones:l.length?[boton('Pasar a una compra',()=>pedirFicha('compra',null,l.slice(0,30).map(x=>({p:x.p.id,c:x.n,v:preciosDe(x.p.id).costo||0}))),'fuerte')]:[],lista:l.map(x=>fichita(x.p.nombre,'Pedir '+cuanto(x.n,x.p),[[x.p.marca,x.p.codigo].filter(Boolean).join(' · '),`Hay ${cuanto(x.p.existencia,x.p)} · salen ${numero(x.mes)} al mes · mínimo ${numero(x.p.minimo)}`])),tabla:[['Producto','Hay','Pedir'],l.map(x=>[rotulo(x.p),cuanto(x.p.existencia,x.p),cuanto(x.n,x.p)])],nada:'No hace falta pedir nada por ahora.',fijo:true};
  }],
  quietos:['Productos quietos','Con existencia y sin ninguna salida en 90 días.',()=>{
    const m=consumo(),lim=suma(HOY(),-90),l=productos.filter(p=>p.activo&&p.existencia>0&&!(m.get(p.id)>0)&&enBogota(p.creado_en)<lim).map(p=>({p,v:p.existencia*(preciosDe(p.id).costo||0),u:movimientos.find(x=>x.producto_id===p.id&&['venta','salida'].includes(x.tipo)&&!x.anulado_en)})).sort((a,b)=>b.v-a.v);
    return {cifras:[[l.length,'Productos quietos'],[corto(l.reduce((a,x)=>a+x.v,0)),'Dinero quieto a costo']],lista:l.map(x=>fichita(x.p.nombre,pesos(x.v),['Hay '+cuanto(x.p.existencia,x.p),x.u?'Última salida: '+fechaDia(enBogota(x.u.creado_en)):'Nunca ha salido'],...x.p.publicado&&libroEscribe('ofertaweb')?[boton('Poner en oferta',()=>pedirFicha('ofertaweb',null,{titulo:rotulo(x.p),datos:{}}))]:[])),tabla:[['Producto','Hay','Valor a costo'],l.map(x=>[rotulo(x.p),cuanto(x.p.existencia,x.p),pesos(x.v)])],nada:'No hay productos quietos.',fijo:true};
  }],
  costos:['Costos que subieron','Cambios de costo guardados en el historial.',([i,z])=>{
    const l=cambios.filter(c=>c.tabla==='productos_precios'&&c.antes?.costo>0&&c.despues?.costo>c.antes.costo&&enBogota(c.en)>=i&&enBogota(c.en)<=z).map(c=>({c,k:Math.round((c.despues.costo/c.antes.costo-1)*100)})).sort((a,b)=>b.k-a.k);
    return {cifras:[[l.length,'Subidas de costo']],lista:l.map(({c,k})=>fichita(c.cual||'Producto',`Subió ${k} %`,[`De ${pesos(c.antes.costo)} a ${pesos(c.despues.costo)}`,momento(c.en),'Revise si también debe cambiar el precio de venta.'])),tabla:[['Producto','Antes','Ahora','Subió'],l.map(({c,k})=>[c.cual||'Producto',pesos(c.antes.costo),pesos(c.despues.costo),k+' %'])],nada:'Ningún costo subió en este periodo.'};
  }]
};
let analisisDe='ganancia',ultimoAnalisis=null;
function pintarAnalisis(){
  if(!jefe()||vista!=='analisis')return;
  const f=$('#fechaanalisis').value||HOY(),t=tramo($('#periodoanalisis').value,f),[titulo,nota,hacer]=ANALISIS[analisisDe],r=hacer(t,f);
  $('#cualanalisis').value=analisisDe;$('#notaanalisis').textContent=nota;
  $('#elegiranalisis').hidden=!!r.fijo;cifras('#cifrasanalisis',r.cifras);document.querySelectorAll('#cifrasanalisis b').forEach(b=>b.classList.toggle('palabra',/[a-záéíóú]{5}/i.test(b.textContent)));
  $('#lanalisis').replaceChildren(...r.lista.length?r.lista.slice(0,80):[vacio(r.nada)]);
  $('#botonesanalisis').replaceChildren(...r.botones||[],...r.tabla[1].length?[boton('PDF',()=>crearArchivo(()=>pdfAnalisis(),$('#fallo')))]:[]);
  ultimoAnalisis={titulo,nota,r,cuando:r.fijo?fechaDia(HOY()):analisisDe==='anio'?f.slice(0,4):`${fechaDia(t[0])} al ${fechaDia(t[1])}`};
}
async function pdfAnalisis(){
  const {titulo,nota,r,cuando:c}=ultimoAnalisis,{H,fin}=await documento('Análisis',titulo,[['Periodo',c],...r.cifras.map(([n,t])=>[t,String(n)])]),[cab,filas]=r.tabla,otras=cab.length-1,w=otras>3?80:95;
  H.titulo(titulo);H.tabla(cab.map((t,k)=>({t,w:k?w:515-w*otras,a:k&&k===otras?'d':undefined,n:k===otras})),filas);H.parrafo(nota,{t:8.5,c:GRIS});
  return fin(`TODOHIDRAULICOS-${plano(titulo).replace(/\W+/g,'-')}-${HOY()}`);
}
opciones($('#cualanalisis'),Object.fromEntries(Object.entries(ANALISIS).map(([k,x])=>[k,x[0]])));
$('#cualanalisis').addEventListener('change',e=>{analisisDe=e.target.value;pintarAnalisis()});
for(const s of ['#periodoanalisis','#fechaanalisis'])$(s).addEventListener('change',pintarAnalisis);

// ---------- Seguimiento: cotizaciones sin respuesta y equipos sin recoger ----------
function pintarSeguimiento(){
  if(rol==='tecnico')return;
  const h=HOY(),c=porDias('porvencer',cotizas.filter(x=>x.estado==='enviada'),x=>x.creada_en,'cotiza').map(x=>({x,o:ordenes.find(o=>o.id===x.orden_id),n:diasEntre(enBogota(x.creada_en),h)})).filter(y=>y.o&&enTaller(y.o)).sort((a,b)=>b.n-a.n);
  $('#dcotizas').hidden=!tiene('dinero');
  $('#lcotizas').replaceChildren(...c.length?c.map(({x,o,n})=>fichita(`${cz(x)} · ${o.nombre}`,pesos(x.total),[`${o.equipo} · ${n===0?'Enviada hoy':`Hace ${n} ${n===1?'día':'días'}`}${suma(enBogota(x.creada_en),x.dias)<h?' · ya venció':''}`],wa(o.telefono,`Hola, ${o.nombre}. Le escribimos de TODOHIDRAULICOS. ¿Pudo revisar la cotización ${cz(x)} por ${pesos(x.total)}? Si tiene dudas, con gusto le ayudamos: ${enlaceCliente('cotizacion='+x.enlace)}`),abrirOrden(o))):[nadaPorDias('porvencer','No hay cotizaciones esperando respuesta.')]);
  // La fecha en que quedó listo sale del historial, que solo ve la administración
  const listo=o=>cambios.find(k=>k.tabla==='ordenes'&&k.despues?.estado==='listo'&&k.cual?.startsWith(o.numero+' ·'))?.en,l=porDias('porvencer',ordenes.filter(o=>o.estado==='listo'),o=>[o.creada_en,listo(o)],'listo').map(o=>({o,d:listo(o)})).sort((a,b)=>(a.d||a.o.creada_en)<(b.d||b.o.creada_en)?-1:1);
  $('#lrecoger').replaceChildren(...l.length?l.map(({o,d})=>fichita(`${ot(o)} · ${o.nombre}`,d?`Listo hace ${diasEntre(enBogota(d),h)} días`:'Listo',[[o.equipo,o.marca].filter(Boolean).join(' '),`Recibido el ${fechaDia(enBogota(o.creada_en))}`],wa(o.telefono,`Hola, ${o.nombre}. Le escribimos de TODOHIDRAULICOS. Su equipo (${o.equipo}, orden ${ot(o)}) está listo para recoger en la Calle 2 No. 3-06 Esquina, Neiva. Lunes a viernes 8 a. m. a 6 p. m. y sábados 8 a. m. a 1 p. m.`),abrirOrden(o))):[nadaPorDias('porvencer','No hay equipos esperando que los recojan.')]);
}

// ---------- Mapa del taller: qué equipo está en cada lugar ----------
function pintarMapaTaller(){
  const m=new Map();for(const o of ordenes.filter(enTaller)){const k=o.ubicacion?.trim()||'Sin ubicación';m.set(k,[...m.get(k)||[],o])}
  $('#mapataller').replaceChildren(...m.size?[...m].sort((a,b)=>a[0]==='Sin ubicación'?1:b[0]==='Sin ubicación'?-1:a[0].localeCompare(b[0],'es',{numeric:true})).map(([k,l])=>el('div',{className:'zona'},el('h2',{textContent:`${k} (${l.length})`}),...l.map(o=>{const b=boton(`${ot(o)} · ${o.equipo}`,()=>fichaOrden(o.id));b.append(el('span',{className:'etiqueta '+o.estado,textContent:TALLER[o.estado]}));return b}))):[vacio('No hay equipos en el taller.')]);
}

// ---------- En la orden y en la recepción ----------
const cargaDe=id=>ordenes.filter(o=>o.tecnico_id===id&&enTaller(o)&&o.estado!=='listo').length;
function verCarga(){
  const l=[...$('#otecnico').options].filter(x=>x.value).map(x=>({x,n:cargaDe(x.value)}));if(!l.length)return;
  const min=Math.min(...l.map(y=>y.n));l.forEach(({x,n})=>{x.textContent=`${nombreDe(x.value)} (${n} ${n===1?'equipo':'equipos'}${n===min&&l.length>1?', el que tiene menos':''})`.replace('el que tiene menos','menos carga')});
}
// Antes y después: compara la primera y la última prueba de presión del mismo punto
function graficaPresion(o){
  const g=new Map();for(const a of suyas(o).filter(x=>x.tipo==='presion'&&!x.anulado_en).sort((a,b)=>a.creado_en<b.creado_en?-1:1)){const k=plano(a.datos.punto)+a.datos.unidad;g.set(k,[...g.get(k)||[],a])}
  return [...g.values()].filter(l=>l.length>1).map(l=>{const a=l[0],b=l.at(-1),max=Math.max(a.datos.medida,b.datos.medida,a.datos.esperada||0,b.datos.esperada||0,1),u=x=>`${numero(x)} ${a.datos.unidad}`,f=fichita('Presión: '+a.datos.punto,`${b.datos.medida>=a.datos.medida?'+':'−'}${u(Math.abs(Math.round((b.datos.medida-a.datos.medida)*10)/10))}`,['Antes: '+u(a.datos.medida)]),e=b.datos.esperada??a.datos.esperada;
    f.append(barraDe(a.datos.medida/max),el('small',{textContent:'Después: '+u(b.datos.medida)}),barraDe(b.datos.medida/max),...e!=null?[el('small',{textContent:'Esperada: '+u(e)})]:[]);return f});
}
// Fecha sugerida: lo que han tardado los trabajos parecidos, sin caer en domingo ni festivo
function fechaSugerida(equipo){
  const d=ordenes.filter(o=>o.estado==='entregado'&&plano(o.equipo)===plano(equipo)).slice(0,40).map(o=>diasEntre(enBogota(o.creada_en),enBogota(o.entregada_en))).sort((a,b)=>a-b);
  if(d.length<3)return null;
  let f=suma(HOY(),Math.max(1,d[Math.floor(d.length/2)]));while(!new Date(f).getUTCDay()||festivos(+f.slice(0,4)).has(f))f=suma(f,1);
  return [f,d.length];
}
let sugeridaPara='';
function sugerirEntrega(){
  const f=$('#recibir').elements;if(f.equipo.value===sugeridaPara)return;sugeridaPara=f.equipo.value;
  const s=f.equipo.value.trim()&&fechaSugerida(f.equipo.value.trim()),c=$('#sugerida');
  c.replaceChildren(...s?[`Trabajos parecidos (${s[1]}) sugieren entregar el ${fechaDia(s[0])}. `,boton('Usar esa fecha',()=>{f.prometida.value=s[0];c.replaceChildren()},'enlace')]:[]);
}
$('#recibir').elements.equipo.addEventListener('change',sugerirEntrega);$('#recibir').addEventListener('reset',()=>{sugeridaPara='';$('#sugerida').replaceChildren()});

// ---------- Dictar por voz: el navegador escribe lo que se habla ----------
const Voz=window.SpeechRecognition||window.webkitSpeechRecognition;let oyendo=null;
function ponerDictado(t){
  if(!Voz||t.dataset.voz)return;t.dataset.voz='1';
  const b=boton('Dictar',e=>{
    e.preventDefault();if(oyendo){const mismo=oyendo.b===b;oyendo.v.stop();if(mismo)return}
    const v=new Voz(),base=t.value.trim();let dicho='';v.lang='es-CO';v.continuous=true;v.interimResults=true;
    v.onresult=r=>{dicho=[...r.results].map(x=>x[0].transcript.trim()).join(' ');t.value=[base,dicho].filter(Boolean).join(' ').slice(0,t.maxLength>0?t.maxLength:undefined)};
    v.onerror=x=>{if(!['no-speech','aborted'].includes(x.error))tostar(x.error==='not-allowed'?'No hay permiso para usar el micrófono.':x.error==='network'?'Para dictar se necesita internet.':'No se pudo escuchar. Intente de nuevo.')};
    v.onend=()=>{b.textContent='Dictar';b.setAttribute('aria-pressed','false');if(oyendo?.v===v)oyendo=null;if(dicho)t.dispatchEvent(new Event('input',{bubbles:true}))};
    try{v.start();oyendo={v,b};b.textContent='Escuchando… tocar para terminar';b.setAttribute('aria-pressed','true');if(!localStorage.getItem('th-voz')){localStorage.setItem('th-voz','1');tostar('Hable normal. El navegador manda el audio a su servicio de voz para escribirlo.')}}catch{tostar('No se pudo usar el micrófono.')}
  },'dictar');
  b.setAttribute('aria-pressed','false');t.closest('label').after(b);
}
document.querySelectorAll('#recibir textarea,#odiagnostico,#osolucion').forEach(ponerDictado);
document.addEventListener('close',()=>oyendo?.v.stop(),true);

// ---------- Cargar productos desde Excel o CSV ----------
async function abrirZip(archivo){
  const b=new Uint8Array(await archivo.arrayBuffer()),d=new DataView(b.buffer),lee=new TextDecoder(),r={};let p=b.length-22;
  while(p>=0&&d.getUint32(p,true)!==0x06054b50)p--;if(p<0)throw new Error('formato');
  for(let i=d.getUint32(p+16,true),n=d.getUint16(p+10,true);n--;){
    const m=d.getUint16(i+10,true),t=d.getUint32(i+20,true),real=d.getUint32(i+24,true),ln=d.getUint16(i+28,true),x=d.getUint32(i+42,true),nombre=lee.decode(b.subarray(i+46,i+46+ln));
    if(/^xl\/(sharedStrings|worksheets\/sheet\d+|workbook|_rels\/workbook\.xml)\.?(xml|rels)$/.test(nombre)){
      if(real>2e7)throw new Error('grande');
      const y=x+30+d.getUint16(x+26,true)+d.getUint16(x+28,true),c=b.slice(y,y+t);r[nombre]=m?await new Response(new Blob([c]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text():lee.decode(c);
    }
    i+=46+ln+d.getUint16(i+30,true)+d.getUint16(i+32,true);
  }
  return r;
}
async function filasDe(archivo){
  if(archivo.size>5e6)throw new Error('grande');
  if(!/\.xlsx$/i.test(archivo.name)){
    let t=new TextDecoder('utf-8').decode(await archivo.arrayBuffer());if(t.includes('\ufffd'))t=new TextDecoder('windows-1252').decode(await archivo.arrayBuffer());
    const s=[';','\t',','].map(c=>[c,t.split('\n')[0].split(c).length]).sort((a,b)=>b[1]-a[1])[0][0],l=[[]];let v='',q=false;t=t.replace(/^\ufeff/,'');
    for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){v+='"';i++}else q=false}else v+=c}else if(c==='"')q=true;else if(c===s){l.at(-1).push(v);v=''}else if(c==='\n'){l.at(-1).push(v.replace(/\r$/,''));v='';l.push([])}else v+=c}
    l.at(-1).push(v);return l;
  }
  const z=await abrirZip(archivo),xml=t=>new DOMParser().parseFromString(t,'application/xml'),todos=(n,t)=>[...n.getElementsByTagNameNS('*',t)],letras=z['xl/sharedStrings.xml']?todos(xml(z['xl/sharedStrings.xml']),'si').map(s=>todos(s,'t').map(x=>x.textContent).join('')):[];
  const h=Object.keys(z).filter(k=>k.startsWith('xl/worksheets/')).sort((a,b)=>a.localeCompare(b,'es',{numeric:true}))[0];if(!h)throw new Error('formato');
  return todos(xml(z[h]),'row').map(r=>{const l=[];for(const c of todos(r,'c')){const k=[...(c.getAttribute('r')||'').replace(/\d/g,'')].reduce((a,x)=>a*26+x.charCodeAt(0)-64,0)-1,v=todos(c,'v')[0]?.textContent??'',t=c.getAttribute('t');l[k<0?l.length:k]=t==='s'?letras[+v]:t==='inlineStr'?todos(c,'t').map(x=>x.textContent).join(''):t&&t!=='n'||v===''?v:+v}return Array.from(l,x=>x??'')});
}
const COLUMNA={nombre:/^(nombre|producto|descripcion|articulo|referencia y nombre)/,tipo:/^(clase|tipo|categoria)/,codigo:/^(codigo|referencia|ref|sku)/,marca:/^marca/,ubicacion:/^(ubicacion|estante|bodega)/,unidad:/^(unidad|medida|presentacion)/,cantidad:/^(cantidad|existencia|stock|saldo|hay)/,minimo:/^minimo/,costo:/^(costo|valor compra|precio compra|precio de compra)/,precio:/^(precio|valor venta|venta)/};
// «1.250.000», «$ 1,250,000» y «1250,5» se leen bien
function aNumero(t){
  if(typeof t==='number')return t;if(!String(t).trim())return null;t=String(t).replace(/[^\d.,-]/g,'');if(!/\d/.test(t))return NaN;
  if(/^-?\d{1,3}([.,]\d{3})+$/.test(t))t=t.replace(/[.,]/g,'');else if(t.includes(',')&&t.includes('.'))t=t.lastIndexOf(',')>t.lastIndexOf('.')?t.replace(/\./g,'').replace(',','.'):t.replace(/,/g,'');else t=t.replace(',','.');
  return isFinite(+t)?+t:NaN;
}
function leerProductos(filas){
  const i=filas.slice(0,15).findIndex(f=>f.some(c=>COLUMNA.nombre.test(plano(String(c).trim()))));if(i<0)throw new Error('columnas');
  const donde={};filas[i].forEach((c,k)=>{const t=plano(String(c).trim());for(const [n,r] of Object.entries(COLUMNA))if(!(n in donde)&&r.test(t)){donde[n]=k;break}});
  const bien=[],mal=[],vistos=new Set(),clase=t=>Object.keys(CLASES).find(k=>plano(t).startsWith(k)),unidad=t=>Object.keys(UNIDADES).find(k=>plano(t).startsWith(k)||UNIDADES[k].some(u=>plano(u)===plano(t)));
  filas.slice(i+1).forEach((f,n)=>{
    const v=k=>k in donde?String(f[donde[k]]??'').trim():'';if(!f.some(c=>String(c).trim()))return;
    const d={id:null,activo:true,nombre:v('nombre'),tipo:clase(v('tipo'))||'repuesto',codigo:v('codigo')||null,marca:v('marca')||null,ubicacion:v('ubicacion')||null,unidad:unidad(v('unidad'))||'unidad'},no=t=>mal.push(`Fila ${i+n+2}: ${d.nombre||'sin nombre'}. ${t}`);
    for(const k of ['cantidad','minimo','costo','precio'])d[k]=aNumero(k in donde?f[donde[k]]??'':'');d.minimo??=0;for(const k of ['costo','precio'])if(d[k]!=null)d[k]=Math.round(d[k]);
    const id=plano([d.nombre,d.marca,d.codigo].join('|')),cod=d.codigo&&plano(d.codigo);
    if(d.nombre.length<2||d.nombre.length>100)return no('El nombre debe tener entre 2 y 100 letras.');
    if((d.codigo||'').length>40||(d.marca||'').length>60||(d.ubicacion||'').length>80)return no('Código, marca o ubicación muy largos.');
    if(['cantidad','minimo','costo','precio'].some(k=>Number.isNaN(d[k])||d[k]<0||d[k]>99999999))return no('Hay un número que no se entiende.');
    if(productos.some(p=>plano([p.nombre,p.marca,p.codigo].join('|'))===id||cod&&plano(p.codigo)===cod))return no('Ya está en el inventario: no se cambia.');
    if(vistos.has(id)||cod&&vistos.has('c:'+cod))return no('Está repetido en el archivo.');
    vistos.add(id);if(cod)vistos.add('c:'+cod);bien.push(d);
  });
  return {bien,mal};
}
$('#plantilla').addEventListener('click',()=>{
  const u=URL.createObjectURL(new Blob(['\ufeffNombre;Clase;Código;Marca;Ubicación;Unidad;Cantidad;Mínimo;Costo;Precio\r\n'],{type:'text/csv'})),a=el('a',{href:u,download:'Plantilla-productos.csv'});a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);
});
$('#cargarexcel').addEventListener('click',()=>$('#archivoexcel').click());
$('#archivoexcel').addEventListener('change',async e=>{
  const a=e.target.files[0];e.target.value='';if(!a)return;
  let r;try{r=leerProductos(await filasDe(a))}catch(x){tostar({columnas:'No se encontró la columna «Nombre». Use la plantilla.',grande:'El archivo es muy grande. Divídalo en partes.'}[x.message]||'No se pudo leer el archivo. Guárdelo como .xlsx o .csv.');return}
  if(r.bien.length>1000){tostar('Son más de 1.000 productos. Divida el archivo en partes.');return}
  const estado=el('p',{className:'nota',role:'status'}),b=boton(`Agregar ${r.bien.length} ${r.bien.length===1?'producto':'productos'}`,async()=>{
    b.disabled=true;let n=0;const fallan=[];
    for(const d of r.bien){if(!sesion)return;try{await api('POST','/rest/v1/rpc/guardar_producto',{p:d});n++}catch(x){if(!x.estado){fallan.push('Se cortó internet. Vuelva a cargar el mismo archivo: los que ya entraron no se repiten.');break}fallan.push(`${d.nombre}: ${falloG(x)}`)}estado.textContent=`Guardando ${n} de ${r.bien.length}…`}
    try{await traerInventario();pintar()}catch{/* se actualiza solo en un minuto */}
    estado.textContent=`Se agregaron ${n} productos.`;b.hidden=true;lista.replaceChildren(...fallan.map(t=>el('li',{textContent:t})));
  },'fuerte'),lista=el('ul',{className:'nota'},...r.mal.slice(0,50).map(t=>el('li',{textContent:t})));
  detalle('Cargar productos',[['Archivo',a.name],['Nuevos',String(r.bien.length)],['No se cargan',String(r.mal.length)]],r.bien.length?[b]:[],estado,el('div',{className:'lista'},...r.bien.slice(0,5).map(d=>fichita(d.nombre,d.precio!=null?pesos(d.precio):'',[[CLASES[d.tipo],d.marca,d.codigo].filter(Boolean).join(' · '),`Cantidad ${numero(d.cantidad||0)} · Costo ${d.costo!=null?pesos(d.costo):'sin poner'}`])),...r.bien.length>5?[vacio(`Y ${r.bien.length-5} más.`)]:[]),lista);
});

// ---------- Etiquetas con código de barras (Code 128) ----------
const C128='212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232'.match(/.{6}/g);
function barrasDe(t){
  const c=[104,...[...t].map(x=>x.charCodeAt(0)-32)];c.push(c.reduce((a,x,i)=>a+x*(i||1),0)%103);
  return c.map(x=>C128[x]).join('')+'2331112';
}
const conCodigo=p=>/^[\x20-\x7e]{1,24}$/.test(p.codigo||'');
function pdfEtiquetas(l){
  const P=lapiz();l.forEach((p,n)=>{
    const k=n%24;if(!k)P.nueva();const x=25+k%3*183,y=30+Math.floor(k/3)*98,b=barrasDe(p.codigo),m=[...b].reduce((a,c)=>a+ +c,0),u=Math.min(1.3,150/m);let q=x+(175-m*u)/2;
    P.texto(p.nombre,x+87.5,y+12,{t:9,n:true,a:'c',max:165});[...b].forEach((c,i)=>{if(i%2===0)P.caja(q,y+18,c*u,38,'#000000');q+=c*u});
    P.texto(p.codigo,x+87.5,y+67,{t:9,a:'c'});if(preciosDe(p.id).precio!=null&&$('#conprecio')?.checked)P.texto(pesos(precioHoy(p)),x+87.5,y+81,{t:11,n:true,a:'c'});
  });
  return archivoPdf(P,'Etiquetas TODOHIDRAULICOS',`TODOHIDRAULICOS-etiquetas-${HOY()}`);
}
$('#etiquetas').addEventListener('click',()=>{
  const l=productos.filter(p=>p.activo&&conCodigo(p)),sin=productos.filter(p=>p.activo).length-l.length;
  if(!l.length){tostar('Primero póngale código a los productos.');return}
  const lista=el('div',{className:'lista elegibles'},...l.slice(0,300).map(p=>el('label',{className:'permiso'},el('input',{type:'checkbox',value:p.id}),el('span',{textContent:rotulo(p)})))),n=el('input',{type:'number',min:'1',max:'50',value:'1'});
  detalle('Etiquetas con código',[],[boton('Marcar todos',()=>lista.querySelectorAll('input').forEach(x=>{x.checked=true})),boton('Crear PDF',()=>{const c=Math.min(50,Math.max(1,Math.round(+n.value)||1)),e=[...lista.querySelectorAll(':checked')].flatMap(x=>Array(c).fill(producto(x.value)));if(!e.length){tostar('Marque al menos un producto.');return}if(e.length>600){tostar('Son demasiadas etiquetas. Haga menos de 600 a la vez.');return}crearArchivo(()=>pdfEtiquetas(e),avisoInv)},'fuerte')],
    el('label',{},'Cuántas de cada uno',n),el('label',{className:'permiso'},el('input',{type:'checkbox',id:'conprecio'}),el('span',{textContent:'Poner el precio'})),lista,el('p',{className:'nota',textContent:`24 etiquetas por hoja.${sin?` ${sin} ${sin===1?'producto no sale':'productos no salen'} porque no tienen código o usa letras especiales.`:''} «Leer código» en Inventario las reconoce.`}));
});
const avisoInv=$('#avisoinv');

// ---------- Apariencia: se guarda en este equipo ----------
const APARIENCIA={claro:['#modoclaro','Modo claro'],grande:['#letragrande','Letra grande']};
function verApariencia(){
  for(const [k,[s]] of Object.entries(APARIENCIA)){const si=localStorage.getItem('th-'+k)==='1';document.documentElement.classList.toggle(k,si);$(s).setAttribute('aria-checked',si);$(s).querySelector('small').textContent=si?'Encendido':'Apagado'}
  $('meta[name=theme-color]').content=localStorage.getItem('th-claro')==='1'?'#f3f5f8':'#0b0f17';
}
for(const [k,[s]] of Object.entries(APARIENCIA))$(s).addEventListener('click',()=>{localStorage.setItem('th-'+k,localStorage.getItem('th-'+k)==='1'?'0':'1');verApariencia()});
verApariencia();
function pintarAnalitica(){pintarAnalisis();pintarSeguimiento();pintarMapaTaller()}
