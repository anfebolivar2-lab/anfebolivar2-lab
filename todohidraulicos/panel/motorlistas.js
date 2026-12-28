// Lo que comparten las listas nuevas: pasos que se chulean, firma, marcas sobre un dibujo o una foto, dibujos, y la hoja en PDF
const NUEVAS=Object.values(LIBRONUEVO).flat().map(l=>l[0]);
const renglones=t=>[...new Set(String(t||'').split('\n').map(x=>x.trim()).filter(Boolean))];
const nums=r=>r.split(/[;,]\s+|\t|;/).map(x=>parseFloat(x.trim().replace(',','.')));

// ---------- Pasos que se marcan: cada uno queda con el nombre y la hora ----------
function chulosDe(f,x){
  const l=renglones(f.datos[x.marca]);if(!l.length)return [];
  const h=f.datos.hecho||{},van=l.filter(t=>h[t]).length,puede=f.estado==='activa'&&(escribe(f.tipo)||f.persona_id===miId&&REGLA[f.tipo].quien==='E'&&jefe());
  return [el('details',{className:'nv-pasos',open:abiertas.has('ps:'+f.id),ontoggle:e=>{abiertas[e.target.open?'add':'delete']('ps:'+f.id)}},el('summary',{textContent:`${x.chulo}: ${van} de ${l.length}`}),barraDe(van/l.length),
    ...l.map(t=>{
      const i=el('input',{type:'checkbox',checked:!!h[t],disabled:!puede});
      i.addEventListener('change',()=>{const n={...f.datos.hecho};if(i.checked)n[t]=[miId,new Date().toISOString()];else delete n[t];i.disabled=true;intentar(()=>guardarFicha(f,{datos:{...f.datos,hecho:n}}),i.checked?'Marcado.':'Desmarcado.').then(ok=>{if(!ok){i.checked=!i.checked;i.disabled=false}})});
      return el('label',{},i,el('span',{},t,...h[t]?[el('small',{textContent:`${nombreDe(h[t][0])||'Equipo'} · ${momento(h[t][1])}`})]:[]));
    }))];
}

