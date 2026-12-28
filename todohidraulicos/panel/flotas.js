// Informes para empresas con varias máquinas, búsqueda con palabras normales y ajustes para usar la aplicación en el taller

// ---------- Máquinas de cada empresa ----------
const serieDe=o=>plano(o.serie||'').replace(/[^a-z0-9]/g,''),maquinaDe=o=>serieDe(o)||plano([o.equipo,o.marca,o.modelo].filter(Boolean).join(' '));
const nombreMaquina=o=>[o.equipo,o.marca,o.modelo].filter(Boolean).join(' ')+(o.serie?` · ${o.serie}`:'');
const maquinasDe=l=>{const m=new Map();for(const o of l)if(o.estado!=='anulado'){const k=maquinaDe(o);m.set(k,[...m.get(k)||[],o])}return [...m.values()].map(x=>x.sort((a,b)=>a.creada_en<b.creada_en?1:-1))};
const trabajosDe=(n,i='0000',z='9999')=>ordenes.filter(o=>o.estado!=='anulado'&&plano(o.nombre)===plano(n)&&enTramo(enBogota(o.creada_en),[i,z]));
// Días que una máquina pasó en el taller dentro del periodo
function diasEnTaller(l,[i,z]){const d=new Set();for(const o of l){let a=enBogota(o.creada_en),b=o.entregada_en?enBogota(o.entregada_en):HOY();if(a<i)a=i;if(b>z)b=z;for(let n=0;a<=b&&n<800;n++,a=suma(a,1))d.add(a)}return d.size}
ANALISIS.disponibilidad=['Días disponibles de cada máquina','Qué parte del periodo estuvo lista para trabajar. Solo cuenta los días que pasó en este taller.',t=>{
  const z=t[1]>HOY()?HOY():t[1],n=Math.max(1,diasEntre(t[0],z)+1),l=maquinasDe(ordenes).map(x=>({o:x[0],d:diasEnTaller(x,[t[0],z])})).filter(x=>x.d).sort((a,b)=>b.d-a.d);
  return {cifras:[[l.length,'Máquinas que pararon'],[l.length?cienDe(n-mediaDe(l.map(x=>x.d)),n)+' %':'—','Disponibles en promedio']],lista:l.slice(0,60).map(({o,d})=>filaBarra(nombreMaquina(o),cienDe(n-d,n)+' %',[o.nombre,`${plural(d,'día','días')} en el taller · ${plural(d*8,'hora','horas')} de trabajo perdidas, a 8 por día`],(n-d)/n)),tabla:[['Máquina','Cliente','Días parada','Disponible'],l.map(({o,d})=>[nombreMaquina(o),o.nombre,String(d),cienDe(n-d,n)+' %'])],nada:'Ninguna máquina estuvo en el taller en este periodo.'};
}];
ANALISIS.repetidaflota=['La misma falla en varias máquinas','Cuando una empresa tiene dos o más máquinas con el mismo problema en un año, puede ser la operación, el aceite o el repuesto.',()=>{
  const lim=suma(HOY(),-365),m=new Map();for(const o of ordenes)if(o.estado!=='anulado'&&enBogota(o.creada_en)>=lim)for(const [k,r] of Object.entries(FALLA_DE))if(r.test(`${o.falla} ${o.diagnostico||''}`.toLowerCase())){const c=quien(o)+'|'+k,x=m.get(c)||{o,k,s:new Map()};x.s.set(maquinaDe(o),o);m.set(c,x)}
  const l=[...m.values()].filter(x=>x.s.size>1).sort((a,b)=>b.s.size-a.s.size);
  return {cifras:[[l.length,'Fallas repetidas'],[new Set(l.map(x=>quien(x.o))).size,'Empresas']],lista:l.slice(0,50).map(({o,k,s})=>fichita(`${o.nombre}: ${k}`,plural(s.size,'máquina','máquinas'),[...s.values()].slice(0,5).map(nombreMaquina),wa(o.telefono,`Hola, ${o.nombre}. Vimos la misma falla (${k.toLowerCase()}) en ${s.size} de sus máquinas. Queremos revisar la causa con usted. TODOHIDRAULICOS.`))),tabla:[['Empresa','Falla','Máquinas'],l.map(({o,k,s})=>[o.nombre,k,String(s.size)])],nada:'Ninguna empresa tiene la misma falla en dos máquinas.',fijo:true};
}];
ANALISIS.incompletosdatos=['Datos por completar','Teléfonos cortos, equipos sin serie y productos sin foto.',()=>{
  const f=[],c=new Set();for(const o of ordenes)if(o.estado!=='anulado'){const k=quien(o);if(String(o.telefono||'').replace(/\D/g,'').length<10&&!c.has(k)){c.add(k);f.push([`${o.nombre}`,'Teléfono incompleto',o.telefono||'Sin teléfono',abrirOrden(o)])}if(enTaller(o)&&!o.serie)f.push([`${ot(o)} · ${o.equipo}`,'Sin serie o placa',o.nombre,abrirOrden(o)])}
  for(const p of productos)if(p.activo&&!p.foto&&p.existencia>0)f.push([p.nombre,'Producto sin foto',p.codigo||'',boton('Abrir',()=>fichaProducto(p.id))]);
  const n=t=>f.filter(x=>x[1]===t).length;return {cifras:[[n('Teléfono incompleto'),'Teléfonos'],[n('Sin serie o placa'),'Sin serie'],[n('Producto sin foto'),'Sin foto']],lista:f.slice(0,80).map(([t,q,d,b])=>fichita(t,q,[d],b)),tabla:[['Qué','Falta','Dato'],f.map(x=>x.slice(0,3))],nada:'Todo está completo.',fijo:true};
}];
TEMAS_ANALISIS['Ventas y clientes'].push('repetidaflota','incompletosdatos');TEMAS_ANALISIS.Taller.push('disponibilidad');temasAnalisis();

