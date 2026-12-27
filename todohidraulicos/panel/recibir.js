// Más formas de recibir un equipo y más datos en cada orden: recepción rápida, borradores, turnos, etiquetas, guías, medidas, subtrabajos y calculadoras del torno

// ---------- Más datos de la orden ----------
const SUCIO={'':'Sin anotar',limpio:'Limpio',algo:'Algo sucio',mucho:'Muy sucio: cobrar lavado'},DANO={'':'Sin anotar',leve:'Leve',medio:'Medio',grave:'Grave'},COLOR={'':'Sin color',rojo:'Rojo',naranja:'Naranja',verde:'Verde',azul:'Azul',morado:'Morado'};
const CONOCIO={'':'Sin anotar',google:'Google o la página',facebook:'Facebook',instagram:'Instagram',recomendado:'Lo recomendaron',aviso:'Vio el aviso o pasó por el taller',cliente:'Ya era cliente',otro:'Otro'};
const MAS=[['conocio','Cómo nos conoció','lista',{de:CONOCIO}],['trajo','Quién trajo el equipo','texto',{lista:'lnombres'}],['trajoplaca','Placa del vehículo que lo trajo','texto',{max:12}],['trajoempresa','Empresa que lo trajo','texto'],['ref','Número propio del cliente','texto',{max:40,guia:'Orden o código de su empresa'}],['peso','Peso (kg)','numero',{max:99999,paso:.1}],['medidas','Medidas (largo × ancho × alto)','texto',{max:60}],['suciedad','Qué tan sucio llegó','lista',{de:SUCIO}],['dano','Nivel del daño','lista',{de:DANO}],['presupuesto','Presupuesto máximo del cliente','numero'],['cobrodx','Cobro del diagnóstico','numero'],['horas','Horas de trabajo calculadas','numero',{max:9999,paso:.5}],['relacion','Órdenes relacionadas (números, con coma)','texto',{max:80,guia:'12, 15'}],['completa','Otros detalles de la llegada','largo',{max:800}]];
const dice1=(k,v)=>({peso:()=>numero(v)+' kg',suciedad:()=>SUCIO[v],dano:()=>DANO[v],presupuesto:()=>pesos(v),cobrodx:()=>pesos(v),horas:()=>numero(v)+' h',conocio:()=>CONOCIO[v]}[k]?.()??String(v));
const DE_PLATA=['presupuesto','cobrodx'],camposPropios=()=>deTipo('campopropio').slice(0,10).map(f=>['cp_'+f.id.slice(0,8),f.titulo,f.datos.clase==='Número'?'numero':'texto',f.datos.clase==='Número'?{paso:.01}:{max:120}]),verMas=d=>[...MAS,...camposPropios()].filter(([k])=>(rol!=='tecnico'||!DE_PLATA.includes(k))&&d[k]!=null&&d[k]!=='').map(([k,t])=>[t.replace(/ \(.*/,''),dice1(k,d[k])]);
const sinVacios=d=>Object.fromEntries(Object.entries(d).filter(([,v])=>v!=null&&v!==''));
const pedirMas=(d,guarda)=>formulario('Más datos del equipo',[...MAS,...camposPropios()].map(([k,t,tipo,x])=>[k,t,tipo,{...x,valor:d[k]??(tipo==='lista'?'':undefined)}]),n=>guarda(sinVacios({...d,...n})),{nota:'Llene solo lo que necesite.'});
const ponerDatos=(o,d,mas={})=>intentar(async()=>{const n=await cambiarFila('ordenes',o.id,{datos:sinVacios({...o.datos,...d}),...mas});ordenes=ordenes.map(x=>x.id===n.id?n:x);if(ordenAbierta===n.id)fichaOrden(n.id)},'Guardado.');
const relacionadas=o=>{const suyos=t=>String(t?.datos?.relacion||'').match(/\d+/g)?.map(Number)||[],l=suyos(o);return ordenes.filter(x=>x.id!==o.id&&(l.includes(x.numero)||suyos(x).includes(o.numero)))};
const SEMAFORO={leve:'verde',medio:'naranja',grave:'rojo'};
const etiquetaColor=o=>[...enTaller(o)&&SEMAFORO[o.datos?.dano]?[el('i',{className:'senal col-'+SEMAFORO[o.datos.dano],textContent:'Daño '+DANO[o.datos.dano].toLowerCase()})]:[],...o.datos?.color?[el('i',{className:'senal col-'+o.datos.color,textContent:o.datos.etiqueta||COLOR[o.datos.color]})]:[]];
const esCorto=o=>enTaller(o)&&o.datos?.horas>0&&o.datos.horas<=2;

// ---------- Lo nuevo dentro de la orden ----------
const GUIA_TAREA={desarmar:'Desarmar',rectificar:'Rectificar',armar:'Armar',probar:'Probar',lavar:'Lavar',otra:'Otra tarea'};
const parecen=(a,b)=>{a=plano(a);b=plano(b);return a.length>2&&b.length>2&&(a.includes(b)||b.includes(a))};
const tiempoDe=(o,k)=>suyas(o).filter(a=>a.tipo==='tiempo'&&!a.anulado_en&&(!k||a.datos.tarea===k)).reduce((s,a)=>s+horas(a),0);
// Cuánto debe durar según la tabla de tiempos normales, y cuánto lleva
const demorasDe=o=>deTipo('tiemponormal').filter(f=>parecen(f.titulo,o.equipo)).map(f=>{const k=Object.keys(GUIA_TAREA).find(x=>GUIA_TAREA[x]===f.datos.tarea);return {f,lleva:tiempoDe(o,k)}}).filter(x=>x.lleva>x.f.datos.horas);
function pintarMas(o){
  const d=o.datos||{},c=$('#omas'),rel=relacionadas(o),movida=suyas(o).filter(a=>a.tipo==='fecha').length;
  alertaOrden(o);
  c.replaceChildren(el('dl',{},...[['Se recibió en',SEDE[enSede(o)]],['Se recoge en',SEDE[seRecogeEn(o)]],['Fecha prometida',movida&&`Se ha movido ${movida} ${movida===1?'vez':'veces'}`],...verMas(d)].filter(x=>x[1]).map(([t,x])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:x})))),
    el('div',{className:'par ajusta'},...rol==='tecnico'?[]:[boton('Más datos',()=>pedirMas(d,n=>ponerDatos({...o,datos:{}},n))),
      boton('Cambiar sede',()=>formulario('Sede del equipo',[['sede','Dónde está el equipo','lista',{de:SEDE,valor:enSede(o)}],['entrega_sede','Dónde lo recoge el cliente','lista',{de:SEDE,valor:seRecogeEn(o)}]],async x=>{const n=await cambiarFila('ordenes',o.id,x);ordenes=ordenes.map(y=>y.id===n.id?n:y);fichaOrden(o.id)},{nota:'El mensaje de «equipo listo» lleva la dirección de la sede donde lo recoge.'})),
      boton('Etiqueta de color',()=>formulario('Etiqueta de color',[['color','Color','lista',{de:COLOR,valor:d.color||''}],['etiqueta','Qué dice (corto)','texto',{max:20,valor:d.etiqueta}]],x=>ponerDatos(o,x.color?x:{color:null,etiqueta:null}))),
      boton(d.fijada?'Quitar de primera':'Fijar de primera',()=>ponerDatos(o,{fijada:d.fijada?null:true}))]),
    ...rol!=='tecnico'&&d.cobrodx?[fichita('Diagnóstico',pesos(d.cobrodx),{si:'Aceptó el arreglo: el diagnóstico cuenta como abono.',no:'No aceptó: solo paga el diagnóstico.'}[d.cobrofin]||'Si lo paga, regístrelo en «Registrar pago»: queda como abono y se descuenta del arreglo.',...d.cobrofin||!enTaller(o)?[]:[boton('Aceptó el arreglo',()=>ponerDatos(o,{cobrofin:'si'})),boton('No aceptó',()=>confirm(`¿Dejar el valor de la orden en ${pesos(d.cobrodx)}, solo el diagnóstico?`)&&ponerDatos(o,{cobrofin:'no'},{valor:d.cobrodx}))])]:[],
    ...rel.map(x=>fichita(`${ot(x)} · ${x.equipo}`,TALLER[x.estado],'Orden relacionada',boton('Abrir',()=>{T.scrollTop=0;fichaOrden(x.id)}))));
  const l=fichas.filter(f=>f.tipo==='subtrabajo'&&f.datos.orden===o.id&&f.estado!=='anulada'),pasos=suyas(o).filter(a=>a.tipo==='paso'&&!a.anulado_en);
  $('#tguias').textContent=l.length?`Partes del trabajo y guías (${l.filter(f=>f.estado==='activa').length} por hacer)`:'Partes del trabajo y guías';
  $('#oguias').replaceChildren(el('div',{className:'par ajusta'},boton('Agregar una parte del trabajo',()=>formulario('Parte del trabajo',[['titulo','Qué hay que hacer','texto',{req:true,guia:'Cambiar sellos'}],...Object.keys(gente()).length?[['persona_id','Quién lo hace','lista',{de:gente(),vacio:'Sin escoger',valor:''}]]:[]],async x=>{await guardarFicha(null,{tipo:'subtrabajo',titulo:x.titulo,persona_id:x.persona_id||null,datos:{orden:o.id}});fichaActas(orden1())})),boton('Seguir una guía',()=>escogerGuia(o))),
    ...demorasDe(o).map(({f,lleva})=>el('p',{className:'error',textContent:`Se está demorando: ${(f.datos.tarea||'el trabajo').toLowerCase()} lleva ${duracion(lleva)} y lo normal son ${numero(f.datos.horas)} h.`})),
    el('div',{className:'lista'},...l.map(f=>fichita(f.titulo,f.estado==='activa'?'Por hacer':'Hecho',nombreDe(f.persona_id),...f.estado==='activa'?[boton('Ya quedó',async()=>{if(await intentar(()=>guardarFicha(f,{estado:'cerrada',datos:{...f.datos,como:'Hecho',cuando:HOY()}}),'Listo.'))fichaActas(orden1())},'fuerte')]:[])),...l.length||pasos.length?[]:[vacio('Divida el trabajo en partes o siga una guía paso a paso.')]));
}
// Guías paso a paso: cada paso se marca y puede llevar foto, que queda con las demás de la orden
function escogerGuia(o){
  const l=deTipo('guiapasos').sort((a,b)=>parecen(b.titulo,o.equipo)-parecen(a.titulo,o.equipo));
  if(!l.length){detalle('Guías paso a paso',[],escribe('guiapasos')?[boton('Crear la primera guía',()=>{X.close();T.close();abrirLista('guiapasos');pedirFicha('guiapasos')},'fuerte')]:[],vacio('Todavía no hay guías. La oficina las crea en Controles y listas.'));return}
  if(l.length===1)verGuia(o,l[0]);else detalle('¿Cuál guía?',[],[],el('div',{className:'lista'},...l.map(g=>fichita(g.titulo,'',null,boton('Seguir esta',()=>verGuia(o,g))))));
}
const pasosDe=g=>String(g.datos.pasos||'').split('\n').map(x=>x.trim().slice(0,300)).filter(Boolean);
function verGuia(o,g){
  const p=pasosDe(g),hechos=suyas(o).filter(a=>a.tipo==='paso'&&!a.anulado_en&&a.datos.guia===g.id),de=t=>hechos.find(a=>a.datos.paso===t);
  const marca=async t=>{if(await intentar(()=>nuevaActa('paso',o,null,{guia:g.id,paso:t}),'Paso guardado.'))verGuia(o,g)};
  const conFoto=t=>{const i=el('input',{type:'file',accept:'image/*'});i.setAttribute('capture','environment');i.addEventListener('change',async()=>{let f;try{f=await sellarFoto(i.files[0],t)}catch{tostar('No se pudo leer la foto.');return}subirFotos(o.id,[...(faltan.get(o.id)||[]),{foto:f,lado:9}]);marca(t)});i.click()};
  detalle(g.titulo,[['Van',`${p.filter(de).length} de ${p.length} pasos`]],[],el('div',{className:'lista'},...p.map((t,i)=>{const a=de(t);return fichita(`${i+1}. ${t}`,a?'Hecho':'',a&&[nombreDe(a.creado_por),momento(a.creado_en)].filter(Boolean).join(' · '),...a?[]:[boton('Hecho',()=>marca(t),'fuerte'),boton('Hecho con foto',()=>conFoto(t))])})));
}
// Desgaste del cilindro: diferencia entre la medida de fábrica y la que tiene
const desgaste=d=>[['Camisa','camisa',1],['Vástago','vastago',-1]].filter(([,k])=>d[k]!=null).map(([t,k,s])=>`${t}: ${numero(d[k])} mm${d[k+'n']!=null?`, de fábrica ${numero(d[k+'n'])} mm. Desgaste ${Math.max(0,s*(d[k]-d[k+'n'])).toLocaleString('es-CO',{maximumFractionDigits:3})} mm`:''}`);
ANALISIS.demoras=['Trabajos que se están demorando','Compara el tiempo contado en cada orden con la lista «Tiempos normales».',()=>{
  const l=ordenes.filter(enTaller).flatMap(o=>demorasDe(o).map(x=>({o,...x}))).sort((a,b)=>b.lleva/b.f.datos.horas-a.lleva/a.f.datos.horas);
  return {fijo:true,cifras:[[l.length,'Con demora'],[ordenes.filter(esCorto).length,'Trabajos cortos'],[deTipo('tiemponormal').length,'Tiempos anotados']],lista:l.map(x=>fichita(`${ot(x.o)} · ${x.o.equipo}`,duracion(x.lleva),[`${x.f.datos.tarea}: lo normal son ${numero(x.f.datos.horas)} h`,nombreDe(x.o.tecnico_id)],boton('Abrir',()=>fichaOrden(x.o.id)))),tabla:[['Orden','Tarea','Lleva','Normal'],l.map(x=>[ot(x.o),x.f.datos.tarea,duracion(x.lleva),numero(x.f.datos.horas)+' h'])],nada:deTipo('tiemponormal').length?'Ningún trabajo pasa del tiempo normal.':'Primero anote los tiempos en Controles y listas, «Tiempos normales».'};
}];
TEMAS_ANALISIS.Taller.push('demoras');temasAnalisis();

