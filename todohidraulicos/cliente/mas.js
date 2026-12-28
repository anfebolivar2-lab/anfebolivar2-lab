// Lo demás de la cuenta: aprobar por partes, fotos por etapa, permisos por unos días, gastos por año, flota desde Excel y gustos
const otraVez=async()=>{extra=await bd('mi_portal_mas',{p_enlace:cuentaDe||enlace})};
const conExtra=async(que,ref,datos,dicho)=>{extra=await bd('portal_extra',{p_enlace:enlace,p_que:que,p_ref:String(ref),p_datos:datos||null});repintar();avisoCorto(dicho)};
const valorItem=i=>Math.round(i.c*i.v),conIva=(n,iva)=>n+Math.round(n*(iva||0)/100),fallo=t=>Object.assign(new Error(),{texto:t});

// ---------- Cotización: preguntar por un renglón, aprobar una parte y sumar adicionales ----------
function porPartes(c,propia){
  const extras=c.extras||[];if(!c.abierta)return [];
  if(!propia)return extras.length?[nodo('h2','También puede sumar'),nodo('ul',null,'',...extras.map(x=>nodo('li',`${x.d}: ${plata(conIva(valorItem(x),c.iva))}`))),nodo('p','Para sumarlos, escríbanos o responda desde su cuenta en línea.')]:[];
  if(portal.puede==='nada')return [];
  const caja=nodo('fieldset',null,'porpartes noimprime',nodo('legend','Escoja lo que quiere aprobar')),suma=nodo('p','','estadito'),ok=nodo('button','Aprobar lo escogido','btn primary'),av=nodo('p','','aviso'),marcas=[];ok.type='button';suma.setAttribute('role','status');av.setAttribute('role','status');
  const pon=(x,i,mas)=>{const k=nodo('input'),l=nodo('label',null,'autorizo',k,nodo('span',`${x.d}: ${plata(conIva(valorItem(x),c.iva))}`)),b=tecla('Preguntar por este',()=>preguntas('Pregunta sobre: '+x.d,[['texto','Qué quiere saber','largo',{req:true,max:900}]],async d=>{const r=await bd('pedir_portal',{p_enlace:cuentaDe,p_clase:'consulta',p_ref:String(c.orden),p_mensaje:d.texto,p_datos:{renglon:x.d},p_fotos:null});portal=r.portal;avisoCorto('Enviada. La respuesta le llega a «Solicitudes» en su cuenta.')},{boton:'Enviar pregunta'}));
    k.type='checkbox';k.checked=!mas;k.addEventListener('change',cuenta1);marcas.push({k,i,mas,x});caja.append(nodo('div',null,'parte',l,b))};
  function cuenta1(){const si=marcas.filter(m=>m.k.checked),t=si.reduce((a,m)=>a+valorItem(m.x),0),quedan=marcas.filter(m=>!m.mas&&!m.k.checked).length;suma.textContent=`Total de lo escogido: ${plata(conIva(t,c.iva))}.${quedan?` ${quedan===1?'Un trabajo queda':quedan+' trabajos quedan'} para después.`:''}`;ok.disabled=!si.some(m=>!m.mas)}
  c.items.forEach((x,i)=>pon(x,i,false));if(extras.length){caja.append(nodo('p','Adicionales que puede sumar:'));extras.forEach((x,i)=>pon(x,i,true))}
  ok.addEventListener('click',async()=>{
    const si=marcas.filter(m=>m.k.checked);if(ok.disabled||!confirm('¿Aprobar lo escogido y autorizar el trabajo?'))return;ok.disabled=true;av.textContent='Enviando…';
    try{const r=await bd('aprobar_parte',{p_enlace:cuentaDe,p_cotizacion:enlace,p_renglones:si.filter(m=>!m.mas).map(m=>m.i),p_extras:si.filter(m=>m.mas).map(m=>m.i)});portal=await bd('mi_portal',{p_enlace:cuentaDe}).catch(()=>portal);await otraVez().catch(()=>{});avisoCorto(r.paso===1?'Quedó su aprobación. Falta la de otra persona de su empresa.':'Aprobado. Ya le avisamos al taller.');if(r.enlace===enlace)abrir();else location.hash='cotizacion='+r.enlace}
    catch(x){av.textContent=falloP(x);ok.disabled=false}
  });
  caja.append(suma,ok,av);cuenta1();return [caja];
}
function verDespues(){
  const l=extra.despues;if(!l.length)return [];
  return [nodo('h2','Trabajos que dejó para después'),nodo('div',null,'tarjetas',...l.map(d=>nodo('article',null,'',nodo('h3','Orden OT-'+String(d.orden).padStart(4,'0')),nodo('ul',null,'',...d.items.map(i=>nodo('li',`${i.d}: ${plata(conIva(valorItem(i),d.iva))}`))),nodo('p','Valores del '+dia(local(d.en))+'. Pueden cambiar.'),d.estado==='pedido'?nodo('p','Ya lo pidió. El taller le confirma.','estadito'):nodo('p',null,'noimprime acciones',tecla('Quiero hacerlo ahora',conFallo(async()=>{await pedir('retomar',d.id,'Quiere hacer: '+d.items.map(i=>i.d).join(', ').slice(0,900),null,null,'Pedido. El taller le confirma el valor y la fecha.');await otraVez();repintar()})),tecla('Quitar de la lista',conFallo(async()=>{if(confirm('¿Quitar estos trabajos de la lista?'))await conExtra('quitar_despues',d.id,null,'Quitado de la lista.')}))))))];
}

