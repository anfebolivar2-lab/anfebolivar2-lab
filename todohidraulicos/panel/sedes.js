// Las dos sedes: en qué sede se trabaja, dónde se recoge cada equipo, caja y arqueo de cada una; y clientes con alerta o repetidos
const SEDE={neiva:'Calle 2',sur:'Sede Sur'},enSede=x=>x.sede||'neiva';
let sedeCuenta='neiva';
const miSede=()=>{const s=localStorage.getItem('th-sede');return SEDE[s]?s:SEDE[sedeCuenta]?sedeCuenta:'neiva'};
const dondeEs=s=>`${SEDES[s][0]}, ${SEDES[s][1].replace(', Colombia','')}`,seRecogeEn=o=>o.entrega_sede||enSede(o);
// Lo que se guarda lleva la sede donde se está trabajando
const CON_SEDE=/^\/rest\/v1\/(ordenes|visitas|pagos|gastos|movimientos)$/;
const conSede=(metodo,ruta,d)=>metodo==='POST'&&CON_SEDE.test(ruta)?Array.isArray(d)?d.map(x=>({sede:miSede(),...x})):{sede:miSede(),...d}:d;
function ponerSedes(){
  $('#misede').value=miSede();if(!FA.nombre.value)FA.sede.value=miSede();$('#sedecaja').value=miSede();
}
for(const s of ['#misede','#sedetaller','#sedecaja'])opciones($(s),SEDE,...s==='#misede'?[]:[el('option',{value:'',textContent:'Las dos sedes'})]);
opciones(FA.sede,SEDE);opciones(FQ.sede,SEDE);
$('#misede').addEventListener('change',e=>{localStorage.setItem('th-sede',e.target.value);ponerSedes();pintar();tostar('Listo. Lo que guarde aquí queda en '+SEDE[miSede()]+'.')});
FA.addEventListener('reset',()=>setTimeout(()=>{FA.sede.value=miSede()}));
$('#sedetaller').addEventListener('change',()=>buscarOrden());$('#sedecaja').addEventListener('change',()=>pintarCaja());

// ---------- Contar los billetes: sirve para el cierre o para revisar la caja en cualquier momento ----------
const BILLETES=[100000,50000,20000,10000,5000,2000,1000,500,200,100,50];
const ultimoCierre=(s,antes)=>deTipo('caja').filter(f=>enSede(f.datos)===s&&(!antes||f.fecha<antes)).sort((a,b)=>a.creado_en<b.creado_en?1:-1)[0];
$('#contarbilletes').addEventListener('click',()=>{
  const s=$('#sedecaja').value||miSede(),h=HOY(),c=cajaDe(h,s),base=ultimoCierre(s,h)?.datos.contado||0,debe=base+c.entro-c.salio;
  const l=BILLETES.map(v=>({v,i:el('input',{type:'number',inputMode:'numeric',min:'0',max:'9999',step:'1',placeholder:'0'})})),p=el('p',{className:'nota'});p.setAttribute('role','status');
  const suma1=()=>total(l,x=>x.v*(+x.i.value||0)),pinta=()=>{const t=suma1(),d=t-debe;p.textContent=`Contado: ${pesos(t)}. Debe haber: ${pesos(debe)}. ${d?d>0?'Sobran ':'Faltan ':'Cuadra'}${d?pesos(Math.abs(d)):''}.`};
  for(const x of l)x.i.addEventListener('input',pinta);pinta();
  detalle('Contar la caja de '+SEDE[s],[],[],el('p',{className:'nota',textContent:`Empezó con ${pesos(base)}, entró ${pesos(c.entro)} y salió ${pesos(c.salio)} en efectivo.`}),el('div',{className:'billetes'},...l.map(x=>el('label',{},pesos(x.v),x.i))),p,
    el('div',{className:'par ajusta'},boton('Guardar conteo',e=>{if(l.some(x=>!x.i.checkValidity())){p.textContent='Revise las cantidades.';return}const b=e.currentTarget;b.disabled=true;intentar(async()=>{await guardarFicha(null,{tipo:'arqueo',titulo:`${SEDE[s]} · ${momento(new Date())}`,fecha:h,datos:{sede:s,contado:suma1(),esperado:debe}});X.close()},'Conteo guardado en Controles y listas.',p).then(()=>{b.disabled=false})},'fuerte'),boton('Cerrar la caja con este valor',()=>{const t=suma1();X.close();$('#fechacaja').value=h;$('#sedecaja').value=s;pintarCaja();pedirFicha('caja');const i=[...$('#campos').querySelectorAll('input')][1];if(i)i.value=t})));
});