// ---------- Recepción ----------
let masFA={};
const verMasFA=()=>{const l=verMas(masFA);$('#masfa').textContent=l.map(([t,v])=>`${t}: ${v}`).join(' · ')};
$('#masdatos').addEventListener('click',()=>pedirMas(masFA,d=>{masFA=d;verMasFA()}));
FA.addEventListener('reset',()=>{masFA={};verMasFA()});
const RAPIDA='Recepción rápida: falta anotar cómo llegó.',ES_CORTA=['nombre','telefono','equipo','falla','autorizo','sede'];
function ponerRapida(si){
  $('#rapida').setAttribute('aria-pressed',si);
  for(const l of FA.querySelectorAll(':scope>label')){const c=l.querySelector('input,select,textarea');if(!ES_CORTA.includes(c.name))l.hidden=si}
  FA.llegada.required=!si;$('#leerplaca').closest('.ancho').hidden=$('#ponedejo').hidden=$('#masdatos').hidden=si;
}
$('#rapida').addEventListener('click',()=>ponerRapida($('#rapida').getAttribute('aria-pressed')!=='true'));
const fotosFaltan=()=>deTipo('ajuste').some(f=>f.titulo==='fotos'&&f.datos.activa)&&tomadas().length<LADOS.length;
$('#exigirfotos').addEventListener('change',async e=>{const c=e.target,f=deTipo('ajuste').find(x=>x.titulo==='fotos');if(!await intentar(()=>guardarFicha(f,{...!f&&{tipo:'ajuste',titulo:'fotos'},datos:{activa:c.checked}}),c.checked?'Desde ahora no se guarda una recepción sin las 5 fotos.':'Las fotos vuelven a ser opcionales.'))c.checked=!c.checked});
function armarFila(d){
  const corta=$('#rapida').getAttribute('aria-pressed')==='true';
  return {...d,llegada:d.llegada||(corta?RAPIDA:null),datos:masFA};
}
// Repetir: copia la última recepción que hizo esta persona, sin serie ni fotos
$('#repetirultima').addEventListener('click',()=>{
  const o=ordenes.filter(x=>x.creada_por===miId).sort((a,b)=>a.creada_en<b.creada_en?1:-1)[0]||ordenes[0];if(!o){tostar('Todavía no hay recepciones.');return}
  altaOrden();for(const k of ['nombre','telefono','correo','equipo','marca','modelo','falla','llegada','accesorios'])FA[k].value=o[k]||'';masFA=sinVacios({trajo:o.datos?.trajo,trajoplaca:o.datos?.trajoplaca,trajoempresa:o.datos?.trajoempresa});verMasFA();
  $('#viene').textContent=`Copia de ${ot(o)}. Cambie lo que sea distinto.`;
});
// Borradores: cada quien ve solo los suyos. Las fotos no van en el borrador
const misBorradores=()=>deTipo('borrador').filter(f=>f.persona_id===miId);
$('#guardarborrador').addEventListener('click',()=>{
  const campos=Object.fromEntries([...new FormData(FA)].filter(([k,v])=>k!=='autorizo'&&v.trim()));if(!campos.nombre&&!campos.equipo){tostar('Escriba al menos el cliente o el equipo.');return}
  if(tomadas().length+clips.length&&!confirm('Las fotos y los videos no van en el borrador. ¿Guardarlo sin ellos?'))return;
  intentar(async()=>{await guardarFicha(null,{tipo:'borrador',titulo:[campos.nombre,campos.equipo].filter(Boolean).join(' · ').slice(0,120).padEnd(2,'.'),persona_id:miId,datos:{campos,mas:masFA}});FA.reset();limpiarFotos();$('#viene').textContent=''},'Borrador guardado. Lo encuentra en «Borradores».');
});
const usarBorrador=f=>{X.close();altaOrden();for(const [k,v] of Object.entries(f.datos.campos||{}))if(FA[k])FA[k].value=v;masFA=f.datos.mas||{};verMasFA();$('#viene').textContent='Viene de un borrador. Falta la autorización del cliente.';guardarFicha(f,{estado:'cerrada'}).then(pintar,()=>{})};
$('#verborradores').addEventListener('click',()=>{const l=misBorradores();detalle('Mis borradores',[],[],el('div',{className:'lista'},...l.length?l.map(f=>fichita(f.titulo,'',momento(f.creado_en),boton('Terminar la recepción',()=>usarBorrador(f),'fuerte'),boton('Quitar',()=>confirm('¿Quitar este borrador?')&&intentar(async()=>{await guardarFicha(f,{estado:'anulada'});X.close()},'Quitado.')))):[vacio('No tiene borradores.')]))});

