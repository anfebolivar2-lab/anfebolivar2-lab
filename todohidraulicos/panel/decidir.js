// Para decidir: lo que hay que atender hoy, cotizaciones por vencer, margen mínimo, dinero de 13 semanas, lo que se va a acabar, el paquete para salir sin señal y el buscador de funciones

// ---------- Ajustes que pone la administración ----------
const reglaDe=k=>fichas.find(f=>f.tipo==='regla'&&f.titulo===k&&f.estado==='activa'),numeroDeRegla=(k,v)=>{const n=+reglaDe(k)?.datos.valor;return Number.isFinite(n)&&reglaDe(k)?n:v};
const ponerRegla=(k,valor)=>{const f=reglaDe(k);return guardarFicha(f||null,f?{datos:{...f.datos,valor}}:{tipo:'regla',titulo:k,datos:{valor}})};
function ajustesNegocio(){formulario('Límites del negocio',[['margen','Ganancia mínima en ventas y cotizaciones (%)','numero',{min:0,max:90,valor:numeroDeRegla('margen_minimo',15)}],['cupos','Cuántos equipos caben en el patio','numero',{min:0,max:9999,valor:numeroDeRegla('patio_cupos',0)}],['dias','Avisar cuando un producto se acabe en menos de (días)','numero',{min:1,max:90,valor:numeroDeRegla('acaba_dias',7)}]],async d=>{await ponerRegla('margen_minimo',d.margen||0);await ponerRegla('patio_cupos',d.cupos||0);await ponerRegla('acaba_dias',d.dias||7)},{nota:'Con 0 en ganancia mínima, el aviso queda apagado.'})}

// ---------- Margen mínimo: avisa antes de guardar, sin mostrar el costo ----------
function margenBajo(items){
  const min=numeroDeRegla('margen_minimo',15);if(!min)return [];
  return items.filter(({p,v})=>{const c=p&&preciosDe(p.id).costo;return typeof c==='number'&&c>0&&v>=0&&(v<=0||(v-c)/v*100<min)}).map(({p,v})=>({p,pierde:v<preciosDe(p.id).costo}));
}
const avisoMargen=l=>`${l.map(({p,pierde})=>`${p.nombre}: ${pierde?'se vende por debajo de lo que costó':'deja menos ganancia de la mínima'}`).join('\n')}\n\n¿Guardar así de todas formas?`;
const conCandado=l=>jefe()?[]:l.filter(({p})=>p&&deTipo('candado').some(f=>plano(f.titulo)===plano(rotulo(p)))),enCuarentena=l=>l.filter(({p})=>p&&deTipo('cuarentena').some(f=>plano(f.titulo)===plano(rotulo(p))));
for(const [f,leer,aviso] of [[$('#fventa'),()=>[...$('#itemsv').children],()=>$('#fventa .error')],[FP,()=>[...$('#itemsp').children],()=>avisoP],[FZ,()=>[...$('#renglones').children],()=>FZ.querySelector('.error')]])f.addEventListener('submit',e=>{
  const l=leer().map(r=>({p:elegido(r.querySelector('.d').value),v:+r.querySelector('.v').value})).filter(x=>x.p),para=t=>{e.preventDefault();e.stopImmediatePropagation();const a=aviso();if(a)a.textContent=t;else tostar(t)};
  if(f!==FZ){const c=conCandado(l);if(c.length){para(`«${c[0].p.nombre}» solo sale con autorización de la administración.`);return}const q=enCuarentena(l);if(q.length){para(`«${q[0].p.nombre}» está en cuarentena. Revíselo antes de entregarlo.`);return}}
  const b=margenBajo(l);if(b.length&&!confirm(avisoMargen(b)))para('Cambie el precio o vuelva a guardar.');
},true);