// ---------- Informes en PDF para la empresa ----------
const filaTrabajo=(o,$$)=>[fechaDia(enBogota(o.creada_en)),`${ot(o)} · ${[o.equipo,o.serie].filter(Boolean).join(' · ')}`,o.diagnostico||o.falla||'',...$$?[o.valor?pesos(o.valor):'']:[]];
const COLS=$$=>[{t:'Fecha',w:65},{t:'Orden y máquina',w:150},{t:'Qué se encontró o se hizo',w:$$?220:300},...$$?[{t:'Valor',w:80,a:'d'}]:[]];
async function pdfEmpresa(tipo,n,i,z){
  const l=trabajosDe(n,i,z).sort((a,b)=>a.creada_en<b.creada_en?-1:1),M1=maquinasDe(l),plata=tipo==='trimestre'||tipo==='seguro',T={mes:'Acta mensual de servicio',trimestre:'Informe trimestral',seguro:'Informe para la aseguradora'}[tipo];if(!l.length)throw new Error('nada');
  const {P,H,fin}=await documento(T,`${fechaDia(i)} al ${fechaDia(z)}`,[['Empresa',l[0].nombre],['Máquinas atendidas',String(M1.length)],['Servicios',String(l.length)],plata&&tiene('dinero')&&['Valor',pesos(total(l,o=>o.valor||0))]].filter(Boolean));
  if(tipo==='seguro')for(const x of M1){H.titulo(nombreMaquina(x[0]));for(const o of [...x].reverse())H.parrafo([`${fechaDia(enBogota(o.creada_en))} · ${ot(o)}`,'Falla que reportó el cliente: '+(o.falla||'Sin anotar'),'Lo que encontró el taller: '+(o.diagnostico||'Sin anotar'),o.valor&&tiene('dinero')&&'Valor de la reparación: '+pesos(o.valor),o.entregada_en&&'Entregado el '+fechaDia(enBogota(o.entregada_en))].filter(Boolean).join('\n'))}
  else{H.titulo('Trabajos del periodo');H.tabla(COLS(plata&&tiene('dinero')),l.map(o=>filaTrabajo(o,plata&&tiene('dinero'))))}
  if(tipo==='trimestre'){const f=Object.entries(FALLA_DE).map(([k,r])=>[k,l.filter(o=>r.test(`${o.falla} ${o.diagnostico||''}`.toLowerCase())).length]).filter(x=>x[1]).sort(mayorA);H.titulo('Lo que más falló');H.parrafo(f.length?f.slice(0,5).map(([k,c])=>`• ${k}: ${plural(c,'vez','veces')}`).join('\n'):'No hay fallas escritas.');H.titulo('Para revisar juntos');H.parrafo([f[0]?.[1]>1&&`• ${f[0][0]} se repitió. Conviene revisar la causa en las demás máquinas.`,l.some(o=>enTaller(o))&&`• Siguen en el taller: ${l.filter(enTaller).map(ot).join(', ')}.`,'• Próximas revisiones: ______________________________'].filter(Boolean).join('\n'))}
  if(tipo!=='seguro')firmas(P,H,['Por TODOHIDRAULICOS','Recibe por la empresa'],[miFirma()]);
  return fin(`${T.replace(/ /g,'-')}-${plano(n).replace(/\W+/g,'-')}-${i}`);
}
const nombresClientes=()=>[...new Set(ordenes.filter(o=>o.estado!=='anulado').map(o=>o.nombre.trim()))].sort((a,b)=>a.localeCompare(b,'es'));
function informeEmpresa(){
  const h=HOY();formulario('Informe para una empresa',[['empresa','Empresa o cliente','texto',{req:true,max:120,lista:'lnombres'}],['tipo','Qué informe','lista',{de:{mes:'Acta mensual, lista para firmar',trimestre:'Reunión trimestral: gastos, fallas y recomendaciones',seguro:'Para la aseguradora: fallas y costo por máquina'}}],['desde','Desde','fecha',{req:true,valor:h.slice(0,8)+'01'}],['hasta','Hasta','fecha',{req:true,valor:h}]],async d=>{
    if(d.hasta<d.desde)throw noVale('La fecha final va después de la inicial.');if(!trabajosDe(d.empresa,d.desde,d.hasta).length)throw noVale('Esa empresa no tiene trabajos en esas fechas. Revise el nombre.');setTimeout(()=>crearArchivo(()=>pdfEmpresa(d.tipo,d.empresa,d.desde,d.hasta),$('#fallo')),0)},{boton:'Crear PDF'});
}
async function pdfVender(x){
  const o=x[0],{P,H,fin}=await documento('Historial de la máquina',fechaDia(HOY()),[['Máquina',[o.equipo,o.marca,o.modelo].filter(Boolean).join(' ')],['Serie o placa',o.serie],['Último horómetro',o.horometro!=null&&numero(o.horometro)+' horas'],['Trabajos en este taller',String(x.length)]]);
  H.titulo('Trabajos hechos');H.tabla(COLS(false),[...x].reverse().map(y=>filaTrabajo(y,false)));H.parrafo('Este resumen solo incluye lo que se hizo en TODOHIDRAULICOS. No es un avalúo ni garantiza el estado actual de la máquina.',{t:8.5,c:GRIS});firmas(P,H,['Por TODOHIDRAULICOS'],[miFirma()]);return fin(`Historial-${(serieDe(o)||plano(o.equipo)).replace(/\W+/g,'-')}`);
}
function informeVender(){
  const i=el('input',{type:'search',autocomplete:'off',placeholder:'Serie, placa, marca o cliente'}),c=el('div',{className:'lista'}),l=maquinasDe(ordenes),pinta=()=>{const q=plano(i.value.trim());c.replaceChildren(...(q.length<2?[]:l.filter(x=>plano(`${nombreMaquina(x[0])} ${x[0].nombre}`).includes(q))).slice(0,20).map(x=>fichita(nombreMaquina(x[0]),plural(x.length,'trabajo','trabajos'),[x[0].nombre],boton('Crear PDF',()=>crearArchivo(()=>pdfVender(x),X.querySelector('.fl-aviso'))))))};
  i.addEventListener('input',pinta);const p=el('p',{className:'nota fl-aviso',textContent:'Muestra las reparaciones sin precios ni nombre del dueño. Entréguelo solo al dueño de la máquina.'});p.setAttribute('role','status');detalle('Historial para vender la máquina',[],[],el('label',{},'¿Cuál máquina?',i),p,c);
}
function exportarEmpresa(){formulario('Órdenes para el sistema de la empresa',[['empresa','Empresa o cliente','texto',{req:true,max:120,lista:'lnombres'}]],async d=>{
  const l=trabajosDe(d.empresa);if(!l.length)throw noVale('Esa empresa no tiene órdenes. Revise el nombre.');const f=[['orden','fecha_recibido','fecha_entregado','estado','equipo','marca','modelo','serie','horometro','falla','diagnostico',...tiene('dinero')?['valor']:[]],...l.map(o=>[ot(o),enBogota(o.creada_en),o.entregada_en?enBogota(o.entregada_en):'',NOMBRES[o.estado]||TALLER[o.estado]||o.estado,o.equipo,o.marca||'',o.modelo||'',o.serie||'',o.horometro??'',o.falla||'',o.diagnostico||'',...tiene('dinero')?[o.valor??'']:[]])];
  // Un texto que empieza con =, +, - o @ se volvería fórmula en Excel
  const x=f.map(r=>r.map(v=>celdaCsv(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v)).join(';')).join('\r\n');setTimeout(()=>crearArchivo(async()=>new File(['\ufeff'+x],`Ordenes-${plano(d.empresa).replace(/\W+/g,'-')}-${HOY()}.csv`,{type:'text/csv'}),$('#fallo')),0)},{boton:'Crear archivo',nota:'Sale un archivo CSV que abre en Excel y en casi cualquier programa.'})}