// ---------- Turno de llegada: se atiende en orden ----------
const turnosHoy=()=>fichas.filter(f=>f.tipo==='turnollegada'&&f.fecha===HOY()&&enSede(f.datos)===miSede()).sort((a,b)=>a.datos.numero-b.datos.numero);
function verTurnos(){
  const l=turnosHoy(),e=l.filter(f=>f.estado==='activa'),cerrar=(f,estado,luego)=>intentar(async()=>{await guardarFicha(f,{estado});luego()},'');
  detalle('Turnos de hoy en '+SEDE[miSede()],[['Esperando',String(e.length)],['Atendidos',String(l.filter(f=>f.estado==='cerrada').length)]],[boton('Dar un turno',()=>formulario('Turno de llegada',[['titulo','Cliente','texto',{req:true,lista:'lnombres'}],['telefono','Teléfono','tel'],['trae','Qué trae','texto',{lista:'equipos',max:60}]],async d=>{const n=Math.max(0,...turnosHoy().map(f=>f.datos.numero))+1;await guardarFicha(null,{tipo:'turnollegada',titulo:d.titulo,fecha:HOY(),datos:{numero:n,sede:miSede(),telefono:d.telefono,trae:d.trae}});verTurnos();tostar(`Turno ${n} para ${d.titulo}.`)}),'fuerte')],
    el('div',{className:'lista'},...e.length?e.map((f,i)=>fichita(`Turno ${f.datos.numero} · ${f.titulo}`,i?'':'Sigue',[f.datos.trae,'Llegó: '+momento(f.creado_en)],boton('Atender',()=>cerrar(f,'cerrada',()=>{X.close();altaOrden();FA.nombre.value=f.titulo;FA.telefono.value=f.datos.telefono||'';FA.equipo.value=f.datos.trae||'';FA.nombre.dispatchEvent(new Event('change'))}),i?'':'fuerte'),boton('Se fue',()=>cerrar(f,'anulada',verTurnos)))):[vacio('No hay nadie esperando.')]));
}
$('#turnosllegada').addEventListener('click',verTurnos);