// ---------- Comparar las sedes ----------
ANALISIS.sedes=['Comparar las dos sedes','Dinero, equipos y visitas de cada sede en el periodo. Lo guardado antes de tener dos sedes cuenta en la Calle 2.',([i,z])=>{
  const en=f=>!!f&&f>=i&&f<=z,de=s=>{const x=l=>l.filter(y=>enSede(y)===s),e=x(ordenes).filter(o=>o.estado==='entregado'&&o.entregada_en&&en(enBogota(o.entregada_en)));
    return {entro:total(x(ingresos()).filter(p=>en(enBogota(p.creado_en)))),gasto:total(x(gastos).filter(g=>!g.anulado_en&&en(g.fecha))),llegaron:x(ordenes).filter(o=>o.estado!=='anulado'&&en(enBogota(o.creada_en))).length,salieron:e.length,visitas:x(visitas).filter(v=>v.estado==='terminada'&&en(v.fecha)).length,hay:x(ordenes).filter(enTaller).length}};
  const a=de('neiva'),b=de('sur'),filas=[['Dinero recibido','entro',1],['Gastos','gasto',1],['Equipos recibidos','llegaron'],['Equipos entregados','salieron'],['Visitas terminadas','visitas'],['En el taller hoy','hay']].map(([t,k,p])=>[t,p?pesos(a[k]):String(a[k]),p?pesos(b[k]):String(b[k])]);
  filas.splice(2,0,['Queda',conSigno(a.entro-a.gasto),conSigno(b.entro-b.gasto)]);
  return {cifras:[[corto(a.entro),'Recibido '+SEDE.neiva],[corto(b.entro),'Recibido '+SEDE.sur],[a.salieron,'Entregados '+SEDE.neiva],[b.salieron,'Entregados '+SEDE.sur]],lista:filas.map(([t,x,y])=>fichita(t,'',[`${SEDE.neiva}: ${x}`,`${SEDE.sur}: ${y}`])),tabla:[['Dato',SEDE.neiva,SEDE.sur],filas],nada:''};
}];
TEMAS_ANALISIS.Dinero.push('sedes');

// ---------- Alertas del cliente ----------
const alertasDe=(nombre,tel)=>{const t=diez(tel),n=plano((nombre||'').trim());return deTipo('alertacliente').filter(f=>t.length>6&&diez(f.datos.telefono)===t||n&&plano(f.titulo.trim())===n).map(f=>f.datos.aviso)};
const alertaOrden=o=>{const l=alertasDe(o.nombre,o.telefono);const n=avisosOrden(o);$('#oalerta').textContent=[l.length&&'Atención con este cliente: '+l.join('. ')+'.',n.length&&n.join('. ')+'.'].filter(Boolean).join(' ');$('#oalerta').hidden=!l.length&&!n.length};
for(const k of ['telefono','nombre'])FA[k].addEventListener('change',()=>{const l=alertasDe(FA.nombre.value,FA.telefono.value);$('#falerta').textContent=l.length?'Atención: '+l.join('. ')+'.':'';$('#falerta').hidden=!l.length});
FA.addEventListener('reset',()=>{$('#falerta').hidden=true});

// ---------- Clientes repetidos: se ven como uno solo. Las órdenes no cambian, así que se pueden separar otra vez ----------
let unidos=new Map(),unidosDe=null;
function principal(t){
  if(unidosDe!==fichas){unidosDe=fichas;unidos=new Map(deTipo('clienteunido').map(f=>[diez(f.datos.otro),diez(f.datos.principal)]))}
  for(let i=0;i<9&&unidos.has(t);i++)t=unidos.get(t);
  return t;
}
const unir=(queda,otro)=>guardarFicha(null,{tipo:'clienteunido',titulo:queda.nombre.slice(0,120),datos:{principal:diez(queda.telefono),otro:diez(otro.telefono),nombre:otro.nombre}});
function repetidos(){
  const m=new Map();for(const c of losClientes()){const k=plano(c.nombre).replace(/\b(s\.?a\.?s?|ltda|e\.?u)\b\.?/g,'').replace(/[^a-z0-9]+/g,' ').trim();if(k.length>3)(m.get(k)||m.set(k,[]).get(k)).push(c)}
  return [...m.values()].filter(l=>l.length>1);
}
const cuantos=c=>c.ordenes.length+(c.ordenes.length===1?' equipo':' equipos');
function verRepetidos(){
  $('#buscarcliente').value='';const l=repetidos();
  detalle('Clientes que parecen repetidos',[],deTipo('clienteunido').length?[boton('Ver los que ya uní',()=>{X.close();abrirLista('clienteunido')})]:[],el('p',{className:'nota',textContent:'Tienen el mismo nombre y otro teléfono. Al unirlos se ve todo su historial junto. No se borra ni se cambia nada, y los puede separar cuando quiera.'}),
    el('div',{className:'lista'},...l.length?l.flatMap(([a,...r])=>r.map(b=>fichita(a.nombre,'',[`Queda: ${a.telefono} · ${cuantos(a)}`,`Se une: ${b.telefono} · ${cuantos(b)}`],boton('Son el mismo: unir',async()=>{if(await intentar(()=>unir(a,b),'Unidos.'))verRepetidos()},'fuerte')))):[vacio('No hay clientes que parezcan repetidos.')]));
}
$('#repetidos').addEventListener('click',verRepetidos);
function unirCliente(c){
  const l=losClientes().filter(x=>x.clave!==c.clave&&diez(x.telefono).length>6);if(!l.length){tostar('No hay otro cliente para unir.');return}
  formulario('Unir con '+c.nombre,[['otro','Cuál es el mismo cliente','lista',{de:Object.fromEntries(l.slice(0,300).map(x=>[x.clave,`${x.nombre} · ${x.telefono}`]))}]],async d=>{await unir(c,l.find(x=>x.clave===d.otro));X.close();tostar('Unidos. Para separarlos, abra Controles y listas, «Clientes unidos».')},{boton:'Unir',nota:`Queda ${c.nombre}, ${c.telefono}. No se borra nada.`});
}