// ---------- Preparar una reunión con un cliente ----------
function prepararReunion(){formulario('Preparar una reunión',[['empresa','Con quién','texto',{req:true,max:120,lista:'lnombres'}]],async d=>{
  const l=trabajosDe(d.empresa);if(!l.length)throw noVale('Ese cliente no tiene órdenes. Revise el nombre.');const o=l[0],debe=deudas().filter(x=>quien(x.o)===quien(o)),t=l.filter(enTaller),z=cotizas.filter(c=>c.estado==='enviada'&&l.some(x=>x.id===c.orden_id)),q=l.map(x=>calificaciones.find(c=>c.orden_id===x.id)).filter(Boolean),a=alertasDe(o.nombre,o.telefono),f=Object.entries(FALLA_DE).map(([k,r])=>[k,l.filter(x=>r.test(`${x.falla} ${x.diagnostico||''}`.toLowerCase())).length]).filter(x=>x[1]).sort(mayorA);
  setTimeout(()=>detalle('Reunión con '+o.nombre,[['Trabajos',`${l.length}, el primero el ${fechaDia(l.map(x=>enBogota(x.creada_en)).sort()[0])}`],tiene('dinero')&&['Valor de sus trabajos',pesos(total(l,x=>x.valor||0))],['Debe hoy',debe.length?`${pesos(total(debe,x=>x.saldo))} en ${plural(debe.length,'orden','órdenes')}`:'Nada'],['En el taller',t.length?t.map(x=>`${ot(x)} (${TALLER[x.estado]})`).join(', '):'Nada'],['Cotizaciones sin respuesta',z.length?z.map(c=>`${cz(c)} por ${pesos(c.total)}`).join(', '):'Ninguna'],['Máquinas',maquinasDe(l).slice(0,6).map(x=>nombreMaquina(x[0])).join('; ')],['Lo que más le falla',f[0]?`${f[0][0]} (${f[0][1]})`:'Sin datos'],['Cómo ha calificado',q.length?`${unDecimal(mediaDe(q.map(c=>c.estrellas)))} de 5`:'No ha calificado'],a.length&&['Tenga en cuenta',a.join('. ')]].filter(Boolean),[boton('Escuchar',e=>leerVoz(e.currentTarget.closest('dialog').querySelector('dl').innerText)),wa(o.telefono,`Hola, ${o.nombre}. Le confirmo nuestra reunión. TODOHIDRAULICOS.`)]),0)},{boton:'Ver el resumen'})}

