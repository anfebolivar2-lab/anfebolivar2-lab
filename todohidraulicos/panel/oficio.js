// Herramientas del taller: torques, sellos, roscas, cronómetro, biblioteca, diagnóstico y botones dentro de la orden
// ---------- Torque de tornillos. T = K · D · F, con la carga al 75 % de la prueba ----------
const TORNILLO_M={'M6 x 1':[6,20.1],'M8 x 1.25':[8,36.6],'M10 x 1.5':[10,58],'M12 x 1.75':[12,84.3],'M14 x 2':[14,115],'M16 x 2':[16,157],'M18 x 2.5':[18,192],'M20 x 2.5':[20,245],'M22 x 2.5':[22,303],'M24 x 3':[24,353],'M27 x 3':[27,459],'M30 x 3.5':[30,561]};
const TORNILLO_P={'1/4-20':[.25,.0318],'5/16-18':[.3125,.0524],'3/8-16':[.375,.0775],'7/16-14':[.4375,.1063],'1/2-13':[.5,.1419],'9/16-12':[.5625,.182],'5/8-11':[.625,.226],'3/4-10':[.75,.334],'7/8-9':[.875,.462],'1-8':[1,.606]};
const torqueDe=(medida,grado,seco)=>{
  const k=seco?.2:.15,m=TORNILLO_M[medida],p=TORNILLO_P[medida];
  if(m){const S={'8.8':m[0]>16?600:580,'10.9':830,'12.9':970}[grado];return S?k*m[0]*.75*S*m[1]/1000:null}
  if(p){const S={'SAE 5':85e3,'SAE 8':120e3}[grado];return S?k*p[0]*.75*S*p[1]/12*1.35582:null}
  return null;
};
LISTA_CALC.TORNILLO={...TORNILLO_M,...TORNILLO_P};LISTA_CALC.GRADO={'8.8':1,'10.9':1,'12.9':1,'SAE 5':1,'SAE 8':1};LISTA_CALC.ENGRASE={'Seco':1,'Aceitado':1};
CALCULA['Torque de tornillos']=[['m:Tornillo:TORNILLO','g:Grado (sale en la cabeza):GRADO','e:Cómo está la rosca:ENGRASE'],v=>{const t=torqueDe(v.m,v.g,v.e==='Seco');return t==null?[['','Los tornillos en milímetros son 8.8, 10.9 o 12.9. Los de pulgada son SAE 5 o SAE 8.']]:[['Torque',`${numero(Math.round(t))} N·m`],['En libras pie',`${numero(Math.round(t*.73756))} lb·pie`],['En kilos metro',`${dec(t/9.80665)} kg·m`]]},'Valor de referencia para acero, rosca gruesa y carga al 75 % de la prueba. Si el manual de la máquina dice otro torque, use el del manual.'];
// ---------- Roscas ----------
const ROSCAS=[['NPT 1/8',10.3,27,'Cónica, 60°'],['NPT 1/4',13.7,18,'Cónica, 60°'],['NPT 3/8',17.1,18,'Cónica, 60°'],['NPT 1/2',21.3,14,'Cónica, 60°'],['NPT 3/4',26.7,14,'Cónica, 60°'],['NPT 1',33.4,11.5,'Cónica, 60°'],['NPT 1 1/4',42.2,11.5,'Cónica, 60°'],['NPT 1 1/2',48.3,11.5,'Cónica, 60°'],['NPT 2',60.3,11.5,'Cónica, 60°'],
  ['JIC -4 (7/16-20)',11.1,20,'Recta, cono de 37°'],['JIC -5 (1/2-20)',12.7,20,'Recta, cono de 37°'],['JIC -6 (9/16-18)',14.3,18,'Recta, cono de 37°'],['JIC -8 (3/4-16)',19.05,16,'Recta, cono de 37°'],['JIC -10 (7/8-14)',22.2,14,'Recta, cono de 37°'],['JIC -12 (1 1/16-12)',27,12,'Recta, cono de 37°'],['JIC -16 (1 5/16-12)',33.3,12,'Recta, cono de 37°'],['JIC -20 (1 5/8-12)',41.3,12,'Recta, cono de 37°'],['JIC -24 (1 7/8-12)',47.6,12,'Recta, cono de 37°'],
  ['BSP 1/8',9.73,28,'55°'],['BSP 1/4',13.16,19,'55°'],['BSP 3/8',16.66,19,'55°'],['BSP 1/2',20.96,14,'55°'],['BSP 5/8',22.91,14,'55°'],['BSP 3/4',26.44,14,'55°'],['BSP 1',33.25,11,'55°'],['BSP 1 1/4',41.91,11,'55°'],['BSP 1 1/2',47.8,11,'55°'],['BSP 2',59.61,11,'55°'],
  ...[[12,1.5],[14,1.5],[16,1.5],[18,1.5],[20,1.5],[22,1.5],[24,1.5],[26,1.5],[27,2],[30,2],[33,2],[36,2],[42,2],[45,2],[48,2],[52,2]].map(([d,p])=>[`Métrica M${d} x ${p}`,d,25.4/p,'60°, paso en milímetros'])];
