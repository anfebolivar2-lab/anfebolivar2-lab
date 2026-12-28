// Agenda: cuánto dura cada visita, la semana para mover citas arrastrando, el viaje entre citas, quién no estuvo, los cupos del taller y la hoja del día
const TURNOS=Object.keys(HORAS),DURAV={1:'Revisión o diagnóstico: hasta 2 horas',2:'Mantenimiento: hasta 4 horas',3:'Reparación grande: hasta 6 horas',4:'Todo el día'};
const ocupa=(h,n=1)=>TURNOS.slice(TURNOS.indexOf(h),TURNOS.indexOf(h)+n),ocupaV=v=>ocupa(v.hora,v.turnos||1);
const cierraDia=f=>!new Date(f).getUTCDay()||festivos(+f.slice(0,4)).has(f);
const bloqueoDe=(f,h)=>bloqueos.find(b=>b.fecha===f&&(!b.hora||b.hora===h)),visitaEn=(f,h,menos)=>visitas.find(v=>v.fecha===f&&v.id!==menos&&viva(v)&&ocupaV(v).includes(h));
// Una visita cabe si todos sus turnos están libres y no se pasa de la hora de cerrar
function cabe(f,h,n=1,menos=null){const l=ocupa(h,n),d=n>1?horasDe(new Date(f)):TURNOS;return l.length===n&&l.every(x=>d.includes(x)&&!bloqueoDe(f,x)&&!visitaEn(f,x,menos))}
const estadoV=v=>v.falto_en?'No estuvo':NOMBRES[v.estado],duraV=v=>v.turnos>1?v.turnos===4?'Todo el día':`Hasta ${v.turnos*2} horas`:'';

// ---------- Cada técnico con su color. El nombre siempre va escrito: el color solo ayuda a ver rápido ----------
function coloresDe(){
  const m=new Map(),l=equipo.filter(e=>e.id&&e.activo).map(e=>e.id).sort();
  for(const id of l){let k=[...id].reduce((a,c)=>(a*31+c.charCodeAt(0))%997,7)%8;if(m.size<8)while([...m.values()].includes(k))k=(k+1)%8;m.set(id,k)}
  return m;
}
const colorV=v=>{const k=coloresDe().get(v.responsable_id);return k==null?'':' tono t'+k};

// ---------- La semana ----------
let lunes='',llevando=null;
function pintarSemana(){
  if(llevando)return;
  if(!lunes)lunes=lunesDe(new Date(dia).getUTCDay()?dia:suma(dia,1));
  opciones($('#quiensemana'),gente(),el('option',{value:'',textContent:'Todos'}),el('option',{value:'nadie',textContent:'Sin asignar'}));
  const q=$('#quiensemana').value,deEl=v=>!q||(q==='nadie'?!v.responsable_id:v.responsable_id===q),h=HOY(),celdas=[el('span',{className:'esquina'}),...TURNOS.map(t=>el('b',{className:'horasem',textContent:HORAS[t].replace(':00','')}))],van=new Set();
  $('#titulosemana').textContent=`Semana del ${fecha(new Date(lunes),{day:'numeric',month:'long'})}`;
  for(let i=0;i<6;i++){
    const f=suma(lunes,i),d=new Date(f),abre=cierraDia(f)?[]:horasDe(d);
    celdas.push(el('b',{className:'diasem'+(f===h?' hoy':''),textContent:mayus(fecha(d,{weekday:'short'})).replace('.','')+' '+d.getUTCDate()}));
    for(let j=0;j<4;j++){
      const t=TURNOS[j],v=visitaEn(f,t),b=bloqueoDe(f,t);
      if(v){
        const n=Math.max(1,ocupaV(v).length-(j-TURNOS.indexOf(v.hora)));j+=n-1;
        const mia=deEl(v),x=el('button',{type:'button',className:`cita n${n}${v.estado==='solicitada'?' porconfirmar':''}${colorV(v)}${mia?'':' ajena'}`,onclick:()=>ficha(v.id)},el('b',{textContent:v.nombre}),el('small',{textContent:nombreDe(v.responsable_id)||'Sin asignar'}));
        x.setAttribute('aria-label',`${v.nombre}, ${largo(f)} ${HORAS[v.hora]}, ${estadoV(v)}, ${nombreDe(v.responsable_id)||'sin asignar'}`);x.dataset.visita=v.id;x.dataset.fecha=f;x.dataset.hora=t;celdas.push(x);if(v.responsable_id)van.add(v.responsable_id);
      }else if(b)celdas.push(el('span',{className:'tapada',textContent:b.motivo||'Bloqueada'}));
      else if(!abre.includes(t)||f<h)celdas.push(el('span',{className:'cerrada',textContent:abre.includes(t)?'':'Cerrado'}));
      else{const x=el('button',{type:'button',className:'libre',textContent:'Libre',onclick:()=>altaVisita(f,t)});x.setAttribute('aria-label',`Agendar ${largo(f)} ${HORAS[t]}`);x.dataset.fecha=f;x.dataset.hora=t;celdas.push(x)}
    }
  }
  $('#semanario').replaceChildren(...celdas);
  const c=coloresDe();$('#colores').replaceChildren(...[...van].map(id=>el('span',{className:'tono t'+c.get(id),textContent:nombreDe(id)})));
}
for(const [s,n] of [['#semantes',-7],['#semdespues',7]])$(s).addEventListener('click',()=>{lunes=suma(lunes,n);pintarSemana()});
$('#quiensemana').addEventListener('change',pintarSemana);