// ---------- Buscar con palabras normales: «la bomba roja de Gigante» ----------
const SOBRAN=new Set('la el los las de del un una que y en con para por mi su al lo se es fue ese esa esta este senor senora don dona'.split(' ')),raizDe=w=>w.replace(/(es|s)$/,'');
function buscarNormal(){
  const lugares=new Map(visitas.map(v=>[celular(v.telefono),v.lugar||''])),base=ordenes.map(o=>[o,[o.equipo,o.marca,o.modelo,o.serie,o.nombre,o.falla,o.diagnostico,o.accesorios,o.ubicacion,ot(o),lugares.get(celular(o.telefono))].map(x=>plano(x||''))]);
  const i=el('input',{type:'search',autocomplete:'off',placeholder:'La bomba roja de Gigante'}),c=el('div',{className:'lista'}),pinta=()=>{
    const q=plano(i.value).split(/[^a-z0-9-]+/).filter(w=>w.length>1&&!SOBRAN.has(w)).map(raizDe);
    const l=q.length?base.map(([o,t])=>{const s=q.filter(w=>t.some(x=>x.includes(w)));return [o,s.length+(t[0].includes(q[0])?.5:0),s]}).filter(x=>x[1]>=Math.max(1,q.length*.5)).sort((a,b)=>b[1]-a[1]||(a[0].creada_en<b[0].creada_en?1:-1)).slice(0,15):[];
    c.replaceChildren(...l.length?l.map(([o,,s])=>fichita(`${ot(o)} · ${o.equipo}`,NOMBRES[o.estado]||TALLER[o.estado]||'',[o.nombre,(o.falla||'').slice(0,120),s.length<q.length&&`Coincide en: ${s.join(', ')}`],abrirOrden(o))):[vacio(q.length?'No encontré ninguna orden parecida.':'Escriba como lo diría: qué era, de quién o de dónde.')])};
  i.addEventListener('input',pinta);pinta();detalle('Buscar una orden con sus palabras',[],[],el('label',{},'¿Cuál busca?',i),c);i.focus();
}