// ---------- Marcar puntos sobre una silueta o una foto ----------
const SILUETA={
  retro:['M60 250H330V285H60zM85 285a34 34 0 1 0 1 0zM300 285a34 34 0 1 0 1 0zM120 130H235V250H120zM135 145H220V200H135zM235 190H340V250H235zM340 215L430 235L470 200L485 212L440 262L340 240zM470 190L520 215L505 285L455 262zM120 175L60 90L20 60L34 44L78 78L135 150zM20 60L5 130L30 170L48 150L30 118L40 70z',540,350],
  camion:['M30 110H350V250H30zM360 140H440L485 195V250H360zM375 155H430L460 195H375zM20 255H500V275H20zM85 275a32 32 0 1 0 1 0zM160 275a32 32 0 1 0 1 0zM420 275a32 32 0 1 0 1 0z',520,350],
  pieza:['M50 130H350V230H50zM350 160H490V200H350zM70 105H100V130H70zM300 105H330V130H300zM35 165a18 18 0 1 0 1 0zM505 165a18 18 0 1 0 1 0z',540,330]
};
const siluetaDe=t=>/cami[oó]n|volqueta|carro|tracto ?mula|veh[ií]culo/i.test(t)?'camion':/bomba|cilindro|motor|v[aá]lvula|pieza|manguera|gato/i.test(t)?'pieza':'retro';
function lienzoSilueta(t){
  const [d,w,h]=SILUETA[siluetaDe(t)],c=el('canvas',{width:w*2,height:h*2}),g=c.getContext('2d');
  g.fillStyle='#f3f1ea';g.fillRect(0,0,c.width,c.height);g.scale(2,2);const p=new Path2D(d);g.fillStyle='#fff';g.fill(p,'evenodd');g.strokeStyle='#11151b';g.lineWidth=2.5;g.lineJoin='round';g.stroke(p);return c;
}
async function primeraFoto(f){
  const l=(await api('POST','/storage/v1/object/list/adjuntos',{prefix:f.id+'/',limit:40,sortBy:{column:'created_at',order:'asc'}})).filter(a=>!a.name.endsWith('.pdf'));
  return l.length?dibujar(await api('GET',`/storage/v1/object/authenticated/adjuntos/${f.id}/${l[0].name}`),1200):null;
}
// Para las máquinas se usa una foto de verdad; si no carga (sin internet), queda el dibujo
async function lienzoMaquina(f){
  const t=f.titulo;if(!/retro|excav|cargador/i.test(t))return await primeraFoto(f).catch(()=>null)||lienzoSilueta(t);
  try{const r=await fetch(`../img/${/excav/i.test(t)&&!/retro/i.test(t)?'excavadora':'retroexcavadora'}.webp`);if(!r.ok)throw 0;const a=await dibujar(await r.blob(),1100),c=el('canvas',{width:a.width+80,height:a.height+80}),g=c.getContext('2d');g.fillStyle='#f3f1ea';g.fillRect(0,0,c.width,c.height);g.drawImage(a,40,40);return c}catch{return lienzoSilueta(t)}
}
const fondoDe=(f,x)=>x.puntos==='foto'?primeraFoto(f):lienzoMaquina(f);
async function marcarEn(f,x){
  let c;try{c=await fondoDe(f,x)}catch(e){tostar(mensaje(e));return}
  if(!c){tostar('Primero suba la foto con «Fotos y archivos».');return}
  let m=(f.datos.marcas||[]).map(y=>[...y]);const caja=el('div',{className:'nv-plano'},c),lista=el('div',{className:'lista'}),av=el('p',{className:'error'});av.setAttribute('role','status');
  c.setAttribute('role','img');c.setAttribute('aria-label','Toque donde va cada punto');
  const pinta=()=>{caja.querySelectorAll('i').forEach(i=>i.remove());m.forEach(([a,b],n)=>{const i=el('i',{textContent:n+1});i.style.left=a+'%';i.style.top=b+'%';caja.append(i)});
    lista.replaceChildren(...m.length?m.map((y,n)=>{const t=el('input',{maxLength:80,value:y[2]||'',autocomplete:'off',placeholder:x.puntos==='foto'?'Ejemplo: 2.900 psi':'Ejemplo: rayón de 10 cm'});t.addEventListener('input',()=>{y[2]=t.value});return el('div',{className:'nv-punto'},el('label',{},`Punto ${n+1}`,t),boton('Quitar',()=>{m.splice(n,1);pinta()}))}):[vacio('Toque el dibujo para poner el primer punto.')])};
  c.addEventListener('click',e=>{if(m.length>=20){av.textContent='Máximo 20 puntos.';return}const r=c.getBoundingClientRect();m.push([Math.round((e.clientX-r.left)/r.width*1000)/10,Math.round((e.clientY-r.top)/r.height*1000)/10,'']);pinta();lista.lastElementChild.querySelector('input')?.focus({preventScroll:true})});
  pinta();detalle(f.titulo,[],[boton('Guardar puntos',()=>intentar(()=>guardarFicha(f,{datos:{...f.datos,marcas:m.map(y=>[y[0],y[1],(y[2]||'').trim()])}}),'Puntos guardados.').then(ok=>ok&&X.close()),'fuerte')],caja,av,lista);
}
const verMarcas=f=>f.datos.marcas?.length?[el('ol',{className:'nv-marcas'},...f.datos.marcas.map(y=>el('li',{textContent:y[2]||'Punto marcado'})))]:[];
async function marcasJpg(f,x){
  const c=await fondoDe(f,x);if(!c||!f.datos.marcas?.length)return null;
  const g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);const r=Math.max(14,c.width/42);g.textAlign='center';g.textBaseline='middle';g.font=`700 ${r*1.15}px Arial`;
  f.datos.marcas.forEach(([a,b],n)=>{const X1=a/100*c.width,Y=b/100*c.height;g.beginPath();g.arc(X1,Y,r,0,7);g.fillStyle='#b3261e';g.fill();g.lineWidth=r/6;g.strokeStyle='#fff';g.stroke();g.fillStyle='#fff';g.fillText(n+1,X1,Y+1)});
  return fotoPdf(c);
}
const fotoPdf=async(c,t='')=>({w:c.width,h:c.height,t,datos:new Uint8Array(await (await new Promise(s=>c.toBlob(s,'image/jpeg',.82))).arrayBuffer())});