// ---------- Ayudas para escribir menos ----------
const FALLAS=['Fuga de aceite','No levanta','Pierde fuerza','Baja sola la carga','Movimiento lento','Se calienta','Ruido extraño','Vibra','No enciende','Vástago rayado o torcido','Manguera rota','Mantenimiento general'];
const DEJA=['Mangueras','Pernos','Tapas','Acoples','Pasadores','Llaves','Manual','Estuche'];
const MARCAS=['Caterpillar','Komatsu','John Deere','Case','Volvo','JCB','Hitachi','Hyundai','Doosan','Bobcat','New Holland','Kobelco','Liebherr','Sany','XCMG','Toyota','Hyster','Yale','Parker','Bosch Rexroth','Rexroth','Eaton','Vickers','Danfoss','Kawasaki','Sauer','Denison','Enerpac','Cummins','Perkins','Detroit','Festo','SMC','Norgren','Kenworth','International','Mack'];
const sumarTexto=(c,t)=>{const v=c.value.trim();if(plano(v).includes(plano(t)))return;c.value=(v?v.replace(/[.,]\s*$/,'')+', '+t.toLowerCase():t).slice(0,c.maxLength)};
$('#fallacomun').replaceChildren(el('option',{value:'',textContent:'Elegir una falla común…'}),...FALLAS.map(t=>el('option',{textContent:t})));
$('#fallacomun').addEventListener('change',e=>{if(e.target.value)sumarTexto(FA.falla,e.target.value);e.target.value=''});
$('#ponedejo').append(...DEJA.map(t=>boton(t,()=>sumarTexto(FA.accesorios,t))));
function pintarAyudas(){
  const m=new Map(MARCAS.map(t=>[plano(t),t]));for(const o of ordenes)if(o.marca)m.set(plano(o.marca),o.marca);
  $('#lmarcas').replaceChildren(...[...m.values()].sort((a,b)=>a.localeCompare(b,'es')).map(value=>el('option',{value})));
  const b=misBorradores().length,t=turnosHoy().filter(f=>f.estado==='activa').length;$('#verborradores').textContent=b?`Borradores (${b})`:'Borradores';$('#turnosllegada').textContent=t?`Turnos (${t})`:'Turnos';
  $('#exigirfotos').checked=deTipo('ajuste').some(f=>f.titulo==='fotos'&&f.datos.activa);$('#exigirfotos').closest('label').hidden=!jefe();
  if(!document.activeElement?.closest?.('#recibir'))ponerSedes1();
}
let sedesPuestas='';function ponerSedes1(){const k=miId+sedeCuenta;if(sedesPuestas!==k){sedesPuestas=k;ponerSedes()}}
MODULOS.push([pintarAyudas,[]]);