// ---------- Lo último que abrió ----------
let recientes=(()=>{try{return JSON.parse(sessionStorage.getItem('th-recientes'))||[]}catch{return []}})();
const recordar=(k,id)=>{if(!id)return;recientes=[[k,id],...recientes.filter(x=>x[0]!==k||x[1]!==id)].slice(0,10);try{sessionStorage.setItem('th-recientes',JSON.stringify(recientes))}catch{}};
{const a=fichaOrden,b=fichaProducto;fichaOrden=function(id,...x){recordar('o',id);return a(id,...x)};fichaProducto=function(id=null,...x){recordar('p',id);return b(id,...x)}}
function verRecientes(){
  const l=recientes.map(([k,id])=>k==='o'?(o=>o&&fichita(`${ot(o)} · ${o.equipo}`,'Orden',[o.nombre],abrirOrden(o)))(ordenes.find(o=>o.id===id)):(p=>p&&fichita(p.nombre,'Producto',[`Hay ${cuanto(p.existencia,p)}`],boton('Abrir',()=>fichaProducto(p.id))))(producto(id))).filter(Boolean);
  detalle('Lo último que abrió',[],[],el('div',{className:'lista'},...l.length?l:[vacio('Todavía no ha abierto órdenes ni productos en esta sesión.')]));
}