// ---------- La orden: fotos por etapa, ir a verla, recogerla, prestarla y partir el pago ----------
const ETAPA={llegada:'Llegada',desarme:'Desarme',reparacion:'Reparación',prueba:'Prueba'};
async function verFotos(orden,nombre1,de=enlace){
  const l=await bd('fotos_avance',{p_enlace:de,p_orden:orden}),caja=nodo('div',null,'etapas');
  for(const k in ETAPA){const f=l.filter(x=>x.e===k);if(!f.length)continue;const d=nodo('details',null,'historia',nodo('summary',`${ETAPA[k]} (${f.length})`),nodo('div',null,'danos',...f.map(x=>nodo('figure',null,'dano',verFoto(x.i,x.t||ETAPA[k]),nodo('figcaption',[x.t,dia(local(x.en))].filter(Boolean).join(' · '))))));d.open=!caja.children.length;caja.append(d)}
  abrirVentana('Fotos de '+nombre1,l.length?caja:nodo('p','Todavía no hay fotos.'));
}
const DOCUMENTOS=['Cédula de quien recoge.','El código de seis números que sale en esta orden.','El recibo de recepción, si lo tiene a la mano.','Si va otra persona, autorícela primero en «Quién va a recoger el equipo».','El comprobante, si pagó por transferencia.','Un vehículo que aguante el peso, con correas para amarrarlo.'];
function masDeOrden(e){
  const l=[],n=extra.fotos[e.orden],r=extra.repartos[e.orden],p=extra.prestados.filter(x=>x.orden===e.orden);
  if(n)l.push(nodo('p',`El taller subió ${n} ${n===1?'foto':'fotos'} de este trabajo.`));
  if(e.estado==='listo')l.push(nodo('details',null,'historia',nodo('summary','Qué debe traer para recogerlo'),nodo('ul',null,'',...DOCUMENTOS.map(t=>nodo('li',t)))));
  if(r)l.push(nodo('p',null,'','Pago partido: ',r.map(x=>`${x.n} ${plata(x.v)}`).join(' y ')+'.'));
  for(const x of p)l.push(nodo('p',null,'',`${x.persona} puede ver esta orden hasta el ${dia(x.hasta)}. `,tecla('Quitar permiso',conFallo(()=>conExtra('quitar_prestado',x.id,null,'Permiso quitado.')))));
  return l;
}
const enlacePrestado=id=>location.origin+location.pathname+'#orden='+id;
function prestar(e){preguntas(`Dejar ver la orden ${num(e)}`,[['persona','Nombre de la persona','texto',{req:true,min:2,max:80}],['hasta','Puede verla hasta','fecha',{req:true,min:HOYC(),max:otroDia(HOYC(),90),valor:otroDia(HOYC(),7)}]],async d=>{
  const antes1=new Set(extra.prestados.map(x=>x.id));await conExtra('prestar',e.orden,d,'Permiso listo.');const n=extra.prestados.find(x=>!antes1.has(x.id));
  if(n){const a=nodo('a','Mandar por WhatsApp','btn primary');a.href='https://wa.me/?text='+encodeURIComponent(`Hola, ${n.persona}. Aquí puede ver cómo va el equipo hasta el ${dia(n.hasta)}: ${enlacePrestado(n.id)}`);a.target='_blank';a.rel='noopener noreferrer';abrirVentana('Enlace para '+n.persona,nodo('p','Con este enlace ve la orden y las fotos, sin valores. Deja de abrir después de la fecha.'),nodo('p',enlacePrestado(n.id),'liga'),a)}
},{boton:'Crear el enlace',nota:'No ve los valores ni las otras máquinas.'})}
function partirPago(e){
  const ya=extra.repartos[e.orden]||[];preguntas(`Partir el pago de ${num(e)}`,[['n1','Primera persona','texto',{req:true,min:2,max:60,valor:ya[0]?.n}],['v1','Cuánto paga','numero',{req:true,min:1,max:e.valor-1,valor:ya[0]?.v||Math.round(e.valor/2)}],['n2','Segunda persona','texto',{req:true,min:2,max:60,valor:ya[1]?.n}]],
    async d=>{const p=[{n:d.n1,v:d.v1},{n:d.n2,v:e.valor-d.v1}];await conExtra('partir',e.orden,{partes:p},'Pago partido. El taller lo ve al cobrar.');abrirVentana('Mensaje para cada persona',...p.map(x=>{const a=nodo('a',`Mandar a ${x.n}: ${plata(x.v)}`,'btn');a.href='https://wa.me/?text='+encodeURIComponent(`Hola, ${x.n}. Del arreglo de ${nombreEq(e)} en TODOHIDRAULICOS (orden ${num(e)}) le corresponden ${plata(x.v)}. Se paga en la Calle 2 No. 3-06 Esquina, Neiva, o por los medios que da el taller. Pida su recibo.`);a.target='_blank';a.rel='noopener noreferrer';return nodo('p',null,'',a)}))},{nota:`La orden vale ${plata(e.valor)}. La segunda persona paga lo que falta.`});
}
function botonesOrden(e){
  const l=[];if(extra.fotos[e.orden])l.push(tecla('Ver fotos del trabajo',conFallo(()=>verFotos(e.orden,nombreEq(e)))));
  if(e.estado!=='listo')l.push(tecla('Pedir una foto',()=>preguntas('Pedir una foto',[['texto','De qué pieza quiere la foto','largo',{req:true,min:5,max:400}]],d=>pedir('foto',e.orden,d.texto),{boton:'Pedir la foto',nota:'Cuando el técnico la suba, sale en «Ver fotos del trabajo».'})));
  l.push(tecla('Ir a ver el equipo',()=>preguntas('Ir a ver el equipo',[FECHA(),HORA('10:00'),['texto','Qué quiere mirar','largo',{max:400}]],d=>{diaAbierto(d.fecha,d.hora);return pedir('mirar',e.orden,d.texto,{fecha:d.fecha,hora:d.hora})},{boton:'Apartar la hora',nota:'El taller le confirma. Use zapatos cerrados.'})));
  if(e.estado==='listo')l.push(tecla('Avisar que voy a recoger',()=>preguntas('Voy a recoger el equipo',[['fecha','Día','fecha',{req:true,min:HOYC(),max:otroDia(HOYC(),30),valor:HOYC()}],HORA('10:00'),['quien','Quién va','texto',{max:80,valor:e.recoge||cuenta.persona||cuenta.nombre}]],d=>{diaAbierto(d.fecha,d.hora);return pedir('recoger',e.orden,'Va a recoger el equipo.',{fecha:d.fecha,hora:d.hora,quien:d.quien},null,'Avisado. Lo dejamos listo en la puerta.')},{boton:'Avisar al taller',antes:[nodo('ul',null,'',...DOCUMENTOS.map(t=>nodo('li',t)))]})));
  l.push(tecla('Dejar que otra persona la vea',()=>prestar(e)));if(dinero()&&e.valor>1)l.push(tecla('Partir el pago',()=>partirPago(e)));
  l.push(tecla('Adjuntar mi orden de compra',()=>preguntas('Su orden de compra o de trabajo',[['oc','Número','texto',{req:true,max:40}],['fotos','Foto de su formato','fotos',{max:3,lado:1500}]],d=>pedir('consulta',e.orden,'Número de orden de la empresa: '+d.oc,{oc:d.oc},d.fotos,'Guardado. El taller lo pone en la factura.'))));
  return l;
}
function diaAbierto(f,h){const d=new Date(f),w=d.getUTCDay();if(!w||festivos(d.getUTCFullYear()).has(f))throw fallo('Ese día el taller no abre. Escoja otro.');if(h<'08:00'||h>=(w===6?'13:00':'18:00'))throw fallo(w===6?'Los sábados abrimos de 8 a 1.':'Abrimos de 8 a. m. a 6 p. m.')}
async function abrirPrestada(id){
  try{const o=await bd('ver_prestado',{p_enlace:id});if(enlace!==id)return;if(!o){titulo('Este permiso ya terminó');hoja.append(nodo('p','Pida un enlace nuevo a la persona que se lo mandó.'));return}
    titulo(nombreEq(o));const va=Object.keys(ESTADO).indexOf(o.estado);
    hoja.replaceChildren(nodo('p',`Hola, ${o.persona}. Puede ver esta orden hasta el ${dia(o.hasta)}.`),nodo('p',`Orden ${num(o)}${o.serie?' · Serie '+o.serie:''}`),nodo('ol',null,'ruta',...Object.values(ESTADO).map((t,i)=>nodo('li',t,i<va?'hecho':i===va?'aqui':''))),...[['Recibido el',dia(local(o.recibida))],['Entrega estimada',o.prometida&&!o.entregada&&dia(o.prometida)],['Entregado el',o.entregada&&dia(local(o.entregada))],['Falla',o.falla],['Trabajo hecho',o.solucion]].filter(x=>x[1]).map(([t,v])=>nodo('p',null,'',nodo('b',t+': '),v)),...o.fotos?[tecla('Ver fotos del trabajo',()=>verFotos(o.orden,nombreEq(o),id).catch(()=>avisoCorto('No cargaron. Revise internet.')))]:[]);$('h1').focus();
  }catch{titulo('No pudimos cargar la página');const b=nodo('button','Intentar de nuevo','btn');b.addEventListener('click',abrir);hoja.append(nodo('p','Revise su conexión a internet.'),b)}
}