// ---------- Dibujos que salen de los números ----------
const trazoSvg=(clase,vista1,titulo,...n)=>svg('svg',{class:'nv-dibujo '+clase,viewBox:vista1,role:'img','aria-label':titulo},...n);
const letraD=(x,y,t,a='middle',c='')=>{const n=svg('text',{x,y,'text-anchor':a,class:c});n.textContent=t;return n};
// El cilindro sale con las proporciones de verdad; si es muy largo se acorta el dibujo, no las medidas
function dibujoCilindro(d){
  const k=Math.min(.55,86/d.camisa),h=d.camisa*k,v=Math.max(6,d.vastago*k),L=Math.min(300,Math.max(150,d.carrera*k)),y=80,x=34;
  return trazoSvg('',`0 0 520 170`,`Cilindro de ${numero(d.camisa)} por ${numero(d.vastago)} y carrera de ${numero(d.carrera)} milímetros`,
    svg('rect',{class:'metal',x:x+L,y:y-v/2,width:120,height:v}),svg('rect',{class:'cuerpo',x,y:y-h/2,width:L,height:h}),svg('rect',{class:'tapa',x:x+L-12,y:y-h/2-5,width:18,height:h+10}),svg('rect',{class:'tapa',x:x-6,y:y-h/2-5,width:14,height:h+10}),
    svg('rect',{class:'tapa',x:x+18,y:y-h/2-15,width:14,height:12}),svg('rect',{class:'tapa',x:x+L-42,y:y-h/2-15,width:14,height:12}),svg('circle',{class:'metal',cx:x+L+130,cy:y,r:14}),svg('circle',{class:'hueco',cx:x+L+130,cy:y,r:6}),
    svg('path',{class:'cota',d:`M${x} ${y+h/2+16}H${x+L}M${x} ${y+h/2+10}v12M${x+L} ${y+h/2+10}v12`}),letraD(x+L/2,y+h/2+34,`Carrera ${numero(d.carrera)} mm`),letraD(x+L/2,y+5,`Ø ${numero(d.camisa)}`,'middle','sobre'),letraD(x+L+72,y-v/2-8,`Ø ${numero(d.vastago)}`));
}
function dibujoGiro(d){
  const der='M50 26a30 30 0 1 1-26 15M24 41l-8-10M24 41l12-4',izq='M70 26a30 30 0 1 0 26 15M96 41l8-10M96 41l-12-4';
  return trazoSvg('nv-giro','0 0 120 118','Giro: '+d.giro,svg('circle',{class:'cuerpo',cx:60,cy:56,r:16}),...d.giro!=='Izquierda'?[svg('path',{class:'cota',d:der})]:[],...d.giro!=='Derecha'?[svg('path',{class:'cota',d:izq})]:[],letraD(60,110,d.giro==='Los dos'?'Los dos lados':d.giro));
}
const puntosCurva=d=>String(d.puntos||'').split('\n').map(nums).filter(p=>p.length>1&&p.slice(0,2).every(Number.isFinite)).sort((a,b)=>a[0]-b[0]);
function textoCurva(d){
  const l=puntosCurva(d).filter(p=>p[2]>0&&p[0]>0);if(!l.length)return '';
  const r=l.map(p=>p[1]/p[2]*100),u=r.at(-1);return `Entrega ${numero(Math.round(u))} % a la presión más alta. ${u>=90?'Está bien':u>=80?'Con desgaste: conviene seguirla de cerca':'Con mucho desgaste: conviene repararla'}`;
}
function trazosCurva(d){
  const l=puntosCurva(d),X1=l.at(-1)?.[0]||1,Y=Math.max(...l.flatMap(p=>[p[1],p[2]||0]),1)*1.12,px=v=>54+v/X1*400,py=v=>190-v/Y*165,linea1=(k,q)=>q.map((p,i)=>`${i?'L':'M'}${px(p[0]).toFixed(1)} ${py(p[k]).toFixed(1)}`).join('');
  const e=l.filter(p=>Number.isFinite(p[2]));return {l,X1,Y,px,py,medido:linea1(1,l),esperado:e.length>1?linea1(2,e):''};
}
function dibujoCurva(d,[ex,ey]=['psi',d.unidad||'gal/min']){
  const t=trazosCurva(d);if(t.l.length<2)return null;
  const c=t.l.map(p=>{const q=svg('circle',{class:'punto',cx:t.px(p[0]),cy:t.py(p[1]),r:5}),n=svg('title');n.textContent=`${numero(p[0])} ${ex}: ${numero(p[1])} ${ey}${p[2]?`, esperado ${numero(p[2])}`:''}`;q.append(n);return q});
  return trazoSvg('nv-curva','0 0 480 238','Curva: '+t.l.map(p=>`${numero(p[0])} ${ex}, ${numero(p[1])} ${ey}`).join('; '),
    ...[0,.5,1].flatMap(k=>[svg('path',{class:'reja',d:`M54 ${t.py(t.Y*k/1.12)}H456`}),letraD(48,t.py(t.Y*k/1.12)+4,numero(Math.round(t.Y*k/1.12*10)/10),'end'),letraD(t.px(t.X1*k),208,numero(Math.round(t.X1*k)))]),
    ...t.esperado?[svg('path',{class:'esperado',d:t.esperado})]:[],svg('path',{class:'medido',d:t.medido}),...c,letraD(255,230,`${mayus(ex)} (abajo) y ${ey} (izquierda)${t.esperado?' · Línea punteada: lo esperado':''}`));
}
async function pdfCurva(f){
  const d=f.datos,o=ordenes.find(x=>x.id===d.orden),t=trazosCurva(d),linea1=f.tipo==='presionlinea',ex=linea1?'Minuto':'Presión (psi)',ey=linea1?'Presión (psi)':`Caudal (${d.unidad})`;
  const {P,H,fin}=await documento(FICHA[f.tipo].uno,o?ot(o):fechaDia(f.fecha),[['Qué se probó',f.titulo],['Cliente',o?.nombre],['Vueltas',d.rpm&&numero(d.rpm)+' rpm'],['Probó',nombreDe(f.persona_id)],['Fecha',fechaDia(f.fecha)]]);
  H.titulo('Gráfica',240);const y=H.y,x=M;for(const k of [0,.5,1]){P.linea(x+54,y+t.py(t.Y*k/1.12),x+470,y+t.py(t.Y*k/1.12),'#c2c2c2');P.texto(numero(Math.round(t.Y*k/1.12*10)/10),x+48,y+t.py(t.Y*k/1.12)+3,{t:8,a:'d',c:GRIS});P.texto(numero(Math.round(t.X1*k)),x+t.px(t.X1*k),y+206,{t:8,a:'c',c:GRIS})}
  if(t.esperado)P.forma(t.esperado,{borde:'#9aa3ad',g:1.5,x,y});P.forma(t.medido,{borde:'#d28e05',g:2.5,x,y});t.l.forEach(p=>P.forma(redondo(t.px(p[0]),t.py(p[1]),3.5),{c:'#11151b',x,y}));H.y+=218;
  P.texto(`${ex} abajo, ${ey} a la izquierda.${t.esperado?' Amarillo: medido. Gris: esperado.':''}`,M,H.y,{t:8.5,c:GRIS});H.y+=22;
  const e=t.l.some(p=>p[2]);H.titulo('Lecturas',80);H.tabla([{t:ex,w:e?130:260},{t:ey,w:e?130:255,a:'d'},...e?[{t:'Esperado',w:130,a:'d'},{t:'Entrega',w:125,a:'d',n:true}]:[]],t.l.map(p=>[numero(p[0]),numero(p[1]),...e?[p[2]?numero(p[2]):'',p[2]?Math.round(p[1]/p[2]*100)+' %':'']:[]]));
  const r=REGLA[f.tipo].x7.x(d,f);if(r){H.titulo('Resultado');H.parrafo(r)}
  return fin(`${o?ot(o):f.fecha}-${plano(f.titulo).replace(/\W+/g,'-')}-TODOHIDRAULICOS`);
}