// ---------- Cuándo se acaba cada producto ----------
function seAcaban(limite=Infinity){
  const m=consumo();return productos.filter(p=>p.activo&&m.get(p.id)>0).map(p=>{const x=m.get(p.id)/90,d=Math.max(0,Math.floor(p.existencia/x));return {p,d,dia:suma(HOY(),Math.min(d,730)),pedir:Math.max(1,Math.ceil(x*30-p.existencia))}}).filter(x=>x.d<=limite).sort((a,b)=>a.d-b.d);
}
ANALISIS.seacaba=['Qué día se acaba cada producto','Según lo que ha salido en los últimos 90 días. Lo recomendado alcanza para un mes.',()=>{
  const l=seAcaban(),n=d=>l.filter(x=>x.d<=d).length;
  return {cifras:[[n(0),'Ya se acabaron'],[n(7),'Se acaban en 7 días'],[n(30),'Se acaban en un mes']],lista:l.slice(0,80).map(({p,d,dia,pedir})=>fichita(p.nombre,d?fechaDia(dia):'Se acabó',[d?`Alcanza para ${d} ${d===1?'día':'días'} · hay ${cuanto(p.existencia,p)}`:'No queda ninguno','Pida '+cuanto(pedir,p)],...libroCrea('pidecompra')?[boton('Pedir',()=>pedirFicha('pidecompra',null,{titulo:rotulo(p).slice(0,120),datos:{}}))]:[])),tabla:[['Producto','Hay','Se acaba el','Pedir'],l.map(({p,d,dia,pedir})=>[rotulo(p),cuanto(p.existencia,p),d?fechaDia(dia):'Se acabó',cuanto(pedir,p)])],nada:'Todavía no hay salidas de productos para hacer la cuenta.',fijo:true};
}];
function nuevosPorVencer(pon,h){
  if(oficina()&&tiene('inventario'))for(const x of seAcaban(numeroDeRegla('acaba_dias',7)).filter(x=>x.d>0).slice(0,10))pon(x.dia,'Se va a acabar: '+x.p.nombre,`Quedan ${cuanto(x.p.existencia,x.p)}. Pida ${cuanto(x.pedir,x.p)}`,boton('Ver producto',()=>fichaProducto(x.p.id)));
  for(const f of sinLlegar())pon(h,'Nadie ha avisado que llegó: '+f.titulo,`${nombreDe(f.persona_id)||'Empleado'} debía llegar a las ${f.datos.sale}`,...f.estado==='activa'?[boton('Llegó bien',()=>intentar(()=>guardarFicha(f,{estado:'cerrada',datos:{...f.datos,como:'Llegó bien',cuando:HOY()}}),'Anotado.'))]:[]);
}
const horaYa=()=>new Date(Date.now()-5*36e5).toISOString().slice(11,16);
const sinLlegar=()=>deTipo('llegobien').filter(f=>f.fecha<HOY()||f.fecha===HOY()&&f.datos.sale<horaYa());