// ---------- Trabajo entregado: agradecer y comparar con la vez pasada ----------
function compararPasada(e){
  const mias=cuenta.equipos.filter(x=>claveEq(x)===claveEq(e)).sort((a,b)=>a.recibida<b.recibida?1:-1),otra=mias[mias.indexOf(e)+1],de=x=>extra.hechos.find(h=>h.orden===x.orden)?.items||[];
  const col=x=>nodo('article',null,'',nodo('h3',dia(local(x.recibida))),nodo('p',num(x),'estadito'),...x.falla?[nodo('p','Falla: '+x.falla)]:[],...x.solucion?[nodo('p','Trabajo hecho: '+x.solucion)]:[],...de(x).length?[nodo('ul',null,'',...de(x).map(i=>nodo('li',i.d+(dinero()?': '+plata(valorItem(i)):''))))]:[],...dinero()&&x.valor?[nodo('p','Costó '+plata(x.valor))]:[]);
  const dias=Math.round((new Date(e.recibida)-new Date(otra.entregada||otra.recibida))/DIA),repite=de(e).filter(i=>de(otra).some(y=>plano(y.d)===plano(i.d))).map(i=>i.d);
  abrirVentana('Esta vez y la pasada',nodo('p',`Pasaron ${dias} días entre las dos.${repite.length?' Se repitió: '+repite.join(', ')+'. Pregúntele al taller por qué volvió a dañarse.':''}`),nodo('div',null,'tarjetas',col(e),col(otra)));
}
function botonesEntregado(e){
  const l=[],mias=cuenta.equipos.filter(x=>claveEq(x)===claveEq(e)).sort((a,b)=>a.recibida<b.recibida?1:-1);if(mias.indexOf(e)<mias.length-1)l.push(tecla('Comparar con la vez pasada',()=>compararPasada(e)));
  if(extra.fotos[e.orden])l.push(tecla('Ver fotos',conFallo(()=>verFotos(e.orden,nombreEq(e)))));
  if(!portal.solicitudes.some(s=>s.clase==='gracias'&&s.orden===num(e)))l.push(tecla('Agradecer al técnico',()=>preguntas('Agradecer al técnico',[['texto','Su mensaje','largo',{req:true,min:5,max:400}]],d=>pedir('gracias',e.orden,d.texto,null,null,'Gracias. El mensaje le llega a la persona que hizo el trabajo.'),{boton:'Enviar'})));
  return l;
}