// ---------- Oír la orden y oír los análisis ----------
const enVoz=o=>[`Orden ${o.numero}. ${o.equipo} ${[o.marca,o.modelo].filter(Boolean).join(' ')}.`,`Cliente: ${o.nombre}.`,`Está en ${TALLER[o.estado]||o.estado}.`,o.falla&&`Falla: ${o.falla}.`,o.diagnostico&&`Diagnóstico: ${o.diagnostico}.`,o.prometida&&`Se prometió para el ${fecha(new Date(o.prometida),{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'})}.`,o.ubicacion&&`Está en ${o.ubicacion}.`].filter(Boolean).join(' ');
if(window.speechSynthesis)ACCIONES_NUEVAS.push(['Oír la orden',o=>leerVoz(enVoz(o))]);
function explicarAnalisis(){
  const c=[...document.querySelectorAll('#cifrasanalisis > div')].map(d=>(b=>`${d.textContent.replace(b,'').trim()}: ${b}`)(d.querySelector('b')?.textContent||'')),[t,n]=ANALISIS[analisisDe],l=[...document.querySelectorAll('#lanalisis .fichita')].slice(0,3).map(a=>a.querySelector('.cabeza')?.innerText.replace(/\s+/g,' ')).filter(Boolean);
  const x=[`${t}. ${n}`,c.length&&'Los números: '+c.join('. ')+'.',l.length&&'Primero aparece: '+l.join('. Después: ')+'.'].filter(Boolean);
  detalle('Explicar en palabras',[],window.speechSynthesis?[boton('Escuchar',()=>leerVoz(x.join(' ')))]:[],...x.map(y=>el('p',{textContent:y})));
}
$('#cifrasanalisis').after(boton('Explicar en palabras',explicarAnalisis,'fl-explica'));

// ---------- Modos para usar en el taller ----------
{
  const nuevos={guantes:['Modo para guantes','M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15'],sol:['Modo sol','M12 7a5 5 0 1 0 0 10a5 5 0 0 0 0-10M12 1v3M12 20v3M1 12h3M20 12h3'],compacta:['Listas más juntas','M4 5h16M4 9h16M4 13h16M4 17h16']};let antes=$('#letragrande');
  for(const [k,[t,d]] of Object.entries(nuevos)){const b=antes.cloneNode(true);b.id='modo'+k;b.querySelector('b').textContent=t;b.querySelector('svg').replaceChildren(svg('path',{d}));antes.after(b);antes=b;APARIENCIA[k]=['#'+b.id,t];b.addEventListener('click',()=>{const si=localStorage.getItem('th-'+k)!=='1';localStorage.setItem('th-'+k,si?'1':'0');if(k==='sol'&&si)localStorage.setItem('th-claro','1');verApariencia()})}
  verApariencia();
}
AYUDAS.push(
  ['Clientes','Informe para una empresa','Acta mensual, reunión trimestral o informe para la aseguradora, en PDF.',informeEmpresa,()=>oficina()&&tiene('equipos')],
  ['Clientes','Historial para vender la máquina','Las reparaciones de una máquina, sin precios.',informeVender,()=>oficina()&&tiene('equipos')],
  ['Clientes','Órdenes para el sistema de la empresa','Un archivo que la empresa sube a su programa.',exportarEmpresa,()=>oficina()&&tiene('equipos')],
  ['Clientes','Preparar una reunión','Lo importante de un cliente en una sola hoja.',prepararReunion,()=>oficina()&&tiene('equipos')],
  ['Taller','Buscar una orden con sus palabras','Escriba «la bomba roja de Gigante» y la encuentra.',buscarNormal,()=>tiene('equipos')],
  ['Taller','Lo último que abrió','Vuelva a las diez órdenes o productos más recientes.',verRecientes],
);