// ---------- Dinero de las próximas 13 semanas ----------
function trecesemanas(){
  const h=HOY(),W0=lunesDe(h),S=Array.from({length:13},(_,i)=>({i:suma(W0,i*7),z:suma(W0,i*7+6),entra:[],sale:[]})),fin=S[12].z;
  const pon=(k,f,t,v)=>{if(!(v>0)||f>fin)return;const s=S.find(x=>x.z>=(f<h?h:f));if(s)s[k].push([t,v])},mes=(k,f,t,v,n=99)=>{for(let q=0;f&&f<=fin&&q<n;q++,f=masMeses(f,1))pon(k,f,t,v)};
  for(const x of deudas())pon('entra',x.vence,`Cobrar a ${x.o.nombre}`,x.saldo);
  for(const o of ordenes)if(o.estado==='listo')pon('entra',h,`Entregar ${ot(o)}`,(o.valor||0)-abonado(o.id));
  for(const f of deTipo('contrato'))if(f.datos.valor){let d=f.fecha;while(d<h)d=masMeses(d,1);for(;d<=fin&&d<=f.hasta;d=masMeses(d,1))pon('entra',d,'Contrato de '+f.titulo,+f.datos.valor)}
  for(const f of deTipo('pagocosecha'))pon('entra',f.hasta,'Pago en cosecha de '+f.titulo,+f.datos.valor);
  const lim=suma(h,-90),venta=total(ingresos().filter(p=>!p.orden_id&&enBogota(p.creado_en)>=lim))/90*7;if(venta>0)S.forEach((s,i)=>s.entra.push(['Ventas de mostrador, promedio',Math.round(i?venta:venta*(1+diasEntre(h,s.z))/7)]));
  for(const f of deTipo('porpagar'))if(f.hasta)pon('sale',f.hasta,'Pagar a '+f.titulo,+f.datos.valor);
  for(const f of deTipo('gastofijo'))mes('sale',f.hasta,f.titulo,+f.datos.valor);
  for(const f of deTipo('leasing'))mes('sale',f.hasta,'Cuota de '+f.titulo,+f.datos.cuota2,f.datos.faltan2||99);
  for(const [t,k] of [['prestamo','valor'],['impuesto','valor'],['seguro','valor'],['flete','valor']])for(const f of deTipo(t))if(f.hasta)pon('sale',f.hasta,FICHA[t].uno+': '+f.titulo,+(f.datos.cuota||f.datos[k]));
  let q=total(cuentasDinero(),saldoCuenta);const empieza=q;for(const s of S){s.e=total(s.entra,x=>x[1]);s.g=total(s.sale,x=>x[1]);s.queda=q+=s.e-s.g}
  return {S,empieza,peor:S.reduce((a,b)=>b.queda<a.queda?b:a)};
}
ANALISIS.trece=['Dinero de las próximas 13 semanas','Suma lo que tiene en bancos y caja menor, lo que debe entrar y lo que debe pagar. Solo cuenta lo que está anotado.',()=>{
  const {S,empieza,peor}=trecesemanas(),max=Math.max(1,...S.map(s=>Math.max(s.e,s.g)));
  return {cifras:[[cortoSigno(empieza),'Tiene hoy'],[corto(total(S,s=>s.e)),'Debe entrar'],[corto(total(S,s=>s.g)),'Debe salir'],[peor.queda<0?corto(-peor.queda):'Alcanza',peor.queda<0?'Le faltarían':'Las 13 semanas']],
    lista:S.map((s,i)=>{const f=fichita(`Semana ${i+1} · ${fechaDia(s.i)} al ${fechaDia(s.z)}`,conSigno(s.queda),[`Entra ${pesos(s.e)}`]);f.append(barraDe(s.e/max),el('small',{textContent:'Sale '+pesos(s.g)}),barraDe(s.g/max));f.classList.add('neg-luz',s.queda<0?'neg-roja':s.queda<s.g?'neg-amarilla':'neg-verde');if(s.entra.length+s.sale.length)f.append(el('details',{},el('summary',{textContent:'Ver de dónde sale'}),el('div',{className:'nv-detalle'},...[...s.entra.map(x=>[x[0],pesos(x[1])]),...s.sale.map(x=>[x[0],'−'+pesos(x[1])])].map(([a,b])=>el('p',{},el('span',{textContent:a}),el('b',{textContent:b}))))));return f}),
    tabla:[['Semana','Entra','Sale','Queda'],S.map(s=>[`${fechaDia(s.i)} al ${fechaDia(s.z)}`,pesos(s.e),pesos(s.g),conSigno(s.queda)])],fijo:true};
}];