// Arrastrar: con el ratón de una vez; con el dedo, dejándolo quieto un momento para no estorbar al bajar la página
const SEM=$('#semanario');let toque=null;
const casillaEn=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest('#semanario [data-fecha]');
function alzarCita(){
  const {x,e}=toque,r=x.getBoundingClientRect(),g=x.cloneNode(true);g.classList.add('fantasma');g.removeAttribute('data-fecha');g.setAttribute('aria-hidden','true');g.tabIndex=-1;
  g.style.width=r.width+'px';g.style.height=r.height+'px';document.body.append(g);x.classList.add('sale');
  llevando={x,g,dx:e.clientX-r.left,dy:e.clientY-r.top,v:visitas.find(v=>v.id===x.dataset.visita)};seguirCita(e);navigator.vibrate?.(15);
}
function seguirCita(e){
  const {g,dx,dy,v}=llevando;g.style.transform=`translate(${e.clientX-dx}px,${e.clientY-dy}px)`;
  SEM.querySelectorAll('.encima,.nocabe').forEach(c=>c.classList.remove('encima','nocabe'));
  const c=casillaEn(e);if(c&&c!==llevando.x)c.classList.add(c.dataset.fecha>=HOY()&&cabe(c.dataset.fecha,c.dataset.hora,v.turnos||1,v.id)?'encima':'nocabe');
}
function soltarCita(){clearTimeout(toque?.reloj);toque=null;if(!llevando)return;llevando.g.remove();llevando=null;pintarSemana()}
SEM.addEventListener('pointerdown',e=>{
  const x=e.target.closest('.cita');if(!x||e.button||toque||!viva(visitas.find(v=>v.id===x.dataset.visita)||{}))return;
  toque={x,e,id:e.pointerId,dedo:e.pointerType!=='mouse'};if(toque.dedo)toque.reloj=setTimeout(()=>toque&&alzarCita(),350);
});
addEventListener('pointermove',e=>{
  if(!toque||e.pointerId!==toque.id)return;
  if(llevando)return seguirCita(e);
  if(Math.hypot(e.clientX-toque.e.clientX,e.clientY-toque.e.clientY)>8){if(toque.dedo)soltarCita();else{alzarCita();seguirCita(e)}}
});
SEM.addEventListener('touchmove',e=>{if(llevando&&e.cancelable)e.preventDefault()},{passive:false});
SEM.addEventListener('contextmenu',e=>{if(toque?.dedo)e.preventDefault()});
addEventListener('pointercancel',soltarCita);
addEventListener('keydown',e=>{if(e.key==='Escape'&&llevando){soltarCita();e.preventDefault()}});
addEventListener('pointerup',e=>{
  if(!toque||e.pointerId!==toque.id)return;
  if(!llevando)return soltarCita();
  const c=casillaEn(e),v=llevando.v,mismo=c===llevando.x,f=c?.dataset.fecha,h=c?.dataset.hora;
  // El clic que sigue al soltar no debe abrir nada
  const calla=x=>{x.stopPropagation();x.preventDefault()};addEventListener('click',calla,{capture:true,once:true});setTimeout(()=>removeEventListener('click',calla,true),50);
  soltarCita();
  if(!c||mismo)return;
  if(f<HOY()||!cabe(f,h,v.turnos||1,v.id)){tostar(f<HOY()?'Ese día ya pasó.':v.turnos>1?'Ahí no cabe: esta visita necesita '+v.turnos+' turnos seguidos.':'Esa hora ya está ocupada o bloqueada.');return}
  setTimeout(async()=>{
    if(!confirm(`¿Mover la visita de ${v.nombre} al ${largo(f).toLowerCase()} a las ${HORAS[h]}?`))return;
    if(await intentar(async()=>{const n=await cambiarFila('visitas',v.id,{fecha:f,hora:h});visitas=visitas.map(y=>y.id===n.id?n:y);dia=f;mes=f.slice(0,7)},''))ficha(v.id,'Fecha cambiada. Avísele al cliente por WhatsApp.');
  },60);
});