// La fecha queda impresa en la foto
async function sellarFoto(archivo,texto='TODOHIDRAULICOS'){
  const c=await dibujar(archivo,1600),movida=nitidez(c)<BORROSA,g=c.getContext('2d'),t=`${texto.slice(0,40)} · ${momento(new Date())}`,h=Math.max(16,Math.round(c.width/42));
  g.font=`600 ${h}px system-ui,sans-serif`;const w=Math.min(c.width,g.measureText(t).width+h);g.fillStyle='rgba(0,0,0,.6)';g.fillRect(c.width-w,c.height-h*1.8,w,h*1.8);g.fillStyle='#fff';g.fillText(t,c.width-w+h/2,c.height-h*.6,w-h);
  const j=await reducir(await new Promise(s=>c.toBlob(s,'image/jpeg',.92)));if(movida)borrosas.add(j);return j;
}

// ---------- Placas: partes y palabras en inglés ----------
function partesPlaca(texto){
  const t=' '+texto.toUpperCase().replace(/[ \t]+/g,' ')+' ',busca=r=>t.match(r)?.[1]?.replace(/[-/.]+$/,'')||'';
  const v='[ :.#]*\\n?[ :]*([A-Z0-9][A-Z0-9\\-/.]{1,24})';
  return {marca:MARCAS.find(m=>t.includes(m.toUpperCase()))||(/\bCAT\b/.test(t)?'Caterpillar':''),modelo:busca(new RegExp('\\b(?:MODELO?|MOD|TYPE|TIPO)\\b(?: NO?\\b| NUMBER)?'+v)),serie:busca(new RegExp('\\b(?:SERIAL|SERIE|S/N|SER|SN|PIN|VIN)\\b(?: NO?\\b| NUMBER| NUM)?'+v))};
}
const GLOSARIO={'serial number':'número de serie','model':'modelo','part number':'número de parte','manufactured by':'fabricado por','made in':'hecho en','year':'año','rated pressure':'presión de trabajo','max pressure':'presión máxima','pressure':'presión','displacement':'cilindrada','flow':'caudal','speed':'velocidad','bore':'diámetro de la camisa','rod':'vástago','stroke':'carrera','weight':'peso','capacity':'capacidad','lifting capacity':'capacidad de levante','load':'carga','power':'potencia','voltage':'voltaje','current':'corriente','frequency':'frecuencia','torque':'par de apriete','oil':'aceite','hydraulic oil':'aceite hidráulico','fluid':'fluido','filter':'filtro','pump':'bomba','valve':'válvula','relief valve':'válvula de alivio','cylinder':'cilindro','engine':'motor','gear':'engranaje','bearing':'rodamiento','seal':'sello','inlet':'entrada','outlet':'salida','drain':'drenaje','tank':'tanque','rotation':'giro','clockwise':'hacia la derecha','counterclockwise':'hacia la izquierda','warning':'advertencia','danger':'peligro','caution':'cuidado','do not':'no debe','grease':'grasa','hours':'horas','operating weight':'peso en operación','gross weight':'peso bruto','test pressure':'presión de prueba','date':'fecha','size':'tamaño','temperature':'temperatura'};
$('#traducirplaca').addEventListener('click',()=>{
  const i=el('textarea',{rows:3,maxLength:400,placeholder:'RATED PRESSURE 3000 PSI'}),s=el('dl'),p=el('p',{className:'nota'}),pinta=()=>{const t=' '+plano(i.value).replace(/[^a-z0-9]+/g,' ')+' ',l=Object.entries(GLOSARIO).filter(([k])=>t.includes(` ${k} `)).sort((a,b)=>b[0].length-a[0].length).filter(([k],n,z)=>!z.slice(0,n).some(([y])=>` ${y} `.includes(` ${k} `)));s.replaceChildren(...l.map(([k,v])=>el('div',{},el('dt',{textContent:mayus(k)}),el('dd',{textContent:mayus(v)}))));p.textContent=l.length||!i.value.trim()?'':'No conozco esas palabras. Revise cómo están escritas.'};
  p.setAttribute('role','status');i.addEventListener('input',pinta);detalle('Traducir una placa en inglés',[],[],el('label',{},'Escriba lo que dice la placa',i),s,p);
});

