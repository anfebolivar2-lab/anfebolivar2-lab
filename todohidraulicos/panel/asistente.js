// Asistente: responde preguntas frecuentes con los datos ya cargados. Para las fallas usa además la IA incluida en Supabase,
// donde ya están los datos: no envía nada a otros servicios
const A=$('#asistente'),FAs=A.querySelector('form');
const CORTAS=new Set('de la el los las un una y o en con por para que se le a al del no si mi su es esta este hay tiene como cual quien cuando donde cuantos cuantas equipo maquina falla problema parecida parecidas parecido arreglo arreglaron ha han'.split(' '));
const claves=t=>[...new Set(plano(t).split(/[^a-z0-9]+/).filter(p=>p.length>2&&!CORTAS.has(p)).map(p=>p.slice(0,6)))];
// Busca trabajos anteriores que compartan palabras; pesan más las palabras raras
function parecidas(texto,menos=null){
  const q=claves(texto),docs=ordenes.filter(o=>o.id!==menos&&(o.solucion||o.diagnostico)).map(o=>[o,new Set(claves([o.equipo,o.marca,o.modelo,o.falla,o.diagnostico].join(' ')))]);
  const peso=Object.fromEntries(q.map(p=>[p,Math.log(1+docs.length/(1+docs.filter(d=>d[1].has(p)).length))]));
  return docs.map(([o,s])=>[o,q.reduce((a,p)=>a+(s.has(p)?peso[p]:0),0),q.filter(p=>s.has(p)).length]).filter(x=>x[2]>=Math.min(2,q.length)&&x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0]);
}
const verOrden=o=>boton(`${ot(o)} · ${o.nombre} · ${o.equipo}`,()=>{A.close();fichaOrden(o.id)});
const verVisita=v=>boton(`${HORAS[v.hora]} · ${v.nombre} · ${v.equipo}`,()=>{A.close();ficha(v.id)});
const lista=(l,nada,texto,nodo)=>l.length?[texto+(l.length>8?' Estos son los primeros 8.':''),...l.slice(0,8).map(nodo)]:[nada];
const SINPERMISO=['Su perfil no tiene permiso para ver esa información.'];
const SABE=[
  [/ot[- ]?0*(\d+)|orden (?:numero )?0*(\d+)/,(q,m)=>{const o=ordenes.find(x=>x.numero===+(m[1]||m[2]));return o?[`${ot(o)} de ${o.nombre}: ${TALLER[o.estado].toLowerCase()}. ${o.equipo}. Falla: ${o.falla}`,verOrden(o)]:['No encuentro esa orden.']}],
  [/^(?!.*(fuga|bota|gote|pierde|tapad|danad|quema|calient|ruido)).*(inventario|repuesto|producto|filtro|agotad|por pedir|comprar|(hay|queda|precio|vale).*aceite|aceite.*(hay|queda|precio|vale))/,q=>{
    const w=claves(q).filter(p=>!/^(invent|repues|produc|agotad|pedir|compra|hay|queda|quedan|precio|vale|ventas)$/.test(p)),l=w.length?productos.filter(p=>p.activo&&w.every(x=>claves(rotulo(p)+' '+CLASES[p.tipo]).includes(x))):[];
    const abrir=boton('Abrir inventario',()=>{A.close();ver('inventario')}),n=p=>`${p.nombre}: ${cuanto(p.existencia,p)}${rol!=='tecnico'&&preciosDe(p.id).precio!=null?`, a ${pesos(preciosDe(p.id).precio)}`:''}`;
    if(w.length)return [l.length?'Esto hay en el inventario:\n'+l.slice(0,10).map(n).join('\n'):'No encontré ese producto en el inventario.',abrir];
    const f=pedido();return [f.length?`Hay ${f.length} ${f.length===1?'producto':'productos'} por pedir:\n`+f.slice(0,10).map(n).join('\n'):'No hay productos por pedir.',abrir];
  }],
  [/atras|demorad|incumpl/,()=>lista(ordenes.filter(atrasada),'No hay equipos atrasados.','Equipos que pasaron la fecha prometida:',verOrden)],
  [/urgen|emergen|priorid/,()=>lista(ordenes.filter(o=>enTaller(o)&&o.prioridad!=='normal'),'No hay trabajos urgentes.','Trabajos urgentes en el taller:',verOrden)],
  [/\blist[oa]s?\b|recoger|entregar/,()=>lista(ordenes.filter(o=>o.estado==='listo'),'No hay equipos listos para entregar.','Equipos listos para entregar:',verOrden)],
  [/deb(e|en|o)\b|cartera|deuda|cobrar|saldo/,()=>{if(!tiene('dinero'))return SINPERMISO;const l=deudas(),c=porCliente(l);return c.length?[`Los clientes deben ${pesos(l.reduce((a,x)=>a+x.saldo,0))}. Vencido: ${pesos(l.filter(x=>x.atraso).reduce((a,x)=>a+x.saldo,0))}.\n`+c.slice(0,5).map(x=>`${x.nombre}: ${pesos(x.saldo)} (${plazo(x).toLowerCase()})`).join('\n'),...rol==='administrador'?[boton('Abrir cartera',()=>{A.close();ver('cartera')})]:[]]:['Nadie debe nada.']},1],
  [/pago|recib.*(dinero|plata)|(dinero|plata).*recib|ingres|gan(o|amos)|vend/,()=>{if(!tiene('dinero'))return SINPERMISO;const s=c=>ingresos().filter(p=>enBogota(p.creado_en).startsWith(c)).reduce((a,p)=>a+p.valor,0);return [`Dinero recibido.\nHoy: ${pesos(s(HOY()))}\nEste mes: ${pesos(s(HOY().slice(0,7)))}\nEste año: ${pesos(s(HOY().slice(0,4)))}`]},1],
  [/visita|cita|agenda|\bhoy\b|manana/,q=>{const m=/manana/.test(q)&&!/(de|por) la manana/.test(q),d=m?clave(new Date(+new Date(HOY())+DIA)):HOY();return lista(visitas.filter(v=>v.fecha===d&&viva(v)).sort(orden),`${m?'Mañana':'Hoy'} no hay visitas.`,`Visitas de ${m?'mañana':'hoy'}:`,verVisita)},1],
  [/tecnico|asignad|quien.*(trabaj|repara)/,()=>{const t=equipo.filter(e=>e.id&&e.activo&&repara(e)),n=id=>ordenes.filter(o=>enTaller(o)&&(o.tecnico_id||null)===id).length;return [t.length?`Equipos en el taller por técnico:\n${t.map(e=>`${e.nombre||e.correo}: ${n(e.id)}`).join('\n')}\nSin asignar: ${n(null)}`:'Todavía no hay técnicos creados. Se crean en Resumen, Empleados.']},1],
  [/cuant.*(equipo|maquina|orden)|(equipo|maquina|orden)\w* .*taller|como va el taller/,()=>[`En el taller hay ${ordenes.filter(enTaller).length} equipos.\n${PASOS.slice(0,4).map(p=>`${TALLER[p]}: ${ordenes.filter(o=>o.estado===p).length}`).join('\n')}`]],
  [/informe|reporte/,()=>rol==='administrador'&&tiene('cifras')?['Puedo ayudarle a armarlo. Elija el tipo y el periodo.',boton('Hacer informe',()=>{A.close();abrirInforme()})]:['Los informes los hace administración.']],
  [/resumen|como vamos|como va\b/,()=>[`Así va la empresa hoy.\nVisitas por confirmar: ${visitas.filter(v=>v.estado==='solicitada').length}\nVisitas de hoy: ${visitas.filter(v=>v.fecha===HOY()&&viva(v)).length}\nEquipos en el taller: ${ordenes.filter(enTaller).length}\nListos para entregar: ${ordenes.filter(o=>o.estado==='listo').length}\nAtrasados: ${ordenes.filter(atrasada).length}${tiene('dinero')?`\nPor cobrar: ${pesos(deudas().reduce((a,x)=>a+x.saldo,0))}`:''}`],1]
];
const caso=o=>el('div',{className:'fichita'},el('small',{textContent:`Falla: ${o.falla}`}),...o.diagnostico?[el('small',{textContent:`Causa: ${o.diagnostico}`})]:[],...o.solucion?[el('small',{textContent:`Solución: ${o.solucion}`})]:[],verOrden(o));
// La IA compara el significado: encuentra fallas contadas con otras palabras
async function buscarIA(texto){
  let r;
  for(let i=0;i<15;i++){r=await api('POST','/functions/v1/asistente',{texto:texto.slice(0,500)});if(!r.faltan)break}
  return r.parecidos.filter(x=>x.cercania>=.83).map(x=>ordenes.find(o=>o.id===x.id)).filter(Boolean);
}
const FALLA=/parecid|similar|falla|arregl|solucion|repar[oa]|bota|fuga|gotea|calient|recalien|ruido|suena|prend|arranc|fren|presion|fuerza|vara|apaga|dur[oa]|vibra|humo|aceite|pierde/;
function responder(texto){
  const q=plano(texto).trim();
  const orden2=ordenHablada(texto);if(orden2)return orden2;
  const cuenta=!/parecid|falla/.test(q)&&cuentaHablada(q);if(cuenta)return cuenta;
  const sola=/parecid|similar|falla|arregl|solucion|repar[oa]/.test(q);
  if(!sola)for(const [r,f,equipoSolo] of SABE){const m=q.match(r);if(m&&!(equipoSolo&&rol==='tecnico'))return f(q,m)}
  const limpio=q.replace(/[^a-z0-9 ]/g,''),nom=limpio.replace(/^(busca|buscar|que tiene|que sabe de)?\s*((el |al )?cliente )?/,'').length>2?limpio.replace(/^(busca|buscar|que tiene|que sabe de)?\s*((el |al )?cliente )?/,''):limpio,tel=q.replace(/\D/g,'');
  if(!sola&&nom.length>2){const l=ordenes.filter(o=>plano(o.nombre).includes(nom)||plano(o.serie)===nom||tel.length>6&&quien(o)===principal(tel.slice(-10)));if(l.length)return lista(l,'',`Encontré ${l.length} ${l.length===1?'orden':'órdenes'} de «${texto.trim()}»:`,verOrden)}
  const enLista=listaHablada(q);if(enLista)return enLista;
  const p=parecidas(q);
  if(p.length)return ['Trabajos anteriores parecidos. Revise si aplica a este caso:',...p.map(caso)];
  return [sola?'No encontré trabajos parecidos con diagnóstico o solución guardados. Mientras más se llenen esos datos, más puede ayudar.':'No entendí esa pregunta. Pruebe con una de las de abajo, el nombre de un cliente, un número de orden o describa una falla.'];
}
function preguntar(t){
  const [r,...x]=responder(t),n=el('div',{className:'el'},el('p',{textContent:r}),...x);
  $('#charla').append(el('p',{className:'yo',textContent:t}),n);n.scrollIntoView({block:'nearest'});
  // Solo las descripciones de fallas pasan por la IA, y no se repite lo que ya salió por palabras
  if(!n.querySelector('.fichita')&&x.length||!FALLA.test(plano(t))||!ordenes.some(o=>o.diagnostico||o.solucion))return;
  const aviso=el('p',{textContent:'Buscando fallas parecidas con la IA…'}),ya=parecidas(t).map(o=>o.id);n.append(aviso);
  buscarIA(t).then(l=>{l=l.filter(o=>!ya.includes(o.id));
    if(l.length){if(!ya.length)n.firstChild.textContent='No hay un trabajo con esas mismas palabras.';aviso.textContent='La IA encontró estos, que podrían parecerse. Se puede equivocar, revíselos:';n.append(...l.map(caso))}
    else aviso.textContent=ya.length?'La IA no encontró más casos.':'La IA tampoco encontró casos parecidos.';
  }).catch(()=>{aviso.textContent='La búsqueda con IA no está disponible en este momento.'}).finally(()=>n.scrollIntoView({block:'nearest'}));
}
function abrirAsistente(){
  const l=rol==='tecnico'?['¿Qué está atrasado?','¿Qué es urgente?','¿Cuántos equipos hay?','Códigos de falla']:['¿Cómo vamos?','¿A quién tengo que llamar?','¿Quién debe más?','¿Qué está atrasado?','¿Qué hay por pedir?','Visitas de mañana','¿Cuánto recibimos en pagos?','¿Qué está listo para entregar?',...jefe()?['Salud del negocio','¿Qué debo reparar primero?']:[]];
  $('#sugeridas').replaceChildren(...l.map(t=>boton(t,()=>preguntar(t))));A.showModal();FAs.q.focus();
}
FAs.addEventListener('submit',e=>{e.preventDefault();const t=FAs.q.value.trim();if(t){FAs.q.value='';preguntar(t)}});