// El sábado también se recuerda lo del lunes: el domingo no se trabaja
const proximoDia=h=>new Date(h).getUTCDay()===6?[suma(h,1),suma(h,2)]:[suma(h,1)];

// ---------- Viaje entre citas. Sin GPS se usa el centro del municipio; siempre es aproximado ----------
const CENTRO={neiva:[2.927,-75.282],palermo:[2.891,-75.435],rivera:[2.777,-75.259],campoalegre:[2.687,-75.326],aipe:[3.222,-75.239],tello:[3.067,-75.139],yaguara:[2.664,-75.518],garzon:[2.196,-75.628],gigante:[2.387,-75.546],pitalito:[1.854,-76.051],'la plata':[2.393,-75.892],hobo:[2.581,-75.448],algeciras:[2.522,-75.316],baraya:[3.152,-75.054],villavieja:[3.219,-75.217],iquira:[2.649,-75.634],teruel:[2.741,-75.567],'san agustin':[1.881,-76.268],timana:[1.975,-75.932],altamira:[2.063,-75.788],tarqui:[2.111,-75.823],acevedo:[1.805,-75.889],suaza:[1.976,-75.795],agrado:[2.26,-75.772],tesalia:[2.486,-75.729],paicol:[2.45,-75.773]};
function sitioDe(v){
  if(v.latitud!=null)return v;
  const t=' '+plano(v.lugar).replace(/[^a-z]+/g,' ')+' ',k=Object.keys(CENTRO).filter(c=>t.includes(` ${c} `)).sort((a,b)=>(a==='neiva')-(b==='neiva'))[0];
  return k?{latitud:CENTRO[k][0],longitud:CENTRO[k][1]}:null;
}
// La carretera da más vueltas que la línea recta: se suma 40 % y se cuenta a 45 km por hora
function minutosViaje(a,b){const x=sitioDe(a),y=sitioDe(b);if(!x||!y)return null;const m=metros(x,y)*1.4/750;return m<3?0:Math.ceil((m+5)/5)*5}
const enTiempo=m=>m<60?m+' min':`${Math.floor(m/60)} h${m%60?` ${m%60} min`:''}`;
const TALLERPUNTO={latitud:CENTRO.neiva[0],longitud:CENTRO.neiva[1]};
function viajeA(v){
  const l=visitas.filter(x=>x.fecha===v.fecha&&viva(x)&&x.id!==v.id&&x.hora<v.hora&&(x.responsable_id||'')===(v.responsable_id||'')).sort(orden),a=l.at(-1),m=minutosViaje(a||TALLERPUNTO,v);
  if(!m)return null;
  const fin=a?+a.hora.slice(0,2)+2*(a.turnos||1):0,queda=a?(+v.hora.slice(0,2)-fin)*60:Infinity;
  return {m,a,corto:m>queda,texto:`${a?'Viaje desde la visita anterior':'Viaje desde el taller'}: unos ${enTiempo(m)}`+(m>queda?queda?`. Solo hay ${enTiempo(queda)} entre las dos`:'. Van seguidas: termine antes o cambie la hora':'')};
}
const notaViaje=v=>{const x=viva(v)&&viajeA(v);return x?[el('p',{className:'viaje'+(x.corto?' corto':''),textContent:x.texto+'.'})]:[]};