// ---------- Análisis del taller ----------
const deEquipo=t=>Object.keys({'Cilindros':/cilindro|gato|v[aá]stago/i,'Bombas':/bomba/i,'Motores':/motor/i,'Válvulas y mandos':/v[aá]lvula|mando/i,'Mangueras':/manguera/i,'Maquinaria':/retro|excav|cargador|tractor|volqueta|camion|grua|montacarga|minicargador|motoniveladora|vibro/i}).find(k=>({'Cilindros':/cilindro|gato|v[aá]stago/i,'Bombas':/bomba/i,'Motores':/motor/i,'Válvulas y mandos':/v[aá]lvula|mando/i,'Mangueras':/manguera/i,'Maquinaria':/retro|excav|cargador|tractor|volqueta|camion|grua|montacarga|minicargador|motoniveladora|vibro/i})[k].test(t||''))||'Otros';
ANALISIS.patio=['Cupos del patio','Cuántos espacios quedan y qué equipos se pueden entregar para abrir campo. El cupo se pone en «Límites del negocio», en Ayudas.',()=>{
  const c=numeroDeRegla('patio_cupos',0),l=ordenes.filter(enTaller),s=l.filter(o=>o.estado==='listo').sort((a,b)=>a.creada_en<b.creada_en?-1:1);
  return {cifras:[[l.length,'En el taller'],[c?Math.max(0,c-l.length):'—','Espacios libres'],[s.length,'Listos para entregar']],lista:s.map(o=>fichita(`${ot(o)} · ${o.equipo}`,'Listo',[o.nombre,`Lleva ${diasEntre(enBogota(o.creada_en),HOY())} días aquí`],wa(o.telefono,`Hola, ${o.nombre}. Su equipo (${o.equipo}, orden ${ot(o)}) está listo para recoger. TODOHIDRAULICOS.`),abrirOrden(o))),tabla:[['Orden','Cliente','Días'],s.map(o=>[`${ot(o)} · ${o.equipo}`,o.nombre,String(diasEntre(enBogota(o.creada_en),HOY()))])],nada:'No hay equipos listos esperando.',fijo:true};
}];
ANALISIS.temporadas=['Fallas por temporada','Compara los meses de lluvia de la región (marzo a mayo y octubre a diciembre) con los secos. Usa todas las órdenes.',()=>{
  const ll=o=>[3,4,5,10,11,12].includes(+enBogota(o.creada_en).slice(5,7)),l=ordenes.filter(o=>o.estado!=='anulado'),g=Object.entries(FALLA_DE).map(([t,r])=>{const x=l.filter(o=>r.test(`${o.falla} ${o.diagnostico||''}`.toLowerCase())),a=x.filter(ll).length;return [t,a,x.length-a]}).filter(x=>x[1]+x[2]).sort((a,b)=>b[1]+b[2]-a[1]-a[2]);
  return {cifras:[[l.filter(ll).length,'Equipos en lluvias'],[l.filter(o=>!ll(o)).length,'Equipos en verano']],lista:g.map(([t,a,b])=>{const f=fichita(t,a>b*1.3?'Más con lluvia':b>a*1.3?'Más en verano':'Parejo',[`Con lluvia: ${a}`]);f.append(barraDe(a/(a+b)),el('small',{textContent:'En verano: '+b}),barraDe(b/(a+b)));return f}),tabla:[['Falla','Lluvia','Verano'],g.map(x=>x.map(String))],nada:'Todavía no hay órdenes con fallas escritas.',fijo:true};
}];
ANALISIS.tdiagnostico=['Cuánto se tarda el diagnóstico','Días desde que se recibe hasta que pasa a reparación, por técnico.',([i,z])=>{
  const m=new Map();for(const k of cambios)if(k.tabla==='ordenes'&&k.despues?.estado==='reparacion'){const o=ordenes.find(x=>k.cual?.startsWith(x.numero+' ·')),d=enBogota(k.en);if(!o||d<i||d>z)continue;const t=nombreDe(o.tecnico_id)||'Sin asignar',x=m.get(t)||[];x.push([o,Math.max(0,(new Date(k.en)-new Date(o.creada_en))/864e5)]);m.set(t,x)}
  const l=[...m].map(([t,x])=>[t,mediaDe(x.map(y=>y[1])),x]).sort((a,b)=>a[1]-b[1]);
  return {cifras:[[total(l,x=>x[2].length),'Diagnósticos'],[l.length?unDecimal(mediaDe(l.flatMap(x=>x[2].map(y=>y[1])))):'—','Días en promedio']],lista:l.map(([t,d,x])=>fichita(t,`${unDecimal(d)} días`,[`${x.length} ${x.length===1?'equipo':'equipos'}`,'El más demorado: '+ot(x.reduce((a,b)=>b[1]>a[1]?b:a)[0])])),tabla:[['Técnico','Equipos','Días'],l.map(([t,d,x])=>[t,String(x.length),unDecimal(d)])],nada:'No hay equipos que hayan pasado a reparación en este periodo.'};
}];
ANALISIS.terminales=['Terminales y mangueras más usados','Los que nunca deben faltar, según lo que salió en 90 días.',()=>{
  const m=consumo(),l=productos.filter(p=>p.activo&&/terminal|racor|acople|manguera|ferrul|prensa/i.test(rotulo(p))&&m.get(p.id)>0).sort((a,b)=>m.get(b.id)-m.get(a.id)).slice(0,30);
  return {cifras:[[l.length,'Referencias que se mueven'],[l.filter(porPedir).length,'Por pedir']],lista:l.map(p=>{const f=fichita(p.nombre,cuanto(Math.round(m.get(p.id)*10)/10,p),[`Hay ${cuanto(p.existencia,p)}`,porPedir(p)&&'Llegó al mínimo']);f.append(barraDe(m.get(p.id)/m.get(l[0].id)));return f}),tabla:[['Producto','Salieron','Hay'],l.map(p=>[rotulo(p),cuanto(m.get(p.id),p),cuanto(p.existencia,p)])],nada:'No han salido terminales ni mangueras en 90 días.',fijo:true};
}];
ANALISIS.esperar=['Cuánto espera la gente en recepción','Sale de los turnos de la recepción.',([i,z])=>{
  const l=fichas.filter(f=>f.tipo==='turnorecep'&&f.estado!=='anulada'&&f.fecha>=i&&f.fecha<=z&&f.datos.sale).map(f=>[f,minutosEntre(f.datos.entra,f.datos.sale)]),g=[...new Set(l.map(x=>x[0].datos.entra.slice(0,2)))].sort().map(h=>[h,l.filter(x=>x[0].datos.entra.startsWith(h))]);
  return {cifras:[[l.length,'Atendidos'],[l.length?Math.round(mediaDe(l.map(x=>x[1])))+' min':'—','Espera promedio'],[l.length?Math.max(...l.map(x=>x[1]))+' min':'—','La más larga']],lista:g.map(([h,x])=>fichita(`Entre las ${+h>12?+h-12:+h} y las ${+h+1>12?+h-11:+h+1}`,Math.round(mediaDe(x.map(y=>y[1])))+' min',[`${x.length} personas`])),tabla:[['Hora','Personas','Minutos'],g.map(([h,x])=>[h+':00',String(x.length),String(Math.round(mediaDe(x.map(y=>y[1]))))])],nada:'Anote los turnos en «Turnos de la recepción».'};
}];
TEMAS_ANALISIS.Dinero.splice(1,0,'trece');TEMAS_ANALISIS.Inventario.splice(1,0,'seacaba','terminales');TEMAS_ANALISIS.Taller.push('patio','tdiagnostico','temporadas','esperar');temasAnalisis();