const hallarRosca=(d,h)=>ROSCAS.map(r=>[r,Math.abs(r[1]-d)+(h?Math.abs(r[2]-h)*.6:0),Math.abs(r[1]-d)]).filter(x=>x[2]<=.9).sort((a,b)=>a[1]-b[1]).slice(0,5).map(x=>x[0]);
const verRoscas=()=>cuadro('Encontrar una rosca',[['d','Diámetro por fuera de la rosca macho (mm)'],['h','Hilos por pulgada (si los contó)']],v=>{const l=v.d?hallarRosca(v.d,v.h):ROSCAS;return l.length?v.d?l.map(r=>[r[0],`${numero(r[1])} mm`,[`${numero(Math.round(r[2]*100)/100)} hilos por pulgada · ${r[3]}`]]):[tablita(['Rosca','Diámetro','Hilos por pulgada','Forma'],l.map(r=>[r[0],numero(r[1])+' mm',numero(Math.round(r[2]*100)/100),r[3]]))]:'No hay una rosca con esa medida. Mida otra vez con el calibrador.'},'NPT y BSP se parecen: cuente los hilos y revise el ángulo antes de apretar. No mezcle las dos.');
// ---------- Sellos por medida ----------
const verSellos=()=>cuadro('Buscar un sello',[['a','Diámetro de adentro (mm)'],['b','Diámetro de afuera (mm)'],['c','Altura (mm)'],['t','Diferencia que acepta (mm)',{valor:.5}]],v=>{
  if(!v.a&&!v.b)return 'Escriba al menos un diámetro.';const l=deTipo('medidasello').filter(f=>[['a','dentro'],['b','fuera'],['c','alto']].every(([k,c])=>!v[k]||Math.abs(f.datos[c]-v[k])<=v.t+1e-9));
  return l.length?l.slice(0,30).map(f=>{const p=f.datos.producto&&elegido(f.datos.producto);return [f.titulo,`${numero(f.datos.dentro)} x ${numero(f.datos.fuera)} x ${numero(f.datos.alto)}`,[f.datos.material,p?'Hay '+cuanto(p.existencia,p):f.datos.producto,f.datos.donde]]}):'No hay un sello anotado con esas medidas.';
},'Busca en la lista «Medidas de sellos».',[['Agregar una medida',v=>{X.close();pedirFicha('medidasello',null,{datos:{dentro:v.a||undefined,fuera:v.b||undefined,alto:v.c||undefined}})}]]);
// ---------- Cronómetro de la prueba de presión ----------
let cronometro=0;
const pruebaPresion=o=>formulario('Prueba de presión con tiempo',[['punto','Dónde se mide','texto',{req:true,max:80,valor:'Cilindro'}],['unidad','Unidad','lista',{de:{psi:'psi',bar:'bar'},valor:'psi'}],['esperada','Presión de la prueba','numero',{req:true,min:1,max:99999,paso:.1}],['minutos','Minutos que debe aguantar','numero',{req:true,min:1,max:120,valor:5}]],d=>{
  const fin=Date.now()+d.minutos*6e4,r=el('p',{className:'ay-reloj',textContent:reloj2(d.minutos*60)});r.setAttribute('role','timer');clearInterval(cronometro);
  setTimeout(()=>{detalle(`Prueba de ${ot(o)}`,[['Presión',`${numero(d.esperada)} ${d.unidad}`],['Punto',d.punto]],[boton('Terminar y anotar',()=>{clearInterval(cronometro);const min=Math.max(1,Math.min(d.minutos,Math.round((d.minutos*6e4-(fin-Date.now()))/6e4)));formulario('Resultado de la prueba',[['medida','Presión al terminar','numero',{req:true,min:0,max:99999,paso:.1}],['nota','Nota','texto',{max:120}]],async e=>{await nuevaActa('presion',o,null,{punto:d.punto,medida:e.medida,esperada:d.esperada,unidad:d.unidad,nota:[`Aguantó ${min} min. Empezó en ${numero(d.esperada)} ${d.unidad} y bajó ${numero(Math.max(0,Math.round((d.esperada-e.medida)*10)/10))}.`,e.nota].filter(Boolean).join(' ').slice(0,200)});if(X.open)X.close()})},'fuerte')],r,el('p',{className:'nota',textContent:'No se pare frente a las mangueras ni toque las conexiones mientras hay presión.'}));
    X.addEventListener('close',()=>clearInterval(cronometro),{once:true});
    cronometro=setInterval(()=>{const s=Math.max(0,(fin-Date.now())/1000);r.textContent=s?reloj2(s):'¡Tiempo cumplido!';if(!s){clearInterval(cronometro);navigator.vibrate?.([300,150,300]);leerVoz('Terminó el tiempo de la prueba')}},500)},0);
},{boton:'Empezar a contar'});
// ---------- Biblioteca de reparaciones ----------
function verBiblioteca(){
  const caja=el('div',{className:'lista'}),q=el('input',{type:'search',maxLength:100,autocomplete:'off',placeholder:'cilindro bota aceite'}),pinta=()=>{
    const w=claves(q.value),a=deTipo('casotaller').map(f=>[f.titulo,'Caso guardado',[f.datos.causa&&'Era: '+f.datos.causa,'Se arregló así: '+f.datos.solucion,f.datos.repuestos&&'Llevó: '+f.datos.repuestos],ordenes.find(o=>o.id===f.datos.orden)]),b=ordenes.filter(o=>o.solucion&&o.estado!=='anulado').map(o=>[[o.equipo,o.marca,o.modelo].filter(Boolean).join(' '),ot(o),['Falla: '+o.falla,o.diagnostico&&'Era: '+o.diagnostico,'Se arregló así: '+o.solucion],o]);
    const l=[...a,...b].map(x=>[x,w.length?w.filter(p=>claves([x[0],...x[2]].join(' ')).includes(p)).length:1]).filter(x=>x[1]).sort((x,y)=>y[1]-x[1]).slice(0,25).map(x=>x[0]);
    caja.replaceChildren(...l.length?l.map(([t,m,d,o])=>fichita(t,m,d,...o?[boton('Ver orden y fotos',()=>{X.close();fichaOrden(o.id)})]:[])):[vacio('No hay reparaciones parecidas todavía. Se llena sola cuando las órdenes tienen diagnóstico y solución.')])};
  q.addEventListener('input',pinta);pinta();detalle('Reparaciones parecidas',[],libroCrea('casotaller')?[boton('Guardar un caso',()=>{X.close();pedirFicha('casotaller')})]:[],el('label',{},'Equipo o falla',q),caja);
}
// ---------- Buscar la falla paso a paso: sí o no ----------
const ARBOL={
  inicio:['¿Qué hace la máquina?',{'Pierde fuerza o está lenta':'fuerza','Bota aceite':'fuga','Se calienta':'calor','Hace ruido':'ruido','El cilindro se baja solo':'baja','No se mueve nada':'nada'}],
  nada:['¿El nivel de aceite está bien?',{'Sí':'nada2','No':'!Complete el aceite recomendado y busque por dónde se perdió antes de trabajar.'}],
  nada2:['¿La bomba gira cuando el motor prende?',{'Sí':'nada3','No':'!Revise el acople, las estrías, la correa o el embrague de la bomba.'}],
  nada3:['Mida la presión de la bomba. ¿Sube al mover el mando?',{'Sí':'!Hay presión pero no llega al cilindro. Revise el mando, el carrete y las válvulas eléctricas.','No':'!Revise la válvula de alivio (abierta o sucia), la entrada de aire en la succión y el desgaste de la bomba.'}],
  fuerza:['¿Le pasa en todos los movimientos?',{'Sí, en todos':'fuerza2','Solo en uno':'fuerza3'}],
  fuerza2:['¿El filtro y el aceite están al día?',{'Sí':'fuerza4','No':'!Cambie filtro y aceite, y vuelva a probar. Un filtro tapado quita fuerza.'}],
  fuerza4:['Mida la presión con carga. ¿Llega a la del manual?',{'Sí':'!La presión está bien. Mida el caudal: la bomba puede tener desgaste, sobre todo si falla más en caliente.','No':'!Revise y calibre la válvula de alivio. Si no sube, la bomba tiene desgaste interno.'}],
  fuerza3:['Pase la manguera de ese cilindro a otro mando. ¿Mejora?',{'Sí':'!La falla está en la sección del mando: carrete gastado o válvula de alivio de ese puerto.','No':'!La falla está en el cilindro: sellos del pistón dañados. Desarme y mida la camisa.'}],
  baja:['Baje la carga al piso y apague. Con la carga apoyada, tape las líneas del cilindro. ¿Con las líneas tapadas se sigue bajando?',{'Sí':'!Pasa aceite por los sellos del pistón. Repare el cilindro.','No':'!Pasa aceite por el mando o por la válvula de retención. Revise esa sección.'}],
  fuga:['¿Por dónde bota?',{'Por el vástago':'!Sello de vástago dañado. Revise rayas, golpes o cromo levantado: si el vástago está malo, el sello nuevo dura poco.','Por una conexión':'!Limpie, revise el tipo de rosca y el O-ring. No apriete con presión. Si sigue, cambie el acople.','Por una manguera':'!Cambie la manguera completa. No busque la fuga con la mano: el aceite a presión entra en la piel.','Por la bomba o el motor':'!Cambie el retenedor del eje y revise la línea de drenaje: si está tapada, lo vuelve a botar.'}],
  calor:['¿El enfriador está limpio y el ventilador gira?',{'Sí':'calor2','No':'!Limpie el enfriador y repare el ventilador. Vuelva a medir la temperatura.'}],
  calor2:['¿Se oye pasar aceite por la válvula de alivio sin mover nada?',{'Sí':'!La válvula de alivio está descargando siempre: mal calibrada o un mando no vuelve al centro.','No':'!Revise que el aceite sea del grado correcto. Si lo es, hay desgaste interno: mida el caudal de la bomba.'}],
  ruido:['¿El aceite tiene espuma o se ve lechoso?',{'Con espuma':'!Entra aire: revise nivel, abrazaderas y manguera de succión.','Lechoso':'!Tiene agua: cambie aceite y filtro, y busque por dónde entra.','Se ve bien':'ruido2'}],
  ruido2:['¿El ruido aumenta cuando el aceite está frío?',{'Sí':'!Cavitación: filtro de succión tapado, manguera aplastada o aceite muy grueso.','No':'!Desgaste mecánico: revise rodamientos, acople y bomba. Pare la máquina antes de que se dañe más.'}]
};
function verArbol(o,k='inicio',pasos=[]){
  const [p,r]=ARBOL[k],titulo='Buscar la falla paso a paso',atras=pasos.length?[boton('Paso anterior',()=>verArbol(o,pasos.at(-1)[2],pasos.slice(0,-1)))]:[];
  detalle(titulo,pasos.map(x=>[x[0],x[1]]),atras,el('h3',{textContent:p}),el('div',{className:'ay-lista'},...Object.entries(r).map(([t,s])=>boton(t,()=>{const n=[...pasos,[p,t,k]];if(s[0]!=='!'){verArbol(o,s,n);return}
    const f=s.slice(1);detalle(titulo,n.map(x=>[x[0],x[1]]),[boton('Empezar otra vez',()=>verArbol(o)),...o?[boton('Pasar al diagnóstico',()=>{X.close();$('#odiagnostico').value=[$('#odiagnostico').value.trim(),f].filter(Boolean).join('\n').slice(0,1000);$('#odiagnostico').closest('details').open=true;T.querySelector('.error').textContent='Revise el diagnóstico y toque «Guardar».'},'fuerte')]:[]],el('h3',{textContent:'Lo más probable'}),el('p',{textContent:f}),el('p',{className:'nota',textContent:'Es una guía para empezar. Confirme siempre midiendo.'}))}))));
}
// ---------- Grabar el ruido de la máquina: queda con los videos de la orden ----------
async function grabarSonido(o){
  const tipo=window.MediaRecorder&&['audio/mp4','audio/webm;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!tipo||!navigator.mediaDevices){tostar('Este celular no puede grabar aquí.');return}
  let c;try{c=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}catch{tostar('No hay permiso para usar el micrófono.');return}
  const partes=[],m=new MediaRecorder(c,{mimeType:tipo}),r=el('p',{className:'ay-reloj',textContent:'0:00'}),i=Date.now();let guarda=false;
  const t=setInterval(()=>{const s=(Date.now()-i)/1000;r.textContent=reloj2(s);if(s>=DURA&&m.state==='recording'){guarda=true;m.stop()}},300);
  m.ondataavailable=e=>e.data.size&&partes.push(e.data);
  m.onstop=()=>{clearInterval(t);c.getTracks().forEach(x=>x.stop());if(X.open)X.close();if(guarda&&partes.length)subirFotos(o.id,[...(faltan.get(o.id)||[]),{video:new Blob(partes,{type:tipo.startsWith('audio/mp4')?'video/mp4':'video/webm'})}])};
  detalle('Grabando el ruido',[['Orden',ot(o)]],[boton('Guardar',()=>{guarda=true;m.stop()},'fuerte')],r,el('p',{className:'nota',textContent:'Acerque el celular sin tocar partes que giran. Máximo 60 segundos. Queda junto a los videos de la orden.'}));
  X.addEventListener('close',()=>{if(m.state!=='inactive')m.stop()},{once:true});m.start(500);
}
// ---------- Foto con la anterior encima: para que el antes y el después queden iguales ----------
async function fotoIgual(o){
  try{
    const l=await api('POST','/storage/v1/object/list/equipos',{prefix:o.id+'/',limit:60,sortBy:{column:'name',order:'asc'}});if(!l.length){tostar('Esta orden no tiene fotos para comparar.');return}
    const c=await Promise.all(l.slice(0,12).map(async f=>dibujar(await api('GET',`/storage/v1/object/authenticated/equipos/${o.id}/${f.name}`),900)));
    detalle('¿Con cuál foto va a comparar?',[],[],el('div',{className:'elegirfoto'},...c.map((x,i)=>{const b=el('button',{type:'button',onclick:()=>{X.close();setTimeout(()=>{x.className='ay-fantasma';camaraEn('Ponga la máquina igual a la foto',{fantasma:x,nota:'La foto anterior se ve transparente encima. Acomódese hasta que coincidan.'},async f=>subirFotos(o.id,[...(faltan.get(o.id)||[]),{foto:await sellarFoto(f),lado:9}]))},50)}},x);b.setAttribute('aria-label','Foto '+(i+1));return b})));
  }catch(e){tostar(mensaje(e))}
}
const fotoOrden=(o,texto)=>elegirArchivo('image/*',async l=>{const f=await sellarFoto(l[0],texto).catch(()=>null);if(f&&borrosas.has(f)&&!confirm('La foto salió borrosa. ¿Guardarla de todas formas?'))return;if(f)subirFotos(o.id,[...(faltan.get(o.id)||[]),{foto:f,lado:9}]);else tostar('No se pudo leer esa foto.')});
// ---------- Bodegaje ----------
function bodegajeDe(o){
  const r=deTipo('bodegaje')[0];if(!r||o.estado!=='listo')return null;
  const c=cambios.filter(x=>x.tabla==='ordenes'&&x.despues?.estado==='listo'&&x.cual?.startsWith(String(o.numero)+' ·')).map(x=>x.en).sort().at(-1)||o.datos?.listo_en;if(!c)return {r,falta:true};
  const dias=diasEntre(enBogota(c),HOY()),cobra=Math.max(0,dias-r.datos.dias);return {r,dias,cobra,valor:cobra*r.datos.valor};
}
function verBodegaje(o){
  const b=bodegajeDe(o);if(!b){tostar(o.estado==='listo'?'Primero cree la regla en «Cobro de bodegaje».':'El bodegaje se cuenta cuando el equipo está listo.');return}
  if(b.falta){formulario('¿Desde cuándo está listo?',[['listo_en','Fecha en que se avisó al cliente','fecha',{req:true,valor:HOY()}]],d=>ponerDatos(o,{listo_en:d.listo_en+'T12:00:00-05:00'}));return}
  detalle('Bodegaje de '+ot(o),[['Días desde que está listo',String(b.dias)],['Días gratis',String(b.r.datos.dias)],['Días por cobrar',String(b.cobra)],['Valor',pesos(b.valor)],['Ya sumado',o.datos?.bodegaje&&pesos(o.datos.bodegaje)]],b.valor>(o.datos?.bodegaje||0)&&jefe()?[boton('Sumar a la orden',()=>confirm(`¿Sumar ${pesos(b.valor-(o.datos?.bodegaje||0))} al valor de la orden?`)&&ponerDatos(o,{bodegaje:b.valor},{valor:(o.valor||0)+b.valor-(o.datos?.bodegaje||0)}).then(()=>X.close()),'fuerte')]:[],el('p',{className:'nota',textContent:'Solo cóbrelo si el cliente conocía esta condición cuando dejó el equipo.'}));
}
// ---------- Sello de «probado» para pegar ----------
async function pdfSello(f){
  const o=ordenes.find(x=>x.id===f.datos.orden),P=lapiz();P.nueva();
  for(let i=0;i<8;i++){const x=30+i%2*275,y=30+Math.floor(i/2)*190;P.caja(x,y,260,175,'#11151b');P.caja(x+4,y+4,252,167,'#ffffff');P.caja(x+4,y+4,252,34,'#ffc400');P.texto('PROBADO',x+130,y+29,{t:20,n:true,a:'c'});P.texto('TODOHIDRAULICOS',x+130,y+55,{t:11,n:true,a:'c'});
    [o&&ot(o)+' · '+o.equipo,f.titulo,f.datos.presion&&`Presión: ${numero(f.datos.presion)} psi${f.datos.minutos?` durante ${numero(f.datos.minutos)} min`:''}`,'Fecha: '+fechaDia(f.fecha),'Probó: '+(nombreDe(f.persona_id)||'')].filter(Boolean).forEach((t,k)=>P.texto(t,x+130,y+80+k*19,{t:10,a:'c',max:235}))}
  return archivoPdf(P,'Sello de probado TODOHIDRAULICOS',`Sello-probado-${o?ot(o):HOY()}`);
}
// ---------- Botones nuevos dentro de la orden ----------
const nuevaDe=(t,o,d={})=>pedirFicha(t,null,{titulo:'',datos:{orden:o.id,...d}});
function masDeOrden(o){
  const l=[],pon=(t,f,si=true)=>si&&l.push(boton(t,()=>f(o)));
  l.push(boton('Agregar a esta orden…',()=>agregarAOrden(o),'fuerte'));pon('Buscar la falla paso a paso',x=>verArbol(x));pon('Reparaciones parecidas',verBiblioteca);pon('Pedir repuesto a almacén',x=>nuevaDe('pidealmacen',x));pon('Prueba de presión con tiempo',pruebaPresion);pon('Grabar el ruido',grabarSonido);pon('Foto igual a la de antes',fotoIgual);
  pon('Pedir segunda opinión',x=>nuevaDe('segundaopinion',x));pon('Dejar relevo',x=>nuevaDe('relevo',x));pon('Pieza por cambiar después',x=>pedirFicha('vidautil',null,{titulo:'',datos:{orden:x.id,cliente:x.nombre,telefono:x.telefono,maquina:[x.equipo,x.marca,x.modelo].filter(Boolean).join(' ')}}));
  pon('Sello de probado',x=>nuevaDe('probado',x));pon('Foto del empaque',x=>fotoOrden(x,'Empaque '+ot(x)));pon('Revisión antes de despachar',x=>pedirFicha('despacho',null,{titulo:x.equipo,datos:{orden:x.id}}));pon('Explicación al cliente',x=>pedirFicha('explicacion',null,{titulo:x.nombre,datos:{orden:x.id}}));
  pon('Video de la entrega',x=>grabar(a=>videoEnOrden(x.id,a)),o.estado==='entregado'||o.estado==='listo');pon('Bodegaje',verBodegaje,oficina()&&o.estado==='listo');pon('Pedir reseña en Google',pedirResena,oficina()&&o.estado==='entregado');pon('Paz y salvo',x=>crearArchivo(()=>pdfPazSalvo(x)),oficina()&&tiene('dinero')&&o.estado!=='anulado');
  for(const [t,f,si] of ACCIONES_NUEVAS)pon(t,f,si?si():true);
  const v=fichas.filter(f=>f.datos.orden===o.id&&f.estado!=='anulada'&&MASDE.has(f.tipo));
  $('#ayudaorden').replaceChildren(el('div',{className:'par ajusta'},...l),el('div',{className:'lista'},...v.slice(0,20).map(f=>{const y=filaFicha(f);y.querySelector('.cabeza').before(el('small',{textContent:FICHA[f.tipo].uno}));return y})));
}
const MASDE=new Set(['vidautil','pidealmacen','relevo','casotaller','segundaopinion','fabricada','probado','despacho','explicacion','compraobra']);
function pedirResena(o){const l=deTipo('googleresena').filter(f=>f.datos.enlace);if(!l.length){tostar('Primero guarde el enlace en «Enlace de reseñas en Google».');return}
  detalle('Pedir reseña',[['Cliente',o.nombre]],l.map(f=>{const a=wa(o.telefono,`Hola, ${o.nombre}. Gracias por confiar en TODOHIDRAULICOS. ¿Nos cuenta cómo le fue con una reseña en Google? ${f.datos.enlace}`);a.textContent='Enviar · '+f.titulo;return a}),el('p',{className:'nota',textContent:'Pida la reseña a todos los clientes por igual, sin ofrecer nada a cambio: es una regla de Google.'}))}
// Avisa si se va a entregar sin fotos o sin revisión
async function avisarSinFotos(o){
  try{const l=await api('POST','/storage/v1/object/list/equipos',{prefix:o.id+'/',limit:60});return l.filter(f=>enBogota(f.created_at)>enBogota(o.creada_en)||new Date(f.created_at)-new Date(o.creada_en)>36e5).length>0}catch{return true}
}
// Etapa por voz: «OT-12 listo», «pasa la orden 12 a reparación»
const ETAPA_VOZ=[['diagnostico',/diagnostic|revision/],['reparacion',/reparacion|reparando|arreglando/],['listo',/\blist[oa]\b|termina/],['entregado',/entregad[oa]|entregue/],['recibido',/recibid[oa]/]];
function etapaHablada(texto){
  const q=plano(texto),m=q.match(/(?:orden|\bot)[\s-]*(\d{1,7})/);if(!m||/\?|como va|donde/.test(q))return null;const e=ETAPA_VOZ.find(x=>x[1].test(q))?.[0],o=ordenes.find(x=>x.numero===+m[1]);if(!e)return null;
  if(!o)return ['No encuentro esa orden o no la tiene asignada.'];if(o.estado===e)return [`${ot(o)} ya está en: ${TALLER[e]}.`];
  if(rol==='tecnico'&&!['diagnostico','reparacion','listo'].includes(e))return ['Esa etapa la cambia la oficina.'];
  return [`${ot(o)} · ${o.equipo} de ${o.nombre}. Pasa de «${TALLER[o.estado]}» a «${TALLER[e]}».`,boton('Confirmar',b=>{b.currentTarget.disabled=true;intentar(async()=>{const n=await cambiarFila('ordenes',o.id,{estado:e});ordenes=ordenes.map(x=>x.id===n.id?n:x)},'Estado cambiado. Avísele al cliente.')},'fuerte')];
}
// ---------- Calendario de puestos ----------
function verPuestos(desde=lunesDe(HOY())){
  const dias=[0,1,2,3,4,5].map(i=>suma(desde,i)),l=deTipo('reserva').filter(f=>dias.includes(f.fecha)),puestos=[...new Set(['Grúa','Torno','Prensa','Banco de pruebas',...l.map(f=>f.titulo)])];
  detalle('Quién usa cada puesto',[['Semana',`${fechaDia(dias[0])} al ${fechaDia(dias[5])}`]],[boton('← Semana anterior',()=>verPuestos(suma(desde,-7))),boton('Semana siguiente →',()=>verPuestos(suma(desde,7))),...libroCrea('reserva')?[boton('Reservar',()=>{X.close();pedirFicha('reserva')},'fuerte')]:[]],tablita(['Puesto',...dias.map(d=>fecha(new Date(d),{weekday:'short',day:'numeric'}))],puestos.map(p=>[p,...dias.map(d=>l.filter(f=>f.titulo===p&&f.fecha===d).sort((a,b)=>a.datos.entra<b.datos.entra?-1:1).map(f=>`${f.datos.entra}-${f.datos.sale} ${nombreDe(f.persona_id).split(' ')[0]}`).join('\n')||'Libre')])));
}
// ---------- Horas pensadas contra reales y horas por persona ----------
ANALISIS.horasplan=['Horas pensadas y horas reales','Compara las «horas estimadas» de cada orden con el tiempo que se contó.',([i,z])=>{
  const l=ordenes.filter(o=>+o.datos?.horas>0&&enBogota(o.creada_en)>=i&&enBogota(o.creada_en)<=z).map(o=>[o,+o.datos.horas,total(suyas(o).filter(a=>a.tipo==='tiempo'&&!a.anulado_en),horas)]).filter(x=>x[2]),p=total(l,x=>x[1]),r=total(l,x=>x[2]);
  return {cifras:[[numero(Math.round(p*10)/10),'Horas pensadas'],[numero(Math.round(r*10)/10),'Horas reales'],[p?Math.round((r/p-1)*100)+' %':'—','Diferencia']],lista:l.sort((a,b)=>b[2]-b[1]-a[2]+a[1]).map(([o,a,b])=>fichita(`${ot(o)} · ${o.equipo}`,b>a?'Se pasó '+duracion(b-a):'Dentro de lo pensado',[`Pensadas: ${duracion(a)} · Reales: ${duracion(b)}`],abrirOrden(o))),tabla:[['Orden','Pensadas','Reales'],l.map(([o,a,b])=>[`${ot(o)} · ${o.equipo}`,duracion(a),duracion(b)])],nada:'Ponga las horas estimadas en «Más datos» y cuente el tiempo en cada orden.'};
}];
ANALISIS.horaspersona=['Horas por técnico','Tiempo contado en las órdenes por cada persona.',([i,z])=>{
  const m=new Map();for(const a of actas)if(a.tipo==='tiempo'&&!a.anulado_en&&a.datos.fin&&enBogota(a.creado_en)>=i&&enBogota(a.creado_en)<=z){const x=m.get(a.creado_por)||{h:0,o:new Set()};x.h+=horas(a);x.o.add(a.orden_id);m.set(a.creado_por,x)}
  const l=[...m].sort((a,b)=>b[1].h-a[1].h),t=total(l,x=>x[1].h),max=l[0]?.[1].h||1;
  return {cifras:[[numero(Math.round(t*10)/10),'Horas contadas'],[l.length,'Personas']],lista:l.map(([k,x])=>{const f=fichita(nombreDe(k)||'Usuario',duracion(x.h),[`${x.o.size} ${x.o.size===1?'orden':'órdenes'}`]);f.append(barraDe(x.h/max));return f}),tabla:[['Persona','Órdenes','Horas'],l.map(([k,x])=>[nombreDe(k)||'Usuario',String(x.o.size),duracion(x.h)])],nada:'Todavía nadie ha contado tiempo en las órdenes.'};
}];
TEMAS_ANALISIS.Taller.push('horasplan','horaspersona');temasAnalisis();
AYUDAS.push(
  ['Taller','Buscar la falla paso a paso','Responda sí o no y llegue a lo más probable.',()=>verArbol()],
  ['Taller','Reparaciones parecidas','Cómo se arregló antes una falla como esta.',verBiblioteca,()=>tiene('equipos')],
  ['Taller','Torque de tornillos','Cuánto apretar según la medida y el grado.',()=>calculadoras('Torque de tornillos')],
  ['Taller','Encontrar una rosca','NPT, JIC, BSP y métrica por su medida.',verRoscas],
  ['Taller','Buscar un sello','Por diámetro de adentro, de afuera y altura.',verSellos,()=>tiene('inventario')],
  ['Taller','Prueba de presión con tiempo','Cuenta el tiempo y guarda el resultado en la orden.',()=>conOrden('¿De cuál orden?',pruebaPresion,enTaller),()=>tiene('equipos')],
  ['Taller','Grabar el ruido de la máquina','El sonido queda guardado en la orden.',()=>conOrden('¿De cuál orden?',grabarSonido,enTaller),()=>tiene('equipos')],
  ['Taller','Foto igual a la de antes','La foto vieja se ve encima para tomar la nueva igual.',()=>conOrden('¿De cuál orden?',fotoIgual),()=>tiene('equipos')],
  ['Taller','Quién usa cada puesto','Grúa, torno, prensa y banco, por semana.',()=>verPuestos(),()=>tiene('equipos')]);
for(const [t,d] of [['pidealmacen','Lo que los técnicos necesitan de almacén.'],['relevo','Lo que deja pendiente quien sale.'],['vidautil','Avisa cuándo toca cambiar una pieza.'],['segundaopinion','Pedirle a otro técnico que revise.'],['fabricada','Piezas hechas aquí, con dibujo y medidas.'],['bloquehidraulico','Diseños con todas sus versiones.'],['probado','Equipos probados, con sello para pegar.'],['despacho','Lista antes de que el equipo salga.'],['explicacion','Lo que se le explicó al cliente, con su firma.'],['bodegaje','Cuánto cobrar cuando no recogen.']])deLista('Taller',t,d);