// ---------- Bloquear horas con el motivo, una vez o cada semana ----------
const MOTIVOS=['Reunión','Almuerzo','Capacitación','Vacaciones','Mantenimiento del taller','Otro'];
function bloquear(hora){
  formulario(hora?'Bloquear '+HORAS[hora]:'Bloquear todo el día',[['motivo','Motivo','lista',{de:Object.fromEntries(MOTIVOS.map(m=>[m,m]))}],['detalle','Detalle','texto',{max:90}],['veces','Repetir las semanas siguientes, cuántas','numero',{min:0,max:26,valor:0}]],async d=>{
    const l=[];for(let i=0;i<=(d.veces||0);i++){const f=suma(dia,i*7);if(!bloqueos.some(b=>b.fecha===f&&(b.hora||null)===hora))l.push({fecha:f,hora,motivo:[d.motivo!=='Otro'&&d.motivo,d.detalle].filter(Boolean).join(': ')||'Bloqueada'})}
    if(l.length)bloqueos.push(...await api('POST','/rest/v1/bloqueos',l));
    const c=l.flatMap(b=>visitas.filter(v=>v.fecha===b.fecha&&viva(v)&&(!hora||ocupaV(v).includes(hora))));setTimeout(()=>tostar(c.length?`Bloqueado. Ojo: ya había ${c.length===1?'una visita':c.length+' visitas'} en ese horario: ${c.slice(0,3).map(v=>v.nombre).join(', ')}.`:'Bloqueado. Nadie puede agendar ahí desde la página.'));
  },{boton:'Bloquear',nota:largo(dia)});
}

// ---------- Clientes que no estuvieron ----------
const faltasDe=t=>visitas.filter(v=>v.falto_en&&celular(v.telefono)===celular(t));
function pintarFaltas(){
  const l=visitas.filter(v=>v.falto_en&&v.fecha>=suma(HOY(),-90)&&!visitas.some(x=>x!==v&&celular(x.telefono)===celular(v.telefono)&&x.estado!=='cancelada'&&(x.fecha>v.fecha||x.creada_en>v.falto_en))).sort((a,b)=>orden(b,a));
  $('#lfaltas').replaceChildren(...l.length?l.slice(0,30).map(v=>{const n=faltasDe(v.telefono).length;return fichita(v.nombre,n>1?`${n} veces`:'',[`${largo(v.fecha)} · ${HORAS[v.hora]}`,v.equipo],wa(v.telefono,`Hola, ${v.nombre}. Le escribimos de TODOHIDRAULICOS. Fuimos a la visita del ${largo(v.fecha).toLowerCase()} y no lo encontramos. ¿Qué día le queda bien para volver? También puede escoger la fecha aquí: ${location.origin}/#visita`),boton('Agendar de nuevo',()=>altaVisita('','',v)),boton('Abrir',()=>ficha(v.id)))}):[vacio('Nadie ha faltado en los últimos tres meses.')]);
}
FV.telefono.addEventListener('input',()=>{const n=FV.telefono.value.replace(/\D/g,'').length>=7?faltasDe(FV.telefono.value).length:0;$('#yafalto').textContent=n?`Ojo: este cliente no estuvo en ${n===1?'una visita anterior':n+' visitas anteriores'}. Confirme con una llamada.`:''});