// ---------- Textos que explican una medida ----------
const textoGoteo=g=>{const l=g*.05*60*24/1000;return `Cerca de ${numero(Math.round(l*10)/10)} litros al día${g>=60?'. Es grave: pare la máquina':g>=10?'. Hay que repararla pronto':'. Es leve: vigílela'}`};
const COLOR_ACEITE={'Claro':'Parece nuevo o en buen estado','Ámbar':'Con uso normal','Oscuro':'Con bastante uso o recalentado: conviene analizarlo','Negro':'Quemado o contaminado: conviene cambiarlo','Lechoso':'Parece tener agua: no trabaje así y busque por dónde entra'};
const PARTICULA={'Bronce o amarillo':'Suele venir de platos, bujes o zapatas de la bomba','Acero brillante':'Suele venir de rodamientos, pistones o piñones','Caucho o sello':'Un sello o una manguera se está deshaciendo','Polvo o tierra':'Entra suciedad: revise respiradero y limpiadores de vástago','Lodo negro':'Aceite degradado o mezclado','Virutas grandes':'Daño fuerte: pare y desarme antes de seguir'};
function textoMedidas(t){
  const l=renglones(t).map(r=>{const p=r.split(/[;,]\s+|;/);return [p[0],...p.slice(1).map(x=>parseFloat(x.replace(',','.')))]}).filter(p=>Number.isFinite(p[1]));if(!l.length)return 'Escriba cada renglón así: Cilindro 1, 102.03, 102.00, 102.05';
  const m=l.filter(p=>p[1]<p[2]||p[1]>p[3]);return m.length?`Fuera de límite: ${m.map(p=>p[0]).join(', ')}`:`Las ${l.length} medidas están dentro del límite`;
}