// ---------- Inicio ----------
function resumen3(c){
  const debe=c.equipos.reduce((a,e)=>a+Math.max(0,(e.valor||0)-e.pagado),0),en=c.equipos.filter(e=>e.estado!=='entregado'),h=HOYC(),sigue=[...c.visitas.map(v=>[v.fecha,'visita del técnico']),...c.mantenimientos.map(m=>[m.fecha,'mantenimiento de '+m.maquina]),...en.filter(e=>e.prometida).map(e=>[e.prometida,'entrega de '+nombreEq(e)])].filter(x=>x[0]>=h).sort()[0],listo=en.filter(e=>e.estado==='listo').length;
  return [nodo('ul',null,'resumen3',...dinero()?[nodo('li',debe?`Debe ${plata(debe)}.`:'No debe nada.')]:[],nodo('li',en.length?`En el taller: ${en.map(nombreEq).join(', ')}.${listo?listo===1?' Uno ya está listo.':` ${listo} ya están listos.`:''}`:'No tiene equipos en el taller.'),nodo('li',sigue?`Lo que sigue: ${sigue[1]}, el ${dia(sigue[0])}.`:'No hay fechas pendientes.'))];
}
function porTerminar(c){
  const h=HOYC(),l=c.equipos.filter(e=>e.garantia&&e.garantia.hasta>=h&&e.garantia.hasta<=otroDia(h,30));
  return l.length?[nodo('h2','Garantías por terminar'),nodo('div',null,'tarjetas',...l.map(e=>nodo('article',null,'',nodo('h3',nombreEq(e)),nodo('p',`La garantía va hasta el ${dia(e.garantia.hasta)}.`,'estadito'),nodo('p','Si nota algo raro, avísenos antes de esa fecha.'),nodo('p',null,'noimprime acciones',tecla('Reportar garantía',()=>pedirGarantia(e))))))]:[];
}