// ---------- Cupos: cuántos equipos recibe el taller en un día ----------
const elCupo=()=>deTipo('cupo')[0],recibidosHoy=()=>ordenes.filter(o=>o.estado!=='anulado'&&enBogota(o.creada_en)===HOY()).length;
const cupoLleno=()=>{const c=elCupo()?.datos.cuantos;return c>0&&recibidosHoy()>=c};
function pintarCupos(){
  const c=elCupo()?.datos.cuantos||0,n=recibidosHoy();
  $('#cupostexto').textContent=c?`Hoy se han recibido ${n} de ${c} equipos. ${n>=c?'El taller está lleno por hoy.':`Quedan ${c-n} ${c-n===1?'cupo':'cupos'}.`}`:`Hoy se han recibido ${n} equipos. No hay límite.`;
  $('#cuposrecibe').textContent=cupoLleno()?`Ya se recibieron ${n} equipos hoy y el límite es ${c}. Puede guardar este si lo necesita.`:'';
}
$('#cambiarcupo').addEventListener('click',()=>formulario('Cupos del taller',[['cuantos','Equipos por día. Cero es sin límite','numero',{req:true,min:0,max:200,valor:elCupo()?.datos.cuantos||0}]],async d=>{const c=elCupo(),x={cuantos:Math.round(d.cuantos)};await guardarFicha(c||null,c?{datos:x}:{tipo:'cupo',titulo:'Equipos por día',datos:x})},{nota:'Al llegar al límite, recepción ve un aviso antes de guardar otro equipo.'}));

// ---------- La hoja del día para imprimir ----------
async function pdfDia(){
  const q=$('#quiensemana').value,l=visitas.filter(v=>v.fecha===dia&&v.estado!=='cancelada'&&(!q||(q==='nadie'?!v.responsable_id:v.responsable_id===q))).sort(orden),b=bloqueos.filter(x=>x.fecha===dia);
  const {H,fin}=await documento('Agenda del día',fechaDia(dia),[['Día',largo(dia)],['Técnico',q&&(nombreDe(q)||'Sin asignar')],['Visitas',String(l.length)],['Horas bloqueadas',b.map(x=>[x.hora?HORAS[x.hora]:'Todo el día',x.motivo].filter(Boolean).join(': ')).join(' · ')]]);
  if(!l.length)H.parrafo('No hay visitas para este día.');
  for(const v of l){
    H.cabe(130);H.titulo(`${HORAS[v.hora]} · ${v.nombre}`,110);
    H.pares([['Teléfono',v.telefono],['Lugar',v.lugar||`Ubicación GPS ${v.latitud}, ${v.longitud}`],['Equipo',v.equipo],['Duración',DURAV[v.turnos||1]],['Va',nombreDe(v.responsable_id)||'Sin asignar'],['Viaje',viajeA(v)?.texto],['Estado',estadoV(v)]].filter(x=>x[1]));
    H.parrafo('Falla: '+v.falla+(v.nota?'\nNota: '+v.nota:''));
  }
  return fin(`agenda-${dia}-TODOHIDRAULICOS`);
}
$('#imprimirdia').addEventListener('click',()=>crearArchivo(pdfDia,$('#fallo')));

opciones(FV.turnos,DURAV);opciones($('#mover').turnos,DURAV);FV.turnos.addEventListener('change',()=>horasLibres(FV.hora.value));
MODULOS.push([pintarSemana,[]],[pintarFaltas,[]],[pintarCupos,[]]);