// ---------- La hoja en PDF de cualquier renglón ----------
async function fotosFicha(f,max=6){
  const l=(await api('POST','/storage/v1/object/list/adjuntos',{prefix:f.id+'/',limit:40,sortBy:{column:'created_at',order:'asc'}}).catch(()=>[])).filter(a=>!a.name.endsWith('.pdf')).slice(0,max);
  return Promise.all(l.map(async a=>fotoPdf(await dibujar(await api('GET',`/storage/v1/object/authenticated/adjuntos/${f.id}/${a.name}`),900))));
}
function ponerFotos(P,H,l,cols=2,alto=170){
  const w=(W-11*(cols-1))/cols;l.forEach((f,i)=>{const j=i%cols;if(!j)H.cabe(alto+16);const x=M+j*(w+11),k=Math.min(w/f.w,alto/f.h);P.caja(x,H.y,w,alto,'#f3f1ea');P.imagen(f,x+(w-f.w*k)/2,H.y+(alto-f.h*k)/2,f.w*k,f.h*k);if(j===cols-1||i===l.length-1)H.y+=alto+12});
}
async function pdfHoja(f){
  const g=REGLA[f.tipo],x=g.x7,o=ordenes.find(y=>y.id===f.datos.orden),val=q=>decir(q,f).slice(q.t.length+2),cortas=g.p.filter(q=>q.k!=='titulo'&&q.k!=='orden'&&q.tipo!=='T'),largas=g.p.filter(q=>q.tipo==='T'&&q.k!==x.marca&&f.datos[q.k]);
  const {P,H,fin}=await documento(FICHA[f.tipo].uno,o?ot(o):fechaDia(f.fecha||enBogota(f.creado_en)),[[(g.p.find(q=>q.k==='titulo').t).split(/[:(]/)[0].trim().slice(0,28),f.titulo],...o?[['Cliente',o.nombre],['Equipo',[o.equipo,o.marca,o.modelo].filter(Boolean).join(' ')]]:[],...cortas.map(q=>[q.t.split('(')[0].trim().slice(0,28),val(q)])]);
  if(f.tipo==='fichacilindro'&&f.datos.camisa){const d=f.datos,k=Math.min(.6,90/d.camisa),h=d.camisa*k,v=d.vastago*k,L=300,q=H.y+70,X1=M+20;P.caja(X1+L,q-v/2,120,v,'#c9d0d8');P.caja(X1,q-h/2,L,h,'#ffc400');for(const z of [X1-8,X1+L-10])P.caja(z,q-h/2-5,18,h+10,'#5c6673');for(const z of [X1+18,X1+L-40])P.caja(z,q-h/2-15,14,12,'#5c6673');P.forma(redondo(X1+L+132,q,15),{c:'#c9d0d8'});P.forma(redondo(X1+L+132,q,6),{c:'#ffffff'});
    P.texto(`Ø ${numero(d.camisa)} mm`,X1+L/2,q+4,{t:11,n:true,a:'c'});P.texto(`Ø ${numero(d.vastago)} mm`,X1+L+66,q-v/2-7,{t:10,n:true,a:'c'});P.linea(X1,q+h/2+16,X1+L,q+h/2+16,'#11151b');P.texto(`Carrera ${numero(d.carrera)} mm`,X1+L/2,q+h/2+31,{t:10,n:true,a:'c'});H.y=q+h/2+52}
  let r='';try{r=x.x?.(f.datos,f)||''}catch{/* faltan datos */}if(r){H.titulo('Resultado');H.parrafo(r)}
  for(const q of largas){H.titulo(q.t.split(',')[0]);H.parrafo(f.datos[q.k])}
  if(x.marca){const h=f.datos.hecho||{},l=renglones(f.datos[x.marca]);H.titulo('Lista',90);H.tabla([{t:'Punto',w:285},{t:x.chulo,w:70},{t:'Quién y cuándo',w:160}],l.map(t=>[t,h[t]?'Sí':'No',h[t]?`${nombreDe(h[t][0])||''} · ${momento(h[t][1])}`:'']))}
  if(x.puntos){const m=await marcasJpg(f,x).catch(()=>null);if(m){H.titulo('Puntos marcados',300);ponerFotos(P,H,[m],1,280);H.parrafo(f.datos.marcas.map((y,i)=>`${i+1}. ${y[2]||'Punto marcado'}`).join('\n'))}}
  if(x.foto){const l=await fotosFicha(f);if(l.length){H.titulo('Fotos',210);ponerFotos(P,H,l)}}
  if(x.firma)firmas(P,H,[x.firma],[f.datos.trazo?{datos:{trazo:f.datos.trazo,nombre:f.datos.recibe},creado_en:f.datos.firmado}:null]);
  return fin(`${o?ot(o):FICHA[f.tipo].uno.replace(/\W+/g,'-')}-${plano(f.titulo).replace(/\W+/g,'-').slice(0,40)}-TODOHIDRAULICOS`);
}
// Informe de diagnóstico: una sola hoja, con hasta tres fotos
async function pdfDiagnostico(f){
  const o=ordenes.find(x=>x.id===f.datos.orden),d=f.datos;if(!o)throw noVale('Esa orden ya no se ve.');
  const {P,H,fin}=await documento('Informe de diagnóstico',ot(o),[['Cliente',o.nombre],['Equipo',[o.equipo,o.marca,o.modelo].filter(Boolean).join(' ')],['Serie o placa',o.serie],['Fecha',fechaDia(f.fecha)]]);
  const corto1=(t,n)=>t.length>n?t.slice(0,n-1)+'…':t,col={Bajo:'verde',Medio:'amarillo',Alto:'rojo'}[d.riesgo],[fo,c]=TONOS[col];
  H.titulo('Falla que se encontró');H.parrafo(corto1(f.titulo,160));H.titulo('Causa');H.parrafo(corto1(d.causa,420));
  let l=await fotosFicha(f,3);if(!l.length){const q=await api('POST','/storage/v1/object/list/equipos',{prefix:o.id+'/',limit:3,sortBy:{column:'name',order:'desc'}}).catch(()=>[]);l=await Promise.all(q.map(async a=>fotoPdf(await dibujar(await api('GET',`/storage/v1/object/authenticated/equipos/${o.id}/${a.name}`),700))))}
  if(l.length){H.titulo('Fotos');ponerFotos(P,H,l,3,118)}
  H.titulo('Qué recomendamos');H.parrafo(corto1(d.recomienda,420));
  P.caja(M,H.y,W,36,fo);P.caja(M,H.y,4,36,c);P.texto(`Riesgo de seguir trabajando así: ${d.riesgo.toLowerCase()}`,M+16,H.y+22,{t:11,n:true,c});if(d.costo)P.texto('Costo aproximado: '+pesos(d.costo),M+W-14,H.y+22,{t:11,n:true,a:'d'});H.y+=50;
  H.parrafo(d.costo?'El costo es aproximado. El valor final sale en la cotización.':'El valor sale en la cotización.',{t:8.5,c:GRIS});firmaPropia(P,H,f.creado_por,'Preparó el diagnóstico');
  return fin(`${ot(o)}-diagnostico-TODOHIDRAULICOS`);
}
const qrEn=(P,t,x,y,lado)=>{const q=codigoQR(t),k=lado/q.length;q.forEach((r,i)=>r.forEach((v,j)=>v&&P.caja(x+j*k,y+i*k,k+.05,k+.05,'#000000')))};
async function pdfManguera(f){
  const P=lapiz(),d=f.datos,cod='M-'+f.id.slice(0,6).toUpperCase();P.nueva();
  for(let i=0;i<4;i++){const y=30+i*190;P.caja(30,y,535,172,'#11151b');P.caja(33,y+3,529,166,'#ffffff');P.caja(33,y+3,12,166,'#ffc400');qrEn(P,`${location.origin}/?manguera=${cod}`,430,y+22,112);P.texto('TODOHIDRAULICOS',60,y+30,{t:13,n:true});P.texto(f.titulo,60,y+58,{t:20,n:true,max:355});
    [`Presión de trabajo: ${numero(d.presion)} psi`,`Largo: ${numero(d.largo)} cm · ${d.terminales}`,`Armada el ${fechaDia(f.fecha)}${f.hasta?` · Cambiar el ${fechaDia(f.hasta)}`:''}`,'WhatsApp 315 854 0467'].forEach((t,k)=>P.texto(t,60,y+84+k*19,{t:11,max:355}));P.texto(cod,486,y+150,{t:11,n:true,a:'c'})}
  return archivoPdf(P,'Etiqueta de manguera TODOHIDRAULICOS','Etiqueta-'+cod);
}
const hojaCodigo=(grande,chico,enlace,nota,archivo)=>{const P=lapiz();P.nueva();P.caja(0,0,595,120,'#0b0f17');P.caja(0,120,595,8,'#ffc400');P.texto('TODOHIDRAULICOS',297,75,{t:34,n:true,c:'#ffffff',a:'c'});P.texto(grande,297,190,{t:30,n:true,a:'c',max:520});P.texto(chico,297,220,{t:14,a:'c',max:520});qrEn(P,enlace,117,260,360);P.texto(nota,297,665,{t:15,a:'c',max:520});P.texto('WhatsApp 315 854 0467 · Neiva, Huila',297,700,{t:13,a:'c'});return archivoPdf(P,grande+' TODOHIDRAULICOS',archivo)};
const pdfCanal=async f=>hojaCodigo('Escríbanos o agende','Reparación hidráulica, repuestos y servicio en campo',`${location.origin}/?origen=${encodeURIComponent(f.datos.codigo2.toLowerCase())}`,'Apunte con la cámara del celular','Codigo-'+f.datos.codigo2);
const pdfCodigoLista=async f=>hojaCodigo(f.titulo,FICHA[f.tipo].uno,`${location.origin}/panel#lista-${f.tipo}`,'Escanee para hacer la revisión (solo el equipo)','Codigo-'+plano(f.titulo).replace(/\W+/g,'-'));
async function pdfLetrero(grande,que,porque){const P=lapiz();P.nueva();P.caja(0,0,595,842,'#b3261e');P.caja(24,24,547,794,'#ffffff');P.caja(24,24,547,250,'#b3261e');P.texto(grande,297,180,{t:88,n:true,c:'#ffffff',a:'c'});P.texto(que,297,370,{t:34,n:true,a:'c',max:510});P.texto(porque,297,430,{t:20,a:'c',max:510});P.texto('Desde: '+fechaDia(HOY()),297,500,{t:18,a:'c'});P.texto('No la prenda hasta que quien la apagó lo autorice.',297,560,{t:16,a:'c',max:510});P.texto('TODOHIDRAULICOS',297,770,{t:22,n:true,a:'c'});return archivoPdf(P,grande,'Letrero-'+plano(que).replace(/\W+/g,'-'))}
let listaPedida=(location.hash.match(/^#lista-([a-z]+)$/)||[])[1];
MODULOS.push([()=>{if(!listaPedida||!rol||desconectado)return;const t=listaPedida;listaPedida=null;history.replaceState(null,'',location.pathname);if(REGLA[t]&&libroPuede(t))setTimeout(()=>abrirLista(t))},[]]);

// ---------- Mensaje a un grupo, uno por uno ----------
function enviarGrupo(f){
  const l=renglones(f.datos.nombres).map(n=>[n,contactos.find(c=>plano(c.nombre)===plano(n))||ordenes.find(o=>plano(o.nombre)===plano(n))]);
  detalle('Enviar a '+f.titulo,[['Clientes',String(l.length)]],[],el('div',{className:'lista'},...l.map(([n,c])=>c?fichita(n,'',[c.telefono],wa(c.telefono,`Hola, ${n}. ${f.datos.mensaje} TODOHIDRAULICOS.`)):fichita(n,'',['No tiene teléfono guardado. Escriba el nombre igual al de Clientes.']))),el('p',{className:'nota',textContent:'Escríbale solo a quien aceptó recibir mensajes.'}));
}
function verConsulta(f){
  const k=Object.keys(ANALISIS).find(k=>plano(ANALISIS[k][0])===plano(f.datos.cual.trim()))||Object.keys(ANALISIS).find(k=>plano(ANALISIS[k][0]).includes(plano(f.datos.cual.trim())));
  if(!k){tostar('No encuentro ese análisis. Escriba el nombre como sale en la pantalla.');return}
  analisisDe=k;$('#periodoanalisis').value=plano(f.datos.periodo2);$('#fechaanalisis').value=HOY();ver('analisis');scrollTo(0,0);
}

// ---------- Se conecta con cada lista ----------
for(const t of NUEVAS){
  const c=FICHA[t],x=REGLA[t].x7,mas0=c.mas,campos0=c.campos,firma1=f=>boton(f.datos.trazo?'Firmar de nuevo':'Firmar',()=>pedirTrazo(f,c.uno,x.firma+' firma con el dedo',true));
  if(x.foto)CON_ADJUNTOS.add(t);
  if(x.defecto)c.campos=(f,e)=>campos0(f,f?e:{...e,datos:{...x.defecto,...e?.datos}});
  c.mas=f=>[...f.estado==='anulada'?[]:[...x.puntos&&f.estado==='activa'?[boton('Marcar en el dibujo',()=>marcarEn(f,x),'fuerte')]:[],...x.firma?[firma1(f)]:[]],...mas0(f),...x.sinhoja||f.estado==='anulada'?[]:[boton('PDF',()=>crearArchivo(()=>pdfHoja(f),$('#fallo')))]];
  c.propia=c.mas;c.lee=f=>[...x.foto?botonesAdjunto(f):[],...x.lee?botonesLeer(f,x):[],...x.sinhoja?[]:[boton('PDF',()=>crearArchivo(()=>pdfHoja(f),$('#fallo')))]];
  c.dibuja=f=>{let d=null;try{d=x.dibujo?.(f.datos)}catch{/* faltan medidas */}return [...d?[d]:[],...verMarcas(f),...x.marca?chulosDe(f,x):[],...verTrazo(f)]};
}

// ---------- Dentro de la orden: lo nuevo se agrega por áreas ----------
const DEORDEN=NUEVAS.filter(t=>REGLA[t].p.some(q=>q.k==='orden'));for(const t of DEORDEN)MASDE.add(t);
function nuevaEnOrden(t,o){
  const maq=[o.equipo,o.marca,o.modelo].filter(Boolean).join(' ').slice(0,120),q=REGLA[t].p.find(x=>x.k==='titulo'),d={orden:o.id};
  for(const [k,v] of [['cliente',o.nombre],['telefono',o.telefono],['maquina',maq]])if(REGLA[t].p.some(x=>x.k===k))d[k]=v;
  pedirFicha(t,null,{titulo:q.tipo==='c'?o.nombre:/^(Equipo|Motor|Máquina|Tipo de máquina|Qué se va a mover)/.test(q.t)?maq:'',datos:d});
}
function agregarAOrden(o){
  const g=ORDENAREAS.map(a=>[a,DEORDEN.filter(t=>REGLA[t].area===a&&libroCrea(t))]).filter(x=>x[1].length),b=el('input',{type:'search',autocomplete:'off'}),caja=el('div');
  const pinta=()=>{const q=plano(b.value.trim());caja.replaceChildren(...g.map(([a,l])=>[a,l.filter(t=>!q||plano(FICHA[t].uno+' '+FICHA[t].otros+' '+a).includes(q))]).filter(x=>x[1].length).map(([a,l],i)=>el('details',{className:'li-tema',open:!!q||!i},el('summary',{textContent:`${a} (${l.length})`}),el('div',{className:'li-botones'},...l.map(t=>boton(FICHA[t].uno,()=>{X.close();nuevaEnOrden(t,o)}))))))};
  b.addEventListener('input',pinta);pinta();detalle('Agregar a '+ot(o),[],[],el('label',{},'Buscar',b),caja);
}
const avisosOrden=o=>fichas.filter(f=>f.estado==='activa'&&f.datos.orden===o.id&&REGLA[f.tipo]?.x7.alerta&&libroPuede(f.tipo)).map(f=>`${FICHA[f.tipo].uno}: ${f.titulo}${f.datos.proteccion?`. Use ${f.datos.proteccion}`:''}`);