// ---------- Máquinas ----------
const botonUso=m=>{const para=m.datos.uso!=='parada';return tecla(para?'Marcar como parada':'Ya está trabajando',conFallo(async()=>{await guardarP('maquina',m.clave,{...m.datos,lecturas:null,lugares:null,uso:para?'parada':'trabajando'},null,para?'Quedó como parada. El taller lo ve.':'Quedó como trabajando.');if(para)reportarFalla(flota().find(x=>x.clave===m.clave))}))};
function masDeMaquina(m){
  const l=[],d=m.datos,q=new Map();if(d.codigo)l.push(nodo('p','Número interno: '+d.codigo));if(d.proyecto)l.push(nodo('p','Proyecto: '+d.proyecto));
  // Costo por hora: lo gastado entre la primera y la última lectura del horómetro
  const lec=d.lecturas||[],a=lec[0],b=lec.at(-1);if(dinero()&&lec.length>1&&b.h-a.h>=20){const g=m.trabajos.filter(e=>e.valor&&local(e.recibida)>=a.f&&local(e.recibida)<=b.f).reduce((s,e)=>s+ +e.valor,0);if(g)l.push(nodo('p',`Costo de taller por hora trabajada: ${plata(g/(b.h-a.h))} (${numero2(b.h-a.h)} horas anotadas).`))}
  for(const h of extra.hechos.filter(h=>h.clave===m.clave))for(const i of h.items){const k=plano(i.d);if(/mano de obra|servicio|transporte|lavado|revisi|diagn/i.test(i.d))continue;const x=q.get(k)||q.set(k,{d:i.d,n:0}).get(k);x.n++}
  const r=[...q.values()].filter(x=>x.n>1).sort((x,y)=>y.n-x.n).slice(0,5);
  if(r.length)l.push(nodo('details',null,'historia',nodo('summary','Repuestos que le conviene tener'),nodo('ul',null,'',...r.map(x=>nodo('li',`${x.d}: se ha cambiado ${x.n} veces`))),pregunta('Pedir uno para guardar',`Hola, TODOHIDRAULICOS. Quiero tener de repuesto para ${m.nombre}: ${r.map(x=>x.d).join(', ')}.`)));
  return l;
}
function buscaMaquina(l,her,rejilla,llenar){
  if(l.length<4&&!l.some(m=>m.datos.proyecto||m.datos.codigo))return [];
  const i=nodo('input'),p=nodo('select'),pr=[...new Set(l.map(m=>m.datos.proyecto).filter(Boolean))].sort();i.type='search';i.maxLength=60;i.placeholder='Número interno, serie o nombre';p.append(...[['','Todos los proyectos'],...pr.map(x=>[x,x])].map(([v,t])=>{const o=nodo('option',t);o.value=v;return o}));
  const ver=()=>{const q=plano(i.value);if(!q&&!p.value)return llenar();const r=l.filter(m=>(!p.value||m.datos.proyecto===p.value)&&(!q||plano([m.datos.codigo,m.serie,m.nombre,m.apodo].join(' ')).includes(q)));rejilla().replaceChildren(...r.length?r.map(m=>fichaMaquina(m,her)):[nodo('p','No hay máquinas con esos datos.')])};
  i.addEventListener('input',ver);p.addEventListener('input',ver);
  return [nodo('div',null,'form noimprime',nodo('label','Buscar una máquina','',i),...pr.length?[nodo('label','Proyecto o contrato','',p)]:[])];
}
// Excel guarda como CSV o se copia y se pega: las dos formas sirven
const COLUMNA={equipo:/^(equipo|maquina|tipo|descripcion)/,marca:/^marca/,modelo:/^(modelo|referencia)/,serie:/^(serie|serial|placa)/,codigo:/^(codigo|numero|interno|id)/,proyecto:/^(proyecto|obra|contrato|frente)/},pelado=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function filasDe(t){
  const s=t.includes('\t')?'\t':(t.split('\n')[0].match(/;/g)||[]).length>=(t.split('\n')[0].match(/,/g)||[]).length?';':',',f=[];let c='',r=[],q=false;
  for(const x of t.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n')+'\n'){if(x==='"')q=!q;else if(!q&&(x===s||x==='\n')){r.push(c.trim());c='';if(x==='\n'){if(r.some(Boolean))f.push(r);r=[]}}else c+=x}
  const cab=f.shift()||[],pos={};for(const k in COLUMNA){const i=cab.findIndex(x=>COLUMNA[k].test(pelado(x)));if(i>=0)pos[k]=i}
  if(pos.equipo==null)throw fallo('La primera fila debe tener los títulos. Falta la columna «Equipo».');
  const l=f.map(r=>Object.fromEntries(Object.entries(pos).map(([k,i])=>[k,(r[i]||'').slice(0,{equipo:80,codigo:40,proyecto:80}[k]||60)]))).filter(x=>x.equipo.length>1);if(!l.length)throw fallo('No encontramos máquinas en la lista.');if(l.length>300)throw fallo('Suba máximo 300 máquinas a la vez.');return l;
}
function subirFlota(){
  const a=nodo('input'),l=nodo('label','Archivo guardado como CSV','wide',a);a.type='file';a.accept='.csv,.txt,text/csv,text/plain';
  preguntas('Subir la lista de máquinas',[['texto','O pegue aquí las celdas copiadas de Excel','largo',{max:60000}]],async d=>{const l=filasDe(a.files[0]?new TextDecoder().decode(await a.files[0].arrayBuffer()):d.texto||''),n=await bd('subir_flota',{p_enlace:enlace,p_filas:l});await otraVez();portal=await bd('mi_portal',{p_enlace:enlace});vista='maquinas';repintar();avisoCorto(`Listo: ${n} ${n===1?'máquina guardada':'máquinas guardadas'}.`)},{boton:'Subir',nota:'La primera fila lleva los títulos: Equipo, Marca, Modelo, Serie, Código interno y Proyecto. Solo «Equipo» es obligatorio. En Excel: Guardar como, CSV.'});ventana.querySelector('form').prepend(l);
}

// ---------- Dinero ----------
function masDinero(l,gastos){
  const r=[...verDespues()],anos=[...new Set(gastos.map(g=>g.f.slice(0,4)))].sort(),a=extra.ahorro?.puntos||0;
  if(anos.length)r.push(nodo('h2','Gasto por año'),nodo('div',null,'tarjetas',...l.filter(m=>m.gasto).map(m=>{const v=anos.map(y=>gastos.filter(g=>g.m===m&&g.f.startsWith(y)).reduce((s,g)=>s+g.v,0)),t=Math.max(...v);return nodo('article',null,'',nodo('h3',m.apodo),nodo('div',null,'barras',...anos.map((y,i)=>barra(y,v[i],t))))})));
  if(a||portal.puntos)r.push(nodo('h2','Lo que se ha ahorrado'),nodo('p',a?`Con sus puntos y descuentos aprobados se ha ahorrado ${plata(a)}.`:'Todavía no ha usado descuentos.'));
  if(extra.contratos.length)r.push(nodo('h2','Sus contratos'),nodo('div',null,'tarjetas',...extra.contratos.map(c=>nodo('article',null,'',nodo('h3',c.titulo),nodo('p',c.hasta>=HOYC()?'Vigente':'Terminado','estadito'),nodo('p',`Del ${dia(c.desde)} al ${dia(c.hasta)}`),...[c.valor&&plata(c.valor)+' al mes',c.visitas&&`${c.visitas} visitas al mes`,c.cubre].filter(Boolean).map(t=>nodo('p',t)),nodo('p',null,'noimprime',pregunta('Pedir una copia firmada',`Hola, TODOHIDRAULICOS. Soy ${cuenta.nombre||''}. Necesito copia del contrato que va hasta el ${dia(c.hasta)}.`))))));
  return r;
}

// ---------- Ajustes ----------
function masAjustes(par){
  const a=portal.ajustes,pend=portal.solicitudes.some(s=>s.clase==='datos'&&s.estado!=='cerrada');
  return [par('Sus gustos',[a.aceite&&'Aceite: '+a.aceite,a.color&&'Pintura: '+a.color,a.gusto,!a.aceite&&!a.color&&!a.gusto&&'Díganos qué prefiere y no se lo volvemos a preguntar.'],tecla('Cambiar',()=>preguntas('Sus gustos',[['aceite','Marca de aceite que prefiere','texto',{max:80,valor:a.aceite}],['color','Color de pintura de sus máquinas','texto',{max:80,valor:a.color}],['gusto','Otra cosa que debamos recordar','largo',{max:200,valor:a.gusto}]],guardarCuenta))),
    par('Teléfono y dirección',[pend?'Ya pidió un cambio. El taller lo revisa.':'Si cambió de número o de dirección, avísenos aquí.'],pend?'':tecla('Corregir mis datos',()=>preguntas('Corregir mis datos',[['telefono','Teléfono nuevo','tel',{max:20}],['correo','Correo nuevo','correo',{max:120}],['direccion','Dirección nueva','texto',{max:160,ancho:true}]],d=>{if(!d.telefono&&!d.correo&&!d.direccion)throw fallo('Escriba al menos un dato.');return pedir('datos',null,'Pide corregir sus datos.',d,null,'Enviado. El taller lo revisa antes de cambiarlo.')},{nota:'Por su seguridad, el taller lo llama antes de cambiar el teléfono.'}))),
    par('Lista de máquinas de la empresa',['Suba todas sus máquinas de una vez, aunque nunca hayan venido al taller.'],tecla('Subir desde Excel',subirFlota))];
}