// ---------- Para decidir hoy: cinco números y tres acciones ----------
const VIGILA={'Caja baja (pesos)':[()=>jefe()?total(cuentasDinero(),saldoCuenta):null,1],'Equipos atrasados':[()=>ordenes.filter(atrasada).length],'Cartera vencida (pesos)':[()=>tiene('dinero')?total(deudas().filter(x=>x.atraso),x=>x.saldo):null],'Productos por pedir':[()=>pedido().length],'Visitas por confirmar':[()=>visitas.filter(v=>v.estado==='solicitada').length],'Días sin vender':[()=>{const u=ingresos().map(p=>enBogota(p.creado_en)).sort().at(-1);return u?diasEntre(u,HOY()):null}]};
function accionesHoy(){
  const l=[],h=HOY(),pon=(peso,t,d,b)=>l.push({peso,t,d,b}),taller=e=>()=>{$('#buscarorden').value='';$('#estadoorden').value=e;buscarOrden();ver('taller');scrollTo(0,0)};
  for(const f of sinLlegar())pon(100,'Confirme que llegó bien',`${nombreDe(f.persona_id)||'Un empleado'} iba para ${f.titulo} y debía llegar a las ${f.datos.sale}`,boton('Ver',()=>abrirLista('llegobien')));
  const em=ordenes.filter(o=>enTaller(o)&&o.prioridad==='emergencia');if(em.length)pon(95,em.length===1?'Atienda la emergencia':`Atienda ${em.length} emergencias`,`${ot(em[0])} · ${em[0].equipo} de ${em[0].nombre}`,abrirOrden(em[0]));
  if(jefe())for(const f of deTipo('alertalimite')){const [hacer,menos]=VIGILA[f.titulo]||[],v=hacer?.();if(v!=null&&(menos?v<f.datos.limite:v>=f.datos.limite))pon(90,'Pasó el límite: '+f.titulo.replace(/ \(.*/,''),`Va en ${/pesos/.test(f.titulo)?conSigno(v):numero(v)} y usted pidió avisar desde ${/pesos/.test(f.titulo)?pesos(f.datos.limite):numero(f.datos.limite)}`)}
  const at=ordenes.filter(atrasada).sort((a,b)=>a.prometida<b.prometida?-1:1);if(at.length)pon(70+Math.min(15,at.length*3),at.length===1?'Entregue el equipo atrasado':`Ponga al día ${at.length} equipos atrasados`,`El que más lleva: ${ot(at[0])} de ${at[0].nombre}, desde el ${fechaDia(at[0].prometida)}`,boton('Ver atrasados',taller('atrasada')));
  if(tiene('dinero')){
    const v=porCliente(deudas()).filter(c=>c.atraso).sort((a,b)=>b.saldo-a.saldo);if(v.length)pon(68,`Cobre ${pesos(total(v,c=>c.saldo))} vencidos`,`Empiece por ${v[0].nombre}: ${pesos(v[0].saldo)}`,ir('Cobrar por WhatsApp',cobrar(v[0])));
    if(jefe()){const t=trecesemanas();if(t.peor.queda<0)pon(80,'Prepárese: va a faltar dinero',`En la semana del ${fechaDia(t.peor.i)} faltarían ${pesos(-t.peor.queda)}`,boton('Ver las 13 semanas',()=>{analisisDe='trece';ver('analisis');scrollTo(0,0)}))}
    const q=cotizas.filter(c=>c.estado==='enviada').map(c=>[c,suma(enBogota(c.creada_en),c.dias),ordenes.find(o=>o.id===c.orden_id)]).filter(([,f,o])=>o&&enTaller(o)&&f>=h&&f<=suma(h,2)).sort((a,b)=>b[0].total-a[0].total);if(q.length)pon(66,q.length===1?'Llame por la cotización que va a vencer':`Llame por ${q.length} cotizaciones que van a vencer`,`${q[0][2].nombre}: ${pesos(q[0][0].total)}, vence el ${fechaDia(q[0][1])}`,boton('Abrir',()=>fichaOrden(q[0][2].id)));
  }
  const vs=visitas.filter(v=>v.estado==='solicitada');if(vs.length)pon(60,vs.length===1?'Confirme la visita que pidieron':`Confirme ${vs.length} visitas`,`${vs[0].nombre} · ${vs[0].equipo}`,boton('Ver',()=>ficha(vs[0].id)));
  const li=ordenes.filter(o=>o.estado==='listo');if(li.length)pon(50,li.length===1?'Avise que el equipo está listo':`Avise que hay ${li.length} equipos listos`,`${ot(li[0])} de ${li[0].nombre}`,boton('Ver listos',taller('listo')));
  if(tiene('inventario')){const s=seAcaban(numeroDeRegla('acaba_dias',7));if(s.length)pon(45,s.length===1?'Pida el producto que se acaba':`Pida ${s.length} productos que se acaban`,`${s[0].p.nombre}: ${s[0].d?`alcanza para ${s[0].d} días`:'ya se acabó'}`,boton('Ver producto',()=>fichaProducto(s[0].p.id)))}
  return l.sort((a,b)=>b.peso-a.peso);
}
const cajaDecidir=el('div',{id:'decidir',className:'caja'});$('#proteccion').before(cajaDecidir);TARJETAS.decidir='Para decidir hoy';
function pintarDecidir(){
  if(vista!=='resumen'||rol==='tecnico'||(APARATO.oculta||[]).includes('decidir')){cajaDecidir.hidden=true;return}
  cajaDecidir.hidden=false;const h=HOY(),m=tramo('mes',h),l=accionesHoy(),d=tiene('dinero')?deudas():[],venc=total(d.filter(x=>x.atraso),x=>x.saldo),act=ordenes.filter(enTaller),at=act.filter(atrasada).length;
  const n=[...tiene('dinero')?[[corto(total(ingresos().filter(p=>enBogota(p.creado_en)>=m[0]))),'Entró este mes',''],[corto(venc),'Vencido por cobrar',venc?'mal':'bien']]:[],[act.length,'Equipos en el taller',''],[at,'Atrasados',at?'mal':'bien'],[visitas.filter(v=>v.fecha===h&&viva(v)).length,'Visitas hoy',''],[tiene('inventario')?pedido().length:null,'Productos por pedir','']].filter(x=>x[0]!=null).slice(0,5);
  cajaDecidir.replaceChildren(el('h2',{textContent:'Para decidir hoy'}),el('div',{className:'nv-cinco'},...n.map(([v,t,c])=>el('div',{className:c},el('b',{textContent:v}),el('span',{textContent:t})))),
    ...l.length?[el('ol',{className:'nv-tres'},...l.slice(0,3).map(x=>el('li',{},el('div',{},el('b',{textContent:x.t}),el('small',{textContent:x.d})),...x.b?[x.b]:[])))]:[el('p',{textContent:'No hay nada urgente. Buen momento para llamar clientes que no han vuelto.'})]);
}
MODULOS.push([pintarDecidir,[]]);

// ---------- Paquete para salir sin señal ----------
const RESUMEDATO=f=>{const [m,d]=verLibro(f);return [FICHA[f.tipo].uno+': '+f.titulo,[m,...d].filter(x=>typeof x==='string'&&x).join('\n')]};
function armarPaquete(){
  const h=HOY(),l=visitas.filter(v=>viva(v)&&v.fecha>=h&&v.fecha<=suma(h,3)&&(rol!=='tecnico'||!v.responsable_id||v.responsable_id===miId)).sort((a,b)=>a.fecha+a.hora<b.fecha+b.hora?-1:1).slice(0,40);
  return l.map(v=>{const t=diez(v.telefono),n=plano(v.nombre),suyo=f=>diez(f.datos.telefono)===t&&t.length>6||plano(f.datos.cliente||'')===n||plano(f.titulo)===n;return {id:v.id,fecha:v.fecha,hora:HORAS[v.hora],nombre:v.nombre,telefono:v.telefono,equipo:v.equipo,falla:v.falla,lugar:[v.direccion,v.municipio].filter(Boolean).join(', '),
    antes:ordenes.filter(o=>diez(o.telefono)===t).slice(0,8).map(o=>[`${ot(o)} · ${o.equipo} · ${fechaDia(enBogota(o.creada_en))}`,[o.falla&&'Falla: '+o.falla,o.diagnostico&&'Diagnóstico: '+o.diagnostico,o.solucion&&'Se hizo: '+o.solucion].filter(Boolean).join('\n')]),fichas:fichas.filter(f=>f.estado==='activa'&&REGLA[f.tipo]&&libroPuede(f.tipo)&&suyo(f)).slice(0,15).map(RESUMEDATO)}});
}
async function bajarPaquete(){
  if(practica){tostar('En el modo de práctica no se guarda nada.');return}if(!boveda){tostar('Salga y vuelva a entrar una vez para poder guardar en este celular.');return}
  const l=armarPaquete();if(!l.length){tostar('No tiene visitas para hoy ni para los próximos tres días.');return}
  await intentar(async()=>{await ponerEn('datos',{de:boveda.de+':paquete',...await sellarJson(boveda.llave,{en:Date.now(),l})});await guardarCopia()},`Listo: ${l.length} ${l.length===1?'visita guardada':'visitas guardadas'} en este celular.`);verPaquete();
}
const leerPaquete=async()=>{if(!boveda)return null;const s=await leerDe('datos',boveda.de+':paquete');if(!s)return null;const d=await romperJson(boveda.llave,s);return Date.now()-d.en>4*DIA?null:d};
async function verPaquete(){
  const d=await leerPaquete().catch(()=>null);
  detalle('Paquete para salir sin señal',d?[['Guardado',momento(d.en)],['Visitas',String(d.l.length)]]:[],desconectado?[]:[boton(d?'Actualizar':'Bajar ahora',bajarPaquete,'fuerte')],el('div',{className:'lista'},...d?d.l.map(v=>{const f=fichita(v.nombre,`${fechaDia(v.fecha)} · ${v.hora}`,[v.equipo,v.lugar,v.falla],ir('Llamar','tel:'+String(v.telefono).replace(/[^\d+]/g,'')));for(const [t,x] of [['Trabajos de antes',v.antes],['Fichas y notas',v.fichas]])if(x.length)f.append(el('details',{},el('summary',{textContent:`${t} (${x.length})`}),...x.map(([a,b])=>el('div',{className:'nv-carta'},el('b',{textContent:a}),el('p',{textContent:b})))));return f}):[vacio(desconectado?'En este celular no se bajó ningún paquete.':'Todavía no ha bajado nada.')]),el('p',{className:'nota',textContent:'Guarda sus visitas de hoy y de los próximos tres días: teléfono, dirección, trabajos anteriores y fichas del cliente. Queda cifrado y se vence a los cuatro días.'}));
}

// ---------- Buscar una función: pantallas, listas, ayudas y análisis en un solo sitio ----------
const GRUPOFUN={Pantalla:'Pantallas',Lista:'Listas',Ayuda:'Ayudas',Calculadora:'Calculadoras',Análisis:'Análisis'};
function todasLasFunciones(){
  return [...menuDe().filter(v=>nombreVista(v)).map(v=>['Pantalla',nombreVista(v),MN.querySelector(`[data-vista="${v}"]`)?.closest('details')?.querySelector('summary').textContent||'',()=>{ver(v);scrollTo(0,0)}]),
    ...desconectado?[]:Object.keys(REGLA).filter(libroPuede).map(t=>['Lista',FICHA[t].otros,REGLA[t].area,()=>abrirLista(t)]),...ayudasMias().map(a=>['Ayuda',a[1],a[2],a[3]]),
    ...Object.keys(CALCULA).map(k=>['Calculadora',k,'Calculadoras del taller',()=>calculadoras(k)]),...jefe()&&!desconectado?Object.entries(ANALISIS).map(([k,x])=>['Análisis',x[0],'Análisis',()=>{analisisDe=k;ver('analisis');scrollTo(0,0)}]):[]];
}
function buscarFuncion(){
  const l=todasLasFunciones(),i=el('input',{type:'search',autocomplete:'off',placeholder:'Ejemplo: manguera, llave, torno'}),s=el('div'),pinta=()=>{
    const q=plano(i.value.trim()).split(/\s+/).filter(Boolean),nombre=l.filter(x=>q.every(w=>plano(x[1]).includes(w))),r=!q.length?[]:[...nombre.sort((a,b)=>+plano(b[1]).startsWith(q[0])-+plano(a[1]).startsWith(q[0])),...l.filter(x=>!nombre.includes(x)&&q.every(w=>plano(x[1]+' '+(x[0]==='Lista'&&nombre.length>3?'':x[2])).includes(w)))];
    s.replaceChildren(...q.length?r.length?Object.entries(GRUPOFUN).map(([k,t])=>[t,r.filter(x=>x[0]===k)]).filter(x=>x[1].length).map(([t,x])=>el('div',{},el('h3',{textContent:`${t} (${x.length})`}),el('div',{className:'ay-lista'},...x.slice(0,24).map(([,a,b,f])=>el('button',{type:'button',onclick:()=>{X.close();setTimeout(f)}},el('b',{textContent:a}),el('small',{textContent:b})))))):[vacio('No hay nada con esas palabras. Pruebe con una sola.')]:[el('p',{className:'nota',textContent:`Hay ${l.length} funciones que usted puede usar: ${Object.entries(GRUPOFUN).map(([k,t])=>`${l.filter(x=>x[0]===k).length} ${t.toLowerCase()}`).join(', ')}.`})])};
  i.addEventListener('input',pinta);pinta();detalle('Buscar una función',[],[],el('label',{},'¿Qué necesita hacer?',i),s);i.focus();
}
{const b=boton('Buscar una función',()=>{if(MN.matches(':popover-open'))MN.hidePopover();buscarFuncion()},'nv-buscar');b.dataset.accion='funcion';b.prepend(svg('svg',{viewBox:'0 0 24 24',width:24,height:24,fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round','aria-hidden':'true'},svg('path',{d:'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M15.5 15.5L21 21'})));MN.querySelector('details').before(b)}
AYUDAS.push(['En la calle','Paquete para salir sin señal','Baja a este celular sus visitas y lo que se sabe de cada cliente.',verPaquete,()=>desconectado||tiene('visitas')],['Administración','Límites del negocio','Ganancia mínima, cupo del patio y cuándo avisar que algo se acaba.',ajustesNegocio,jefe]);
// Lo que sigue sirviendo sin internet
const SIRVESINRED=new Set(['Paquete para salir sin señal','Buscar la falla paso a paso','Torque de tornillos','Encontrar una rosca','Todas las calculadoras','Cortar mangueras por lotes','Causa de la cavitación','Qué dice el color del humo','Racores y acoples','Medir una fuga por goteo','Medir vibración','Color del aceite','Ver un video más despacio','Diez palabras en inglés']);
const ayudasMias=()=>AYUDAS.filter(a=>(!a[4]||a[4]())&&(!desconectado||SIRVESINRED.has(a[1])));