// ---------- Calculadoras del torno ----------
const DENSIDAD={'Acero':7.85,'Acero inoxidable':7.93,'Hierro fundido':7.2,'Bronce':8.8,'Aluminio':2.7,'Nylon':1.15};
// Medidas ISO 286 en micras: hasta qué diámetro, grados 6, 7 y 8, y dónde empieza cada eje
const RANGOS=[3,6,10,18,30,50,80,120,180,250],GRADO={6:[6,8,9,11,13,16,19,22,25,29],7:[10,12,15,18,21,25,30,35,40,46],8:[14,18,22,27,33,39,46,54,63,72]};
const EJE={h:[0,0,0,0,0,0,0,0,0,0],g:[-2,-4,-5,-6,-7,-9,-10,-12,-14,-15],f:[-6,-10,-13,-16,-20,-25,-30,-36,-43,-50],k:[0,1,1,1,2,2,2,3,3,4],n:[4,8,10,12,15,17,20,23,27,31],p:[6,12,15,18,22,26,32,37,43,50]};
const AJUSTE={'Deslizante (H7/g6)':['g',6],'Giratorio (H7/f7)':['f',7],'Sin juego (H7/h6)':['h',6],'A golpe suave (H7/k6)':['k',6],'A golpe fuerte (H7/n6)':['n',6],'A prensa (H7/p6)':['p',6]};
const VELOCIDAD={'Acero 1045 con buril rápido':25,'Acero 1045 con pastilla':140,'Inoxidable con buril rápido':15,'Inoxidable con pastilla':90,'Hierro fundido con pastilla':90,'Bronce con pastilla':180,'Aluminio con pastilla':300};
function ajusteDe(d,cual){
  const i=RANGOS.findIndex(r=>d<=r);if(!(d>0)||i<0)return null;
  const [l,g]=AJUSTE[cual],it=GRADO[g][i],b=EJE[l][i],[lo,hi]='hgf'.includes(l)?[b-it,b]:[b,b+it],H=GRADO[7][i],mm=u=>(d+u/1000).toFixed(3).replace('.',',')+' mm';
  return {agujero:[mm(0),mm(H)],eje:[mm(lo),mm(hi)],juego:[-hi,H-lo]};
}
function cortarBarras(largo,sierra,piezas){
  const b=[];for(const p of [...piezas].sort((a,c)=>c-a)){if(p>largo)return null;const x=b.find(y=>y.libre>=p);if(x){x.l.push(p);x.libre-=p+sierra}else b.push({l:[p],libre:largo-p-sierra})}
  return b.map(x=>({l:x.l,sobra:Math.max(0,largo-total(x.l,y=>y)-sierra*x.l.length)}));
}
const dec=(x,n=2)=>x.toLocaleString('es-CO',{maximumFractionDigits:n});
const CALCULA={
  'Tolerancias de ajuste':[['d:Diámetro (mm)','s:Tipo de ajuste:AJUSTE'],v=>{const r=ajusteDe(v.d,v.s);return r?[['Agujero (H7)',r.agujero.join(' a ')],['Eje',r.eje.join(' a ')],...r.juego[0]>=0?[['Juego',`${r.juego[0]} a ${r.juego[1]} micras`]]:r.juego[1]<=0?[['Apriete',`${-r.juego[1]} a ${-r.juego[0]} micras`]]:[['Puede quedar',`con ${r.juego[1]} micras de juego o ${-r.juego[0]} de apriete`]]]:[['','Escriba un diámetro entre 1 y 250 mm.']]},'Medidas de la norma ISO 286.'],
  'Peso de barras y láminas':[['s:Material:DENSIDAD','f:Forma:FORMA','a:Diámetro, lado o ancho (mm)','b:Espesor o pared (mm), si es lámina o tubo','l:Largo (mm)','c:Cantidad'],v=>{const A={'Barra redonda':Math.PI*v.a**2/4,'Barra cuadrada':v.a**2,'Barra hexagonal':Math.sqrt(3)/2*v.a**2,'Lámina o platina':v.a*v.b,'Tubo redondo':v.b*2<=v.a?Math.PI*v.b*(v.a-v.b):NaN}[v.f],k=A*v.l/1e6*DENSIDAD[v.s];return k>0?[['Cada pieza',dec(k)+' kg'],['Todo',dec(k*(v.c||1))+' kg']]:[['','Revise las medidas.']]}],
  'Velocidad de corte':[['s:Material y herramienta:VELOCIDAD','d:Diámetro (mm)','a:Avance (mm por vuelta), si lo sabe','l:Largo por tornear (mm)'],v=>{if(!(v.d>0))return [['','Escriba el diámetro.']];const n=1000*VELOCIDAD[v.s]/(Math.PI*v.d);return [['Velocidad de corte',VELOCIDAD[v.s]+' m/min'],['Vueltas del torno',Math.round(n)+' rpm'],...v.a>0&&v.l>0?[['Tiempo de una pasada',dec(v.l/(v.a*n),1)+' min']]:[]]},'Son valores para empezar. Manda la tabla del fabricante de la herramienta y el límite de su torno.'],
  'Costo de una pieza':[['m:Material (pesos)','h:Horas de máquina','p:Valor de la hora (pesos)','o:Otros costos (pesos)','g:Ganancia (%)'],v=>{const c=v.m+v.h*v.p+v.o;return [['Costo',pesos(Math.round(c))],['Ganancia',pesos(Math.round(c*v.g/100))],['Precio de venta',pesos(Math.round(c*(1+v.g/100)))]]},'La ganancia se suma sobre el costo.'],
  'Plan de corte':[['l:Largo de cada barra (mm)','k:Lo que se come la sierra (mm)','T:Piezas (largo x cantidad, una por renglón)'],v=>{const p=[];for(const r of String(v.T).split('\n')){const m=r.replace(',','.').match(/([\d.]+)\s*(?:[xX*]\s*(\d+))?/);if(m)for(let i=0;i<Math.min(500,+(m[2]||1));i++)p.push(+m[1])}if(!p.length||!(v.l>0))return [['','Escriba el largo de la barra y las piezas. Ejemplo: 850 x 4']];if(p.length>500)return [['','Son demasiadas piezas. Haga el plan por partes.']];const b=cortarBarras(v.l,v.k,p);return b?[['Barras que necesita',String(b.length)],...b.map((x,i)=>[`Barra ${i+1}`,`${x.l.map(y=>dec(y)).join(' + ')} · sobran ${dec(x.sobra)} mm`])]:[['','Hay una pieza más larga que la barra.']]}]
};
const LISTA_CALC={AJUSTE,DENSIDAD,VELOCIDAD,FORMA:{'Barra redonda':1,'Barra cuadrada':1,'Barra hexagonal':1,'Lámina o platina':1,'Tubo redondo':1}};
function calculadoras(cual=Object.keys(CALCULA)[0]){
  const [campos,hacer,nota]=CALCULA[cual],s=el('select',{},...gruposCalc(cual)),sale=el('dl');sale.setAttribute('aria-live','polite');
  const l=campos.map(c=>{const [k,t,o]=c.split(':'),e=o?el('select',{},...Object.keys(LISTA_CALC[o]).map(x=>el('option',{textContent:x}))):k==='T'?el('textarea',{rows:4,maxLength:2000}):el('input',{type:'number',inputMode:'decimal',min:'0',step:'any'});return {k,o,e,n:el('label',{},t,e)}});
  const calcula=()=>sale.replaceChildren(...hacer(Object.fromEntries(l.map(x=>[x.k,x.o||x.k==='T'?x.e.value:+x.e.value||0]))).map(([t,v])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:v}))));
  for(const x of l)x.e.addEventListener('input',calcula);s.addEventListener('change',()=>calculadoras(s.value));
  detalle('Calculadoras del taller',[],[],el('div',{className:'lista'},el('label',{},'Qué va a calcular',s),...l.map(x=>x.n)),sale,...nota?[el('p',{className:'nota',textContent:nota})]:[]);calcula();
}
$('#calctaller').addEventListener('click',()=>calculadoras());
