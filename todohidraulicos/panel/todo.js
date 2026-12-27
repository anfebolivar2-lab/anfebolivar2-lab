// Archivo armado por scripts/unir-panel.mjs. No lo cambie a mano: cambie los originales
// ===== comun.js
// Lo que comparten la página y el panel: fechas de Colombia y conexión con la base de datos
// La clave es pública por diseño: los permisos los pone la base de datos
const BD='https://wpmeaytoaelkgdtlgcfn.supabase.co',CLAVE_PUBLICA='sb_publishable_JrctF5ci2UYOga_jSbCL0w_4CBglUec';
const HORAS={'08:00':'8:00 a. m.','10:00':'10:00 a. m.','14:00':'2:00 p. m.','16:00':'4:00 p. m.'};
const DIA=864e5;
const clave=f=>f.toISOString().slice(0,10);
function festivos(a){
  const f=(m,d)=>new Date(Date.UTC(a,m-1,d));
  const mas=(x,n)=>new Date(+x+n*DIA);
  const lunes=x=>mas(x,(8-x.getUTCDay())%7);
  const g=a%19,s=Math.floor(a/100),h=(s-Math.floor(s/4)-Math.floor((8*s+13)/25)+19*g+15)%30;
  const i=h-Math.floor(h/28)*(1-Math.floor(29/(h+1))*Math.floor((21-g)/11));
  const l=i-(a+Math.floor(a/4)+i+2-s+Math.floor(s/4))%7,mes=3+Math.floor((l+40)/44);
  const pascua=f(mes,l+28-31*Math.floor(mes/4));
  return new Set([f(1,1),f(5,1),f(7,20),f(8,7),f(12,8),f(12,25),
    ...[[1,6],[3,19],[6,29],[8,15],[10,12],[11,1],[11,11]].map(([m,d])=>lunes(f(m,d))),
    ...[-3,-2,43,64,71].map(n=>mas(pascua,n))].map(clave));
}
const fecha=(f,o)=>new Intl.DateTimeFormat('es-CO',{timeZone:'UTC',...o}).format(f);
const mayus=t=>t[0].toUpperCase()+t.slice(1);
const hoy=new Date(clave(new Date(Date.now()-5*36e5)));
const horasDe=f=>Object.keys(HORAS).slice(0,f.getUTCDay()===6?2:4);
// Horario de la oficina: lunes a viernes de 8 a 6 y sábados de 8 a 1. Domingos y festivos no abre
// Un día puede tener horario especial: lo pone la empresa en el panel, en «Avisos y promociones en la página»
let HORARIOS=[];try{const l=JSON.parse(sessionStorage.getItem('th-horarios')||'[]');if(Array.isArray(l))HORARIOS=l}catch{/* sin horarios especiales */}
const horariosEspeciales=l=>{HORARIOS=l.filter(x=>x.dia&&(x.cerrado===true||x.abre&&x.cierra)).map(({dia,abre,cierra,cerrado})=>({dia,abre,cierra,cerrado}));try{sessionStorage.setItem('th-horarios',JSON.stringify(HORARIOS))}catch{/* no deja guardar */}};
function horario(ahora=Date.now()){
  const aHora=x=>{const [a,b]=String(x).split(':');return +a+(+b||0)/60},dice=x=>{const a=Math.floor(x),m=Math.round((x-a)*60),d=a%12||12;return `${d===1?'la':'las'} ${d}${m?':'+String(m).padStart(2,'0'):''} ${a<12?'a. m.':'p. m.'}`};
  const t=new Date(ahora-5*36e5),h=t.getUTCHours()+t.getUTCMinutes()/60,de=f=>{const d=f.getUTCDay(),e=HORARIOS.find(x=>x.dia===clave(f));return e?e.cerrado===true?null:[aHora(e.abre),aHora(e.cierra)]:!d||festivos(f.getUTCFullYear()).has(clave(f))?null:[8,d===6?13:18]};
  const c=de(t);if(c&&h>=c[0]&&h<c[1])return {abierto:true,texto:`Abierto ahora. Cierra a ${dice(c[1])}`};
  let n=0,f=t;if(!(c&&h<c[0]))do{n++;f=new Date(+t+n*DIA)}while(!de(f)&&n<60);
  return {abierto:false,texto:`Cerrado ahora. Abre ${n===0?'hoy':n===1?'mañana':'el '+fecha(f,{weekday:'long'})} a ${dice((de(f)||[8])[0])}`};
}
;
// ===== qr.js
// Código QR hecho en el celular: lo usan el panel, la cuenta del cliente y la etiqueta del operador
// Tamaño fijo (versión 4, corrección media): alcanza para una dirección de hasta 62 letras
function codigoQR(texto){
  const b=new TextEncoder().encode(texto),N=33;if(b.length>62)throw new Error('largo');
  const bits=[],pon=(v,n)=>{while(n--)bits.push(v>>n&1)};
  pon(4,4);pon(b.length,8);b.forEach(x=>pon(x,8));pon(0,Math.min(4,512-bits.length));while(bits.length%8)bits.push(0);
  const datos=[];for(let i=0;i<bits.length;i+=8)datos.push(parseInt(bits.slice(i,i+8).join(''),2));for(let i=0;datos.length<64;i++)datos.push(i%2?17:236);
  const ex=[],lg=[];for(let i=0,x=1;i<255;i++){ex[i]=x;lg[x]=i;x=x<<1^(x>127?285:0)}
  const por=(a,c)=>a&&c?ex[(lg[a]+lg[c])%255]:0;let gen=[1];for(let i=0;i<18;i++){const s=Array(gen.length+1).fill(0);gen.forEach((c,j)=>{s[j]^=c;s[j+1]^=por(c,ex[i])});gen=s}
  const bloque=d=>{const r=[...d,...Array(18).fill(0)];for(let i=0;i<32;i++){const c=r[i];if(c)gen.forEach((g,j)=>{r[i+j]^=por(g,c)})}return r.slice(32)};
  const p=[datos.slice(0,32),datos.slice(32)],c=p.map(bloque),todo=[];for(let i=0;i<32;i++)todo.push(p[0][i],p[1][i]);for(let i=0;i<18;i++)todo.push(c[0][i],c[1][i]);
  const m=Array.from({length:N},()=>Array(N).fill(null)),cuadro=(y,x,r,f)=>{for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(m[y+i]?.[x+j]!==undefined)m[y+i][x+j]=f(Math.max(Math.abs(i),Math.abs(j)))};
  for(let i=8;i<N-8;i++)m[6][i]=m[i][6]=+(i%2===0);
  for(const [y,x] of [[3,3],[3,N-4],[N-4,3]])cuadro(y,x,4,d=>+(d!==2&&d!==4));cuadro(26,26,2,d=>+(d!==1));m[N-8][8]=1;
  // Formato: corrección media con máscara 0
  const f=0b101010000010010;for(let i=0;i<15;i++){const v=f>>i&1;if(i<6)m[i][8]=v;else if(i<8)m[i+1][8]=v;else m[N-15+i][8]=v;if(i<8)m[8][N-1-i]=v;else if(i===8)m[8][7]=v;else m[8][14-i]=v}
  let k=0;for(let x=N-1,sube=true;x>0;x-=2,sube=!sube){if(x===6)x--;for(let i=0;i<N;i++){const y=sube?N-1-i:i;for(const z of [x,x-1])if(m[y][z]===null){const v=k<800?todo[k>>3]>>(7-k%8)&1:0;k++;m[y][z]=v^+((y+z)%2===0)}}}
  return m;
}
;
// ===== panel/tablero.js
// Tablero: indicadores y gráficas hechas con los mismos datos de visitas y órdenes
const MESES=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const MESES_LARGOS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const tab={anio:null,mes:-1,tablas:false};
const pesos=n=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n);
const corto=n=>n>=1e6?'$'+(n/1e6).toLocaleString('es-CO',{maximumFractionDigits:1})+' M':n>=1e3?'$'+Math.round(n/1e3).toLocaleString('es-CO')+' mil':'$'+n;
const enBogota=t=>clave(new Date(+new Date(t)-5*36e5));
const quien=x=>principal(x.telefono.replace(/\D/g,'').slice(-10));
function svg(tag,datos={},...hijos){
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(datos))e.setAttribute(k,v);
  e.append(...hijos);
  return e;
}
const letra=(x,y,t,ancla='middle',clase='')=>svg('text',{x,y,'text-anchor':ancla,class:clase},t);
// Marca con aviso al pasar el mouse, tocar o llegar con el teclado
function marca(nodo,valor,nombre){
  nodo.setAttribute('tabindex','0');nodo.setAttribute('role','img');nodo.setAttribute('aria-label',`${nombre}: ${valor}`);nodo.classList.add('dato');
  const g=$('#globo');
  const ver=()=>{
    g.replaceChildren(el('b',{textContent:valor}),el('span',{textContent:nombre}));g.hidden=false;
    const r=nodo.getBoundingClientRect(),a=g.offsetWidth;
    g.style.left=Math.max(8,Math.min(innerWidth-a-8,r.left+r.width/2-a/2))+'px';
    g.style.top=Math.max(8,r.top-g.offsetHeight-8)+'px';
  };
  const quitar=()=>{g.hidden=true};
  for(const e of ['pointerenter','focus'])nodo.addEventListener(e,ver);
  for(const e of ['pointerleave','blur'])nodo.addEventListener(e,quitar);
  return nodo;
}
const arriba=(x,y,w,h)=>{const r=Math.min(4,w/2,h);return `M${x} ${y+h}V${y+r}Q${x} ${y} ${x+r} ${y}H${x+w-r}Q${x+w} ${y} ${x+w} ${y+r}V${y+h}Z`};
const derecha=(x,y,w,h)=>{const r=Math.min(4,h/2,w);return `M${x} ${y}H${x+w-r}Q${x+w} ${y} ${x+w} ${y+r}V${y+h-r}Q${x+w} ${y+h} ${x+w-r} ${y+h}H${x}Z`};
const DIBUJO={
  columnas({etiquetas,series,formato,apagado}){
    const s=svg('svg',{viewBox:'0 0 360 200'}),paso=348/etiquetas.length,ancho=Math.min(24,paso*.66);
    const total=etiquetas.map((_,i)=>series.reduce((a,x)=>a+x.valores[i],0)),max=Math.max(...total);
    s.append(svg('line',{x1:6,x2:354,y1:172,y2:172,class:'eje'}));
    etiquetas.forEach((t,i)=>{
      const x=6+paso*i+(paso-ancho)/2,g=svg('g',apagado?.(i)?{class:'apagado'}:{});let y=172;
      series.forEach((z,k)=>{
        const v=z.valores[i];if(!v)return;
        const h=Math.max(3,v/max*140),ultima=!series.slice(k+1).some(q=>q.valores[i]);
        y-=h;
        const alto=h-(ultima?0:2);
        g.append(marca(svg('path',{d:ultima?arriba(x,y,ancho,alto):`M${x} ${y+2}h${ancho}v${alto}h${-ancho}Z`,class:z.color}),formato(v),(z.nombre?z.nombre+', ':'')+t));
      });
      if(total[i])g.append(letra(x+ancho/2,y-6,formato(total[i]),'middle','valor'));
      g.append(letra(x+ancho/2,190,t));s.append(g);
    });
    return s;
  },
  barras({etiquetas,series,formato}){
    const v=series[0].valores,alto=Math.max(200,etiquetas.length*27+10),s=svg('svg',{viewBox:`0 0 360 ${alto}`}),max=Math.max(...v),paso=(alto-10)/etiquetas.length,b=Math.min(18,paso*.6);
    s.append(svg('line',{x1:146,x2:146,y1:4,y2:alto-4,class:'eje'}));
    etiquetas.forEach((t,i)=>{
      const y=5+paso*i+(paso-b)/2,w=v[i]?Math.max(3,v[i]/max*156):0,c=t.length>22?t.slice(0,21)+'…':t;
      s.append(letra(140,y+b/2+4,c,'end'));
      if(w)s.append(marca(svg('path',{d:derecha(146,y,w,b),class:series[0].color}),formato(v[i]),t));
      s.append(letra(152+w,y+b/2+4,formato(v[i]),'start','valor'));
    });
    return s;
  },
  linea({etiquetas,series,formato,apagado}){
    const v=series[0].valores,s=svg('svg',{viewBox:'0 0 360 200'}),max=Math.max(...v),paso=348/etiquetas.length;
    const p=v.map((n,i)=>[6+paso*(i+.5),172-n/max*135]),mayor=v.indexOf(max),ultimo=v.findLastIndex(n=>n);
    s.append(svg('line',{x1:6,x2:354,y1:172,y2:172,class:'eje'}),svg('path',{d:`M${p[0][0]} 172L${p.map(q=>q.join(' ')).join('L')}L${p.at(-1)[0]} 172Z`,class:series[0].color+' area'}),svg('path',{d:'M'+p.map(q=>q.join(' ')).join('L'),class:'trazo '+series[0].color}));
    p.forEach(([x,y],i)=>{
      const g=svg('g',apagado?.(i)?{class:'apagado'}:{});
      g.append(marca(svg('g',{},svg('rect',{x:x-paso/2,y:20,width:paso,height:152,class:'toque'}),svg('circle',{cx:x,cy:y,r:4.5,class:'punto '+series[0].color})),formato(v[i]),etiquetas[i]),letra(x,190,etiquetas[i]));
      if(i===mayor||i===ultimo&&Math.abs(i-mayor)>2)g.append(letra(Math.max(34,Math.min(326,x)),y-10,corto(v[i]),'middle','valor'));
      s.append(g);
    });
    return s;
  },
  dona({etiquetas,series,formato}){
    const v=series[0].valores,suma=v.reduce((a,b)=>a+b,0),s=svg('svg',{viewBox:'0 0 360 200'});
    let desde=0;
    const punto=(r,a)=>`${100+r*Math.sin(a)} ${100-r*Math.cos(a)}`;
    v.forEach((n,i)=>{
      if(n){
        const parte=n/suma,hasta=desde+parte*2*Math.PI,pct=Math.round(parte*100)+' %';
        const fin=parte===1?hasta-.0001:hasta,g=parte>.5?1:0;
        s.append(marca(svg('path',{d:`M${punto(82,desde)}A82 82 0 ${g} 1 ${punto(82,fin)}L${punto(48,fin)}A48 48 0 ${g} 0 ${punto(48,desde)}Z`,class:'gajo '+series[0].colores[i]}),`${formato(n)} (${pct})`,etiquetas[i]));
        desde=hasta;
      }
      const y=52+i*32;
      s.append(svg('rect',{x:204,y:y-10,width:12,height:12,rx:3,class:series[0].colores[i]}),letra(224,y,etiquetas[i],'start'),letra(354,y,formato(n),'end','valor'));
    });
    s.append(letra(100,98,formato(suma),'middle','suma'),letra(100,116,'visitas'));
    return s;
  }
};
function tabla({etiquetas,series,formato}){
  const f=(c,t)=>el('tr',{},...t.map((x,i)=>el(c||!i?'th':'td',{textContent:x,scope:c?'col':i?'':'row'})));
  return el('table',{},el('thead',{},f(true,['',...series.map(s=>s.nombre||'Cantidad')])),el('tbody',{},...etiquetas.map((t,i)=>f(false,[t,...series.map(s=>formato(s.valores[i]))]))));
}
function grafica(titulo,tipo,datos){
  const d={formato:n=>n.toLocaleString('es-CO'),...datos},hay=d.series.some(s=>s.valores.some(Boolean)),c=el('article',{className:'grafica'},el('h2',{textContent:titulo}));
  if(!hay)c.append(el('p',{className:'sindatos',textContent:'Sin datos todavía'}));
  else if(tab.tablas)c.append(tabla(d));
  else{
    const s=DIBUJO[tipo](d);s.setAttribute('role','group');s.setAttribute('aria-label',titulo);c.append(s);
    if(d.series.length>1)c.append(el('p',{className:'leyenda'},...d.series.map(x=>el('span',{},svg('svg',{viewBox:'0 0 12 12',width:12,height:12,'aria-hidden':'true'},svg('rect',{width:12,height:12,rx:3,class:x.color})),x.nombre))));
  }
  return c;
}
// Agrupa y deja los más frecuentes; el resto va en «Otros»
function frecuentes(lista,max=6){
  const m=new Map();
  for(const x of lista){const t=mayus(x.equipo.trim()),k=plano(t),v=m.get(k)||[t,0];v[1]++;m.set(k,v)}
  const o=[...m.values()].sort((a,b)=>b[1]-a[1]),suelto=x=>plano(x[0])==='otro',con=o.filter(x=>!suelto(x)),r=con.slice(0,max);
  const otros=[...con.slice(max),...o.filter(suelto)].reduce((a,b)=>a+b[1],0);
  if(otros)r.push(['Otros',otros]);
  return r;
}
function medir(V,R,actos,anio,mes){
  const entra=d=>d?.slice(0,4)===anio&&(mes<0||+d.slice(5,7)-1===mes);
  const v=V.filter(x=>entra(x.dia)),r=R.filter(x=>entra(x.dia)),s=R.filter(x=>x.estado==='entregado'&&entra(x.sale));
  const cuenta=e=>v.filter(x=>x.estado===e).length,pct=n=>v.length?Math.round(n/v.length*100)+' %':'—';
  const dias=s.map(o=>(new Date(o.entregada_en)-new Date(o.creada_en))/DIA),prom=dias.length?dias.reduce((a,b)=>a+b,0)/dias.length:null;
  const cobrado=s.reduce((a,o)=>a+(o.valor||0),0),parte=n=>v.length?n/v.length:null,si=cuenta('confirmada')+cuenta('terminada');
  const recibido=ingresos().filter(p=>entra(enBogota(p.creado_en))).reduce((a,p)=>a+p.valor,0),porCobrar=deudas().reduce((a,x)=>a+x.saldo,0);
  // [nombre, texto en pantalla, valor exacto, formato para Excel]
  const indicadores=[
    ['Visitas pedidas',v.length,v.length],['Visitas aceptadas',pct(si),parte(si),'pct'],['Visitas canceladas',pct(cuenta('cancelada')),parte(cuenta('cancelada')),'pct'],
    ['Clientes',new Set(actos.filter(x=>entra(x.dia)).map(quien)).size],['Equipos recibidos',r.length],['Equipos entregados',s.length],
    ['Días en taller',prom===null?'—':prom.toLocaleString('es-CO',{maximumFractionDigits:1}),prom,'dec'],['Valor de trabajos',corto(cobrado),cobrado,'pesos'],['Dinero recibido',corto(recibido),recibido,'pesos'],['Por cobrar hoy',corto(porCobrar),porCobrar,'pesos']
  ].map(([t,n,x=n,f])=>[t,n,x,f]);
  return {v,r,s,cuenta,indicadores};
}
function pintarTablero(){
  if(vista!=='tablero')return;
  setTimeout(pintarNotasGrafica,0);
  const V=visitas.map(v=>({...v,dia:v.fecha})),R=ordenes.filter(o=>o.estado!=='anulado').map(o=>({...o,dia:enBogota(o.creada_en),sale:o.entregada_en&&enBogota(o.entregada_en)}));
  const anios=[...new Set([HOY().slice(0,4),...V.map(v=>v.dia.slice(0,4)),...R.flatMap(o=>[o.dia,o.sale]).filter(Boolean).map(d=>d.slice(0,4))])].sort();
  if(!anios.includes(tab.anio))tab.anio=HOY().slice(0,4);
  const ficha=(t,si,hacer)=>{const b=boton(t,()=>{hacer();pintarTablero()});b.setAttribute('aria-pressed',si);return b};
  const foco=document.activeElement?.closest?.('.filtro')&&[document.activeElement.parentNode.id,document.activeElement.textContent];
  $('#anios').replaceChildren(...anios.map(a=>ficha(a,a===tab.anio,()=>{tab.anio=a})));
  $('#losmeses').replaceChildren(...['Todo el año',...MESES].map((m,i)=>ficha(m,tab.mes===i-1,()=>{tab.mes=i-1})));
  if(foco)[...document.getElementById(foco[0]).children].find(b=>b.textContent===foco[1])?.focus();
  $('#vertablas').textContent=tab.tablas?'Ver gráficas':'Ver tablas';
  const esAnio=d=>d?.slice(0,4)===tab.anio,mesDe=d=>+d.slice(5,7)-1;
  const apagado=tab.mes<0?null:i=>i!==tab.mes;
  const porMes=(l,campo='dia',suma=()=>1)=>MESES.map((_,i)=>l.filter(x=>esAnio(x[campo])&&mesDe(x[campo])===i).reduce((a,x)=>a+suma(x),0));
  // Un cliente es un teléfono; es nuevo en el mes de su primera visita o equipo
  const actos=[...V.filter(x=>x.estado!=='cancelada'),...R],primera=new Map();
  for(const x of actos){const k=quien(x),m=x.dia.slice(0,7);if(!primera.has(k)||m<primera.get(k))primera.set(k,m)}
  const clientes=nuevo=>MESES.map((_,i)=>{const m=`${tab.anio}-${String(i+1).padStart(2,'0')}`;return new Set(actos.filter(x=>x.dia.slice(0,7)===m&&(primera.get(quien(x))===m)===nuevo).map(quien)).size});
  const {v,r,s,cuenta,indicadores}=medir(V,R,actos,tab.anio,tab.mes);
  $('#indicadores').replaceChildren(...indicadores.map(([t,n])=>el('div',{},el('span',{textContent:t}),el('b',{textContent:n}))));
  const tipos=frecuentes([...v,...r.filter(o=>!o.visita_id)]),estados=['terminada','cancelada','confirmada','solicitada'],hs=Object.keys(HORAS);
  const debe=deudas(),mayores=porCliente(debe).slice(0,6);
  const vendido=new Map();
  for(const m of vendidas()){const d=enBogota(m.creado_en);if(esAnio(d)&&(tab.mes<0||mesDe(d)===tab.mes)){const x=vendido.get(m.producto_id)||{p:producto(m.producto_id),valor:0,cantidad:0};x.valor+=m.valor;x.cantidad+=m.cantidad;vendido.set(m.producto_id,x)}}
  const masVendidos=[...vendido.values()].sort((a,b)=>b.valor-a.valor);
  const graficas=[
    ['Visitas por mes','columnas',{etiquetas:MESES,series:[{color:'amarillo',valores:porMes(V)}],apagado}],
    ['Tipo de equipo','barras',{etiquetas:tipos.map(t=>t[0]),series:[{color:'amarillo',valores:tipos.map(t=>t[1])}]}],
    ['Estado de las visitas','dona',{etiquetas:estados.map(e=>NOMBRES[e]),series:[{colores:['amarillo','naranja','agua','azul'],valores:estados.map(cuenta)}]}],
    ['Valor de trabajos por mes','linea',{etiquetas:MESES,series:[{nombre:'Pesos',color:'amarillo',valores:porMes(R.filter(o=>o.estado==='entregado'),'sale',o=>o.valor||0)}],formato:pesos,apagado}],
    ['Equipos recibidos por mes','columnas',{etiquetas:MESES,series:[{color:'amarillo',valores:porMes(R)}],apagado}],
    ['Equipos por estado','barras',{etiquetas:PASOS.map(p=>TALLER[p]),series:[{color:'amarillo',valores:PASOS.map(p=>r.filter(o=>o.estado===p).length)}]}],
    ['Clientes nuevos y que vuelven','columnas',{etiquetas:MESES,series:[{nombre:'Nuevos',color:'amarillo',valores:clientes(true)},{nombre:'Vuelven',color:'azul',valores:clientes(false)}],apagado}],
    ['Horas más pedidas','columnas',{etiquetas:hs.map(h=>HORAS[h]),series:[{color:'amarillo',valores:hs.map(h=>v.filter(x=>x.hora===h).length)}]}],
    ['Días más pedidos','columnas',{etiquetas:['Lun','Mar','Mié','Jue','Vie','Sáb'],series:[{color:'amarillo',valores:[1,2,3,4,5,6].map(d=>v.filter(x=>new Date(x.fecha).getUTCDay()===d).length)}]}],
    ['Dinero recibido por mes','linea',{etiquetas:MESES,series:[{nombre:'Pesos',color:'agua',valores:porMes(ingresos().map(p=>({...p,dia:enBogota(p.creado_en)})),'dia',p=>p.valor)}],formato:pesos,apagado}],
    ['Quién debe más (hoy)','barras',{etiquetas:mayores.map(x=>x.nombre),series:[{nombre:'Pesos',color:'naranja',valores:mayores.map(x=>x.saldo)}],formato:corto}],
    ['Productos más vendidos','barras',{etiquetas:masVendidos.slice(0,6).map(x=>x.p.nombre),series:[{nombre:'Pesos',color:'azul',valores:masVendidos.slice(0,6).map(x=>x.valor)}],formato:corto}]
  ];
  $('#graficas').replaceChildren(...graficas.map(g=>grafica(...g)));
  // Lo mismo que se ve es lo que se lleva al PDF y al Excel
  const antes=tab.mes<0?[String(tab.anio-1),-1]:tab.mes?[tab.anio,tab.mes-1]:[String(tab.anio-1),11],previo=medir(V,R,actos,...antes);
  const periodo=(a,m)=>m<0?a:MESES_LARGOS[m]+' de '+a,dd=n=>String(n).padStart(2,'0'),m1=tab.mes<0?1:tab.mes+1,m2=tab.mes<0?12:m1;
  tab.informe={periodo:mayus(periodo(tab.anio,tab.mes)),anterior:previo.v.length+previo.r.length+previo.s.length?periodo(...antes):null,desde:`01/${dd(m1)}/${tab.anio}`,hasta:`${new Date(Date.UTC(tab.anio,m2,0)).getUTCDate()}/${dd(m2)}/${tab.anio}`,
    archivo:'TODOHIDRAULICOS-informe-'+tab.anio+(tab.mes<0?'':'-'+dd(m1)),indicadores:indicadores.map((x,i)=>[...x.slice(0,4),previo.indicadores[i][1]]),graficas,visitas:v,equipos:R.filter(o=>r.includes(o)||s.includes(o)),recibidos:r,entregados:s,cuenta,cartera:debe,
    masVendidos,pagos:ingresos().filter(p=>esAnio(enBogota(p.creado_en))&&(tab.mes<0||mesDe(enBogota(p.creado_en))===tab.mes)),tecnicos:rendimiento(r,s)};
}
;
// ===== panel/robot.js
// «No soy un robot»: frena a los programas que prueban muchas claves. Lo revisa Supabase, no esta página.
// La clave del sitio es pública (la secreta solo va en Supabase). Vacía: apagado
const CLAVE_ROBOT='0x4AAAAAAHBt5ce_OYni_cbj';
const RUTA_ROBOT=/^\/auth\/v1\/(token\?grant_type=password|recover|passkeys\/authentication\/options)/,FALLO_ROBOT='No se pudo confirmar que no es un robot. Intente de nuevo.';
let bajaRobot=null;
// El programa de Cloudflare solo se baja cuando hay que mostrar la casilla
const traerRobot=()=>bajaRobot??=new Promise((si,no)=>{
  const s=el('script',{src:'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',async:true}),mal=()=>{s.remove();bajaRobot=null;no(new Error('sin_robot'))};
  s.onload=()=>window.turnstile?si(window.turnstile):mal();s.onerror=mal;document.head.append(s);
});
// La casilla normal mide 300 de ancho; en pantallas angostas va la pequeña
const ponerRobot=(t,caja,al,mal)=>t.render(caja,{sitekey:CLAVE_ROBOT,language:'es',theme:$('#entrar').offsetParent||document.documentElement.classList.contains('claro')?'light':'dark',size:caja.clientWidth<300?'compact':'flexible',callback:al,'error-callback':()=>{mal?.();return true},'expired-callback':()=>al('')});
// En la entrada la casilla queda a la vista, lista antes de tocar «Entrar»
let casilla=null,permisoRobot='',esperaRobot=null;
function verRobot(){
  if(!CLAVE_ROBOT||casilla!==null)return;casilla='';$('#humano').hidden=false;
  traerRobot().then(t=>{casilla=ponerRobot(t,$('#humano'),v=>{permisoRobot=v;if(v)esperaRobot?.(v)})},()=>{casilla=null;$('#humano').hidden=true});
}
const conLimite=(p,ms)=>new Promise((si,no)=>{const r=setTimeout(()=>no(Object.assign(new Error('robot'),{estado:403,texto:'Marque la casilla para confirmar que no es un robot.'})),ms);p.then(v=>{clearTimeout(r);si(v)},x=>{clearTimeout(r);no(x)})});
async function permisoHumano(){
  let t;try{t=await traerRobot()}catch(x){if(await hayRed())throw Object.assign(x,{estado:403,texto:'No cargó la casilla «No soy un robot». Revise que nada la bloquee en su navegador e intente de nuevo.'});throw x}
  if($('#entrar').offsetParent){
    verRobot();
    try{return permisoRobot||await conLimite(new Promise(s=>{esperaRobot=s}),45000)}
    // Cada permiso sirve una sola vez
    finally{esperaRobot=null;permisoRobot='';if(casilla)setTimeout(()=>t.reset(casilla),0)}
  }
  // En lo demás se pregunta en un cuadro que se cierra solo
  const D=$('#robot'),caja=el('div');let id;D.querySelector('.casilla').replaceChildren(caja);D.showModal();
  try{return await conLimite(new Promise((si,no)=>{const mal=()=>no(Object.assign(new Error('robot'),{estado:403,texto:FALLO_ROBOT}));D.onclose=mal;id=ponerRobot(t,caja,v=>v&&si(v),mal)}),90000)}
  finally{D.onclose=null;if(id)t.remove(id);if(D.open)D.close()}
}
const conRobot=async(ruta,datos)=>CLAVE_ROBOT&&RUTA_ROBOT.test(ruta)?{...datos,gotrue_meta_security:{captcha_token:await permisoHumano()}}:datos;
addEventListener('DOMContentLoaded',()=>{new MutationObserver(()=>{if(!$('#entrada').hidden)verRobot()}).observe($('#entrada'),{attributes:true,attributeFilter:['hidden']});if(!$('#entrada').hidden)verRobot()});
;
// ===== panel/panel.js
const $=s=>document.querySelector(s);
const NOMBRES={solicitada:'Por confirmar',confirmada:'Confirmada',terminada:'Terminada',cancelada:'Cancelada'};
const TALLER={recibido:'Recibido',diagnostico:'En diagnóstico',reparacion:'En reparación',listo:'Listo para entregar',entregado:'Entregado',anulado:'Anulado'};
const PASOS=Object.keys(TALLER).slice(0,5);
const enTaller=o=>o.estado!=='entregado'&&o.estado!=='anulado';
const ot=o=>'OT-'+String(o.numero).padStart(4,'0');
const viva=v=>v.estado==='solicitada'||v.estado==='confirmada';
const largo=f=>mayus(fecha(new Date(f),{weekday:'long',day:'numeric',month:'long'}));
const HOY=()=>clave(new Date(Date.now()-5*36e5));
let sesion=null,visitas=[],bloqueos=[],ordenes=[],pagos=[],cotizas=[],equipo=[],productos=[],precios=[],movimientos=[],rol='',cargo='',permisos=null,vista='resumen',dia=HOY(),mes=dia.slice(0,7),abierta=null;
try{sesion=JSON.parse(sessionStorage.getItem('th-sesion'))}catch{/* sesión dañada: se pide entrar */}

// Todo el texto entra con textContent: lo que escribe un cliente nunca se ejecuta
function el(tag,datos={},...hijos){
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(datos))k in e&&k!=='role'?e[k]=v:e.setAttribute(k,v);
  e.append(...hijos);
  return e;
}
const boton=(texto,hacer,clase='')=>el('button',{type:'button',textContent:texto,className:clase,onclick:hacer});
const ir=(t,href)=>el('a',{className:'boton',href,textContent:t,...(href.startsWith('https')&&{target:'_blank',rel:'noopener noreferrer'})});
const vacio=t=>el('p',{className:'vacio',textContent:t});

function guardar(s){
  sesion=s&&{token:s.access_token,refresco:s.refresh_token};
  if(sesion)sessionStorage.setItem('th-sesion',JSON.stringify(sesion));else sessionStorage.removeItem('th-sesion');
}
async function pedir(metodo,ruta,datos){
  datos=await conRobot(ruta,datos);
  const r=await fetch(BD+ruta,{method:metodo,headers:{apikey:CLAVE_PUBLICA,'Content-Type':datos instanceof Blob?datos.type:'application/json',Prefer:'return=representation',...(sesion&&{Authorization:'Bearer '+sesion.token})},body:datos instanceof Blob?datos:datos&&JSON.stringify(datos),signal:AbortSignal.timeout(datos instanceof Blob?60000+Math.round(datos.size/40):15000)});
  if(r.ok&&ruta.startsWith('/storage/v1/object/authenticated/'))return r.blob();
  const t=await r.text(),j=t?JSON.parse(t):null;
  if(!r.ok)throw Object.assign(new Error(j?.message||j?.msg||''),{estado:/jwt/i.test(j?.message)?401:r.status,apagada:j?.error_code==='passkey_disabled'||j?.code==='passkey_disabled',codigo:j?.error_code||j?.code,...(j?.error_code==='captcha_failed'&&{estado:403,texto:FALLO_ROBOT})});
  return j;
}
let refrescando=null;
async function api(metodo,ruta,datos){
  if(practica&&!ruta.startsWith('/auth/'))return responderPractica(metodo,ruta,datos);
  if(viendoComo&&metodo!=='GET'&&!ruta.endsWith('/rpc/mi_nombre'))throw Object.assign(new Error('mirando'),{texto:'Está viendo como otra persona: aquí no se guarda nada.'});
  if(pideCortaPara(metodo,ruta,datos))await pasarPin();
  const previo=guardarPrevio(metodo,ruta,datos),r=await llamar(metodo,ruta,datos);alGuardar(metodo,ruta,previo);return r;
}
async function llamar(metodo,ruta,datos){
  if(desconectado)throw new Error('sin_red');
  datos=conSede(metodo,ruta,datos);
  try{return await pedir(metodo,ruta,datos)}
  catch(e){
    if(e.estado!==401||!sesion)throw e;
    refrescando??=pedir('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:sesion.refresco}).then(guardar).finally(()=>{refrescando=null});
    try{await refrescando}catch(x){if(x.estado){cerrarSesion('Su sesión venció. Entre de nuevo.')}throw x}
    return pedir(metodo,ruta,datos);
  }
}
const AVISOS={falta_aprobar:'Es una compra grande: primero la debe aprobar la administración.',ya_respondio:'Ya respondió este mes.',falta_orden:'Para sacar un producto hay que escoger la orden.',sin_saldo:'El cliente no tiene ese saldo a favor.',tiene_retorno:'Esta venta ya tiene una devolución: no se puede anular.',venta_invalida:'Esa venta ya no existe. Actualice la página.',falta_motivo:'Escriba por qué lo devuelve.',falta_telefono:'Escriba el teléfono del cliente.',cuenta_invalida:'Esa cuenta ya no está activa.',vehiculo_invalido:'Ese vehículo ya no está en la lista.',muchas_fotos:'Son máximo 4 fotos por cotización.',otra_orden:'Esa cotización es de otra orden.',en_otra_bodega:'Lo que queda está en otra bodega. Páselo primero a la Principal.',bodega_con_producto:'Esa bodega todavía tiene productos. Páselos primero a otra.',bodega_cerrada:'Esa bodega está cerrada.',bodega_principal:'«Principal» ya existe: es la bodega de siempre.',bodega_repetida:'Ya hay una bodega con ese nombre.',foto_mala:'No se pudo abrir esa foto. Pruebe con otra.',clave_mala:'La contraseña no es correcta.',persona_repetida:'Esa persona ya tiene enlace.',otra_persona:'El control de calidad lo debe hacer otra persona, no quien hizo el trabajo.',no_existe:'Ya no existe. Actualice la página.',falta_respuesta:'Escriba la respuesta antes de cerrarla.',clave_respaldo:'La contraseña no es correcta o el archivo está dañado.',pago_mayor:'El pago es mayor que lo que falta por pagar.',menor_que_pagos:'El valor no puede ser menor que lo que el cliente ya pagó.',tiene_pagos:'Esta orden tiene pagos. Anule primero los pagos.',orden_anulada:'La orden está anulada.',ya_anulado:'Ya estaba anulado.',ya_termino:'Ese recorrido ya terminó.',pedido_cerrado:'Ese pedido ya está cerrado.',de_pedido:'Esta venta es de un pedido. Anule el pedido.',sin_existencia:'No hay esa cantidad en el inventario.',devuelve_mas:'No puede devolver más de lo que se llevó.',producto_retirado:'Ese producto está retirado del inventario.',usted_mismo:'No puede quitarse a usted mismo el acceso de administrador.',acta_cerrada:'Ya está firmado: no se cambia. Puede quitarlo y hacer otro.',horas:'Revise las horas: la salida va después de la entrada y no puede ser futura.',compra_cerrada:'Esa compra ya se recibió o se anuló.',fechas:'La fecha final no puede ser antes de la inicial.',codigo_malo:'Ese código no es correcto. Escriba el que sale ahora en la aplicación.',cotizacion_cerrada:'Esa cotización ya fue respondida.',sin_permiso:'Su perfil no permite hacer ese cambio.'};
const mensaje=e=>e.texto||AVISOS[e.message]||AVISOS[e.codigo]||(e.codigo==='23505'?'Esa hora ya está ocupada.':e.estado?'No se pudo guardar el cambio. Intente de nuevo.':'No hay conexión. Revise internet e intente de nuevo.');

function cerrarSesion(texto=''){
  borrarTarjeta();quitarDias();quitarCampana();viendoComo=practica=null;$('#cinta').hidden=true;quitarDeshacer();escritos=[];eligiendo=false;elegidas.clear();
  guardar(null);visitas=[];bloqueos=[];ordenes=[];pagos=[];cotizas=[];equipo=[];productos=[];precios=[];movimientos=[];rol=cargo='';permisos=null;abierta=null;tab.informe=null;vistas=null;document.title='Panel · TODOHIDRAULICOS';
  document.querySelectorAll('.alta').forEach(f=>f.reset());limpiarFotos();faltan.clear();
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  document.querySelectorAll('.lista,.cifras,#indicadores,#graficas,.limpia').forEach(x=>x.replaceChildren());
  miCorreo=miId=miNombre=claveDebil='';usuarioActual=null;limpiarModulos();limpiarSinRed();if(MN.matches(':popover-open'))MN.hidePopover();$('#panel').hidden=true;$('#entrada').hidden=false;$('#codigo').hidden=true;verOlvido(false);$('#entrar .error').textContent=texto;
}
async function abrir(){
  // Los datos se piden de una vez con el cargo de la última entrada; la base igual decide qué entrega, y si el cargo cambió se piden de nuevo
  const guardado=localStorage.getItem('th-acceso');let antes=null,adelanto=null;try{antes=JSON.parse(guardado)}catch{/* se piden después */}
  if(antes?.nivel){cargo=antes.cargo;rol=antes.nivel;permisos=antes.permisos;adelanto=pedirDatos().catch(()=>null)}
  let yoPuedo;try{yoPuedo=await api('POST','/rest/v1/rpc/mi_acceso',{})}catch(e){await adelanto;cargo=rol='';permisos=null;throw e}
  cargo=yoPuedo?.cargo||'';sedeCuenta=yoPuedo?.sede||'neiva';rol=yoPuedo?.nivel||'';permisos=yoPuedo?.permisos||null;
  const ahora=JSON.stringify({cargo,nivel:rol,permisos});if(adelanto&&ahora!==guardado){await adelanto;adelanto=null}if(rol)localStorage.setItem('th-acceso',ahora);
  if(!rol&&await faltaCodigo())return;
  if(!rol){const h=await api('POST','/rest/v1/rpc/mi_horario',{}).catch(()=>null);cerrarSesion(h?textoHorario(h):'Este correo no tiene permiso para entrar al panel.');return}
  const puede=menuDe();document.body.dataset.sin=Object.keys(PERMITE).filter(m=>!tiene(m)).join(' ');
  $('#rol').textContent=CARGOS[cargo];document.body.dataset.rol=rol;
  armarMenu();
  if(!puede.includes(vista))vista=puede.find(v=>!['asistente','hacerinforme'].includes(v));
  const yo=api('GET','/auth/v1/user').then(u=>{$('#micorreo').textContent=miCorreo=u.email;miId=u.id;pintarRecorridos();pintarNombre();trasCargar();mirarIngresos();protegerCuenta(u);return u},()=>null);
  api('POST','/rest/v1/rpc/mi_nombre',{}).then(n=>{miNombre=n||'';pintarNombre()},()=>{});
  await cargar(adelanto);
  $('#entrada').hidden=true;$('#panel').hidden=false;ver(vista);abrirDestino();abrirPedida();
  yo.then(u=>{if(sesion&&u?.user_metadata?.temporal&&!C.open)pedirClave('Cree su propia contraseña')});
}
// La base entrega de a 1000 filas: se piden todas
async function traer(ruta){
  const filas=[];
  for(;;){const n=await api('GET',`${ruta}&limit=1000&offset=${filas.length}`);filas.push(...n);if(n.length<1000)return filas}
}
function pedirDatos(){
  const suyo=rol!=='tecnico',si=r=>suyo?r():[];
  return Promise.all([traer('/rest/v1/visitas?select=*&order=fecha.desc,hora.asc,id'),si(()=>api('GET','/rest/v1/bloqueos?select=*&fecha=gte.'+clave(new Date(Date.now()-40*DIA)))),traer('/rest/v1/ordenes?select=*&order=numero.desc'),si(()=>traer('/rest/v1/pagos?select=*&order=creado_en.desc,id')),si(()=>traer('/rest/v1/cotizaciones?select=*&order=numero.desc')),si(()=>api('POST','/rest/v1/rpc/equipo_trabajo',{})),traerInventario(),traerModulos()]);
}
async function cargar(adelanto){
  const n=await adelanto||await pedirDatos();
  [visitas,bloqueos,ordenes,pagos,cotizas,equipo]=n;avisarNuevas();$('#fallo').textContent='';pintar();trasCargar(true);
}
$('#entrar').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget,b=f.querySelector('button'),err=f.querySelector('.error');
  b.disabled=true;err.textContent='';
  const correo=f.correo.value,secreto=f.clave.value;
  try{
    guardar(null);
    guardar(await pedir('POST','/auth/v1/token?grant_type=password',{email:f.correo.value.trim(),password:f.clave.value}));
    f.clave.value='';verContrasena(false);vista='resumen';
    // La llave de la copia sin internet tarda en abrirse: se prepara mientras cargan los datos
    const llave=prepararBoveda(correo,secreto).catch(()=>{});revisarClave(secreto);
    await abrir();llave.then(()=>sesion?trasCargar():limpiarSinRed());
  }catch(x){
    if(!x.estado&&!sesion)try{const no=await entrarSinRed(correo,secreto);if(!no){f.clave.value='';verContrasena(false)}err.textContent=no;b.disabled=false;return}catch{/* este navegador no deja guardar */}
    err.textContent=x.texto||(x.estado===400?'El correo o la contraseña no son correctos.':x.estado===429?'Demasiados intentos. Espere unos minutos.':x.estado?'No se pudo entrar. Intente de nuevo.':'No hay conexión. Revise internet e intente de nuevo.');
  }
  b.disabled=false;
});
function verContrasena(si){
  const v=$('#ver');$('#contrasena').type=si?'text':'password';
  v.setAttribute('aria-pressed',si);v.setAttribute('aria-label',si?'Ocultar contraseña':'Mostrar contraseña');
}
$('#ver').addEventListener('click',()=>verContrasena($('#contrasena').type==='password'));
$('#salir').addEventListener('click',async()=>{try{await pedir('POST','/auth/v1/logout')}catch{/* igual se borra aquí */}cerrarSesion()});

// Recuperar la clave: llega un enlace al correo que vuelve aquí con una sesión corta
const O=$('#olvido');
function verOlvido(si){O.hidden=!si;$('#entrar').hidden=si;O.querySelector('.error').textContent=''}
$('#olvide').addEventListener('click',()=>{verOlvido(true);O.correo.value=$('#entrar').correo.value;O.correo.focus()});
$('#volver').addEventListener('click',()=>{verOlvido(false);$('#entrar').correo.focus()});
O.addEventListener('submit',async e=>{
  e.preventDefault();
  const b=O.querySelector('.fuerte'),err=O.querySelector('.error');
  b.disabled=true;err.textContent='Enviando…';
  try{
    await pedir('POST','/auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+'/panel'),{email:O.correo.value.trim()});
    err.textContent='Si ese correo tiene acceso al panel, le llegará un enlace en unos minutos. Revise también el correo no deseado.';
  }catch(x){err.textContent=x.texto||(x.estado===429?'Ya se pidieron varios enlaces. Espere una hora e intente de nuevo.':x.estado?'No se pudo enviar el correo. Intente más tarde.':'No hay conexión. Revise internet e intente de nuevo.')}
  b.disabled=false;
});

// Vistas
function ver(v){
  vista=v;
  for(const s of ['buzon','resumen','agenda','todas','taller','tablero','recepcion','venta','ajustes','cartera','empleados','inventario','panelhoy','registros','pedidos','ruta','arm','clientes','precios','descuentos','gastos','recorridos','cuentas','porvencer','mantenimientos','pantalla','compras','herramientas','caja','metas','analisis','interno','apartados','porpagar','jornada','personal','opiniones','cambios','listas','automatico','mipagina','ayudas'])$('#'+s).hidden=s!==v;
  document.querySelectorAll('nav button').forEach(b=>b.dataset.vista===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  $('#globo').hidden=true;pintarTablero();pintarAnalisis();pintarListas();pintarAuto();pintarArm();pintarComodo();pintarMiPagina();verAyudas1();if(v==='buzon'){pintarCharlas();traerCharlas()}
  // El menú deja abierto solo el grupo donde se está
  MN.querySelectorAll('details').forEach(d=>{d.open=!!d.querySelector(`[data-vista="${v}"]`)});
}
document.querySelectorAll('nav [data-vista]').forEach(b=>b.addEventListener('click',()=>ver(b.dataset.vista)));
function tarjeta(v,conFecha=true){
  return el('button',{type:'button',className:'tarjeta'+colorV(v),'data-cita':v.id,onclick:()=>ficha(v.id)},
    el('b',{textContent:v.nombre}),el('span',{className:'etiqueta '+v.estado,textContent:estadoV(v)}),
    el('small',{textContent:[conFecha&&largo(v.fecha),HORAS[v.hora],duraV(v),nombreDe(v.responsable_id)].filter(Boolean).join(' · ')}),el('span'),
    el('small',{textContent:v.equipo+(v.lugar?' · '+v.lugar:' · Ubicación GPS')}));
}
const llenar=(id,lista,nada,conFecha)=>$(id).replaceChildren(...lista.length?lista.map(v=>tarjeta(v,conFecha)):[vacio(nada)]);
const orden=(a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora);
function pintar(){
  const h=HOY();
  const pend=visitas.filter(v=>v.estado==='solicitada').sort(orden),dehoy=visitas.filter(v=>v.fecha===h&&v.estado!=='cancelada').sort(orden);
  pintarInicio();
  llenar('#pendientes',pend,'No hay solicitudes por confirmar.');
  llenar('#dehoy',dehoy,'Hoy no hay visitas.',false);
  pintarMes();pintarDia();buscar();buscarOrden();pintarTablero();pintarRecepcion();pintarCartera();pintarEmpleados();pintarInventario();pintarModulos();
}
function pintarMes(){
  const [a,m]=mes.split('-').map(Number),uno=new Date(Date.UTC(a,m-1,1)),cerrados=festivos(a),celdas=[];
  $('#mes').textContent=mayus(fecha(uno,{month:'long'}))+' '+a;
  for(let k=(uno.getUTCDay()+6)%7;k;k--)celdas.push(el('span'));
  for(let f=uno;f.getUTCMonth()===m-1;f=new Date(+f+DIA)){
    const c=clave(f),n=visitas.filter(v=>v.fecha===c&&viva(v)).length,cerrado=!f.getUTCDay()||cerrados.has(c),bloq=bloqueos.some(b=>b.fecha===c&&!b.hora);
    const b=boton(String(f.getUTCDate()),()=>{dia=c;lunes=lunesDe(c);pintarMes();pintarDia();pintarSemana();$('#dias [aria-pressed=true]').focus()},[cerrado&&'cerrado',c===HOY()&&'hoy',bloq&&'bloqueado'].filter(Boolean).join(' '));
    b.setAttribute('aria-pressed',c===dia);
    b.setAttribute('aria-label',`${largo(c)}${n?`, ${n} ${n>1?'visitas':'visita'}`:''}${bloq?', bloqueado':''}${cerrado?', domingo o festivo':''}`);
    if(n)b.append(el('i',{textContent:n}));
    celdas.push(b);
  }
  $('#dias').replaceChildren(...celdas);
}
function moverMes(n){const [a,m]=mes.split('-').map(Number);mes=clave(new Date(Date.UTC(a,m-1+n,1))).slice(0,7);pintarMes()}
$('#antes').addEventListener('click',()=>moverMes(-1));
$('#despues').addEventListener('click',()=>moverMes(1));
async function cambiar(hacer){
  try{await hacer();await cargar()}catch(e){$('#fallo').textContent=mensaje(e);scrollTo(0,0)}
}
const desbloquear=id=>cambiar(()=>api('DELETE','/rest/v1/bloqueos?id=eq.'+id));
function pintarDia(){
  $('#diatitulo').textContent=largo(dia);
  const suyas=visitas.filter(v=>v.fecha===dia),todo=bloqueos.find(b=>b.fecha===dia&&!b.hora),futuro=dia>=HOY(),f=new Date(dia),filas=[];
  const fila=(t,s,...x)=>el('div',{className:'turno'},el('div',{},el('b',{textContent:t}),el('br'),el('span',{textContent:s})),...x);
  if(todo)filas.push(fila('Día bloqueado',todo.motivo||'Nadie puede agendar este día',boton('Desbloquear',()=>desbloquear(todo.id))));
  const turnos=new Set([...(f.getUTCDay()&&!festivos(f.getUTCFullYear()).has(dia)?horasDe(f):[]),...suyas.filter(viva).flatMap(ocupaV)]);
  for(const h of [...turnos].sort()){
    const v=visitaEn(dia,h),b=bloqueos.find(x=>x.fecha===dia&&x.hora===h);
    if(v)filas.push(...v.hora===h?[...notaViaje(v),tarjeta(v,false)]:[fila(HORAS[h],'Sigue la visita de '+v.nombre)]);
    else if(b)filas.push(fila(HORAS[h],b.motivo||'Bloqueada',boton('Desbloquear',()=>desbloquear(b.id))));
    else if(!todo)filas.push(fila(HORAS[h],futuro?'Libre':'Sin visita',...futuro?[el('div',{className:'par'},boton('Agendar',()=>altaVisita(dia,h)),boton('Bloquear',()=>bloquear(h)))]:[]));
  }
  filas.push(...suyas.filter(v=>!viva(v)).sort(orden).map(v=>tarjeta(v,false)));
  if(!turnos.size)filas.push(vacio('Domingo o festivo: no se agendan visitas.'));
  else if(!todo&&futuro)filas.push(boton('Bloquear todo el día',()=>bloquear(null),'peligro'));
  $('#turnos').replaceChildren(...filas);
}
const plano=t=>String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function buscar(){
  const q=plano($('#buscar').value.trim()),n=q.replace(/\D/g,''),e=$('#estado').value;
  llenar('#resultados',porDias('todas',visitas,v=>v.fecha).filter(v=>(!e||v.estado===e)&&(!q||plano([v.nombre,v.equipo,v.codigo,v.lugar,v.correo,v.falla].join(' ')).includes(q)||n.length>3&&v.telefono.replace(/\D/g,'').includes(n))),diasDe.todas?'No hay visitas en esas fechas.':'No hay visitas con esos datos.');
}
$('#buscar').addEventListener('input',buscar);
$('#estado').addEventListener('change',buscar);

// Ficha de la visita
const F=$('#ficha'),aviso=F.querySelector('.error');
const celular=t=>{const n=t.replace(/\D/g,'');return n.length===10?'57'+n:n};
function avisar(v){
  const cuando=`${largo(v.fecha).toLowerCase()} a las ${HORAS[v.hora]}`;
  const t={solicitada:`recibimos su solicitud de visita técnica para el ${cuando}.`,confirmada:`su visita técnica quedó confirmada para el ${cuando}.`,terminada:'gracias por confiar en nosotros. ¿Cómo quedó su equipo después de la visita?',cancelada:`su visita del ${cuando} fue cancelada. ¿Quiere que busquemos otra fecha?`}[v.estado];
  return `https://wa.me/${celular(v.telefono)}?text=`+encodeURIComponent(`Hola, ${v.nombre}. Le escribimos de TODOHIDRAULICOS: ${t} Código: ${v.codigo}.`);
}
function ficha(id,texto=''){
  const v=visitas.find(x=>x.id===id);
  if(!v)return;
  abierta=id;
  $('#festado').className='etiqueta '+v.estado;$('#festado').textContent=estadoV(v);
  $('#fnombre').textContent=v.nombre;$('#fcuando').textContent=`${largo(v.fecha)} · ${HORAS[v.hora]}`;
  const lugar=v.latitud!=null?`${v.latitud},${v.longitud}`:v.lugar+', Huila, Colombia';
  F.querySelector('.accesos').replaceChildren(ir('Llamar','tel:+'+celular(v.telefono)),ir('Escribir por WhatsApp',avisar(v)),boton('Ver en el mapa',()=>verMapa(v.nombre,lugar,[['Lugar',v.lugar]])));
  F.querySelector('dl').replaceChildren(...[['Código',v.codigo],['Duración',DURAV[v.turnos||1]],['Viaje',viva(v)&&viajeA(v)?.texto],['Otras veces que no estuvo',faltasDe(v.telefono).filter(x=>x.id!==v.id).length||''],['Sede',SEDE[enSede(v)]],['Teléfono',v.telefono],['Correo',v.correo],['Dirección',v.lugar],['Ubicación GPS',v.latitud!=null&&(v.precision_m>500?`Aproximada (unos ${v.precision_m} m)`:`Exacta (unos ${v.precision_m??'?'} m)`)],['Equipo',v.equipo],['Falla',v.falla],['Pedida el',new Date(v.creada_en).toLocaleString('es-CO',{timeZone:'America/Bogota',dateStyle:'medium',timeStyle:'short'})]].filter(x=>x[1]).map(([t,d])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:d}))));
  const m=$('#mover');m.hidden=!viva(v);m.fecha.min=HOY();m.fecha.value=v.fecha;
  m.hora.replaceChildren(...Object.entries(HORAS).map(([h,t])=>el('option',{value:h,textContent:t})));m.hora.value=v.hora;m.turnos.value=v.turnos||1;
  $('#nota').value=v.nota||'';
  opciones($('#fresponsable'),gente(),el('option',{value:'',textContent:'Sin asignar'}));$('#fresponsable').value=v.responsable_id||'';
  const a=[];
  if(v.estado==='solicitada')a.push(boton('Confirmar visita',()=>poner({estado:'confirmada'},'Visita confirmada. Avísele al cliente por WhatsApp.'),'fuerte'));
  if(v.estado==='confirmada')a.push(boton('Marcar terminada',()=>poner({estado:'terminada'},'Visita terminada.'),'fuerte'));
  if(v.estado==='confirmada'&&v.fecha<=HOY())a.push(boton('El cliente no estuvo',()=>confirm('¿Marcar que el cliente no estuvo? La visita se cierra y queda en la lista para buscarle otra fecha.')&&poner({estado:'cancelada',falto_en:new Date().toISOString()},'Anotado. Escríbale para buscar otra fecha.')));
  if(viva(v))a.push(boton('Cancelar visita',()=>confirm('¿Cancelar esta visita? La hora queda libre para otro cliente.')&&poner({estado:'cancelada'},'Visita cancelada. Avísele al cliente por WhatsApp.'+(deTipo('espera').length?' Hay personas en la lista de espera: véala en Agenda.':'')),'peligro'));
  else a.push(boton('Volver a abrir',()=>poner({estado:'confirmada'},'La visita volvió a quedar confirmada.')));
  const suya=ordenes.find(o=>o.visita_id===v.id);
  if(suya)a.push(boton('Ver orden '+ot(suya),()=>{F.close();fichaOrden(suya.id)}));
  else if(v.estado!=='cancelada')a.push(boton('Recibir equipo en el taller',()=>{F.close();altaOrden(v)}));
  F.querySelector('.acciones').replaceChildren(...a);
  aviso.textContent=texto;
  if(!F.open)F.showModal();
}
async function poner(datos,texto){
  const id=abierta;
  F.querySelectorAll('.acciones button,#guardarnota,#mover button').forEach(b=>{b.disabled=true});
  try{
    const r=await api('PATCH','/rest/v1/visitas?id=eq.'+id,datos);
    if(!r.length)throw Object.assign(new Error(),{estado:403});
    visitas=visitas.map(v=>v.id===id?r[0]:v);pintar();ficha(id,texto);
  }catch(e){aviso.textContent=mensaje(e)}
  F.querySelectorAll('.acciones button,#guardarnota,#mover button').forEach(b=>{b.disabled=false});
}
$('#mover').addEventListener('submit',e=>{
  e.preventDefault();
  const m=e.currentTarget;
  const v=visitas.find(x=>x.id===abierta),n=+m.turnos.value,f=m.fecha.value,h=m.hora.value;
  if(ocupa(h,n).some(x=>bloqueoDe(f,x))){aviso.textContent='Ese día u hora está bloqueado. Desbloquéelo primero en la agenda.';return}
  if(!cabe(f,h,n,v.id)){aviso.textContent=n>1?'No cabe: se cruza con otra visita o se pasa de la hora de cerrar.':'Esa hora ya está ocupada.';return}
  poner({fecha:f,hora:h,turnos:n},f===v.fecha&&h===v.hora?'Duración guardada.':'Fecha cambiada. Avísele al cliente por WhatsApp.');
});
$('#guardarnota').addEventListener('click',()=>poner({nota:$('#nota').value.trim()||null},'Nota guardada.'));
F.addEventListener('close',()=>{abierta=null});
document.querySelectorAll('dialog .cerrar').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

// Registrar una visita por teléfono
const V=$('#altavisita'),FV=V.querySelector('form');
function horasLibres(elegida){
  const f=FV.fecha.value,d=f&&new Date(f),abierto=d&&d.getUTCDay()&&!festivos(d.getUTCFullYear()).has(f);
  const libres=abierto?horasDe(d).filter(h=>cabe(f,h,+FV.turnos.value||1)):[];
  FV.hora.replaceChildren(...libres.length?libres.map(h=>el('option',{value:h,textContent:HORAS[h]})):[el('option',{value:'',textContent:!f?'Elija el día':abierto?'Sin horas libres':'Domingo o festivo'})]);
  if(libres.includes(elegida))FV.hora.value=elegida;
}
function altaVisita(f='',h='',de=null){
  FV.reset();if(de)for(const k of ['nombre','telefono','correo','lugar','equipo','falla','turnos'])FV[k].value=de[k]??'';if(!FV.turnos.value)FV.turnos.value=1;
  FV.querySelector('.error').textContent='';
  FV.fecha.min=HOY();FV.fecha.value=f;horasLibres(h);V.showModal();FV.telefono.dispatchEvent(new Event('input'));
}
FV.fecha.addEventListener('input',()=>horasLibres(FV.hora.value));
$('#nuevavisita').addEventListener('click',()=>altaVisita());
// Lee un formulario: recorta espacios y deja vacío como nulo
function leer(f){
  const d={};
  for(const [k,v] of new FormData(f))if(k!=='autorizo')d[k]=v.trim()||null;
  return {...d,autorizo_datos_en:new Date().toISOString()};
}
async function crear(f,ruta,datos,luego,sinInternet){
  const b=f.querySelector('.fuerte'),err=f.querySelector('.error');
  if(b.disabled)return;
  b.disabled=true;err.textContent='Guardando…';
  try{
    const [nuevo]=await api('POST',ruta,datos);
    yaGuardado(f);f.reset();err.textContent='';luego(nuevo);
  }catch(e){
    if(!e.estado&&sinInternet)try{await sinInternet();yaGuardado(f);f.reset();err.textContent='';b.disabled=false;return}catch(x){err.textContent=x.message==='sin_llave'?SIN_LLAVE:'No se pudo guardar en este celular. Revise si tiene espacio libre.';b.disabled=false;return}
    err.textContent=e.codigo==='23514'||e.codigo==='23502'?'Revise los datos: el teléfono debe tener al menos 7 números y el correo debe estar completo.':mensaje(e);
  }
  b.disabled=false;
}
FV.addEventListener('submit',e=>{
  e.preventDefault();
  crear(FV,'/rest/v1/visitas',{...leer(FV),estado:'confirmada'},v=>{visitas.push(v);pintar();V.close();ficha(v.id,'Visita guardada. Avísele al cliente por WhatsApp.')});
});

// Taller: equipos recibidos y su orden
const FA=$('#recibir'),T=$('#orden');
let deVisita=null,ordenAbierta=null;
function altaOrden(v=null){
  FA.reset();FA.querySelector('.error').textContent='';deVisita=v?.id||null;
  if(v)for(const k of ['nombre','telefono','correo','equipo','falla'])FA[k].value=v[k]||'';
  $('#viene').textContent=v?`Viene de la visita ${v.codigo}.`:'';
  limpiarFotos();ver('recepcion');scrollTo(0,0);
}
$('#nuevaorden').addEventListener('click',()=>altaOrden());
FA.addEventListener('submit',e=>{
  e.preventDefault();
  if(preparando){FA.querySelector('.error').textContent='Espere a que el video termine de prepararse.';return}
  if(cupoLleno()&&!confirm(`Ya se recibieron ${recibidosHoy()} equipos hoy, que es el límite del taller. ¿Recibir este de todas formas?`))return;
  if(fotosFaltan()){FA.querySelector('.error').textContent='Faltan fotos: tome las 5 antes de guardar.';return}
  const f=[...tomadas(),...clips.map(video=>({video}))],fila={...armarFila(leer(FA)),visita_id:deVisita,id:crypto.randomUUID()};
  crear(FA,'/rest/v1/ordenes',fila,o=>{
    ordenes.unshift(o);deVisita=null;$('#viene').textContent='';limpiarFotos();pintar();
    fichaOrden(o.id,`Orden ${ot(o)} creada. Mándele el número al cliente por WhatsApp.`);
    if(f.length)subirFotos(o.id,f);
  },async()=>{await recibirSinRed(fila,f);deVisita=null;$('#viene').textContent='';limpiarFotos();pintar()});
});
const tarjetaOrden=o=>el('button',{type:'button',className:'tarjeta','data-orden':o.id,onclick:()=>fichaOrden(o.id)},
    el('b',{textContent:o.nombre}),el('span',{className:'etiqueta '+o.estado,textContent:TALLER[o.estado]}),
    el('small',{textContent:ot(o)+' · '+o.equipo+(o.marca?' '+o.marca:'')+(enSede(o)==='sur'?' · '+SEDE.sur:'')}),el('span'),
    el('small',{textContent:['Llegó el '+momento(o.creada_en),nombreDe(o.tecnico_id)].filter(Boolean).join(' · ')}),el('span'),...o.datos?.fijada?[el('i',{className:'senal',textContent:'Fijada'})]:[],...etiquetaColor(o),...senales(o));
function buscarOrden(){
  const q=plano($('#buscarorden').value.trim()),n=q.replace(/\D/g,''),e=$('#estadoorden').value;
  const s=$('#sedetaller').value,mia=o=>enSede(o)===miSede()?0:1,fija=o=>o.datos?.fijada&&enTaller(o)?0:1,peso=o=>enTaller(o)?['emergencia','urgente'].indexOf(o.prioridad)>>>0:9;
  const l=porDias('taller',ordenes,o=>o.creada_en).filter(o=>(e==='archivada'?o.archivada:!o.archivada||q)&&(!s||enSede(o)===s)&&(e==='todos'||e==='archivada'||(e==='atrasada'?atrasada(o):e==='cortos'?esCorto(o):e?o.estado===e:enTaller(o)))&&(!q||plano([ot(o),o.nombre,o.equipo,o.marca,o.modelo,o.ubicacion,o.serie,o.falla,o.datos?.ref,o.datos?.etiqueta].join(' ')).includes(q)||n.length>3&&o.telefono.replace(/\D/g,'').includes(n))).sort((a,b)=>fija(a)-fija(b)||Math.min(peso(a),8)-Math.min(peso(b),8)||mia(a)-mia(b));
  $('#ordenes').replaceChildren(...l.length?l.map(tarjetaOrden):[nadaPorDias('taller',ordenes.length?'No hay equipos para mostrar.':'Todavía no hay equipos en el taller.')]);
}
const momento=t=>new Date(t).toLocaleString('es-CO',{timeZone:'America/Bogota',dateStyle:'medium',timeStyle:'short'});
$('#buscarorden').addEventListener('input',buscarOrden);
$('#estadoorden').addEventListener('change',buscarOrden);
function avisarOrden(o){
  const t={recibido:'recibimos su equipo en el taller.',diagnostico:'su equipo está en diagnóstico.',reparacion:'su equipo está en reparación.',listo:`su equipo está listo. Lo puede recoger en ${dondeEs(seRecogeEn(o))}.`,entregado:'gracias por confiar en nosotros. ¿Cómo le ha funcionado el equipo?',anulado:'su orden fue anulada.'}[o.estado];
  return `https://wa.me/${celular(o.telefono)}?text=`+encodeURIComponent(`Hola, ${o.nombre}. Le escribimos de TODOHIDRAULICOS: ${t} Equipo: ${o.equipo}. Orden: ${ot(o)}.${enTaller(o)?` Consulte cómo va en ${location.origin}/#orden`:''}`);
}
function fichaOrden(id,texto=''){
  const o=ordenes.find(x=>x.id===id);
  if(!o)return;
  ordenAbierta=id;
  $('#oestado').className='etiqueta '+o.estado;$('#oestado').textContent=TALLER[o.estado];
  $('#onombre').textContent=o.nombre;$('#onumero').textContent=`Orden ${ot(o)} · ${o.equipo}`;
  T.querySelector('.accesos').replaceChildren(ir('Llamar','tel:+'+celular(o.telefono)),ir('Escribir por WhatsApp',avisarOrden(o)));
  const a=[],i=PASOS.indexOf(o.estado);
  const pasar=(e,t,c)=>boton(t,async()=>{if(['listo','entregado'].includes(e)&&!desconectado&&!practica&&!await avisarSinFotos(o)&&!confirm('Esta orden no tiene fotos nuevas de cómo quedó el equipo. ¿Seguir sin fotos?'))return;ponerOrden({estado:e},'Estado cambiado. Avísele al cliente por WhatsApp.')},c);
  if(o.estado==='anulado')a.push(pasar('recibido','Volver a abrir'));
  else{
    const tec=rol==='tecnico';
    if(i<(tec?3:4))a.push(pasar(PASOS[i+1],i===3?'Entregar al cliente':'Pasar a: '+TALLER[PASOS[i+1]],'fuerte'));
    if(i>(tec?1:0)&&!(tec&&i===4))a.push(pasar(PASOS[i-1],'Devolver a: '+TALLER[PASOS[i-1]]));
    if(i<4&&!tec)a.push(boton('Anular orden',()=>confirm('¿Anular esta orden? No se borra: queda guardada como anulada.')&&ponerOrden({estado:'anulado'},'Orden anulada.'),'peligro'));
  }
  T.querySelector('.acciones').replaceChildren(...a);
  T.querySelector('dl').replaceChildren(...[['Teléfono',o.telefono],['Correo',o.correo],['Marca',o.marca],['Modelo',o.modelo],['Ubicación',o.ubicacion],['Serie o placa',o.serie],['Falla',o.falla],['Cómo llegó',o.llegada],['Dejó con el equipo',o.accesorios],['Recibido el',momento(o.creada_en)],['Entregado el',o.entregada_en&&momento(o.entregada_en)],['Prioridad',PRIORIDAD[o.prioridad]],['Entrega prometida',o.prometida&&largo(o.prometida)+(atrasada(o)?' (atrasada)':'')],['Horómetro',o.horometro!=null&&o.horometro+' horas']].filter(x=>x[1]).map(([t,d])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:d}))));
  if(enTaller(o)&&rol!=='tecnico'&&!desconectado)T.querySelector('.acciones').append(boton('Recibir otro equipo de este cliente',()=>otroEquipo(o)));
  $('#onota').value=o.nota||'';$('#oubicacion').value=o.ubicacion||'';fichaTrabajo(o);portalOrden();
  T.querySelector('.error').textContent=texto;
  if(!T.open){T.querySelectorAll('details').forEach(x=>{x.open=false});document.body.classList.contains('allado')?T.show():T.showModal()}
  verFotos(id);verVideos(id);
}
async function ponerOrden(datos,texto){
  const id=ordenAbierta,botones=v=>T.querySelectorAll('.acciones button,#guardaronota').forEach(b=>{b.disabled=v});
  botones(true);
  try{
    const r=await api('PATCH','/rest/v1/ordenes?id=eq.'+id,datos);
    if(!r.length)throw Object.assign(new Error(),{estado:403});
    ordenes=ordenes.map(o=>o.id===id?r[0]:o);pintar();fichaOrden(id,texto);
  }catch(e){T.querySelector('.error').textContent=mensaje(e)}
  botones(false);
}
$('#guardaronota').addEventListener('click',()=>{
  const d=leerTrabajo();if(d)ponerOrden(d,'Guardado.');
});
$('#vertablas').addEventListener('click',()=>{tab.tablas=!tab.tablas;pintarTablero()});

// Cambiar clave
const C=$('#clave');
// Mira si la contraseña salió en robos de datos. Solo se envían las 5 primeras letras de su huella, nunca la contraseña.
// Si el servicio no responde, no se le impide cambiarla.
async function filtrada(clave){
  try{
    const h=[...new Uint8Array(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(clave)))].map(b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
    const r=await fetch('https://api.pwnedpasswords.com/range/'+h.slice(0,5),{referrerPolicy:'no-referrer',credentials:'omit',signal:AbortSignal.timeout(5000)});
    return r.ok&&(await r.text()).split('\n').some(l=>{const [f,n]=l.trim().split(':');return f===h.slice(5)&&+n>0});
  }catch{return false}
}
function pedirClave(titulo){C.querySelector('form').reset();C.querySelector('.error').textContent='';$('#ctitulo').textContent=titulo;C.showModal()}
$('#cambiar').addEventListener('click',()=>pedirClave('Cambiar contraseña'));
C.querySelector('form').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget,err=f.querySelector('.error');
  if(f.nueva.value!==f.otra.value){err.textContent='Las dos contraseñas no son iguales.';return}
  if(await filtrada(f.nueva.value)){err.textContent='Esa contraseña ya apareció en robos de datos de otras páginas. Escriba una distinta.';return}
  try{await api('PUT','/auth/v1/user',{password:f.nueva.value,data:{temporal:false,clave_en:HOY()}});await llaveNueva(f.nueva.value).catch(()=>{});f.reset();claveDebil='';const fuera=await cerrarOtras();protegerCuenta();err.textContent='Contraseña cambiada ✓'+(fuera?' Se cerraron las demás sesiones.':'')}
  catch(x){err.textContent=x.codigo==='same_password'?'Esa es la contraseña actual. Escriba una distinta.':x.codigo==='weak_password'?'Esa contraseña es muy fácil. Escriba una más larga.':x.estado?'No se pudo cambiar la contraseña. Salga, entre de nuevo e intente otra vez.':mensaje(x)}
});

// Se actualiza sola cada minuto mientras se está viendo
setInterval(()=>{if(sesion&&!desconectado&&!viendoComo&&!practica&&!$('#panel').hidden&&!$('dialog[open]'))cargar().catch(e=>{if(sesion)$('#fallo').textContent=e.estado?'No se pudieron actualizar los datos.':'Sin conexión: puede haber visitas nuevas que no se ven.'})},60000);
// Si se llega desde el enlace del correo, los datos se leen y se quitan de la dirección
addEventListener('DOMContentLoaded',()=>{
  const vuelta=new URLSearchParams(location.hash.slice(1));
  if(vuelta.has('access_token')||vuelta.has('error'))history.replaceState(null,'',location.pathname);
  if(vuelta.has('error'))cerrarSesion('El enlace venció o ya se usó. Pida uno nuevo.');
  else if(vuelta.get('type')==='recovery'&&vuelta.has('access_token')){
    guardar({access_token:vuelta.get('access_token'),refresh_token:vuelta.get('refresh_token')});
    abrir().then(()=>{if(sesion)pedirClave('Cree su contraseña nueva')},()=>cerrarSesion('No se pudo abrir el enlace. Pida uno nuevo.'));
  }else if(sesion)abrir().catch(async x=>{
    if(!x.estado&&await entrarConCopia().catch(()=>'nada')==='')return;
    if(sesion)cerrarSesion('No se pudo abrir el panel. Entre de nuevo.');
  });
  else seguirSinRed().catch(()=>false).then(si=>{if(!si)cerrarSesion()});
});
;
// ===== panel/calendario.js
// Calendario para ver cualquier lista por fecha, y la × para quitar lo que se anotó por error
const diasDe={},marcasDe={};
const dias10=t=>t.length>10?enBogota(t):t;
// Deja lo que cae en los días escogidos. `f` dice la fecha, o las fechas, de cada cosa
function porDias(k,l,f,parte=''){
  (marcasDe[k]??=new Map()).set(parte,[l,f]);
  const r=diasDe[k];return r?l.filter(x=>[f(x)].flat().some(t=>t&&dias10(t)>=r.i&&dias10(t)<=r.z)):l;
}
const fechasFicha=f=>[f.fecha||f.creado_en,f.hasta];
const dichoDias=r=>r.i===r.z?largo(r.i):`Del ${fechaDia(r.i)} al ${fechaDia(r.z)}`;
const nadaPorDias=(k,t)=>vacio(diasDe[k]?'No hay nada en esas fechas. Toque la × del calendario para ver todo.':t);
// Un producto sale por el día en que se creó o en que entró, salió o se vendió
function porDiasProductos(k,l){
  let m;const de=p=>{if(!m){m=new Map();for(const x of movimientos)m.set(x.producto_id,[...m.get(x.producto_id)||[],x.creado_en])}return [p.creado_en,...m.get(p.id)||[]]};
  return porDias(k,l,de);
}
const CON_DIAS={todas:['#resultados',()=>buscar()],panelhoy:['#kanban',()=>pintarKanban()],taller:['#ordenes',()=>buscarOrden()],cartera:['#ultimospagos',()=>pintarCartera()],venta:['#lventas',()=>pintarVentas()],inventario:['#productos',()=>pintarInventario()],precios:['#lprecios',()=>pintarProductos()],pedidos:['#lpedidos',()=>pintarPedidos()],clientes:['#lclientes',()=>pintarClientes()],descuentos:['#ldescuentos',()=>pintarDescuentos()],recorridos:['#lrecorridos',()=>pintarRecorridos()],listas:['#llistas',()=>pintarListas()],buzon:['#lbuzon',()=>pintarServicio()],opiniones:['#lopiniones',()=>pintarOpiniones()],cambios:['#lcambios',()=>pintarCambios()],porvencer:['#porvencer>.titulo+*',()=>{pintarPendientes();pintarSeguimiento()}],automatico:['#lbitacora',()=>pintarAuto()],
  ...Object.fromEntries(['mantenimientos','compras','herramientas','metas','personal'].map(k=>[k,[`#${k}>.titulo+*`,()=>{pintarFichas();pintarGrupos()}]])),...Object.fromEntries(['interno','apartados','porpagar'].map(k=>[k,[`#${k} .grupo`,()=>pintarGrupos()]]))};
const barraDias={};
function pintarBarraDias(k){
  const r=diasDe[k],[b,x]=barraDias[k].children;b.lastChild.textContent=r?dichoDias(r):'Ver por fecha';b.classList.toggle('con',!!r);x.hidden=!r;
}
function ponerDias(k,r){if(r)diasDe[k]=r;else delete diasDe[k];pintarBarraDias(k);CON_DIAS[k][1]()}
function quitarDias(){for(const k in barraDias){delete diasDe[k];pintarBarraDias(k)}for(const k in marcasDe)delete marcasDe[k]}
const dibujoDias=()=>svg('svg',{viewBox:'0 0 24 24',width:20,height:20,'aria-hidden':'true'},svg('path',{d:'M4 6.5h16V20H4zM4 10.5h16M8 3.5v5M16 3.5v5M8 14h2M14 14h2M8 17h2'}));
for(const [k,[donde]] of Object.entries(CON_DIAS)){
  const b=boton('',()=>abrirDias(k)),x=boton('×',()=>{ponerDias(k,null);b.focus()});
  b.append(dibujoDias(),el('span'));x.setAttribute('aria-label','Quitar la fecha y ver todo');
  barraDias[k]=el('div',{className:'verdias'},b,x);
  // Va junto a los filtros de la pantalla. Si la lista tiene su propio encabezado, se queda sobre ella
  const antes=$(donde),fila=antes.matches('.grupo')?antes.querySelector('.elegir'):antes.parentElement.id!==k?null:[...document.querySelectorAll(`#${k}>.filtros,#${k}>.elegir,#${k}>.titulo`)].filter(x=>x.compareDocumentPosition(antes)&4).at(-1);
  if(!fila)antes.before(barraDias[k]);else if(!fila.matches('.titulo'))fila.append(barraDias[k]);
  else{let p=fila.querySelector(':scope>.par');if(!p)fila.append(p=el('div',{className:'par'}));p.append(barraDias[k])}
  pintarBarraDias(k);
}

// ---------- La ventana: un toque es un día; dos toques, de un día a otro ----------
const DD=$('#calendario');let cualDias='',mesDias='',tomaDias=null,mitadDias=false,cuentaDias=new Map();
function abrirDias(k){
  cualDias=k;tomaDias=diasDe[k]?{...diasDe[k]}:null;mitadDias=false;mesDias=(tomaDias?.z||HOY()).slice(0,7);
  cuentaDias=new Map();for(const [l,f] of marcasDe[k]?.values()||[])for(const x of l)for(const d of new Set([f(x)].flat().filter(Boolean).map(dias10)))cuentaDias.set(d,(cuentaDias.get(d)||0)+1);
  pintarDias();DD.showModal();
}
function pintarDias(){
  const [a,m]=mesDias.split('-').map(Number),uno=new Date(Date.UTC(a,m-1,1)),celdas=[],r=tomaDias;
  $('#dmes').textContent=mayus(fecha(uno,{month:'long'}))+' '+a;
  for(let k=(uno.getUTCDay()+6)%7;k;k--)celdas.push(el('span'));
  for(let f=uno;f.getUTCMonth()===m-1;f=new Date(+f+DIA)){
    const c=clave(f),n=cuentaDias.get(c),en=!!r&&c>=r.i&&c<=r.z,b=boton(String(f.getUTCDate()),()=>{
      if(mitadDias&&tomaDias){tomaDias=c<tomaDias.i?{i:c,z:tomaDias.i}:{i:tomaDias.i,z:c};mitadDias=false}else{tomaDias={i:c,z:c};mitadDias=true}
      pintarDias();$(`#ddias [data-dia="${c}"]`).focus();
    },[c===HOY()&&'eshoy',n&&'hay',en&&(c===r.i||c===r.z)&&'punta'].filter(Boolean).join(' '));
    b.dataset.dia=c;b.setAttribute('aria-pressed',en);b.setAttribute('aria-label',largo(c)+(n?`, ${n} ${n===1?'anotación':'anotaciones'}`:''));celdas.push(b);
  }
  $('#ddias').replaceChildren(...celdas);
  $('#ddicho').textContent=r?dichoDias(r)+(mitadDias?'. Toque otro día para ver varios.':''):'Toque un día. Para ver varios, toque el primero y el último.';
  $('#dver').disabled=!r;
}
const correrDias=n=>{const [a,m]=mesDias.split('-').map(Number);mesDias=clave(new Date(Date.UTC(a,m-1+n,1))).slice(0,7);pintarDias()};
$('#dantes').addEventListener('click',()=>correrDias(-1));$('#ddespues').addEventListener('click',()=>correrDias(1));
const usarDias=r=>{DD.close();ponerDias(cualDias,r)};
$('#dver').addEventListener('click',()=>usarDias(tomaDias));
$('#datajos').append(...[['Hoy',h=>({i:h,z:h})],['Ayer',h=>({i:clave(new Date(+new Date(h)-DIA)),z:clave(new Date(+new Date(h)-DIA))})],['Esta semana',h=>{const i=lunesDe(h);return {i,z:clave(new Date(+new Date(i)+6*DIA))}}],['Este mes',h=>{const [a,m]=h.split('-').map(Number);return {i:h.slice(0,8)+'01',z:clave(new Date(Date.UTC(a,m,0)))}}],['Todo',()=>null]].map(([t,f])=>boton(t,()=>usarDias(f(HOY())))));
// En cualquier casilla de fecha, tocarla abre el calendario del aparato
document.addEventListener('click',e=>{const i=e.target;if(i.matches?.('input[type=date]')&&!i.disabled&&!i.readOnly)try{i.showPicker()}catch{/* el navegador lo abre a su manera */}});

// ---------- La × ----------
const ES_QUITAR=/^(Quitar|Anular( pago| venta)?)$/;
// El único renglón que queda no se borra: se vacía, para poder escribir otro producto
function quitarRenglon(r,sumar){
  const caja=r.parentElement;
  if(caja.children.length>1){const s=r.nextElementSibling||r.previousElementSibling;r.remove();s.querySelector('button').focus()}
  else{r.querySelectorAll('input').forEach(i=>{i.value=i.matches('.c')?'1':''});delete r.dataset.auto;r.querySelector('.d').focus()}
  sumar?.();tostar('Producto quitado.');
}
function quitarProducto(p){
  if(!confirm(`¿Quitar «${p.nombre}» del inventario?${p.existencia?` Todavía hay ${cuanto(p.existencia,p)}.`:''} No se borra: queda en «Retirados» y puede volver a activarlo.`))return;
  const x=preciosDe(p.id);intentar(guardarProducto({...p,costo:x.costo,precio:x.precio,activo:false}),'Producto quitado. Si fue por error, búsquelo en Inventario, en «Retirados».');
}
const activarProducto=p=>{const x=preciosDe(p.id);return intentar(guardarProducto({...p,costo:x.costo,precio:x.precio,activo:true}),'El producto volvió al inventario.')};
function anularTodaVenta(v){
  if(!confirm(`¿Anular esta venta de ${pesos(total(v))}? Lo vendido vuelve al inventario y la venta queda guardada como anulada.`))return;
  intentar(async()=>{await api('PATCH',`/rest/v1/movimientos?id=in.(${v.map(m=>m.id).join(',')})`,{anulado_en:new Date().toISOString()});await Promise.all([traerInventario(),traerSaldos()])},'Venta anulada. Los productos volvieron al inventario.');
}
function devolverUsado(o,p,n){
  if(!confirm(`¿Quitar «${p.nombre}» de esta orden? ${mayus(cuanto(n,p))} vuelve al inventario.`))return;
  intentar(async()=>{await mover({producto_id:p.id,orden_id:o.id,tipo:'devolucion',cantidad:n})},'Quitado de la orden. Volvió al inventario.').then(()=>{if(ordenAbierta===o.id)pintarUsados(o)});
}
;
// ===== panel/recepcion.js
// Recepción de equipos: cifras del día y fotos guiadas alrededor de la máquina
const LADOS=['Frente','Lado derecho','Atrás','Lado izquierdo','Placa o serie'];
let fotos=Array(LADOS.length).fill(null),paso=0,fotosDe=null,clips=[],recepcion=0;
const faltan=new Map();
const tomadas=()=>fotos.flatMap((foto,i)=>foto?[{foto,lado:i+1}]:[]);

function pintarRecepcion(){
  const h=HOY(),hoy=ordenes.filter(o=>o.estado!=='anulado'&&enBogota(o.creada_en)===h).length,cuantos=e=>ordenes.filter(o=>o.estado===e).length;
  const mesActual=ordenes.filter(o=>o.estado==='entregado'&&o.entregada_en&&enBogota(o.entregada_en).slice(0,7)===h.slice(0,7)).length;
  $('#hoy').replaceChildren(...[['Equipos hoy',hoy,ordenes.filter(enTaller).length+' en el taller'],['Pendientes',cuantos('recibido'),'Por revisar'],['Entregados',mesActual,'Este mes']].map(([t,n,s])=>el('div',{},el('span',{textContent:t}),el('b',{textContent:n}),el('small',{textContent:s}))));
  const p=visitas.filter(v=>v.estado==='solicitada').length,b=$('#porconfirmar');
  b.hidden=!p;b.textContent=p===1?'Hay 1 visita por confirmar':`Hay ${p} visitas por confirmar`;
}
$('#porconfirmar').addEventListener('click',()=>{$('#buscar').value='';$('#estado').value='solicitada';buscar();ver('todas');scrollTo(0,0)});

// Se achica en el celular: sube rápido y se pierde la ubicación que la cámara guarda en la foto
async function reducir(archivo){
  const b=await createImageBitmap(archivo),k=Math.min(1,1600/Math.max(b.width,b.height)),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)});
  c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();
  for(const q of [.8,.55,.3]){const j=await new Promise(s=>c.toBlob(s,'image/jpeg',q));if(j&&j.size<=2097152)return j}
  throw new Error('grande');
}
async function dibujar(foto,ancho){
  const b=await createImageBitmap(foto),k=Math.min(1,ancho/b.width),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)});
  c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();
  return c;
}
async function pintarFotos(){
  const hechas=tomadas().length;
  $('#paso').textContent=hechas===LADOS.length?'5 de 5 · Fotos completas':`Foto ${paso+1} de 5 · ${LADOS[paso]}`;
  $('#tomar').textContent=(fotos[paso]?'Repetir foto: ':'Tomar foto: ')+LADOS[paso].toLowerCase();
  const actuales=fotos.slice(),nodos=await Promise.all(actuales.map(f=>f?dibujar(f,160):el('i',{textContent:'+'})));
  if(actuales.some((f,i)=>f!==fotos[i]))return;
  $('#tiras').replaceChildren(...nodos.map((n,i)=>{
    const b=el('button',{type:'button',onclick:()=>{paso=i;pintarFotos()}},n,LADOS[i]);
    b.setAttribute('aria-label',LADOS[i]+(fotos[i]?', foto lista':', sin foto'));if(i===paso)b.setAttribute('aria-current','step');
    return b;
  }));
}
function limpiarFotos(){clips=[];recepcion++;$('#avisovideo').textContent='';pintarClips();fotos=Array(LADOS.length).fill(null);paso=0;pintarFotos()}
async function recibirFotos(archivos){
  let mal=0;
  $('#paso').textContent='Preparando…';
  for(const a of archivos){
    try{fotos[paso]=await sellarFoto(a);const libre=fotos.indexOf(null);if(libre<0)break;paso=libre}catch{mal++}
  }
  await pintarFotos();
  if(mal)$('#paso').textContent='No se pudo leer una foto. Use JPG o PNG.';
}
$('#tomar').addEventListener('click',()=>$('#camara').click());
$('#galeria').addEventListener('click',()=>$('#archivos').click());
for(const s of ['#camara','#archivos'])$(s).addEventListener('change',e=>{const a=[...e.target.files];e.target.value='';recibirFotos(a)});

// Las que no alcancen a subir quedan guardadas aquí para intentarlo otra vez
async function subirFotos(id,lista){
  const aviso=t=>{if(T.open&&ordenAbierta===id)T.querySelector('.error').textContent=t},mal=[];
  faltan.delete(id);$('#reintentar').hidden=true;
  for(const [i,f] of lista.entries()){
    aviso(f.video?'Subiendo video… no cierre la aplicación.':`Subiendo foto ${i+1} de ${lista.filter(x=>x.foto).length}…`);
    try{if(f.video)await api('POST',`/storage/v1/object/videos/${id}/${crypto.randomUUID()}.${FINES[f.video.type]}`,f.video);else await api('POST',`/storage/v1/object/equipos/${id}/${f.lado}-${crypto.randomUUID()}.jpg`,f.foto)}catch{mal.push(f)}
  }
  if(!sesion)return;
  if(mal.length)faltan.set(id,[...(faltan.get(id)||[]),...mal]);
  fotosDe=videosDe=null;
  if(T.open&&ordenAbierta===id)await Promise.all([verFotos(id),verVideos(id)]);
  const v=lista.some(f=>f.video),nada=mal.some(f=>f.video)?'archivo':'foto';
  aviso(mal.length?`${mal.length>1?`No subieron ${mal.length} ${nada}s`:mal[0].video?'No subió el video':'No subió 1 foto'}. Revise internet y toque «Reintentar».`:v?lista.some(f=>f.foto)?'Fotos y video guardados.':'Video guardado.':'Fotos guardadas.');
}
async function verFotos(id){
  const r=$('#reintentar'),n=faltan.get(id)?.length;
  r.hidden=!n;r.textContent=`Reintentar (${n})`;
  if(fotosDe===id)return;
  fotosDe=id;
  const caja=$('#fotos');caja.replaceChildren();
  try{
    const l=await api('POST','/storage/v1/object/list/equipos',{prefix:id+'/',limit:60,sortBy:{column:'name',order:'asc'}});
    if(fotosDe!==id)return;
    if(l.length)caja.replaceChildren(el('p',{textContent:'Cargando fotos…'}));
    const nodos=await Promise.all(l.map(async f=>{
      const c=await dibujar(await api('GET',`/storage/v1/object/authenticated/equipos/${id}/${f.name}`),1000),lado=LADOS[parseInt(f.name)-1]||'Otra foto';
      const b=el('button',{type:'button',onclick:()=>b.classList.toggle('grande')},c);
      b.setAttribute('aria-label','Ampliar foto: '+lado);
      return b;
    }));
    if(fotosDe===id)caja.replaceChildren(...nodos);
  }catch{if(fotosDe===id){fotosDe=null;caja.replaceChildren(el('p',{textContent:'No se pudieron cargar las fotos.'}))}}
}
$('#masfotos').addEventListener('click',()=>$('#otras').click());
$('#otras').addEventListener('change',async e=>{
  const id=ordenAbierta,a=[...e.target.files].slice(0,10);e.target.value='';
  if(!a.length)return;
  const l=(await Promise.all(a.map(x=>sellarFoto(x).catch(()=>null)))).filter(Boolean).map(foto=>({foto,lado:9}));
  if(l.length)subirFotos(id,[...(faltan.get(id)||[]),...l]);else T.querySelector('.error').textContent='No se pudieron leer esas fotos. Use JPG o PNG.';
});
$('#reintentar').addEventListener('click',()=>subirFotos(ordenAbierta,faltan.get(ordenAbierta)||[]));
$('#orden').addEventListener('close',()=>{fotosDe=null;$('#fotos').replaceChildren()});
addEventListener('beforeunload',e=>{if(faltan.size||tomadas().length||clips.length)e.preventDefault()});
pintarFotos();
;
// ===== panel/exportar.js
// Informe para compartir. Los archivos se arman en este mismo equipo: los datos no pasan por ningún otro servicio
const TINTES={azul:'#338ced',naranja:'#e76624',agua:'#00a888',amarillo:'#d28e05'};
const bytes=t=>new TextEncoder().encode(t);
const EMPRESA='TODOHIDRAULICOS',LUGAR='Neiva, Huila',CUENTA_ASI='Las visitas cuentan en el mes de la cita. El valor de trabajos cuenta en el mes en que se entregó el equipo.';
const GUIA=[['Visitas pedidas','Todas las visitas con cita en el periodo, en cualquier estado.'],['Visitas aceptadas','Parte de las visitas que quedaron confirmadas o terminadas.'],['Visitas canceladas','Parte de las visitas que no se hicieron.'],['Clientes','Personas o empresas distintas. Se cuentan por su teléfono.'],['Equipos recibidos','Máquinas que entraron al taller en el periodo.'],['Equipos entregados','Máquinas que salieron del taller en el periodo.'],['Días en taller','Tiempo promedio entre recibir y entregar cada equipo.'],['Valor de trabajos','Suma del valor de los equipos entregados en el periodo.'],['Dinero recibido','Pagos, abonos y ventas de productos del periodo.'],['Por cobrar hoy','Saldo de equipos ya entregados. Es la cifra de hoy, no la del periodo.']];
const DIAS_LARGOS=['lunes','martes','miércoles','jueves','viernes','sábado'];
const nota=(d,x)=>x[0]==='Por cobrar hoy'?'Saldo a hoy':d.anterior?'Antes: '+x[4]:'Sin periodo anterior';
// Frases sencillas que salen de las mismas cifras de la pantalla
function resumen(d){
  const n=d.visitas.length,s=[],pc=(a,b)=>Math.round(a/b*100)+' %',de=t=>d.graficas.find(g=>g[0]===t)[2],muchos=(k,uno,varios)=>`${k.toLocaleString('es-CO')} ${k===1?uno:varios}`;
  const cobrado=d.indicadores[7][2],conValor=d.entregados.filter(o=>o.valor).length;
  s.push(['verde','Visitas: '+muchos(n,'pedida','pedidas'),n?`${muchos(d.cuenta('terminada')+d.cuenta('confirmada'),'quedó aceptada','quedaron aceptadas')}, ${muchos(d.cuenta('cancelada'),'se canceló','se cancelaron')} y ${muchos(d.cuenta('solicitada'),'sigue por confirmar','siguen por confirmar')}.`:'En este periodo no hubo visitas.']);
  s.push(['amarillo','Trabajos entregados: '+pesos(cobrado),conValor?`Sale de ${muchos(conValor,'equipo entregado','equipos entregados')} con valor registrado. El promedio es ${pesos(Math.round(cobrado/conValor))} por equipo.`:'Todavía no hay equipos entregados con valor registrado.']);
  const tipos=de('Tipo de equipo'),t=tipos.series[0].valores,total=t.reduce((a,b)=>a+b,0);
  if(total&&tipos.etiquetas[0]!=='Otros')s.push(['azul','Lo que más piden: '+tipos.etiquetas[0],`Suma ${muchos(t[0],'solicitud','solicitudes')}, el ${pc(t[0],total)} del total.`]);
  if(n){const f=de('Días más pedidos').series[0].valores,h=de('Horas más pedidas'),x=h.series[0].valores;s.push(['azul','El día más pedido: '+DIAS_LARGOS[f.indexOf(Math.max(...f))],`Con ${muchos(Math.max(...f),'visita','visitas')}. La hora más pedida es ${h.etiquetas[x.indexOf(Math.max(...x))]}`])}
  const listos=d.recibidos.filter(o=>o.estado==='listo').length,dentro=d.recibidos.filter(enTaller).length;
  if(dentro)s.push(['rojo',muchos(dentro,'equipo sigue','equipos siguen')+' en el taller',listos?`${muchos(listos,'ya está listo','ya están listos')} para entregar.`:'Ninguno está listo para entregar todavía.']);
  const vencida=d.cartera.filter(x=>x.atraso),v$=vencida.reduce((a,x)=>a+x.saldo,0),c$=d.cartera.reduce((a,x)=>a+x.saldo,0);
  if(c$)s.push([v$?'rojo':'verde','Por cobrar hoy: '+pesos(c$),v$?`${pesos(v$)} ya están vencidos, en ${muchos(vencida.length,'orden','órdenes')}.`:'Nada está vencido.']);
  return s;
}
const datosEmpresa=d=>[['Empresa',EMPRESA],['Ciudad',LUGAR],['Periodo analizado',`${d.periodo} (del ${d.desde} al ${d.hasta})`],['Visitas del periodo',String(d.visitas.length)],['Equipos del periodo',String(d.equipos.length)],['Total guardado',`${visitas.length} visitas y ${ordenes.length} equipos`]];
const porValor=d=>d.entregados.filter(o=>o.valor).sort((a,b)=>b.valor-a.valor).slice(0,5);

// ---------- PDF ----------
// Anchos de la letra Helvetica, que todos los lectores de PDF ya traen
const ANCHOS=["278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 750 556 750 222 556 333 1000 556 556 333 1000 667 333 1000 750 611 750 750 222 222 333 333 350 556 1000 333 1000 500 333 944 750 500 667 278 333 556 556 556 556 260 556 333 737 370 556 584 0 737 552 400 549 333 333 333 576 537 333 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 549 611 556 556 556 556 500 556 500", "278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584 750 556 750 278 556 500 1000 556 556 333 1000 667 333 1000 750 611 750 750 278 278 500 500 350 556 1000 333 1000 556 333 944 750 500 667 278 333 556 556 556 556 280 556 333 737 370 556 584 0 737 552 400 549 333 333 333 576 556 333 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 549 611 611 611 611 611 556 611 556"].map(t=>t.split(' ').map(Number));
const RAROS={'−':150,'€':128,'…':133,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'™':153};
const letras=s=>[...String(s).replace(/\s+/g,' ')].map(l=>RAROS[l]||(l.charCodeAt(0)<256&&!(l.charCodeAt(0)>126&&l.charCodeAt(0)<160)&&l.length===1?l.charCodeAt(0):63));
const anchoDe=(s,t,n)=>letras(s).reduce((a,c)=>a+ANCHOS[n?1:0][c-32],0)*t/1000;
const mezcla=(h,a)=>'#'+[1,3,5].map(i=>Math.round(255-(255-parseInt(h.slice(i,i+2),16))*a).toString(16).padStart(2,'0')).join('');
function trazos(d){
  // Convierte el dibujo de las gráficas a líneas y curvas de PDF
  const f=d.match(/[a-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi)||[],r=[];let i=0,x=0,y=0,k='';
  const n=()=>+f[i++],curva=(a,b,c,e,g,h)=>{r.push(['c',a,b,c,e,g,h]);x=g;y=h},linea=(a,b)=>{r.push(['l',a,b]);x=a;y=b};
  while(i<f.length){
    if(/[a-z]/i.test(f[i]))k=f[i++];
    if(k==='M'){x=n();y=n();r.push(['m',x,y])}else if(k==='L')linea(n(),n());else if(k==='H')linea(n(),y);else if(k==='V')linea(x,n());else if(k==='h')linea(x+n(),y);else if(k==='v')linea(x,y+n());
    else if(k==='Q'){const a=n(),b=n(),c=n(),e=n();curva(x+(a-x)*2/3,y+(b-y)*2/3,c+(a-c)*2/3,e+(b-e)*2/3,c,e)}
    else if(k==='A'){
      const R=n();i+=2;const largo=n(),giro=n(),X=n(),Y=n(),dx=X-x,dy=Y-y,q=Math.hypot(dx,dy)||1e-9,h=Math.sqrt(Math.max(0,R*R-q*q/4))*(largo===giro?-1:1);
      const cx=(x+X)/2-h*dy/q,cy=(y+Y)/2+h*dx/q,a=Math.atan2(y-cy,x-cx);let b=Math.atan2(Y-cy,X-cx)-a;
      if(giro&&b<0)b+=2*Math.PI;if(!giro&&b>0)b-=2*Math.PI;
      const N=Math.ceil(Math.abs(b)/1.5708),s=b/N,t=4/3*Math.tan(s/4)*R;
      for(let j=0;j<N;j++){const p=a+s*j,u=p+s,C=Math.cos,S=Math.sin;curva(cx+R*C(p)-t*S(p),cy+R*S(p)+t*C(p),cx+R*C(u)+t*S(u),cy+R*S(u)-t*C(u),cx+R*C(u),cy+R*S(u))}
    }else r.push(['h']);
  }
  return r;
}
const redondo=(x,y,r)=>`M${x-r} ${y}A${r} ${r} 0 0 1 ${x+r} ${y}A${r} ${r} 0 0 1 ${x-r} ${y}Z`;
function lapiz(){
  const AL=842,paginas=[];let o;
  const f=n=>String(+n.toFixed(2)),rgb=h=>[1,3,5].map(i=>f(parseInt(h.slice(i,i+2),16)/255)).join(' ');
  const L={paginas,nueva(){o=[];paginas.push(o)},en(i){o=paginas[i]},
    caja(x,y,w,h,c){o.push(`${rgb(c)} rg ${f(x)} ${f(AL-y-h)} ${f(w)} ${f(h)} re f`)},
    linea(x1,y1,x2,y2,c,g=.6){o.push(`${rgb(c)} RG ${g} w ${f(x1)} ${f(AL-y1)} m ${f(x2)} ${f(AL-y2)} l S`)},
    forma(d,{c,borde,g=1,k=1,x=0,y=0}){
      const p=trazos(d).map(([op,...n])=>n.map((v,i)=>f(i%2?AL-(y+v*k):x+v*k)).join(' ')+' '+op).join(' ');
      if(c)o.push(`${rgb(c)} rg ${p} f`);if(borde)o.push(`${rgb(borde)} RG ${f(g*k)} w 1 j ${p} S`);
    },
    texto(s,x,y,{t=9,n=false,c='#11151b',a='i',max=0}={}){
      s=String(s??'').trim();
      if(max&&anchoDe(s,t,n)>max){while(s&&anchoDe(s+'…',t,n)>max)s=s.slice(0,-1);s=s.trim()+'…'}
      if(a!=='i')x-=anchoDe(s,t,n)/(a==='c'?2:1);
      o.push(`BT ${rgb(c)} rg /${n?'B':'N'} ${f(t)} Tf ${f(x)} ${f(AL-y)} Td <${letras(s).map(v=>v.toString(16).padStart(2,'0')).join('')}> Tj ET`);
    },
    imagenes:[],imagen(im,x,y,w,h){let i=L.imagenes.indexOf(im);if(i<0)i=L.imagenes.push(im)-1;o.push(`q ${f(w)} 0 0 ${f(h)} ${f(x)} ${f(AL-y-h)} cm /I${i} Do Q`)},
    svg(n,x,y,k,alfa=1){
      const cl=(n.getAttribute('class')||'').split(' '),v=q=>+n.getAttribute(q),es=q=>cl.includes(q);
      if(es('toque'))return;
      if(es('apagado'))alfa*=.35;
      const base=TINTES[cl.find(q=>TINTES[q])],c=base&&mezcla(base,alfa*(es('area')?.13:1)),g=n.tagName;
      if(g==='text'){const G=es('suma'),B=G||es('valor');L.texto(n.textContent,x+v('x')*k,y+v('y')*k,{t:(G?26:11)*k,n:B,c:mezcla(B?'#11151b':'#4f5a67',alfa),a:{middle:'c',end:'d'}[n.getAttribute('text-anchor')]||'i'})}
      else if(g==='line')L.linea(x+v('x1')*k,y+v('y1')*k,x+v('x2')*k,y+v('y2')*k,'#c2c2c2');
      else if(g==='rect')L.caja(x+v('x')*k,y+v('y')*k,v('width')*k,v('height')*k,c);
      else if(g==='circle')L.forma(redondo(v('cx'),v('cy'),v('r')),{c,borde:'#ffffff',g:2,k,x,y});
      else if(g==='path')L.forma(n.getAttribute('d'),es('trazo')?{borde:c,g:2,k,x,y}:{c,borde:es('gajo')?'#ffffff':null,g:2,k,x,y});
      for(const h of n.children)L.svg(h,x,y,k,alfa);
    }};
  return L;
}
async function logoJpg(fondo){
  const i=$('header img');await i.decode();
  const c=el('canvas',{width:i.naturalWidth*2,height:i.naturalHeight*2}),x=c.getContext('2d');
  x.fillStyle=fondo;x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);
  return {w:c.width,h:c.height,datos:new Uint8Array(await (await new Promise(s=>c.toBlob(s,'image/jpeg',.94))).arrayBuffer())};
}
const TONOS={verde:['#eaf6ee','#0a7a33'],amarillo:['#fdf5dc','#8a5c00'],azul:['#e9f1fb','#1b5fb0'],rojo:['#fcedeb','#b3362c']};
const NEGRO='#0b0f17',ORO='#f5b301',GRIS='#4f5a67',M=40,W=515;
// Hojas blancas con títulos, párrafos y tablas que pasan solas de página
function libreta(P){
  const H={y:0,hoja(){P.nueva();H.y=58},cabe(h){if(H.y+h>788)H.hoja()},
    titulo(t,h=60){H.cabe(h);P.texto(t,M,H.y+12,{t:12.5,n:true});P.caja(M,H.y+18,62,2,ORO);H.y+=32},
    parrafo(s,{t=9.5,ancho=W,x=M,c='#11151b'}={}){
      for(const linea of String(s||'—').split('\n')){
        let r='';
        const sale=()=>{H.cabe(t*1.5);P.texto(r,x,H.y+t,{t,c});H.y+=t*1.45;r=''};
        for(let p of linea.split(' ')){
          if(r&&anchoDe(r+' '+p,t)>ancho)sale();
          while(anchoDe(p,t)>ancho){let k=p.length;while(anchoDe(p.slice(0,k),t)>ancho)k--;r=p.slice(0,k);sale();p=p.slice(k)}
          r=r?r+' '+p:p;
        }
        sale();
      }
      H.y+=8;
    },
    pares(l){l.forEach(([a,b],i)=>{H.cabe(20);const y=H.y;P.caja(M,y,132,20,'#f0ede3');if(i%2)P.caja(M+132,y,W-132,20,'#faf8f1');P.texto(a,M+8,y+13.5,{n:true,c:GRIS});P.texto(b,M+140,y+13.5,{max:W-150});P.linea(M,y+20,M+W,y+20,'#e2ded1',.4);H.y+=20});H.y+=20},
    tabla(cols,filas){
      const cab=()=>{P.caja(M,H.y,W,18,'#1a2432');let x=M;for(const c of cols){P.texto(c.t,c.a==='d'?x+c.w-6:x+6,H.y+12,{t:8,n:true,c:'#ffffff',a:c.a,max:c.w-8});x+=c.w}H.y+=18};
      H.cabe(54);cab();
      filas.forEach((f,i)=>{
        if(H.y+17>788){H.hoja();cab()}
        const y=H.y,celdas=f.total||f;
        if(f.total)P.caja(M,y,W,17,'#f0e9d2');else if(i%2)P.caja(M,y,W,17,'#faf8f1');
        let x=M;
        celdas.forEach((v,j)=>{const c=cols[j];if(v?.barra!==undefined)P.caja(x+6,y+5,Math.max(1.5,(c.w-12)*v.barra),7,'#d28e05');else P.texto(v,c.a==='d'?x+c.w-6:x+6,y+11.5,{t:8,n:!!f.total||c.n,a:c.a,max:c.w-10});x+=c.w});
        H.y+=17;P.linea(M,H.y,M+W,H.y,'#e2ded1',.4);
      });
      H.y+=18;
    },
    // Encabezado y pie de cada hoja, cuando ya se sabe cuántas son
    cerrar(desde,derecha,pie){
      const total=P.paginas.length-desde;
      for(let i=0;i<total;i++){P.en(i+desde);if(i||desde){P.texto(EMPRESA,M,32,{t:8,n:true});P.texto(derecha,M+W,32,{t:8,c:GRIS,a:'d'});P.caja(M,38,W,1,ORO)}P.linea(M,806,M+W,806,'#c9c4b4');P.texto(pie,M,819,{t:7.5,c:GRIS});P.texto(`Página ${i+1} de ${total}`,M+W,819,{t:7.5,c:GRIS,a:'d'})}
    }};
  return H;
}
function archivoPdf(P,titulo,nombre){
  const partes=[],pos=[],I=P.imagenes,N=P.paginas.length,B=6+I.length;let n=0;
  const pon=x=>{const b=typeof x==='string'?bytes(x):x;partes.push(b);n+=b.length},obj=(i,...x)=>{pos[i]=n;pon(i+' 0 obj\n');x.forEach(pon);pon('\nendobj\n')};
  const hex=s=>'<FEFF'+[...s].map(l=>l.charCodeAt(0).toString(16).padStart(4,'0')).join('')+'>',fuente=b=>`<</Type/Font/Subtype/Type1/BaseFont/Helvetica${b}/Encoding/WinAnsiEncoding>>`;
  pon('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R/Lang(es-CO)>>');obj(2,`<</Type/Pages/Count ${N}/Kids[${P.paginas.map((_,i)=>B+i*2+' 0 R').join(' ')}]>>`);
  obj(3,fuente(''));obj(4,fuente('-Bold'));obj(5,`<</Title${hex(titulo)}/Author${hex(EMPRESA)}>>`);
  I.forEach((m,i)=>obj(6+i,`<</Type/XObject/Subtype/Image/Width ${m.w}/Height ${m.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${m.datos.length}>>stream\n`,m.datos,'\nendstream'));
  P.paginas.forEach((p,i)=>{const s=p.join('\n');obj(B+i*2,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</N 3 0 R/B 4 0 R>>/XObject<<${I.map((_,k)=>`/I${k} ${6+k} 0 R`).join('')}>>>>/Contents ${B+1+i*2} 0 R>>`);obj(B+1+i*2,`<</Length ${s.length}>>stream\n${s}\nendstream`)});
  const x=n,T=B+N*2;pon(`xref\n0 ${T}\n0000000000 65535 f \n`+pos.slice(1).map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')+`trailer<</Size ${T}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new File(partes,nombre+'.pdf',{type:'application/pdf'});
}
const TODO=()=>Object.keys(PARTES);
async function hacerPdf(d){
  const P=lapiz(),H=libreta(P),partes=d.partes||TODO(),va=k=>partes.includes(k),nombre=d.nombre||'Informe de gestión del taller',para=d.para||'Administración',correo=d.para?'':$('#micorreo').textContent,logo=await logoJpg(NEGRO);
  P.nueva();P.caja(0,0,595,842,NEGRO);
  P.forma(redondo(595,110,235),{c:'#1a2432'});P.forma(redondo(0,810,205),{c:'#1a2432'});P.caja(0,0,8,842,ORO);
  P.imagen(logo,M,92,66*logo.w/logo.h,66);
  P.texto(EMPRESA,M,206,{t:36,n:true,c:'#ffffff'});P.caja(M,222,68,5,ORO);
  P.texto(nombre,M,260,{t:17,c:'#ffffff'});P.texto(d.periodo,M,312,{t:32,n:true,c:'#ffffff'});if(d.desde)P.texto(`Del ${d.desde} al ${d.hasta}`,M,334,{t:11,c:'#d5dbe2'});
  P.texto('PREPARADO PARA',M,396,{t:8.5,n:true,c:ORO});P.texto(para,M,422,{t:22,n:true,c:'#ffffff',max:W});P.texto(correo,M,442,{t:11,c:'#d5dbe2'});
  P.texto('QUÉ ENCONTRARÁ EN ESTE INFORME',M,498,{t:8.5,n:true,c:ORO});
  [...d.obs?['Observaciones']:[],...partes.map(k=>PARTES[k])].forEach((t,i)=>P.texto(`${i+1}.  ${t}`,M,520+i*18,{t:10.5,c:'#ffffff'}));
  P.linea(M,752,M+W,752,'#596575');P.texto('Generado el '+momento(new Date()),M,770,{t:8.5,c:'#d5dbe2'});P.texto('Documento confidencial: contiene datos de clientes.',M,785,{t:8.5,c:'#d5dbe2'});
  P.texto(`${EMPRESA} · ${LUGAR}`,M+W,770,{t:8.5,n:true,c:'#ffffff',a:'d'});
  H.hoja();
  if(d.obs){H.titulo('Observaciones');H.parrafo(d.obs);H.y+=10}
  if(va('resumen')){
    H.titulo('Ficha de la empresa');H.pares(datosEmpresa(d));
    H.titulo('Resumen explicado');
    for(const [tono,t,x] of resumen(d)){H.cabe(44);const [f,c]=TONOS[tono],y=H.y;P.caja(M,y,W,37,f);P.caja(M,y,4,37,c);P.texto(t,M+16,y+15,{t:10,n:true,c,max:W-28});P.texto(x,M+16,y+28.5,{t:9,max:W-28});H.y+=45}
    H.y+=8;
  }
  if(va('cifras')){
    H.titulo('Cifras clave',190);
    d.indicadores.forEach((x,i)=>{
      const w=(W-32)/5,X=M+(i%5)*(w+8),Y=H.y+Math.floor(i/5)*68;
      P.caja(X,Y,w,60,'#e2ded1');P.caja(X+.6,Y+.6,w-1.2,58.8,'#ffffff');P.caja(X,Y+10,3,40,ORO);
      P.texto(x[0].toUpperCase(),X+9,Y+16,{t:6.4,n:true,c:GRIS,max:w-11});P.texto(x[3]==='pesos'?pesos(x[2]):x[1],X+9,Y+35,{t:x[3]==='pesos'?11.5:14,n:true,max:w-11});P.texto(nota(d,x),X+9,Y+49,{t:7,c:GRIS,max:w-11});
    });
    H.y+=144;if(d.anterior){P.texto(`«Antes» es ${d.anterior}.`,M,H.y,{t:7.5,c:GRIS})}
    H.y+=16;const alto=26+GUIA.length*17;H.cabe(alto);const y=H.y;P.caja(M,y,W,alto,'#f3f1ea');P.texto('Cómo leer este informe',M+14,y+16,{t:9.5,n:true});
    GUIA.forEach(([a,b],i)=>{P.texto(a+':',M+14,y+33+i*17,{t:8,n:true});P.texto(b,M+140,y+33+i*17,{t:8,c:GRIS,max:W-150})});H.y+=alto+22;
  }
  if(va('graficas')){
    H.titulo('Gráficas del periodo',210);
    d.graficas.forEach(([t,tipo,g0],i)=>{
      const g={formato:n=>n.toLocaleString('es-CO'),...g0},w=(W-13)/2,X=M+(i%2)*(w+13);
      if(i%2===0)H.cabe(158);
      const y=H.y;
      P.caja(X,y,w,158,'#e2ded1');P.caja(X+.6,y+.6,w-1.2,156.8,'#ffffff');P.caja(X,y,w,18,'#1a2432');P.caja(X,y,3,18,ORO);P.texto(t,X+10,y+12.5,{t:9,n:true,c:'#ffffff'});
      if(!g.series.some(s=>s.valores.some(Boolean)))P.texto('Sin datos todavía',X+w/2,y+92,{c:GRIS,a:'c'});
      else{
        if(g.series.length>1){let q=X+w-8;for(const s of g.series.slice().reverse()){P.texto(s.nombre,q,y+12.5,{t:7.5,c:'#ffffff',a:'d'});q-=anchoDe(s.nombre,7.5)+11;P.caja(q,y+6,7,7,TINTES[s.color]);q-=8}}
        const s=DIBUJO[tipo](g),[,,a,h]=s.getAttribute('viewBox').split(' ').map(Number),k=Math.min((w-6)/a,136/h);P.svg(s,X+(w-a*k)/2,y+19,k);
      }
      if(i%2||i===d.graficas.length-1)H.y+=168;
    });
    P.texto(CUENTA_ASI,M,H.y+4,{t:7.5,c:GRIS});H.y+=22;
  }
  const nada=(k,t)=>{H.titulo(PARTES[k]);H.parrafo(t,{c:GRIS})},sumar=(l,f)=>pesos(l.reduce((a,x)=>a+f(x),0));
  const [,,tp]=d.graficas.find(g=>g[0]==='Tipo de equipo'),tv=tp.series[0].valores,tt=tv.reduce((a,b)=>a+b,0);
  if(va('tipos')){if(tt){H.titulo('Tipos de equipo',110);H.tabla([{t:'Equipo',w:190},{t:'Solicitudes',w:85,a:'d'},{t:'% del total',w:85,a:'d'},{t:'',w:155}],[...tp.etiquetas.map((e,i)=>[e,tv[i],(tv[i]/tt*100).toLocaleString('es-CO',{maximumFractionDigits:1})+' %',{barra:tv[i]/Math.max(...tv)}]),{total:['Total',tt,'100 %','']}])}else nada('tipos','No hubo solicitudes en el periodo.')}
  const top=porValor(d);
  if(va('valor')){if(top.length){H.titulo('Trabajos de mayor valor',110);H.tabla([{t:'Orden',w:60},{t:'Entregado',w:70},{t:'Cliente',w:160},{t:'Equipo',w:135},{t:'Valor',w:90,a:'d',n:true}],top.map(o=>[ot(o),fechaDia(o.sale),o.nombre,o.equipo,pesos(o.valor)]))}else nada('valor','No hay equipos entregados con valor en el periodo.')}
  if(va('cartera')){
    const l=d.cartera;
    if(l.length){
      H.titulo('Cartera: quién debe',110);
      H.tabla([{t:'Cliente',w:130},{t:'Teléfono',w:72},{t:'Orden',w:48},{t:'Vence',w:57},{t:'Atraso',w:44,a:'d'},{t:'Abonado',w:80,a:'d'},{t:'Saldo',w:84,a:'d',n:true}],[...porCliente(l).flatMap(c=>c.lista).map(x=>[x.o.nombre,x.o.telefono,ot(x.o),fechaDia(x.vence),x.atraso||'—',pesos(x.pagado),pesos(x.saldo)]),{total:['Total','','','','',sumar(l,x=>x.pagado),sumar(l,x=>x.saldo)]}]);
    }else nada('cartera','Nadie debe nada a la fecha.');
  }
  if(va('pagos')){if(d.pagos.length){const de=new Map(ordenes.map(o=>[o.id,o]));H.titulo(`Dinero recibido (${d.pagos.length})`,80);H.tabla([{t:'Fecha',w:62},{t:'Orden',w:54},{t:'Cliente',w:150},{t:'Medio',w:75},{t:'Nota',w:94},{t:'Valor',w:80,a:'d',n:true}],[...d.pagos.map(p=>[fechaDia(enBogota(p.creado_en)),de.get(p.orden_id)?ot(de.get(p.orden_id)):'Venta',p.orden_id?de.get(p.orden_id)?.nombre:p.cliente,MEDIOS[p.medio],p.nota,pesos(p.valor)]),{total:['Total','','','','',sumar(d.pagos,p=>p.valor)]}])}else nada('pagos','No entró dinero en el periodo.')}
  if(va('tecnicos')){if(d.tecnicos.length){H.titulo('Trabajo por técnico',90);H.tabla([{t:'Técnico',w:175},{t:'Recibidos',w:75,a:'d'},{t:'Entregados',w:75,a:'d'},{t:'Días promedio',w:85,a:'d'},{t:'Valor de trabajos',w:105,a:'d',n:true}],d.tecnicos.map(x=>[x.nombre,x.recibidos,x.entregados,x.dias===null?'—':x.dias.toLocaleString('es-CO',{maximumFractionDigits:1}),pesos(x.valor)]))}else nada('tecnicos','Todavía no hay técnicos creados.')}
  if(va('inventario')){
    const l=pedido();
    if(l.length){H.titulo('Productos por pedir (hoy)',90);H.tabla(columnasPedido,l.map(filaPedido))}else nada('inventario',productos.length?'Hoy no hay productos por pedir.':'Todavía no hay productos en el inventario.');
    if(d.masVendidos.length){H.titulo('Productos vendidos',90);H.tabla([{t:'Producto',w:315},{t:'Cantidad',w:100,a:'d'},{t:'Valor',w:100,a:'d',n:true}],[...d.masVendidos.map(x=>[rotulo(x.p),cuanto(x.cantidad,x.p),pesos(x.valor)]),{total:['Total','',pesos(d.masVendidos.reduce((a,x)=>a+x.valor,0))]}])}
  }
  if(va('equipos')){if(d.equipos.length){H.titulo(`Equipos del periodo (${d.equipos.length})`,80);H.tabla([{t:'Orden',w:54},{t:'Recibido',w:60},{t:'Cliente',w:130},{t:'Equipo',w:120},{t:'Estado',w:86,n:true},{t:'Valor',w:65,a:'d'}],d.equipos.map(o=>[ot(o),fechaDia(o.dia),o.nombre,[o.equipo,o.marca,o.modelo].filter(Boolean).join(' '),TALLER[o.estado],o.valor==null?'':pesos(o.valor)]))}else nada('equipos','No hubo equipos en el periodo.')}
  if(va('visitas')){if(d.visitas.length){H.titulo(`Visitas del periodo (${d.visitas.length})`,80);H.tabla([{t:'Código',w:58},{t:'Fecha',w:60},{t:'Hora',w:56},{t:'Cliente',w:130},{t:'Equipo',w:127},{t:'Estado',w:84,n:true}],d.visitas.map(v=>[v.codigo,fechaDia(v.fecha),HORAS[v.hora],v.nombre,v.equipo,NOMBRES[v.estado]]))}else nada('visitas','No hubo visitas en el periodo.')}
  H.cerrar(1,(d.nombre||'Informe de gestión')+' · '+d.periodo,`${EMPRESA} · ${LUGAR} · Documento confidencial`);
  return archivoPdf(P,`${nombre} ${EMPRESA} ${d.periodo}`,d.archivo);
}

// Documentos de una orden: cotización, recibo, informe técnico y estado de cuenta
async function documento(tipo,numero,datos){
  const P=lapiz(),H=libreta(P),logo=await logoJpg(NEGRO);
  P.nueva();P.caja(0,0,595,88,NEGRO);P.caja(0,88,595,4,ORO);P.imagen(logo,M,18,52*logo.w/logo.h,52);
  P.texto(tipo,M+W,42,{t:17,n:true,c:'#ffffff',a:'d'});P.texto(numero,M+W,61,{t:11,n:true,c:'#ffd257',a:'d'});
  P.texto(`${EMPRESA} · ${LUGAR} · WhatsApp 315 854 0467`,M,108,{t:8,c:GRIS});P.texto('Fecha: '+momento(new Date()),M+W,108,{t:8,c:GRIS,a:'d'});
  H.y=124;H.pares(datos.filter(x=>x[1]));
  const fin=nombre=>{H.cerrar(0,`${tipo} ${numero}`,`${EMPRESA} · ${LUGAR}`);return archivoPdf(P,`${tipo} ${numero} ${EMPRESA}`,nombre)};
  return {P,H,fin};
}
const deOrden=o=>[['Cliente',o.nombre],['Teléfono',o.telefono],['Equipo',[o.equipo,o.marca,o.modelo].filter(Boolean).join(' ')],['Serie o placa',o.serie],['Horómetro',o.horometro!=null&&o.horometro+' horas'],['Orden',ot(o)]];
const firmas=(P,H,l,f=[])=>{H.cabe(90);const y=H.y+58;l.forEach((t,i)=>{const x=M+i*275;P.linea(x,y,x+225,y,'#4f5a67');P.texto(t,x,y+14,{t:9,c:GRIS});if(f[i]){P.forma(f[i].datos.trazo,{borde:'#11151b',g:4,k:.42,x:x+50,y:y-56});P.texto([f[i].datos.nombre,f[i].creado_en&&momento(f[i].creado_en)].filter(Boolean).join(' · '),x,y+25,{t:8,max:225})}});H.y+=100};
async function pdfCotizacion(c,o){
  const hasta=clave(new Date(+new Date(enBogota(c.creada_en))+c.dias*DIA)),{sub,imp}=cuentaZ(c.items,c.iva);
  const {P,H,fin}=await documento('Cotización',nombreCz(c),[...deOrden(o),['Fecha de cotización',fechaDia(enBogota(c.creada_en))],['Válida hasta',fechaDia(hasta)]]);
  H.titulo('Trabajos y repuestos');
  H.tabla([{t:'Descripción',w:275},{t:'Cantidad',w:60,a:'d'},{t:'Valor unitario',w:90,a:'d'},{t:'Total',w:90,a:'d',n:true}],[...c.items.map(i=>[i.d,i.c.toLocaleString('es-CO'),pesos(i.v),pesos(Math.round(i.c*i.v))]),{total:['Subtotal','','',pesos(sub)]},...c.iva?[{total:[`IVA ${c.iva} %`,'','',pesos(imp)]}]:[],{total:['Total','','',pesos(c.total)]}]);
  // Las descripciones largas no caben en la tabla: van completas debajo
  const largas=c.items.filter(i=>anchoDe(i.d,8)>265);
  if(largas.length){H.titulo('Descripción completa');largas.forEach(i=>H.parrafo('• '+i.d))}
  const co=condicionesDe(c);if(co.length||c.nota){H.titulo('Condiciones');if(co.length)H.pares(co);if(c.nota)H.parrafo(c.nota)}
  await fotosEnPdf(P,H,c);
  pdfCuentas(H);
  pieCodigo(H,'C',c.id);
  H.parrafo('Esta cotización no es una factura. Para aceptarla, respóndanos por WhatsApp.',{t:8.5,c:GRIS});
  firmaPropia(P,H,c.creada_por,'Preparada por');
  return fin(`${cz(c)}-TODOHIDRAULICOS`);
}
async function pdfRecibo(o){
  await traerFirmas('orden_id=eq.'+o.id);const suya=suyas(o).filter(a=>!a.anulado_en).reverse();
  const {P,H,fin}=await documento('Recibo de recepción',ot(o),[...deOrden(o),['Recibido el',momento(o.creada_en)],['Entrega prometida',fechaDia(o.prometida)],['Se recoge en',dondeEs(seRecogeEn(o))],...verMas(o.datos||{}).filter(([t])=>!/^(Horas|Órdenes)/.test(t))]);
  H.titulo('Falla que reporta el cliente');H.parrafo(o.falla);H.titulo('Cómo llegó');H.parrafo(o.llegada);H.titulo('Dejó con el equipo');H.parrafo(o.accesorios||'Nada adicional.');
  seccionActas(H,suya.filter(a=>a.tipo==='revision'));
  H.parrafo(`Consulte el estado con su número de orden y su teléfono en ${location.origin}/#orden`,{t:9,c:GRIS});
  const q=codigoQR(`${location.origin}/?orden=${o.numero}#orden`),t=2.4;H.cabe(100);const y=H.y;P.caja(M,y,q.length*t+16,q.length*t+16,'#ffffff');q.forEach((f,i)=>f.forEach((v,j)=>v&&P.caja(M+8+j*t,y+8+i*t,t+.05,t+.05,'#000000')));P.texto('Lea este código con la cámara del celular',M+108,y+40,{t:9.5});P.texto('para ver cómo va su equipo.',M+108,y+54,{t:9.5});H.y+=100;
  pieCodigo(H,'O',o.id);
  firmas(P,H,['Firma del cliente','Recibe por TODOHIDRAULICOS'],[firmaDe(suya,'recibe')]);
  const des=firmaDe(suya,'desarme');if(des){H.y+=30;H.titulo('Autorización para desarmar',130);H.parrafo('El cliente autorizó desarmar el equipo para revisarlo.');firmas(P,H,['Firma del cliente'],[des])}
  return fin(`${ot(o)}-recibo-TODOHIDRAULICOS`);
}
// El saldo es el que quedó justo después de ese pago, para que el recibo diga lo mismo si se vuelve a sacar.
async function pdfPago(p){
  const o=ordenes.find(x=>x.id===p.orden_id),l=pagos.filter(x=>x.orden_id===p.orden_id).reverse(),n=l.findIndex(x=>x.id===p.id)+1,abonado=l.slice(0,n).filter(x=>!x.anulado_en).reduce((a,x)=>a+x.valor,0),saldo=o.valor==null?null:Math.max(0,o.valor-abonado);
  const {P,H,fin}=await documento('Recibo de pago',`${ot(o)} · Pago ${n}`,[...deOrden(o),['Fecha del pago',momento(p.creado_en)],['Medio de pago',MEDIOS[p.medio]],['N.º del comprobante',p.referencia],['Recibió',nombreDe(p.creado_por)]]);
  H.titulo('Pago recibido');
  H.tabla([{t:'Concepto',w:365},{t:'Valor',w:150,a:'d',n:true}],[...o.valor==null?[]:[['Valor del trabajo',pesos(o.valor)]],...abonado>p.valor?[['Pagos anteriores',pesos(abonado-p.valor)]]:[],['Este pago',pesos(p.valor)],{total:saldo==null?['Total abonado',pesos(abonado)]:['Saldo pendiente',pesos(saldo)]}]);
  if(saldo===0)H.parrafo('Trabajo pagado por completo. Gracias por su confianza.');
  if(p.nota){H.titulo('Nota');H.parrafo(p.nota)}
  pieCodigo(H,'R',p.id);
  H.parrafo('Este recibo no es una factura.'+(o.factura?` Factura electrónica: ${o.factura}.`:''),{t:8.5,c:GRIS});
  firmas(P,H,['Firma del cliente','Recibe por TODOHIDRAULICOS'],[null,suFirma(p.creado_por)]);
  return fin(`${ot(o)}-pago-${n}-TODOHIDRAULICOS`);
}
async function pdfTecnico(o){
  await traerFirmas('orden_id=eq.'+o.id);const suya=suyas(o).filter(a=>!a.anulado_en).reverse();
  const {P,H,fin}=await documento('Informe técnico',ot(o),[...deOrden(o),['Estado',TALLER[o.estado]],['Técnico',nombreDe(o.tecnico_id)],['Recibido el',momento(o.creada_en)],['Entregado el',o.entregada_en&&momento(o.entregada_en)]]);
  H.titulo('Falla reportada');H.parrafo(o.falla);H.titulo('Cómo llegó');H.parrafo(o.llegada);H.titulo('Diagnóstico');H.parrafo(o.diagnostico||'Pendiente.');H.titulo('Trabajo realizado');H.parrafo(o.solucion||'Pendiente.');
  const u=usados(o.id);if(u.length){H.titulo('Repuestos y productos usados',90);H.tabla([{t:'Producto',w:395},{t:'Cantidad',w:120,a:'d',n:true}],u.map(([p,n])=>[rotulo(p),cuanto(n,p)]))}
  seccionActas(H,suya.filter(a=>['presion','calidad','garantia'].includes(a.tipo)));
  const l=await api('POST','/storage/v1/object/list/equipos',{prefix:o.id+'/',limit:12,sortBy:{column:'name',order:'asc'}});
  if(l.length){
    H.titulo('Fotos del equipo',230);
    const fotos=await Promise.all(l.map(async f=>{const c=await dibujar(await api('GET',`/storage/v1/object/authenticated/equipos/${o.id}/${f.name}`),900);return {w:c.width,h:c.height,lado:LADOS[parseInt(f.name)-1]||'Otra foto',datos:new Uint8Array(await (await new Promise(s=>c.toBlob(s,'image/jpeg',.8))).arrayBuffer())}}));
    fotos.forEach((f,i)=>{if(i%2===0)H.cabe(196);const X=M+(i%2)*263,k=Math.min(252/f.w,170/f.h);P.caja(X,H.y,252,170,'#f3f1ea');P.imagen(f,X+(252-f.w*k)/2,H.y+(170-f.h*k)/2,f.w*k,f.h*k);P.texto(f.lado,X,H.y+182,{t:8,c:GRIS});if(i%2||i===fotos.length-1)H.y+=196});
  }
  pieCodigo(H,'O',o.id);
  firmas(P,H,['Técnico responsable','Recibe el cliente'],[null,firmaDe(suya,'entrega')]);
  return fin(`${ot(o)}-informe-tecnico-TODOHIDRAULICOS`);
}
async function pdfCuenta(c){
  const {H,fin}=await documento('Estado de cuenta',fechaDia(HOY()),[['Cliente',c.nombre],['Teléfono',c.telefono],['Saldo pendiente',pesos(c.saldo)]]),sumar=f=>pesos(c.lista.reduce((a,x)=>a+f(x),0));
  H.titulo('Trabajos con saldo');
  H.tabla([{t:'Orden',w:55},{t:'Equipo',w:145},{t:'Entregado',w:65},{t:'Vence',w:65},{t:'Valor',w:62,a:'d'},{t:'Abonado',w:61,a:'d'},{t:'Saldo',w:62,a:'d',n:true}],[...c.lista.map(x=>[ot(x.o),x.o.equipo,fechaDia(enBogota(x.o.entregada_en)),fechaDia(x.vence),pesos(x.o.valor),pesos(x.pagado),pesos(x.saldo)]),{total:['Total','','','',sumar(x=>x.o.valor),sumar(x=>x.pagado),sumar(x=>x.saldo)]}]);
  pdfCuentas(H);
  H.parrafo('Si ya hizo el pago, envíenos el comprobante por WhatsApp al 315 854 0467. Este documento no es una factura.',{t:8.5,c:GRIS});
  return fin(`Estado-de-cuenta-${plano(c.nombre).replace(/[^a-z0-9]+/g,'-').slice(0,40)}`);
}

// ---------- Excel: un .xlsx es un zip con hojas en XML ----------
const TABLA_CRC=Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?i>>>1^0xEDB88320:i>>>1;return i>>>0});
const crc=b=>{let r=~0;for(const x of b)r=r>>>8^TABLA_CRC[(r^x)&255];return ~r>>>0};
function comprimir(archivos){
  const cuerpo=[],indice=[];let pos=0;
  const nums=(...l)=>{const b=[];for(const [v,t] of l)for(let i=0;i<t;i++)b.push(v/2**(8*i)&255);return new Uint8Array(b)};
  for(const [ruta,texto] of archivos){
    const r=bytes(ruta),d=bytes(texto),comun=[[20,2],[0x800,2],[0,2],[0,2],[33,2],[crc(d),4],[d.length,4],[d.length,4],[r.length,2],[0,2]];
    const cab=nums([0x04034b50,4],...comun);
    cuerpo.push(cab,r,d);indice.push(nums([0x02014b50,4],[20,2],...comun,[0,2],[0,2],[0,2],[0,4],[pos,4]),r);
    pos+=cab.length+r.length+d.length;
  }
  const largo=indice.reduce((a,b)=>a+b.length,0);
  return [...cuerpo,...indice,nums([0x06054b50,4],[0,2],[0,2],[archivos.length,2],[archivos.length,2],[largo,4],[pos,4],[0,2])];
}
const xml=t=>String(t).replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const CAB='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',NS='http://schemas.openxmlformats.org/',HOJA=NS+'spreadsheetml/2006/main',REL=NS+'officeDocument/2006/relationships',DIB=NS+'drawingml/2006/';
const columna=i=>(i>25?String.fromCharCode(64+Math.floor(i/26)):'')+String.fromCharCode(65+i%26);
// Estilos de celda: [formato, letra, relleno, borde, alineación]
const FORMATO={pesos:165,dec:166,pct:9,fecha:164};
const ESTILOS={base:[0,0,0,1,'vertical="top"'],largo:[0,0,0,1,'vertical="top" wrapText="1"'],fecha:[164,0,0,1,'horizontal="left" vertical="top"'],pesos:[165,0,0,1,'vertical="top"'],pct:[167,0,0,1,'vertical="top"'],cabeza:[0,2,2,1,'horizontal="center" vertical="center" wrapText="1"'],
  marca:[0,1,3,0,'vertical="center" indent="1"'],banda:[0,4,3,0,'vertical="center" indent="1"'],oro:[0,5,4,0,'vertical="center" indent="1"'],titulo:[0,6,0,2,'vertical="center"'],rotulo:[0,7,0,0,'vertical="center"'],grande:[0,6,0,0,'vertical="center"'],gris:[0,8,0,0,'vertical="center" wrapText="1"'],clave:[0,5,5,1,'vertical="center" wrapText="1"'],enlace:[0,9,0,1,'vertical="center"'],
  kt:[0,7,5,2,'horizontal="left" vertical="center" indent="1"'],k:[3,10,5,0,'horizontal="left" vertical="center" indent="1"'],kpct:[9,10,5,0,'horizontal="left" vertical="center" indent="1"'],kdec:[166,10,5,0,'horizontal="left" vertical="center" indent="1"'],kpesos:[165,10,5,0,'horizontal="left" vertical="center" indent="1"'],kn:[0,8,5,0,'horizontal="left" vertical="center" indent="1"'],
  total:[0,5,6,1,''],totalpesos:[165,5,6,1,''],totalpct:[167,5,6,1,''],
  verde:[0,11,7,1,'vertical="center" wrapText="1" indent="1"'],amarillo:[0,12,8,1,'vertical="center" wrapText="1" indent="1"'],azul:[0,13,9,1,'vertical="center" wrapText="1" indent="1"'],rojo:[0,14,10,1,'vertical="center" wrapText="1" indent="1"']};
const NUMERO=Object.fromEntries(Object.keys(ESTILOS).map((k,i)=>[k,i+1]));
// Una celda es un valor o [valor, estilo]. El texto va como texto: nunca se vuelve fórmula, salvo {f:…} que pone esta página
function celda(x,f,c){
  const [v,e]=Array.isArray(x)?x:[x],s=NUMERO[e]||0,r=columna(c)+(f+1);
  if(v===null||v===undefined||v==='')return s?`<c r="${r}" s="${s}"/>`:'';
  if(v.f)return `<c r="${r}" s="${s}"><f>${v.f}</f><v>${v.v}</v></c>`;
  return typeof v==='number'?`<c r="${r}" s="${s}"><v>${v}</v></c>`:`<c r="${r}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
}
const hojaXml=(filas,anchos,{fija=0,filtro='',unir=[],enlaces=[],altos={},barras='',dibujo=false,acostada=false,limpia=false}={})=>CAB+`<worksheet xmlns="${HOJA}" xmlns:r="${REL}"><sheetPr><tabColor rgb="FFF5B301"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"${limpia?' showGridLines="0"':''}>${fija?`<pane ySplit="${fija}" topLeftCell="A${fija+1}" activePane="bottomLeft" state="frozen"/>`:''}</sheetView></sheetViews><cols>${anchos.map((a,i)=>`<col min="${i+1}" max="${i+1}" width="${a}" customWidth="1"/>`).join('')}</cols><sheetData>${filas.map((f,i)=>`<row r="${i+1}"${altos[i+1]?` ht="${altos[i+1]}" customHeight="1"`:''}>${f.map((x,c)=>celda(x,i,c)).join('')}</row>`).join('')}</sheetData>${filtro&&`<autoFilter ref="${filtro}"/>`}${unir.length?`<mergeCells count="${unir.length}">${unir.map(u=>`<mergeCell ref="${u}"/>`).join('')}</mergeCells>`:''}${barras&&`<conditionalFormatting sqref="${barras}"><cfRule type="dataBar" priority="1"><dataBar><cfvo type="num" val="0"/><cfvo type="max"/><color rgb="FFF5B301"/></dataBar></cfRule></conditionalFormatting>`}${enlaces.length?`<hyperlinks>${enlaces.map(([r,h])=>`<hyperlink ref="${r}" location="'${h}'!A1" display="${h}"/>`).join('')}</hyperlinks>`:''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="${acostada?'landscape':'portrait'}" fitToWidth="1" fitToHeight="${dibujo?1:0}"/>${dibujo?'<drawing r:id="rId1"/>':''}</worksheet>`;
const relleno=c=>`<a:solidFill><a:srgbClr val="${TINTES[c].slice(1)}"/></a:solidFill>`;
function graficaXml([titulo,tipo,d],fila){
  const n=d.etiquetas.length,dona=tipo==='dona',linea=tipo==='linea',cols=d.series.length,ref=(c,a,b)=>`Datos!$${columna(c)}$${a}${b?`:$${columna(c)}$${b}`:''}`;
  const etiq=si=>`<c:dLbls>${linea?'<c:numFmt formatCode="&quot;$&quot;#,##0;;" sourceLinked="0"/>':'<c:numFmt formatCode="#,##0;;" sourceLinked="0"/>'}<c:spPr><a:noFill/></c:spPr><c:showLegendKey val="0"/><c:showVal val="${si}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`;
  const series=d.series.map((s,i)=>`<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:strRef><c:f>${ref(i+1,fila+1)}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${xml(s.nombre||'Cantidad')}</c:v></c:pt></c:strCache></c:strRef></c:tx>${dona?s.colores.map((k,j)=>`<c:dPt><c:idx val="${j}"/><c:bubble3D val="0"/><c:spPr>${relleno(k)}</c:spPr></c:dPt>`).join(''):linea?`<c:spPr><a:ln w="25400">${relleno(s.color)}</a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr>${relleno(s.color)}</c:spPr></c:marker>`:`<c:spPr>${relleno(s.color)}</c:spPr><c:invertIfNegative val="0"/>`}${etiq(linea?0:1)}<c:cat><c:strRef><c:f>${ref(0,fila+2,fila+1+n)}</c:f><c:strCache><c:ptCount val="${n}"/>${d.etiquetas.map((e,j)=>`<c:pt idx="${j}"><c:v>${xml(e)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef></c:cat><c:val><c:numRef><c:f>${ref(i+1,fila+2,fila+1+n)}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${n}"/>${s.valores.map((v,j)=>`<c:pt idx="${j}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:val>${linea?'<c:smooth val="0"/>':''}</c:ser>`).join('');
  const acostada=tipo==='barras',ejes='<c:axId val="1"/><c:axId val="2"/>';
  const cuerpo=dona?`<c:doughnutChart><c:varyColors val="1"/>${series}<c:firstSliceAng val="0"/><c:holeSize val="55"/></c:doughnutChart>`
    :(linea?`<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${series}<c:marker val="1"/>${ejes}</c:lineChart>`
    :`<c:barChart><c:barDir val="${acostada?'bar':'col'}"/><c:grouping val="${cols>1?'stacked':'clustered'}"/><c:varyColors val="0"/>${series}<c:gapWidth val="60"/>${cols>1?'<c:overlap val="100"/>':''}${ejes}</c:barChart>`)
    +`<c:catAx><c:axId val="1"/><c:scaling><c:orientation val="${acostada?'maxMin':'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${acostada?'l':'b'}"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="2"/></c:catAx><c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/><c:min val="0"/></c:scaling><c:delete val="${linea?0:1}"/><c:axPos val="${acostada?'b':'l'}"/><c:numFmt formatCode="#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="1"/></c:valAx>`;
  return CAB+`<c:chartSpace xmlns:c="${DIB}chart" xmlns:a="${DIB}main" xmlns:r="${REL}"><c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1200" b="1"/></a:pPr><a:r><a:rPr lang="es-CO" sz="1200" b="1"/><a:t>${xml(titulo)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${cuerpo}</c:plotArea>${dona||cols>1?`<c:legend><c:legendPos val="${dona?'r':'b'}"/><c:overlay val="0"/></c:legend>`:''}<c:plotVisOnly val="1"/><c:dispBlanksAs val="zero"/></c:chart></c:chartSpace>`;
}
async function hacerExcel(d){
  const partes=d.partes||TODO(),va=k=>partes.includes(k),HOJA_DE={Equipos:'equipos',Visitas:'visitas',Cartera:'cartera',Pagos:'pagos',Inventario:'inventario','Por tipo':'tipos','Técnicos':'tecnicos'},entra=h=>!HOJA_DE[h]||va(HOJA_DE[h]);
  const serie=f=>f?[Date.parse(f)/DIA+25569,'fecha']:['','base'],cab=l=>l.map(t=>[t,'cabeza']),b=l=>l.map(x=>Array.isArray(x)?x:[x,'base']),pie=[[`${EMPRESA} · ${LUGAR} · Documento confidencial`,'gris']],para=$('#micorreo').textContent;
  // Portada
  const p=[],altos={},unir=[],enlaces=[],fila=(alto,...c)=>{p.push(['',...c]);altos[p.length]=alto;return p.length},ancha=(alto,t,e)=>{const n=fila(alto,[t,e],['',e]);unir.push(`B${n}:C${n}`);return n};
  fila(8);ancha(40,EMPRESA,'marca');ancha(22,'Informe de gestión del taller · '+LUGAR,'banda');ancha(22,`${d.periodo}  ·  del ${d.desde} al ${d.hasta}`,'oro');fila(12);
  fila(14,['PREPARADO PARA','rotulo'],['GENERADO','rotulo']);fila(24,[d.para||'Administración','grande'],[momento(new Date()),'grande']);fila(16,[d.para?'':para,'gris'],[`${d.visitas.length} visitas y ${d.equipos.length} equipos en el periodo`,'gris']);fila(12);
  ancha(22,'Ficha de la empresa','titulo');for(const [k,v] of datosEmpresa(d))fila(18,[k,'clave'],[v,'largo']);fila(12);
  if(d.obs){ancha(22,'Observaciones','titulo');ancha(Math.min(400,16*d.obs.split('\n').reduce((a,l)=>a+Math.ceil((l.length||1)/95),1)),d.obs,'largo');fila(12)}
  ancha(22,'Resumen explicado','titulo');for(const [tono,t,x] of resumen(d))fila(32,[t,tono],[x,'largo']);fila(12);
  ancha(22,'Contenido de este libro (toque un nombre para ir a la hoja)','titulo');
  for(const [h,t] of [['Tablero','Las cifras clave y las gráficas del periodo.'],['Equipos','Cada equipo con su orden, estado, falla y valor. Se puede filtrar y ordenar.'],['Visitas','Cada visita con fecha, cliente, dirección y estado. Se puede filtrar y ordenar.'],['Cartera','Quién debe, cuánto y hace cuántos días.'],['Pagos','Dinero que entró en el periodo: pagos y ventas.'],['Inventario','Lo que hay hoy de cada producto, su costo y su precio.'],['Por tipo','Cuántas solicitudes hubo de cada tipo de equipo.'],['Técnicos','Equipos recibidos y entregados por cada técnico.'],['Datos','Los números de cada gráfica. Si los cambia, la gráfica cambia.'],['Guía','Qué significa cada cifra.']].filter(x=>entra(x[0]))){const n=fila(20,[h,'enlace'],[t,'largo']);enlaces.push(['B'+n,h])}
  fila(12);ancha(16,'Documento confidencial: contiene datos de clientes.','gris');
  // Tablero: 4 tarjetas por fila, cada una de 2 columnas
  const t=[[]],ta={1:8},tu=[],banda=(alto,x,e)=>{t.push(['',[x,e],...Array(9).fill(['',e])]);ta[t.length]=alto;tu.push(`B${t.length}:K${t.length}`)};
  banda(34,`${EMPRESA} · Informe de gestión`,'marca');banda(20,`Periodo: ${d.periodo}   |   Del ${d.desde} al ${d.hasta}`,'oro');t.push([]);ta[4]=10;
  for(let i=0;i<10;i+=5){
    const g=d.indicadores.slice(i,i+5),pon=(alto,f)=>{t.push(['',...g.flatMap(x=>{const [v,e]=f(x);return [[v,e],['',e]]})]);ta[t.length]=alto;for(const c of ['B','D','F','H','J'])tu.push(`${c}${t.length}:${columna(c.charCodeAt(0)-64)}${t.length}`)};
    pon(16,x=>[x[0].toUpperCase(),'kt']);pon(28,x=>[x[2]===null?'—':x[2],'k'+(x[2]===null?'':x[3]||'')]);pon(16,x=>[nota(d,x),'kn']);t.push([]);ta[t.length]=10;
  }
  const yGraf=Object.values(ta).reduce((a,h)=>a+h,0)*12700;
  // Datos de las gráficas
  const datos=[],inicio=[];
  for(const [n,,g] of d.graficas){
    inicio.push(datos.length+1);
    datos.push(cab([n,...g.series.map(()=>'')]),b([['','clave'],...g.series.map(s=>[s.nombre||'Cantidad','clave'])]),...g.etiquetas.map((e,i)=>b([e,...g.series.map(s=>g.formato===pesos||g.formato===corto?[s.valores[i],'pesos']:s.valores[i])])),[]);
  }
  const titulada=(n,filas,total)=>[[[n,'grande']],[],...filas,...total?[total]:[],[],pie];
  const vis=[cab(['Código','Fecha','Hora','Estado','Nombre o empresa','Teléfono','Correo','Dirección','Equipo','Falla','Nota interna']),...d.visitas.map(v=>b([v.codigo,serie(v.fecha),HORAS[v.hora],NOMBRES[v.estado],v.nombre,v.telefono,v.correo,v.lugar,v.equipo,[v.falla,'largo'],[v.nota,'largo']]))];
  const equ=[cab(['Orden','Recibido','Entregado','Estado','Nombre o empresa','Teléfono','Correo','Equipo','Marca','Modelo','Serie o placa','Ubicación','Falla','Cómo llegó','Dejó con el equipo','Valor','Nota interna']),...d.equipos.map(o=>b([ot(o),serie(o.dia),serie(o.sale),TALLER[o.estado],o.nombre,o.telefono,o.correo,o.equipo,o.marca,o.modelo,o.serie,o.ubicacion,[o.falla,'largo'],[o.llegada,'largo'],[o.accesorios,'largo'],[o.valor==null?null:Number(o.valor),'pesos'],[o.nota,'largo']]))];
  const fe=d.equipos.length+3,suma=d.equipos.reduce((a,o)=>a+Number(o.valor||0),0),totalE=d.equipos.length&&[...Array(14).fill(['','total']),['Total','total'],[{f:`SUBTOTAL(109,P4:P${fe})`,v:suma},'totalpesos'],['','total']];
  const [,,tp]=d.graficas.find(g=>g[0]==='Tipo de equipo'),tv=tp.series[0].valores,tt=tv.reduce((a,x)=>a+x,0),ft=tv.length+3;
  const tipos=titulada('Solicitudes por tipo de equipo · '+d.periodo,[cab(['Equipo','Solicitudes','% del total']),...tv.map((v,i)=>b([tp.etiquetas[i],v,[{f:`B${i+4}/SUM(B$4:B$${ft})`,v:v/tt},'pct']]))],tt&&[['Total','total'],[{f:`SUM(B4:B${ft})`,v:tt},'total'],[1,'totalpct']]);
  const guia=titulada('Guía: cómo leer este informe',[cab(['Cifra','Qué significa']),...GUIA.map(([a,x])=>[[a,'clave'],[x,'largo']])]);guia.splice(-1,0,[[CUENTA_ASI,'gris']],[]);
  const de=new Map(ordenes.map(o=>[o.id,o])),lc=d.cartera.length,lp=d.pagos.length,sum=(l,f)=>l.reduce((a,x)=>a+f(x),0),total=(c,n,v)=>[{f:`SUBTOTAL(109,${c}4:${c}${n+3})`,v},'totalpesos'];
  const car=[cab(['Cliente','Teléfono','Orden','Equipo','Entregado','Vence','Días de atraso','Valor','Abonado','Saldo']),...d.cartera.map((x,i)=>b([x.o.nombre,x.o.telefono,ot(x.o),x.o.equipo,serie(enBogota(x.o.entregada_en)),serie(x.vence),x.atraso,[x.o.valor,'pesos'],[x.pagado,'pesos'],[{f:`H${i+4}-I${i+4}`,v:x.saldo},'pesos']]))];
  const pag=[cab(['Fecha','Orden','Cliente','Medio','Nota','Valor']),...d.pagos.map(p=>{const o=de.get(p.orden_id);return b([serie(enBogota(p.creado_en)),o?ot(o):'Venta',o?o.nombre:p.cliente,MEDIOS[p.medio],[p.nota,'largo'],[p.valor,'pesos']])})];
  const tec=[cab(['Técnico','Recibidos','Entregados','Días promedio','Valor de trabajos']),...d.tecnicos.map(x=>b([x.nombre,x.recibidos,x.entregados,x.dias===null?'—':Math.round(x.dias*10)/10,[x.valor,'pesos']]))];
  const act=productos.filter(p=>p.activo),li=act.length,inv=[cab(['Código','Producto','Clase','Marca','Ubicación','Unidad','Hay','Mínimo','Por pedir','Costo','Precio','Valor a costo']),...act.map((p,i)=>{const x=preciosDe(p.id);return b([p.codigo,p.nombre,CLASES[p.tipo],p.marca,p.ubicacion,mayus(UNIDADES[p.unidad][0]),p.existencia,p.minimo,porPedir(p)?'Sí':'No',[x.costo??'','pesos'],[x.precio??'','pesos'],[{f:`G${i+4}*J${i+4}`,v:p.existencia*(x.costo||0)},'pesos']])})];
  const hojas=[['Portada',hojaXml(p,[3,34,72],{altos,unir,enlaces,limpia:true})],['Tablero',hojaXml(t,[2,...Array(10).fill(13.6)],{altos:ta,unir:tu,dibujo:true,limpia:true})],
    ['Equipos',hojaXml(titulada(`Equipos · ${d.periodo} · ${d.equipos.length}`,equ,totalE),[11,12,12,18,26,16,26,24,16,14,16,16,40,40,28,16,30],{fija:3,filtro:'A3:Q'+fe,acostada:true}),'$A$3:$Q$'+fe],
    ['Visitas',hojaXml(titulada(`Visitas · ${d.periodo} · ${d.visitas.length}`,vis),[12,12,12,14,26,16,26,28,24,40,30],{fija:3,filtro:'A3:K'+(d.visitas.length+3),acostada:true}),'$A$3:$K$'+(d.visitas.length+3)],
    ['Cartera',hojaXml(titulada('Cartera a hoy · '+fechaDia(HOY()),car,lc&&[...Array(6).fill(['','total']),['Total','total'],total('H',lc,sum(d.cartera,x=>x.o.valor)),total('I',lc,sum(d.cartera,x=>x.pagado)),total('J',lc,sum(d.cartera,x=>x.saldo))]),[28,16,11,26,12,12,11,16,16,16],{fija:3,filtro:'A3:J'+(lc+3),acostada:true}),'$A$3:$J$'+(lc+3)],
    ['Pagos',hojaXml(titulada(`Dinero recibido · ${d.periodo} · ${lp}`,pag,lp&&[...Array(4).fill(['','total']),['Total','total'],total('F',lp,sum(d.pagos,x=>x.valor))]),[12,11,28,16,34,16],{fija:3,filtro:'A3:F'+(lp+3)}),'$A$3:$F$'+(lp+3)],
    ['Inventario',hojaXml(titulada('Inventario a hoy · '+fechaDia(HOY()),inv,li&&[...Array(10).fill(['','total']),['Total','total'],total('L',li,sum(act,p=>p.existencia*(preciosDe(p.id).costo||0)))]),[14,34,20,18,18,11,10,10,11,15,15,17],{fija:3,filtro:'A3:L'+(li+3),acostada:true}),'$A$3:$L$'+(li+3)],
    ['Por tipo',hojaXml(tipos,[36,16,22],{barras:tt?`C4:C${ft}`:'',limpia:true})],['Técnicos',hojaXml(titulada('Trabajo por técnico · '+d.periodo,tec),[32,14,14,16,20],{limpia:true})],['Datos',hojaXml(datos,[32,16,16])],['Guía',hojaXml(guia,[28,80],{unir:[`A${guia.length-2}:B${guia.length-2}`],limpia:true})]].filter(h=>entra(h[0]));
  const N=d.graficas.length,rels=l=>CAB+`<Relationships xmlns="${NS}package/2006/relationships">${l.map(([t,r],i)=>`<Relationship Id="rId${i+1}" Type="${REL}/${t}" Target="${r}"/>`).join('')}</Relationships>`;
  const color=c=>`<color rgb="FF${c}"/>`,letra=(t,n,c,x='')=>`<font>${n?'<b/>':''}${x}<sz val="${t}"/>${color(c)}<name val="Arial"/></font>`,relle=c=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`,lado=(l,e,c)=>`<${l} style="${e}">${color(c)}</${l}>`,xf=([n,f,r,bo,al])=>`<xf numFmtId="${n}" fontId="${f}" fillId="${r}" borderId="${bo}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${al?`<alignment ${al}/>`:''}</xf>`;
  const fuentes=[letra(10,0,'11151B'),letra(24,1,'FFFFFF'),letra(10,1,'FFFFFF'),'',letra(12,0,'FFFFFF'),letra(10,1,'11151B'),letra(14,1,'11151B'),letra(8,1,'4F5A67'),letra(9,0,'4F5A67'),letra(10,1,'1B5FB0','<u/>'),letra(16,1,'11151B'),...['0A7A33','8A5C00','1B5FB0','B3362C'].map(c=>letra(10,1,c))].map(x=>x||letra(10,0,'11151B')),rell=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>',...['1A2432','0B0F17','F5B301','F3F1EA','F0E9D2','EAF6EE','FDF5DC','E9F1FB','FCEDEB'].map(relle)];
  const estilos=CAB+`<styleSheet xmlns="${HOJA}"><numFmts count="4"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="&quot;$&quot;\\ #,##0"/><numFmt numFmtId="166" formatCode="0.0"/><numFmt numFmtId="167" formatCode="0.0%"/></numFmts><fonts count="${fuentes.length}">${fuentes.join('')}</fonts><fills count="${rell.length}">${rell.join('')}</fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border>${['left','right','top','bottom'].map(l=>lado(l,'thin','DAD5C6')).join('')}<diagonal/></border><border><left/><right/><top/>${lado('bottom','medium','F5B301')}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${Object.keys(ESTILOS).length+1}">${[[0,0,0,0,''],...Object.values(ESTILOS)].map(xf).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const cx=3110000,cy=2180000,dibujo=CAB+`<xdr:wsDr xmlns:xdr="${DIB}spreadsheetDrawing" xmlns:a="${DIB}main">${d.graficas.map(([t],i)=>`<xdr:absoluteAnchor><xdr:pos x="${180000+(i%3)*(cx+70000)}" y="${yGraf+Math.floor(i/3)*(cy+70000)}"/><xdr:ext cx="${cx}" cy="${cy}"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i+2}" name="Gráfica ${i+1}" descr="${xml(t)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${DIB}chart"><c:chart xmlns:c="${DIB}chart" xmlns:r="${REL}" r:id="rId${i+1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:absoluteAnchor>`).join('')}</xdr:wsDr>`;
  const ofi='application/vnd.openxmlformats-officedocument.',tipoHoja=ofi+'spreadsheetml.',nombres=hojas.flatMap(([h,,r],i)=>r?[[h,r,i]]:[]);
  const archivos=[
    ['[Content_Types].xml',CAB+`<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[['xl/workbook.xml',tipoHoja+'sheet.main'],['xl/styles.xml',tipoHoja+'styles'],...hojas.map((_,i)=>[`xl/worksheets/sheet${i+1}.xml`,tipoHoja+'worksheet']),['xl/drawings/drawing1.xml',ofi+'drawing'],...d.graficas.map((_,i)=>[`xl/charts/chart${i+1}.xml`,ofi+'drawingml.chart'])].map(([r,t])=>`<Override PartName="/${r}" ContentType="${t}+xml"/>`).join('')}</Types>`],
    ['_rels/.rels',rels([['officeDocument','xl/workbook.xml']])],
    ['xl/workbook.xml',CAB+`<workbook xmlns="${HOJA}" xmlns:r="${REL}"><sheets>${hojas.map(([h],i)=>`<sheet name="${h}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets>${nombres.length?'<definedNames>':''}${nombres.map(([h,r,i])=>`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${h}!${r}</definedName>`).join('')}${nombres.length?'</definedNames>':''}</workbook>`],
    ['xl/_rels/workbook.xml.rels',rels([...hojas.map((_,i)=>['worksheet',`worksheets/sheet${i+1}.xml`]),['styles','styles.xml']])],
    ['xl/styles.xml',estilos],...hojas.map(([,x],i)=>[`xl/worksheets/sheet${i+1}.xml`,x]),['xl/worksheets/_rels/sheet2.xml.rels',rels([['drawing','../drawings/drawing1.xml']])],
    ['xl/drawings/drawing1.xml',dibujo],['xl/drawings/_rels/drawing1.xml.rels',rels(d.graficas.map((_,i)=>['chart',`../charts/chart${i+1}.xml`]))],
    ...Array.from({length:N},(_,i)=>[`xl/charts/chart${i+1}.xml`,graficaXml(d.graficas[i],inicio[i])])
  ];
  return new File(comprimir(archivos),d.archivo+'.xlsx',{type:tipoHoja+'sheet'});
}

// Primero se arma el archivo y después se elige: el celular solo deja compartir con un toque directo
const D=$('#listo');let listo=null,armando=false;
async function crearArchivo(hacer,donde=null){
  if(armando)return;
  const di=t=>{(donde||(T.open?T.querySelector('.error'):vista==='tablero'?$('#avisoinforme'):$('#fallo'))).textContent=t};
  armando=true;di('Preparando el archivo…');
  try{
    listo=await hacer();di('');
    $('#larchivo').textContent=listo.name;D.querySelector('.error').textContent='';
    $('#lcompartir').hidden=!navigator.canShare?.({files:[listo]});$('#lbajar').className=$('#lcompartir').hidden?'fuerte':'';D.showModal();
  }catch{di('No se pudo crear el archivo. Intente de nuevo.')}
  armando=false;
}
$('#apdf').addEventListener('click',()=>crearArchivo(()=>hacerPdf(tab.informe)));
$('#aexcel').addEventListener('click',()=>crearArchivo(()=>hacerExcel(tab.informe)));
$('#lbajar').addEventListener('click',()=>{
  const u=URL.createObjectURL(listo),a=el('a',{href:u,download:listo.name});
  D.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);D.querySelector('.error').textContent='Archivo descargado.';
});
$('#lcompartir').addEventListener('click',async()=>{
  try{await navigator.share({files:[listo],title:`Informe ${EMPRESA}`})}catch(e){if(e.name!=='AbortError')D.querySelector('.error').textContent='No se pudo compartir. Descárguelo y envíelo desde su celular.'}
});
D.addEventListener('close',()=>{listo=null});
;
// ===== panel/gestion.js
// Cartera, pagos, cotizaciones, empleados e informes a la medida
// Cada cargo tiene uno de tres niveles de permiso. La base de datos los comprueba: 012_cargos.sql
const LISTA={
  Administración:['administrador',{administrador:'Administrador',gerente:'Gerente'}],
  Oficina:['recepcion',{recepcion:'Recepción',secretaria:'Secretaria',auxiliar_administrativo:'Auxiliar administrativo',jefe_taller:'Jefe de taller',supervisor:'Supervisor',contador:'Contador',auxiliar_contable:'Auxiliar contable',talento_humano:'Talento humano',compras:'Compras',almacenista:'Almacenista',vendedor:'Asesor comercial'}],
  Taller:['tecnico',{tecnico:'Técnico',tecnico_hidraulico:'Técnico hidráulico',mecanico_diesel:'Mecánico diésel',electricista:'Electricista automotriz',soldador:'Soldador',tornero:'Tornero',pintor:'Latonero y pintor',ayudante:'Ayudante de taller',aprendiz:'Aprendiz o practicante',operador:'Operador de maquinaria'}],
  Apoyo:['tecnico',{conductor:'Conductor',mensajero:'Mensajero',sst:'Seguridad y salud en el trabajo',servicios_generales:'Servicios generales',vigilante:'Vigilante'}]};
const CARGOS=Object.assign({},...Object.values(LISTA).map(x=>x[1]));
const nivelDe=c=>Object.values(LISTA).find(x=>c in x[1])?.[0]||'',repara=e=>e.rol in LISTA.Taller[1];
const NIVEL={administrador:'Toda la empresa',recepcion:'Oficina',tecnico:'Solo lo que le asignen'};
const VE={administrador:'Ve la información de todos y puede anular pagos y gastos.',recepcion:'Atiende a los clientes y ve todos los equipos. No ve los informes ni puede anular pagos.',tecnico:'Ve solo los equipos y las visitas que le asignen, sin precios ni pagos.'};
// Módulo: nombre, niveles que lo pueden tener, vistas que abre y el módulo que necesita
const OFICINA=['administrador','recepcion'],TODOS=[...OFICINA,'tecnico'];
const PERMITE={
  visitas:['Agenda y visitas',TODOS,['agenda','todas','ruta']],
  equipos:['Equipos del taller',TODOS,['recepcion','panelhoy','taller','pantalla','mantenimientos','interno','porvencer']],
  clientes:['Clientes y opiniones',OFICINA,['arm','clientes','opiniones','buzon'],'equipos'],
  dinero:['Valores, pagos y cotizaciones',OFICINA,['cuentas','cartera','porpagar'],'equipos'],
  inventario:['Inventario y repuestos',TODOS,['venta','inventario','precios','descuentos','compras','apartados','herramientas']],
  pedidos:['Pedidos y ventas a domicilio',OFICINA,['pedidos'],'inventario'],
  gastos:['Gastos, caja y GPS',TODOS,['gastos','recorridos','caja']],
  cifras:['Tablero, informes y cambios',['administrador'],['resumen','tablero','registros','hacerinforme','metas','analisis','cambios'],'dinero']};
// Lo que se marca de entrada según el cargo. Los que no están aquí empiezan con todo lo de su nivel
const DEFECTO={contador:['equipos','clientes','dinero','inventario','pedidos','gastos'],auxiliar_contable:['equipos','clientes','dinero','gastos'],talento_humano:['gastos'],compras:['inventario','gastos'],almacenista:['inventario','pedidos','gastos'],
  conductor:['visitas','gastos'],mensajero:['visitas','gastos'],sst:['equipos'],servicios_generales:['gastos'],vigilante:['visitas']};
const modulosDe=n=>Object.keys(PERMITE).filter(m=>PERMITE[m][1].includes(n));
const tiene=m=>!permisos||permisos.includes(m);
const menuDe=()=>PERMISOS[rol].filter(v=>(!desconectado||SIN_RED.includes(v))&&(v!=='empleados'||cargo==='administrador')&&!Object.entries(PERMITE).some(([m,x])=>x[2].includes(v)&&!tiene(m)));
const PERMISOS={administrador:['resumen','automatico','listas','ayudas','mipagina','panelhoy','tablero','registros','recepcion','taller','agenda','todas','venta','pedidos','ruta','arm','clientes','cartera','precios','inventario','descuentos','gastos','empleados','recorridos','hacerinforme','asistente','cuentas','ajustes','porvencer','mantenimientos','interno','apartados','porpagar','jornada','pantalla','compras','herramientas','caja','metas','analisis','personal','opiniones','buzon','cambios'],recepcion:['recepcion','panelhoy','automatico','listas','ayudas','taller','agenda','todas','venta','pedidos','ruta','arm','clientes','precios','inventario','gastos','recorridos','asistente','cuentas','ajustes','porvencer','mantenimientos','interno','apartados','porpagar','jornada','pantalla','compras','herramientas','caja','personal','opiniones','buzon'],tecnico:['taller','listas','ayudas','ruta','inventario','gastos','recorridos','asistente','ajustes','pantalla','herramientas','personal','interno','apartados','jornada']};
const PRIORIDAD={normal:'Normal',urgente:'Urgente',emergencia:'Emergencia'};
const MEDIOS={efectivo:'Efectivo',transferencia:'Transferencia',nequi:'Nequi',tarjeta:'Tarjeta',otro:'Otro'};
// Estos dos solo se muestran: no salen en las listas para escoger, porque no son dinero que entra por un solo lado
Object.defineProperties(MEDIOS,{mixto:{value:'Varios medios'},saldo:{value:'Saldo a favor'}});
const COTIZA={enviada:'Enviada',aceptada:'Aceptada',rechazada:'Rechazada',reemplazada:'Ya no vale'};
const fechaDia=f=>f?f.split('-').reverse().join('/'):'';
const atrasada=o=>enTaller(o)&&!!o.prometida&&o.prometida<HOY();
const nombreDe=id=>{const e=id&&equipo.find(x=>x.id===id);return e?e.nombre||e.correo:''};
const senales=o=>[o.prioridad!=='normal'&&enTaller(o)&&PRIORIDAD[o.prioridad],atrasada(o)&&'Atrasada',enTaller(o)&&pausaDe(o)&&'En pausa: '+PAUSA[pausaDe(o).datos.motivo].toLowerCase()].filter(Boolean).map(t=>el('i',{className:'senal',textContent:t}));
const suyosPagos=id=>pagos.filter(p=>p.orden_id===id&&!p.anulado_en);
const abonado=id=>suyosPagos(id).reduce((a,p)=>a+p.valor,0);
// Cartera: equipos entregados con saldo. Vence el día acordado o, si no hay, el día de la entrega
function deudas(){
  if(!tiene('dinero'))return [];
  const suma=new Map();
  for(const p of pagos)if(!p.anulado_en)suma.set(p.orden_id,(suma.get(p.orden_id)||0)+p.valor);
  return ordenes.filter(o=>o.estado==='entregado'&&o.valor>(suma.get(o.id)||0)).map(o=>{
    const pagado=suma.get(o.id)||0,vence=o.vence||enBogota(o.entregada_en),atraso=Math.max(0,Math.round((new Date(HOY())-new Date(vence))/DIA));
    return {o,pagado,saldo:o.valor-pagado,vence,atraso};
  }).sort((a,b)=>b.atraso-a.atraso);
}
function porCliente(l){
  const m=new Map();
  for(const x of l){const k=quien(x.o),c=m.get(k)||{nombre:x.o.nombre,telefono:x.o.telefono,saldo:0,atraso:0,lista:[]};c.saldo+=x.saldo;c.atraso=Math.max(c.atraso,x.atraso);c.lista.push(x);m.set(k,c)}
  return [...m.values()].sort((a,b)=>b.saldo-a.saldo);
}
function rendimiento(r,s){
  return equipo.filter(e=>e.id&&repara(e)).map(e=>{
    const hechos=s.filter(o=>o.tecnico_id===e.id),dias=hechos.map(o=>(new Date(o.entregada_en)-new Date(o.creada_en))/DIA);
    return {nombre:e.nombre||e.correo,recibidos:r.filter(o=>o.tecnico_id===e.id).length,entregados:hechos.length,dias:dias.length?dias.reduce((a,b)=>a+b,0)/dias.length:null,valor:hechos.reduce((a,o)=>a+(o.valor||0),0)};
  });
}
const plazo=x=>x.atraso?`${x.atraso} ${x.atraso===1?'día':'días'} de atraso`:'Al día';
const cobrar=c=>`https://wa.me/${celular(c.telefono)}?text=`+encodeURIComponent(`Hola, ${c.nombre}. Le escribimos de TODOHIDRAULICOS. Le recordamos el saldo pendiente de ${pesos(c.saldo)} (${c.lista.map(x=>ot(x.o)).join(', ')}). ¿Nos confirma cuándo puede hacer el pago? Si ya pagó, envíenos el comprobante. Gracias.`);
function fichita(titulo,monto,detalle,...botones){
  // Lo que sirve para quitar va siempre en el mismo sitio: una × en la esquina
  const x=botones.find(b=>b.tagName==='BUTTON'&&ES_QUITAR.test(b.textContent)),l=botones.filter(b=>b!==x);
  if(x){x.className='equis';x.title=x.textContent;x.setAttribute('aria-label',`${x.textContent}: ${titulo}`)}
  return el('div',{className:x?'fichita conequis':'fichita'},el('div',{className:'cabeza'},el('b',{textContent:titulo}),el('span',{className:'monto',textContent:monto})),...[].concat(detalle).filter(Boolean).map(t=>el('small',{textContent:t})),...l.length?[el('div',{className:'par'},...l)]:[],...x?[x]:[]);
}
function pintarCartera(){
  if(rol!=='administrador')return;
  const l=deudas(),c=porCliente(l),mes=HOY().slice(0,7),suma=x=>x.reduce((a,y)=>a+(y.saldo??y.valor),0);
  $('#cifrascartera').replaceChildren(...[[corto(suma(l)),'Por cobrar'],[corto(suma(l.filter(x=>x.atraso))),'Vencido'],[c.length,'Clientes que deben'],[corto(suma(ingresos().filter(p=>enBogota(p.creado_en).slice(0,7)===mes))),'Recibido este mes']].map(([n,t])=>el('div',{},el('b',{textContent:n}),t)));
  $('#deudores').replaceChildren(...c.length?c.map(x=>fichita(x.nombre,pesos(x.saldo),plazo(x),...x.lista.map(y=>boton(ot(y.o),()=>fichaOrden(y.o.id))),ir('Cobrar por WhatsApp',cobrar(x)),boton('Estado de cuenta',()=>crearArchivo(()=>pdfCuenta(x))),boton('Recibir un pago',()=>pagarVarias(x.telefono)))):[vacio('Nadie debe nada.')]);
  $('#ultimospagos').replaceChildren(...porDias('cartera',pagos,p=>p.creado_en).slice(0,diasDe.cartera?100:8).map(pagoFila),...porDias('cartera',pagos,p=>p.creado_en).length?[]:[nadaPorDias('cartera','Todavía no hay pagos.')]);
}
function pagoFila(p){
  const o=ordenes.find(x=>x.id===p.orden_id),f=fichita(MEDIOS[p.medio]+(p.anulado_en?' (anulado)':''),pesos(p.valor),[(o?`${ot(o)} · ${o.nombre} · `:'')+momento(p.creado_en),p.referencia&&'Comprobante '+p.referencia,p.nota],...o&&!p.anulado_en?[boton('Recibo PDF',()=>crearArchivo(()=>pdfPago(p)))]:[],...rol==='administrador'&&!p.anulado_en?[boton('Anular pago',()=>confirm('¿Anular este pago? No se borra: queda guardado como anulado.')&&anularPago(p.id),'peligro')]:[]);
  if(p.anulado_en)f.classList.add('anulado');
  return f;
}
const dice=t=>{(T.open?T.querySelector('.error'):$('#fallo')).textContent=t};
async function anularPago(id){
  try{const [p]=await api('PATCH','/rest/v1/pagos?id=eq.'+id,{anulado_en:new Date().toISOString()});if(p.medio==='saldo')await traerSaldos();pagos=pagos.map(x=>x.id===id?p:x);pintar();if(T.open)pintarDinero();dice('Pago anulado.')}catch(e){dice(mensaje(e))}
}

// Lo que se agrega a la ficha de cada orden
const orden1=()=>ordenes.find(o=>o.id===ordenAbierta);
function fichaTrabajo(o){
  const t=$('#otecnico');
  t.replaceChildren(el('option',{value:'',textContent:'Sin asignar'}),...equipo.filter(e=>e.id&&(e.activo&&repara(e)||e.id===o.tecnico_id)).map(e=>el('option',{value:e.id,textContent:e.nombre||e.correo})));
  t.value=o.tecnico_id||'';
  for(const k of ['prioridad','prometida','horometro','diagnostico','solucion','valor','vence','factura'])$('#o'+k).value=o[k]??'';
  $('#pagar').reset();$('#usar').reset();pintarDinero();pintarUsados(o);fichaActas(o);
  const serie=plano(o.serie),otras=ordenes.filter(x=>x.id!==o.id&&x.estado!=='anulado'),misma=x=>serie&&plano(x.serie)===serie;
  const l=[...otras.filter(misma).map(x=>[x,'Esta misma máquina']),...otras.filter(x=>!misma(x)&&quien(x)===quien(o)).map(x=>[x,'Otro equipo de este cliente'])];
  $('#ohistorial').replaceChildren(...l.length?l.map(([x,t])=>fichita(`${ot(x)} · ${x.equipo}`,TALLER[x.estado],[t+' · '+momento(x.creada_en),'Falla: '+x.falla,x.solucion&&'Solución: '+x.solucion],boton('Abrir',()=>{T.scrollTop=0;T.querySelectorAll('details').forEach(d=>{d.open=false});fichaOrden(x.id)}))):[vacio('No hay trabajos anteriores.')]);
}
function leerTrabajo(){
  for(const k of ['#ohorometro','#ovalor'])if(!$(k).checkValidity()){$(k).closest('details').open=true;$(k).reportValidity();return null}
  const v=k=>$('#o'+k).value.trim()||null,n=k=>v(k)===null?null:+v(k),d={nota:v('nota'),horometro:n('horometro'),diagnostico:v('diagnostico'),solucion:v('solucion')};
  return rol==='tecnico'?d:{...d,ubicacion:v('ubicacion'),tecnico_id:v('tecnico'),prioridad:v('prioridad'),prometida:v('prometida'),valor:n('valor'),vence:v('vence'),factura:v('factura')};
}
function pintarDinero(){
  const o=orden1();if(!o||rol==='tecnico')return;
  const p=abonado(o.id);
  $('#odinero').replaceChildren(el('p',{textContent:o.valor==null?`Sin valor todavía. Abonado: ${pesos(p)}.`:`Valor ${pesos(o.valor)} · Abonado ${pesos(p)} · Falta ${pesos(o.valor-p)}`}));
  $('#pagar').hidden=o.estado==='anulado'||o.valor!=null&&p>=o.valor;
  trasDinero(o,p);
  $('#opagos').replaceChildren(...pagos.filter(x=>x.orden_id===o.id).map(pagoFila));
  $('#ocotizas').replaceChildren(...cotizas.filter(c=>c.orden_id===o.id).map(c=>fichita(nombreCz(c),pesos(c.total),[`${COTIZA[c.estado]} · ${momento(c.creada_en)}`,vistaCz(c),c.motivo&&'Motivo: '+PERDIDA[c.motivo],c.respondida_por&&`Respondió ${c.respondida_por} desde el enlace, ${momento(c.respondida_en)}`],boton('Ver PDF',()=>crearArchivo(()=>pdfCotizacion(c,o))),...c.estado==='enviada'?[boton('Enviar enlace',()=>enviarCotiza(c,o),'fuerte'),boton('El cliente aceptó',()=>ponerCotiza(c.id,'aceptada')),boton('No aceptó',()=>perderCotiza(c))]:[],...botonesCz(c,o))));
}
const cz=c=>'COT-'+String(c.numero).padStart(4,'0');
async function ponerCotiza(id,estado,motivo){
  try{
    const [c]=await api('PATCH','/rest/v1/cotizaciones?id=eq.'+id,motivo?{estado,motivo}:{estado});
    cotizas=cotizas.map(x=>x.id===id?c:x.orden_id===c.orden_id&&estado==='aceptada'&&x.estado==='aceptada'?{...x,estado:'rechazada'}:x);
    if(estado==='aceptada'){cotizas=cotizas.map(x=>c.grupo&&x.grupo===c.grupo&&x.id!==c.id&&x.estado==='enviada'?{...x,estado:'reemplazada'}:x);ordenes=ordenes.map(o=>o.id===c.orden_id?{...o,valor:c.total}:o);$('#ovalor').value=c.total}
    pintar();pintarDinero();dice(estado==='aceptada'?'Aceptada. El total quedó como valor del trabajo.':'Guardado.');
  }catch(e){dice(mensaje(e))}
}
$('#pagar').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget,b=f.querySelector('button'),id=ordenAbierta;b.disabled=true;
  try{
    if(!sinRepetir(f.referencia.value))throw noVale('No se guardó el pago.');
    const [p]=await api('POST','/rest/v1/pagos',{orden_id:id,valor:+f.valor.value,medio:f.medio.value,nota:f.nota.value.trim()||null,...otrosDelPago(f)});
    pagos.unshift(p);if(p.medio==='saldo')await traerSaldos();f.reset();pintar();if(ordenAbierta===id)pintarDinero();dice('Pago registrado. Abajo puede sacar el recibo en PDF.');
  }catch(x){dice(mensaje(x))}
  b.disabled=false;
});

// Cotización por renglones
const Z=$('#cotizacion'),FZ=Z.querySelector('form');
function renglon(){
  const r=el('div',{className:'renglon'},el('label',{},'Descripción',el('input',{className:'d',maxLength:160,required:true,autocomplete:'off',list:'lproductos'})),el('label',{},'Cant.',el('input',{className:'c',type:'number',min:'0.01',max:'9999',step:'0.01',value:'1',required:true})),el('label',{},'Valor c/u',el('input',{className:'v',type:'number',inputMode:'numeric',min:'0',max:'999999999',step:'1',required:true})),boton('×',()=>quitarRenglon(r,totalZ)));
  r.lastChild.setAttribute('aria-label','Quitar renglón');$('#renglones').append(r);return r;
}
const itemsZ=()=>[...$('#renglones').children].map(r=>({d:r.querySelector('.d').value.trim(),c:+r.querySelector('.c').value,v:+r.querySelector('.v').value}));
const cuentaZ=(items,iva)=>{const sub=items.reduce((a,i)=>a+Math.round(i.c*i.v),0),imp=Math.round(sub*iva/100);return {sub,imp,total:sub+imp}};
function totalZ(){$('#cztotal').textContent='Total: '+pesos(cuentaZ(itemsZ(),+FZ.iva.value).total)}
FZ.addEventListener('input',totalZ);
$('#otrorenglon').addEventListener('click',()=>{if($('#renglones').children.length<30)renglon().querySelector('input').focus()});
$('#cotizar').addEventListener('click',()=>abrirCotiza());
FZ.addEventListener('submit',e=>{
  e.preventDefault();
  const o=orden1(),items=itemsZ();
  if(!cuentaZ(items,0).total||items.some(i=>!i.d)){FZ.querySelector('.error').textContent='Escriba la descripción y el valor de cada renglón.';return}
  guardarCotiza(o,items);
});

// ---------- Interruptores: los de sí o no, y uno que prende o apaga todo el grupo ----------
const conInterruptor=(input,texto)=>{input.classList.add('sw');return el('label',{className:'suiche'},el('span',{textContent:texto}),input)};
function encenderTodo(caja){
  const t=el('input',{type:'checkbox',className:'sw'}),l=el('label',{className:'suiche todos'},el('span',{textContent:'Todos'}),t);
  const hijos=()=>[...caja.querySelectorAll('input.sw')].filter(x=>x!==t&&!x.closest('label').hidden);
  l.revisa=()=>{const h=hijos(),n=h.filter(x=>x.checked).length;l.hidden=h.length<3;t.checked=n>0&&n===h.length;t.indeterminate=n>0&&n<h.length};
  // Quedan marcados de una vez; solo el movimiento sale uno detrás de otro
  t.addEventListener('change',()=>{const h=hijos(),si=t.checked;h.forEach((x,i)=>{x.style.setProperty('--espera',Math.min(i*45,450)+'ms');x.checked=si});setTimeout(()=>h.forEach(x=>x.style.removeProperty('--espera')),900);h[0]?.dispatchEvent(new Event('change',{bubbles:true}))});
  // Espera a que las demás reglas del formulario terminen de marcar
  caja.addEventListener('change',e=>{if(e.target!==t)setTimeout(l.revisa)});
  return l;
}

// Empleados: solo administración. La cuenta la crea una función del servidor que vuelve a revisar el permiso
const Q=$('#empleado'),FQ=Q.querySelector('form'),avisoQ=Q.querySelector('.error');
let editando=null;
function claveNueva(){const a='abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789',n=crypto.getRandomValues(new Uint32Array(12));return [...n].map(x=>a[x%a.length]).join('').replace(/(.{4})(?=.)/g,'$1-')}
function pintarEmpleados(){
  if(cargo!=='administrador')return;
  $('#listaempleados').replaceChildren(...equipo.map(e=>fichita(e.nombre||e.correo,CARGOS[e.rol],[e.correo+' · '+SEDE[enSede(e)],e.rol!=='administrador'&&(NIVEL[e.nivel||nivelDe(e.rol)]+': '+((e.permisos||modulosDe(e.nivel||nivelDe(e.rol))).map(m=>PERMITE[m][0].toLowerCase()).join(', ')||'solo sus ajustes')),!e.activo?'Acceso suspendido':!e.id&&'Falta crearle la contraseña'],boton('Cambiar',()=>fichaEmpleado(e)))));
}
FQ.rol.replaceChildren(...Object.entries(LISTA).map(([g,[,l]])=>el('optgroup',{label:g},...Object.entries(l).map(([value,textContent])=>el('option',{value,textContent})))));
FQ.nivel.replaceChildren(...Object.entries(NIVEL).map(([value,textContent])=>el('option',{value,textContent})));
$('#empermisos').append(...Object.entries(PERMITE).map(([value,[nombre]])=>conInterruptor(el('input',{type:'checkbox',name:'permiso',value,className:'sino'}),nombre)));
const todosPermisos=encenderTodo($('#empermisos'));$('#empermisos').prepend(todosPermisos);
const casillas=()=>[...FQ.querySelectorAll('[name=permiso]')];
// Muestra solo los módulos que ese nivel puede tener y marca los que correspondan
function ponerAcceso(n,marcados){
  const van=modulosDe(n),jefe=FQ.rol.value==='administrador';
  FQ.nivel.value=n;FQ.nivel.disabled=jefe;$('#emveces').hidden=jefe;$('#emve').textContent=jefe?'Ve y maneja todo, y es el único que crea perfiles.':VE[n];
  casillas().forEach(c=>{const si=van.includes(c.value);c.closest('label').hidden=!si;c.checked=si&&(!marcados||marcados.includes(c.value))});todosPermisos.revisa();
}
const porCargo=()=>ponerAcceso(nivelDe(FQ.rol.value),DEFECTO[FQ.rol.value]);
FQ.rol.addEventListener('change',porCargo);
FQ.nivel.addEventListener('change',()=>ponerAcceso(FQ.nivel.value,null));
// Unos módulos necesitan otro: al marcar pagos se marca equipos, y al quitar equipos se quita pagos
FQ.addEventListener('change',e=>{
  if(e.target.name!=='permiso')return;
  const c=Object.fromEntries(casillas().map(x=>[x.value,x]));
  for(let i=0;i<3;i++)for(const [m,x] of Object.entries(PERMITE))if(x[3]&&c[m].checked&&!c[x[3]].checked)(e.target.checked?c[x[3]]:c[m]).checked=e.target.checked;
});
function leerAcceso(){
  if(FQ.rol.value==='administrador')return {nivel:null,permisos:null};
  const n=FQ.nivel.value,l=casillas().filter(c=>c.checked).map(c=>c.value);
  return {nivel:n===nivelDe(FQ.rol.value)?null:n,permisos:l.length===modulosDe(n).length?null:l};
}
$('#emsugerir').addEventListener('click',()=>{FQ.clave.value=claveNueva()});
function fichaEmpleado(e=null){
  editando=e;FQ.reset();avisoQ.textContent='';$('#emdatos').hidden=true;$('#emdatos').replaceChildren();FQ.hidden=false;
  $('#emtitulo').textContent=e?e.nombre||e.correo:'Crear perfil de empleado';
  FQ.correo.disabled=!!e;FQ.nombre.value=e?.nombre||'';FQ.correo.value=e?.correo||'';FQ.rol.value=e?.rol||'recepcion';FQ.sede.value=e?.sede||'neiva';if(e)ponerAcceso(e.nivel||nivelDe(e.rol),e.permisos);else porCargo();
  FQ.clave.disabled=!!e;$('#emclave').hidden=!!e;
  FQ.querySelector('.fuerte').textContent=e?'Guardar cambios':'Crear perfil';
  const yo=e?.correo===$('#micorreo').textContent;FQ.rol.disabled=yo;
  $('#emacciones').replaceChildren(...e&&!yo?[...e.rol!=='administrador'||!e.id?[boton('Poner contraseña nueva',()=>darClave({correo:e.correo,clave:claveNueva()}))]:[],boton(e.activo?'Suspender acceso':'Devolver acceso',()=>confirm(e.activo?'¿Suspender el acceso? No se borra nada y puede devolverlo cuando quiera.':'¿Devolverle el acceso?')&&guardarEmpleado({...e,activo:!e.activo}),e.activo?'peligro':'')]:[]);
  if(!Q.open)Q.showModal();
}
async function ocupado(hacer){
  const b=Q.querySelectorAll('form button,.acciones button');b.forEach(x=>{x.disabled=true});avisoQ.textContent='Guardando…';
  try{await hacer()}catch(e){avisoQ.textContent=e.codigo==='23505'?'Ya hay un perfil con ese correo.':e.codigo==='23514'?'Revise el nombre y el correo.':e.codigo==='filtrada'?'Esa contraseña ya apareció en robos de datos de otras páginas. Escriba una distinta.':e.codigo==='weak_password'?'Esa contraseña es muy fácil. Escriba una más larga.':e.codigo==='es_administrador'?'La contraseña de un administrador solo la cambia él mismo.':mensaje(e)}
  b.forEach(x=>{x.disabled=false});
}
const verEquipo=async()=>{equipo=await api('POST','/rest/v1/rpc/equipo_trabajo',{});pintar()};
const enviarEmpleado=(e,p_nuevo=false)=>api('POST','/rest/v1/rpc/guardar_empleado',{p_correo:e.correo,p_nombre:e.nombre||e.correo.split('@')[0].padEnd(2,'-'),p_rol:e.rol,p_activo:e.activo,p_nivel:e.nivel??null,p_permisos:e.permisos??null,p_nuevo}).then(async()=>{const s=e.sede||'neiva';if(s!==(equipo.find(x=>x.correo===e.correo)?.sede||'neiva'))await api('POST','/rest/v1/rpc/sede_empleado',{p_correo:e.correo,p_sede:s})});
const guardarEmpleado=e=>ocupado(async()=>{
  await enviarEmpleado(e);
  await verEquipo();fichaEmpleado(equipo.find(x=>x.correo===e.correo));avisoQ.textContent='Guardado.';
});
// Primero queda el perfil con sus permisos y después la cuenta, para que nadie entre con más de lo que se eligió.
// Si la contraseña no se acepta, el perfil ya existe sin cuenta: al intentar de nuevo se corrige ese mismo
const darClave=(d,nuevo)=>ocupado(async()=>{
  const {correo,clave}=d;
  if(await filtrada(clave))throw Object.assign(new Error('filtrada'),{codigo:'filtrada'});
  try{
    if(nuevo)await enviarEmpleado({...d,activo:true},!equipo.some(x=>x.correo===correo&&!x.id));
    await api('POST','/functions/v1/empleados',{correo,clave});
  }finally{await verEquipo().catch(()=>{})}
  FQ.hidden=true;$('#emacciones').replaceChildren();avisoQ.textContent='';
  const texto=`Acceso al panel de TODOHIDRAULICOS\n${location.origin}/panel\nCorreo: ${d.correo}\nContraseña: ${clave}\nAl entrar por primera vez, cree su propia contraseña.`;
  $('#emdatos').replaceChildren(el('p',{textContent:'Listo. Entréguele estos datos ahora: la contraseña no se vuelve a mostrar.'}),el('dl',{},...[['Correo',d.correo],['Contraseña',clave]].map(([t,x])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:x})))),boton('Copiar datos de ingreso',async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(texto);b.textContent='Copiado ✓'}catch{b.textContent='No se pudo copiar'}},'fuerte'));
  $('#emdatos').hidden=false;
});
FQ.addEventListener('submit',e=>{
  e.preventDefault();
  const d={nombre:FQ.nombre.value.trim(),correo:FQ.correo.value.trim().toLowerCase(),rol:FQ.rol.value,sede:FQ.sede.value,...leerAcceso()};
  if(editando)guardarEmpleado({...editando,...d,correo:editando.correo});else darClave({...d,clave:FQ.clave.value},true);
});
Q.addEventListener('close',()=>{$('#emdatos').replaceChildren()});
$('#nuevoempleado').addEventListener('click',()=>fichaEmpleado());

// Informe a la medida
const I=$('#hacerinforme'),FI=I.querySelector('form');
const PARTES={resumen:'Resumen explicado',cifras:'Cifras clave',graficas:'Gráficas',tipos:'Tipos de equipo',valor:'Trabajos de mayor valor',cartera:'Cartera',pagos:'Dinero recibido',tecnicos:'Trabajo por técnico',inventario:'Inventario y ventas',equipos:'Lista de equipos',visitas:'Lista de visitas'};
const MODELOS={Completo:Object.keys(PARTES),Gerencia:['resumen','cifras','graficas','valor','cartera'],Dinero:['resumen','cifras','valor','cartera','pagos','inventario'],Taller:['resumen','tipos','tecnicos','inventario','equipos'],Visitas:['resumen','visitas']};
$('#partes').append(...Object.entries(PARTES).map(([k,t])=>conInterruptor(el('input',{type:'checkbox',name:'parte',value:k,checked:true}),t)));
const todasPartes=encenderTodo($('#partes'));$('#partes').querySelector('legend').after(todasPartes);
const marcadas=()=>[...FI.querySelectorAll('[name=parte]:checked')].map(x=>x.value);
function verModelo(){const m=marcadas().join();for(const b of $('#tiposinforme').children)b.setAttribute('aria-pressed',MODELOS[b.textContent].join()===m);todasPartes.revisa()}
$('#tiposinforme').append(...Object.keys(MODELOS).map(t=>boton(t,()=>{FI.querySelectorAll('[name=parte]').forEach(x=>{x.checked=MODELOS[t].includes(x.value)});verModelo()})));
FI.addEventListener('change',verModelo);verModelo();
function informeDe(){
  const a=tab.anio,m=tab.mes,v=vista;
  tab.anio=FI.anio.value;tab.mes=+FI.mes.value;vista='tablero';pintarTablero();
  const d=tab.informe;tab.anio=a;tab.mes=m;pintarTablero();vista=v;
  return {...d,partes:marcadas(),para:FI.para.value.trim(),...FI.portada.value.trim()&&{nombre:FI.portada.value.trim()},obs:FI.obs.value.trim()};
}
function abrirInforme(){
  const v=vista;vista='tablero';pintarTablero();vista=v;
  FI.anio.replaceChildren(...[...$('#anios').children].map(b=>el('option',{textContent:b.textContent,value:b.textContent})));FI.anio.value=tab.anio;
  FI.mes.replaceChildren(...['Todo el año',...MESES_LARGOS.map(mayus)].map((t,i)=>el('option',{textContent:t,value:i-1})));FI.mes.value=tab.mes;
  FI.querySelector('.error').textContent='';I.showModal();
}
$('#sugerir').addEventListener('click',()=>{
  const d=informeDe(),h=resumen(d),n=d.cartera.filter(x=>x.atraso).length;
  if(FI.obs.value.trim()&&!confirm('¿Cambiar lo que ya escribió por un borrador nuevo?'))return;
  FI.obs.value=[`Durante el periodo ${d.periodo} se registraron ${d.visitas.length} visitas y se recibieron ${d.recibidos.length} equipos en el taller.`,...h.slice(1).map(([,t,x])=>`${t}. ${x}`),n&&`Se recomienda hacer seguimiento a ${n} ${n===1?'orden vencida':'órdenes vencidas'} de cartera.`].filter(Boolean).join('\n').slice(0,1500);
});
FI.addEventListener('submit',e=>{
  e.preventDefault();
  const x=FI.querySelector('.error'),pdf=e.submitter?.value!=='excel';
  if(!marcadas().length){x.textContent='Marque al menos una parte.';return}
  x.textContent='';const d=informeDe();
  crearArchivo(()=>pdf?hacerPdf(d):hacerExcel(d),x);
});
$('#carterapdf').addEventListener('click',()=>{const v=vista;vista='tablero';pintarTablero();vista=v;crearArchivo(()=>hacerPdf({...tab.informe,archivo:'TODOHIDRAULICOS-cartera-'+HOY(),nombre:'Informe de cartera',periodo:'Cartera a hoy',desde:null,partes:['cartera']}))});
$('#precibo').addEventListener('click',()=>crearArchivo(()=>pdfRecibo(orden1())));
$('#ptecnico').addEventListener('click',()=>crearArchivo(()=>pdfTecnico(orden1())));

// Botones que abren una sección o una ventana
document.querySelectorAll('[data-ir]').forEach(b=>b.addEventListener('click',()=>{ver(b.dataset.ir);scrollTo(0,0)}));
document.querySelectorAll('[data-abre]').forEach(b=>b.addEventListener('click',()=>b.dataset.abre==='hacerinforme'?abrirInforme():abrirAsistente()));

// Aviso de visita nueva mientras el panel esté abierto
let vistas=null,sonido=null,urgentes=null;
function pitar(tono=880,veces=1){if(sonido)for(let i=0;i<veces;i++){const o=sonido.createOscillator(),g=sonido.createGain(),t=sonido.currentTime+i*.45;g.gain.value=.15;o.frequency.value=tono;o.connect(g).connect(sonido.destination);o.start(t);o.stop(t+.35)}}
// Una emergencia que recibió otra persona suena tres veces
function avisarUrgentes(){
  const l=ordenes.filter(o=>o.prioridad==='emergencia'&&enTaller(o)),n=urgentes?l.filter(o=>!urgentes.has(o.id)&&o.creada_por!==miId):[];urgentes=new Set(l.map(o=>o.id));
  if(n.length){tostar(`Emergencia: ${ot(n[0])}, ${n[0].equipo} de ${n[0].nombre}.`);pitar(1200,3)}
}
function avisarNuevas(){
  avisarUrgentes();
  const pend=visitas.filter(v=>v.estado==='solicitada'),nuevas=vistas?pend.filter(v=>!v.creada_por&&!vistas.has(v.id)):[];
  vistas=new Set(visitas.map(v=>v.id));
  document.title=(pend.length?`(${pend.length}) `:'')+'Panel · TODOHIDRAULICOS';
  if(!nuevas.length)return;
  const t=nuevas.length===1?`Visita nueva: ${nuevas[0].nombre}, ${largo(nuevas[0].fecha).toLowerCase()} a las ${HORAS[nuevas[0].hora]}`:`Llegaron ${nuevas.length} visitas nuevas`;
  $('#llego').textContent=t;
  pitar();
  try{if(!conPush&&window.Notification?.permission==='granted')new Notification('TODOHIDRAULICOS',{body:'Llegó una visita nueva'})}catch{/* en algunos celulares solo suena */}
}
;
// ===== panel/inventario.js
// Inventario: repuestos, aceites y filtros. La cantidad solo cambia con movimientos que guarda la base
const CLASES={repuesto:'Repuesto',aceite:'Aceite',filtro:'Filtro',otro:'Otro'};
const UNIDADES={unidad:['unidad','unidades'],juego:['juego','juegos'],metro:['metro','metros'],litro:['litro','litros'],cuarto:['cuarto','cuartos'],galon:['galón','galones'],balde:['balde','baldes'],tambor:['tambor','tambores'],kilo:['kilo','kilos']};
const MUEVE={entrada:'Entrada',salida:'Salida',devolucion:'Devolución',conteo:'Conteo',venta:'Venta',retorno:'Devolución de una venta'};
const numero=n=>n.toLocaleString('es-CO',{maximumFractionDigits:2});
const cuanto=(n,p)=>`${numero(n)} ${UNIDADES[p.unidad][n===1?0:1]}`;
const rotulo=p=>[p.nombre,p.marca,p.codigo].filter(Boolean).join(' · ');
const producto=id=>productos.find(p=>p.id===id);
const preciosDe=id=>precios.find(x=>x.producto_id===id)||{};
const porPedir=p=>p.activo&&(p.existencia===0||p.existencia<=minimoDe(p));
const pedido=()=>productos.filter(porPedir).sort((a,b)=>a.existencia-b.existencia);
const ventas=()=>movimientos.filter(m=>m.tipo==='venta'&&!m.anulado_en);
const detalleVenta=m=>{const p=producto(m.producto_id);return p?`${p.nombre}, ${cuanto(m.cantidad,p)}`:''};
// Todo el dinero que entra: pagos de órdenes y ventas de mostrador
// Lo pagado con saldo a favor no se cuenta otra vez: ese dinero ya había entrado. Las devoluciones en dinero restan el día en que se hacen
const partesDe=m=>m.medio==='mixto'?Object.entries(m.reparto).map(([medio,valor],i)=>({...m,medio,valor,cantidad:i?0:m.cantidad})):[m];
const retornos=()=>movimientos.filter(m=>m.tipo==='retorno');
const ingresos=()=>[...pagos.filter(p=>!p.anulado_en&&p.medio!=='saldo'),...ventas().filter(m=>m.medio!=='saldo').flatMap(partesDe).map(m=>({...m,orden_id:null,nota:detalleVenta(m)})),...retornos().filter(m=>m.medio!=='saldo').map(m=>({...m,orden_id:null,valor:-m.valor,cantidad:-m.cantidad,nota:'Devolución: '+detalleVenta(m)}))].sort((a,b)=>a.creado_en<b.creado_en?1:-1);
// Lo que lleva una orden: salidas menos devoluciones
function usados(id){
  const m=new Map();
  for(const x of movimientos)if(x.orden_id===id)m.set(x.producto_id,(m.get(x.producto_id)||0)+(x.tipo==='salida'?x.cantidad:-x.cantidad));
  return [...m].map(([k,n])=>[producto(k),Math.round(n*100)/100]).filter(([p,n])=>p&&n>0);
}
async function traerInventario(){
  const suyo=rol!=='tecnico';
  [productos,precios,movimientos]=await Promise.all([traer('/rest/v1/productos?select=*&order=nombre,id'),suyo?traer('/rest/v1/productos_precios?select=*&order=producto_id'):[],traer('/rest/v1/movimientos?select=*&order=creado_en.desc,id'),traerBodegas()]);
  porSubir.forEach(aplicarVenta);
}

const G=$('#producto'),FG=G.querySelector('#datosproducto'),FM=$('#mover2'),FW=$('#vender'),avisoG=G.querySelector('.error');
let productoAbierto=null;
for(const [s,o] of [[FG.tipo,CLASES],[$('#claseinv'),CLASES],[FG.unidad,UNIDADES]])s.append(...Object.entries(o).map(([k,v])=>el('option',{value:k,textContent:Array.isArray(v)?mayus(v[0]):v})));

function pintarInventario(){
  $('#lproductos').replaceChildren(...productos.filter(p=>p.activo).map(p=>el('option',{value:rotulo(p)})));
  const suyo=rol!=='tecnico',act=productos.filter(p=>p.activo),mesHoy=HOY().slice(0,7);
  const valor=act.reduce((a,p)=>a+p.existencia*(preciosDe(p.id).costo||0),0),vendido=vendidas().filter(m=>enBogota(m.creado_en).slice(0,7)===mesHoy).reduce((a,m)=>a+m.valor,0);
  $('#cifrasinv').replaceChildren(...[[act.length,'Productos'],[pedido().length,'Por pedir'],...suyo?[[corto(valor),'Valor a costo'],[corto(vendido),'Vendido este mes']]:[]].map(([n,t])=>el('div',{},el('b',{textContent:n}),t)));
  const q=plano($('#buscarinv').value.trim()),c=$('#claseinv').value,e=$('#estadoinv').value;
  const l=porDiasProductos('inventario',productos).filter(p=>(e==='retirado'?!p.activo:p.activo&&(!e||(e==='pedir'?porPedir(p):e==='web'?p.publicado:e==='noweb'?!p.publicado:p.existencia===0)))&&(!c||p.tipo===c)&&q.split(/\s+/).every(w=>plano([p.nombre,p.codigo,p.marca,p.ubicacion,CLASES[p.tipo]].join(' ')).includes(w)));
  $('#productos').replaceChildren(...l.length?l.slice(0,100).map(p=>{
    const f=fichita(p.nombre,cuanto(p.existencia,p),[[CLASES[p.tipo],p.marca,p.codigo,p.ubicacion].filter(Boolean).join(' · '),suyo&&p.publicado&&'Sale en la tienda de la página',suyo&&preciosDe(p.id).precio!=null&&`Precio de venta: ${pesos(preciosDe(p.id).precio)}`],...suyo?[boton('Abrir',()=>fichaProducto(p.id)),...p.activo&&p.existencia?[boton('Vender',()=>{fichaProducto(p.id);$('#dvender').open=true;FW.cantidad.focus()})]:[],p.activo?boton('Quitar',()=>quitarProducto(p)):boton('Volver a activar',()=>activarProducto(p))]:[]);
    if(porPedir(p))f.children[0].after(el('i',{className:'senal',textContent:p.existencia?'Por pedir':'Agotado'}));
    return f;
  }):[nadaPorDias('inventario',productos.length?'No hay productos con esos datos.':'Todavía no hay productos.')]);
  botonTienda(l,e);
  $('#masinv').textContent=l.length>100?`Se muestran 100 de ${l.length}. Use el buscador para ver los demás.`:'';
}
for(const s of ['#buscarinv','#claseinv','#estadoinv'])$(s).addEventListener('input',pintarInventario);

function filaMovimiento(m,conProducto){
  const p=producto(m.producto_id),o=m.orden_id&&ordenes.find(x=>x.id===m.orden_id);
  const f=fichita(MUEVE[m.tipo]+(m.anulado_en?' (anulada)':''),m.valor!=null?pesos(m.valor):cuanto(m.cantidad,p),[[conProducto&&p.nombre,m.valor!=null&&cuanto(m.cantidad,p),`Quedaron ${numero(m.queda)}`].filter(Boolean).join(' · '),[momento(m.creado_en),nombreDe(m.creado_por)].filter(Boolean).join(' · '),o&&`${ot(o)} · ${o.nombre}`,[m.cliente,m.medio&&MEDIOS[m.medio]].filter(Boolean).join(' · '),m.nota],
    ...m.tipo==='venta'&&!m.anulado_en?[boton('Comprobante PDF',()=>crearArchivo(()=>pdfVenta(ventas().filter(v=>v===m||m.grupo&&v.grupo===m.grupo)),avisoG)),...porDevolver(m)>0&&!m.porsubir?[boton('Devolver o cambiar',()=>devolverVenta([m]))]:[],...rol==='administrador'&&!m.pedido_id&&!m.porsubir?[boton('Anular venta',()=>confirm('¿Anular esta venta? La cantidad vuelve al inventario y la venta queda guardada como anulada.')&&anularVenta(m),'peligro')]:[]]:[]);
  if(m.anulado_en)f.classList.add('anulado');
  return f;
}
function fichaProducto(id=null){
  const p=id&&producto(id),x=id?preciosDe(id):{};
  productoAbierto=id;avisoG.textContent='';FG.reset();FM.reset();FW.reset();
  $('#prtitulo').textContent=p?p.nombre:'Producto nuevo';$('#prhay').textContent=p?`Hay ${cuanto(p.existencia,p)}${p.minimo?`. Pedir cuando queden ${numero(p.minimo)}.`:'.'}`:'';
  if(p){for(const k of ['nombre','tipo','codigo','marca','ubicacion','unidad','minimo'])FG[k].value=p[k]??'';FG.costo.value=x.costo??'';FG.precio.value=x.precio??''}
  $('#prcantidad').hidden=!!p;FG.cantidad.disabled=!!p;FG.querySelector('.fuerte').textContent=p?'Guardar cambios':'Crear producto';
  for(const s of ['#dvender','#dmover','#dhistoria'])$(s).hidden=!p||(s!=='#dhistoria'&&!p.activo);
  $('#enlatienda').hidden=!p?.activo;$('#enlatienda').textContent=p?.publicado?'Quitar de la tienda de la página':'Mostrar en la tienda de la página';$('#retirar').hidden=!p;$('#retirar').textContent=p?.activo?'Retirar del inventario':'Volver a activar';
  G.querySelectorAll('details').forEach(d=>{d.open=false});$('#ddatos').open=!p;
  if(p)$('#prhistoria').replaceChildren(...movimientos.filter(m=>m.producto_id===id).slice(0,30).map(m=>filaMovimiento(m)));
  pintarBodegas(p);pintarFoto(p);masDeProducto(p);$('#dayudaproducto').hidden=!p;
  if(!G.open)G.showModal();
}
const falloG=e=>({'23505':'Ya hay un producto con ese nombre o ese código.','23514':'Revise los datos del producto.'}[e.codigo]||mensaje(e));
let guardandoG=false;
async function enG(hacer,texto){
  if(guardandoG)return;
  guardandoG=true;avisoG.textContent='Guardando…';
  try{const id=await hacer()||productoAbierto;pintar();fichaProducto(id);avisoG.textContent=texto}catch(e){avisoG.textContent=falloG(e)}
  guardandoG=false;
}
async function mover(datos){
  const [m]=await api('POST','/rest/v1/movimientos',datos);
  movimientos.unshift(m);productos=productos.map(p=>p.id===m.producto_id?{...p,existencia:m.queda}:p);
}
const guardarProducto=d=>async()=>{const id=await api('POST','/rest/v1/rpc/guardar_producto',{p:d});await traerInventario();return id};
const datosG=()=>{const d=Object.fromEntries([...new FormData(FG)].map(([k,v])=>[k,v.trim()||null]));for(const k of ['minimo','cantidad','costo','precio'])if(d[k])d[k]=+d[k];return {...d,id:productoAbierto,activo:producto(productoAbierto)?.activo??true}};
FG.addEventListener('submit',e=>{e.preventDefault();enG(guardarProducto(datosG()),productoAbierto?'Guardado.':'Producto creado.')});
$('#retirar').addEventListener('click',()=>{
  const p=producto(productoAbierto),x=preciosDe(p.id);
  if(!p.activo||confirm('¿Retirar este producto? No se borra: deja de salir en las listas y puede volver a activarlo.'))enG(guardarProducto({...p,costo:x.costo,precio:x.precio,activo:!p.activo}),p.activo?'Retirado.':'Activo otra vez.');
});
FM.addEventListener('submit',e=>{e.preventDefault();enG(()=>mover({producto_id:productoAbierto,tipo:FM.tipo.value,cantidad:+FM.cantidad.value,nota:FM.nota.value.trim()||null}),'Movimiento guardado.')});
// El valor se calcula con el precio, y se puede cambiar si hay descuento
FW.cantidad.addEventListener('input',()=>{const v=precioHoy(producto(productoAbierto));if(v!=null)FW.valor.value=Math.round(v*FW.cantidad.value)||''});
FW.addEventListener('submit',e=>{e.preventDefault();enG(()=>registrarVenta([{p:productoAbierto,c:+FW.cantidad.value,v:+FW.valor.value}],FW.medio.value,FW.cliente.value.trim()||null).then(()=>{}),'Venta guardada. El comprobante está en el historial.').then(()=>{if(avisoG.textContent.startsWith('Venta'))$('#dhistoria').open=true})});
const anularVenta=m=>enG(async()=>{await api('PATCH','/rest/v1/movimientos?id=eq.'+m.id,{anulado_en:new Date().toISOString()});await Promise.all([traerInventario(),traerSaldos()])},'Venta anulada. La cantidad volvió al inventario.');
$('#nuevoproducto').addEventListener('click',()=>fichaProducto());

// Productos usados en una orden
const FU=$('#usar');
function pintarUsados(o){
  $('#ousados').replaceChildren(...usados(o.id).map(([p,n])=>fichita(p.nombre,cuanto(n,p),[p.marca,p.codigo].filter(Boolean).join(' · '),...rol==='tecnico'&&o.estado==='entregado'||o.estado==='anulado'?[]:[boton('Quitar',()=>devolverUsado(o,p,n))])));
  FU.hidden=o.estado==='anulado'||rol==='tecnico'&&o.estado==='entregado';
}
FU.addEventListener('submit',async e=>{
  e.preventDefault();
  const v=e.submitter?.value||'salida',p=productos.find(x=>x.activo&&rotulo(x)===FU.producto.value.trim()),o=orden1();
  if(!p){dice('Elija un producto de la lista.');return}
  const b=FU.querySelectorAll('button');b.forEach(x=>{x.disabled=true});dice('Guardando…');
  try{
    await mover({producto_id:p.id,orden_id:o.id,tipo:v,cantidad:+FU.cantidad.value});
    FU.reset();pintar();if(ordenAbierta===o.id)pintarUsados(o);dice(v==='salida'?`Descontado del inventario. Quedan ${cuanto(producto(p.id).existencia,p)}.`:'Devuelto al inventario.');
  }catch(x){dice(mensaje(x))}
  b.forEach(x=>{x.disabled=false});
});
// En la cotización: al elegir un producto se llena su precio
$('#renglones').addEventListener('change',e=>{
  if(!e.target.matches('.d'))return;
  const p=productos.find(x=>rotulo(x)===e.target.value),v=p&&precioHoy(p);
  if(v!=null){e.target.closest('.renglon').querySelector('.v').value=v;totalZ()}
});
$('#traerusados').addEventListener('click',()=>{
  const l=usados(ordenAbierta);
  if(!l.length){FZ.querySelector('.error').textContent='Esta orden todavía no tiene productos usados.';return}
  for(const r of [...$('#renglones').children])if(!r.querySelector('.d').value.trim())r.remove();
  for(const [p,n] of l.slice(0,30-$('#renglones').children.length)){const r=renglon();r.querySelector('.d').value=rotulo(p).slice(0,160);r.querySelector('.c').value=n;r.querySelector('.v').value=preciosDe(p.id).precio??''}
  FZ.querySelector('.error').textContent='';totalZ();
});

async function pdfVenta(l){
  const m=l[0],{P,H,fin}=await documento('Comprobante de venta',fechaDia(enBogota(m.creado_en)),[['Cliente',m.cliente],['Fecha de venta',momento(m.creado_en)],['Medio de pago',medioDicho(l)],['N.º del comprobante',m.referencia]]);
  H.titulo('Producto');
  H.tabla([{t:'Descripción',w:315},{t:'Cantidad',w:100,a:'d'},{t:'Valor',w:100,a:'d',n:true}],[...l.map(x=>[x,producto(x.producto_id)]).map(([x,p])=>[rotulo(p),cuanto(x.cantidad,p),pesos(x.valor)]),{total:['Total','',pesos(total(l))]}]);
  const dv=retornos().filter(r=>l.some(x=>x.id===r.venta_id));
  if(dv.length){H.titulo('Devoluciones');H.tabla([{t:'Descripción',w:315},{t:'Cantidad',w:100,a:'d'},{t:'Valor',w:100,a:'d',n:true}],dv.map(r=>[`${rotulo(producto(r.producto_id))}. ${r.nota}`,cuanto(r.cantidad,producto(r.producto_id)),conSigno(-r.valor)]))}
  pieCodigo(H,'V',m.grupo||m.id);
  H.parrafo('Este comprobante no es una factura.',{t:8.5,c:GRIS});
  firmaPropia(P,H,m.creado_por,'Vendido por');
  return fin(`Venta-${enBogota(m.creado_en)}-TODOHIDRAULICOS`);
}
const columnasPedido=[{t:'Producto',w:205},{t:'Marca',w:80},{t:'Código',w:80},{t:'Hay',w:80,a:'d',n:true},{t:'Mínimo',w:70,a:'d'}];
const filaPedido=p=>[p.nombre,p.marca,p.codigo,cuanto(p.existencia,p),numero(p.minimo)];
async function pdfInventario(){
  const act=productos.filter(p=>p.activo),l=pedido(),{H,fin}=await documento('Inventario',fechaDia(HOY()),[['Productos',String(act.length)],['Por pedir',String(l.length)]]);
  if(l.length){H.titulo('Por pedir',90);H.tabla(columnasPedido,l.map(filaPedido))}
  for(const [k,t] of Object.entries(CLASES)){const x=act.filter(p=>p.tipo===k);if(x.length){H.titulo(`${t} (${x.length})`,90);H.tabla([{t:'Producto',w:175},{t:'Marca',w:75},{t:'Código',w:75},{t:'Ubicación',w:95},{t:'Hay',w:95,a:'d',n:true}],x.map(p=>[p.nombre,p.marca,p.codigo,p.ubicacion,cuanto(p.existencia,p)]))}}
  if(!act.length)H.parrafo('Todavía no hay productos.');
  return fin('TODOHIDRAULICOS-inventario-'+HOY());
}
$('#inventariopdf').addEventListener('click',()=>crearArchivo(pdfInventario,$('#avisoinv')));
;
// ===== panel/inicio.js
// Menú lateral por grupos. En pantallas anchas queda fijo; en el celular se abre con el botón Menú
const MN=$('#menu');
MN.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{if(MN.matches(':popover-open'))MN.hidePopover();scrollTo(0,0)}));
function armarMenu(){
  const puede=menuDe();document.querySelectorAll('[data-ir]').forEach(b=>b.classList.toggle('sinpermiso',!puede.includes(b.dataset.ir)));
  MN.querySelectorAll('button').forEach(b=>{b.hidden=!b.dataset.accion&&!puede.includes(b.dataset.vista||b.dataset.abre)});
  MN.querySelectorAll('details').forEach(d=>{d.hidden=![...d.querySelectorAll('button')].some(b=>!b.hidden)});
}

// Inicio: saludo, cifras del periodo comparadas con el anterior y lo que falta por atender
let miCorreo='',miId='',miNombre='';
function pintarNombre(){
  const n=miNombre,h=new Date(Date.now()-5*36e5).getUTCHours();
  $('#yo').textContent=n;
  $('#saludo').textContent=(h<12?'Buenos días':h<19?'Buenas tardes':'Buenas noches')+(n?', '+n.split(' ')[0]:'');
}
const suma=(f,n)=>clave(new Date(+new Date(f)+n*DIA));
// [desde, hasta] del periodo que contiene la fecha
function tramo(p,f){
  const [a,m]=f.split('-').map(Number);
  if(p==='dia')return [f,f];
  if(p==='semana'){const i=suma(f,-((new Date(f).getUTCDay()+6)%7));return [i,suma(i,6)]}
  if(p==='mes')return [f.slice(0,8)+'01',clave(new Date(Date.UTC(a,m,0)))];
  return [a+'-01-01',a+'-12-31'];
}
// El periodo anterior. Si el actual no ha terminado, se comparan los mismos días
function comparar(p,f){
  const [i,z]=tramo(p,f),h=HOY(),[pi,pz]=tramo(p,suma(i,-1)),parcial=h>=i&&h<z;
  const mismo=parcial?p==='año'?+pi.slice(0,4)+h.slice(4):suma(pi,Math.round((new Date(h)-new Date(i))/DIA)):pz;
  return {ahora:[i,z],antes:[pi,mismo<pz?mismo:pz],parcial};
}
const ICONOS={dinero:['M4 7h16v11H4z','M4 11h16','M8 15h3'],equipo:['M15 5a4 4 0 0 0-5 5l-6 6 3 3 6-6a4 4 0 0 0 5-5l-3 3-3-3z'],visita:['M4 6h16v14H4z','M4 10h16','M9 3v4','M15 3v4'],cobrar:['M12 3v18','M16 7c-1-1-2-2-4-2-3 0-4 2-4 3 0 4 8 3 8 7 0 2-2 3-4 3s-4-1-4-2']};
function cifra(icono,titulo,valor,pie,tono=''){
  return el('div',{},svg('svg',{viewBox:'0 0 24 24',class:'icono','aria-hidden':'true'},...ICONOS[icono].map(d=>svg('path',{d}))),el('span',{textContent:titulo}),el('b',{textContent:valor}),el('small',{className:tono,textContent:pie}));
}
function cambio(a,b){
  if(!b)return [a?'Antes: 0':'Igual que antes',''];
  const p=Math.round((a-b)/b*100);
  return [`${p>0?'+':''}${p.toLocaleString('es-CO')} % frente al anterior`,p>0?'sube':p<0?'baja':''];
}
function pintarInicio(){
  pintarNombre();
  const p=$('#periodo').value,f=$('#fechainicio').value||HOY(),{ahora,antes,parcial}=comparar(p,f),en=([i,z],d)=>d>=i&&d<=z;
  const total=(l,dia,valor=()=>1)=>[ahora,antes].map(t=>l.filter(x=>en(t,dia(x))).reduce((a,x)=>a+valor(x),0));
  const dinero=total(ingresos(),x=>enBogota(x.creado_en),x=>x.valor),eq=total(ordenes.filter(o=>o.estado!=='anulado'),o=>enBogota(o.creada_en)),vi=total(visitas.filter(v=>v.estado!=='cancelada'),v=>enBogota(v.creada_en)),debe=deudas(),c=porCliente(debe).length;
  $('#cifrasinicio').replaceChildren(
    cifra('dinero','Dinero recibido',pesos(dinero[0]),...cambio(...dinero)),cifra('equipo','Equipos recibidos',eq[0],...cambio(...eq)),
    cifra('visita','Visitas solicitadas',vi[0],...cambio(...vi)),cifra('cobrar','Por cobrar hoy',pesos(debe.reduce((a,x)=>a+x.saldo,0)),c===1?'1 cliente con saldo':c+' clientes con saldo','saldo'));
  const largoDe=([i,z])=>i===z?fechaDia(i):`${fechaDia(i)} al ${fechaDia(z)}`,porMes=p==='mes'||p==='año';
  $('#rango').textContent=`${largoDe(ahora)}. ${parcial?'Se compara con los mismos días del periodo anterior':'Se compara con el periodo anterior'}: ${largoDe(antes)}.${porMes?'':' El PDF y el Excel salen por mes o por año.'}`;
  $('#ipdf').disabled=$('#iexcel').disabled=!porMes;
  // Lo que necesita atención hoy
  const irA=(n,uno,varios,hacer)=>n&&boton(`${n} ${n===1?uno:varios}`,()=>{hacer();scrollTo(0,0)});
  const taller=e=>()=>{$('#buscarorden').value='';$('#estadoorden').value=e;buscarOrden();ver('taller')};
  const l=[irA(visitas.filter(v=>v.estado==='solicitada').length,'visita por confirmar','visitas por confirmar',()=>{$('#buscar').value='';$('#estado').value='solicitada';buscar();ver('todas')}),
    irA(ordenes.filter(atrasada).length,'equipo atrasado','equipos atrasados',taller('atrasada')),irA(ordenes.filter(o=>o.estado==='listo').length,'equipo listo para entregar','equipos listos para entregar',taller('listo')),
    irA(pedido().length,'producto por pedir','productos por pedir',()=>{$('#buscarinv').value='';$('#claseinv').value='';$('#estadoinv').value='pedir';pintarInventario();ver('inventario')})].filter(Boolean);
  $('#atender').replaceChildren(el('b',{textContent:l.length?'Por atender':'Todo al día'}),...l.length?[el('div',{className:'par'},...l)]:[el('span',{textContent:'No hay nada pendiente por ahora.'})]);
  $('#recientes').replaceChildren(...ordenes.length?ordenes.slice(0,5).map(tarjetaOrden):[vacio('Todavía no hay equipos en el taller.')]);
}
$('#periodo').addEventListener('change',pintarInicio);$('#fechainicio').addEventListener('change',pintarInicio);
// El informe es el mismo del tablero, con el mes o el año elegido aquí
function informeInicio(){
  const f=$('#fechainicio').value||HOY(),antes=[vista,tab.anio,tab.mes,tab.informe];
  vista='tablero';tab.anio=f.slice(0,4);tab.mes=$('#periodo').value==='año'?-1:+f.slice(5,7)-1;pintarTablero();
  const d=tab.informe;[vista,tab.anio,tab.mes,tab.informe]=antes;
  return d;
}
$('#ipdf').addEventListener('click',()=>{const d=informeInicio();crearArchivo(()=>hacerPdf(d),$('#avisoinicio'))});
$('#iexcel').addEventListener('click',()=>{const d=informeInicio();crearArchivo(()=>hacerExcel(d),$('#avisoinicio'))});
$('#imprimir').addEventListener('click',()=>print());
;
// ===== panel/modulos.js
// Módulos del menú: panel del taller, registros, pedidos, ruta, clientes, descuentos, gastos, recorridos y cuentas de pago
let pedidos=[],descuentos=[],gastos=[],recorridos=[],cuentasPago=[];
const GASTO={combustible:'Combustible',peajes:'Peajes y parqueo',viaticos:'Viáticos',repuestos:'Repuestos y materiales',herramienta:'Herramienta',nomina:'Nómina',arriendo:'Arriendo',servicios:'Servicios',otro:'Otro'};
const BANCO={ahorros:'Cuenta de ahorros',corriente:'Cuenta corriente',nequi:'Nequi',daviplata:'Daviplata',llave:'Llave Bre-B',otro:'Otro',enlace:'Enlace de pago en línea'};
const PEDIDO={pendiente:'Pendiente',entregado:'Entregado',anulado:'Anulado'};
const pd=p=>'PED-'+String(p.numero).padStart(4,'0');
const jefe=()=>rol==='administrador',total=(l,f=x=>x.valor)=>l.reduce((a,x)=>a+f(x),0);
const opciones=(s,o,...antes)=>{const v=s.value;s.replaceChildren(...antes,...Object.entries(o).map(([k,t])=>el('option',{value:k,textContent:t})));if([...s.options].some(x=>x.value===v))s.value=v};
const gente=()=>Object.fromEntries(equipo.filter(e=>e.id&&e.activo).map(e=>[e.id,e.nombre||e.correo]));
// Mapa de Google dentro del panel: satélite, calles o el camino. El tráfico en vivo se abre en Google Maps
function mapaGoogle(lugar,desde){
  const gps=/^-?[\d.]+,-?[\d.]+$/.test(lugar),q=encodeURIComponent(lugar),base='https://www.google.com/maps?hl=es&output=embed&';
  const marco=el('iframe',{className:'google',title:'Mapa de Google',referrerPolicy:'no-referrer',allowFullscreen:true}),tipos=[['Satélite',`q=${q}&t=h&z=18`],['Mapa',`q=${q}&t=m&z=17`],...desde?[['Camino',`saddr=${encodeURIComponent(desde)}&daddr=${q}`]]:[]];
  const b=tipos.map(([t,u])=>boton(t,()=>{marco.src=base+u;b.forEach(x=>x.setAttribute('aria-pressed',x.textContent===t))}));
  b[0].click();
  return el('div',{className:'mapagoogle'},el('div',{className:'par'},...b,...gps?[ir('Ver tráfico',`https://www.google.com/maps/@?api=1&map_action=map&center=${q}&zoom=16&layer=traffic`)]:[]),marco);
}
const comoLlegar=l=>ir('Cómo llegar','https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(l));
const verMapa=(titulo,lugar,datos=[])=>detalle(titulo,datos,[comoLlegar(lugar)],mapaGoogle(lugar));
let reloj=0;
function tostar(t){$('#toast').textContent=t;clearTimeout(reloj);reloj=setTimeout(()=>{$('#toast').textContent=''},5000)}
async function intentar(hacer,texto,donde=null){
  const di=t=>donde?donde.textContent=t:tostar(t);
  if(donde)di('Guardando…');
  try{await hacer();pintar();di(texto);return true}catch(e){di(e.codigo==='23514'||e.codigo==='23502'?'Revise los datos.':mensaje(e));return false}
}
async function traerModulos(){
  const T1=(n,o,si=true)=>si?traer(`/rest/v1/${n}?select=*&order=${o}`):[],suyo=rol!=='tecnico';
  let a;[saldos,pedidos,descuentos,gastos,recorridos,cuentasPago,a,fichas,calificaciones,portales,cambios,pqr]=await Promise.all([T1('saldos','creado_en.desc,id',suyo),T1('pedidos','numero.desc',suyo),T1('descuentos','desde.desc,id',suyo),T1('gastos','fecha.desc,creado_en.desc,id'),T1('recorridos','inicio.desc,id'),T1('cuentas_pago','banco,id',suyo),traer('/rest/v1/actas?select=*&tipo=not.in.(recibe,entrega,desarme,acuerdo)&order=creado_en.desc,id'),T1('fichas','creado_en.desc,id'),T1('calificaciones','creado_en.desc,id',suyo),T1('portales','id',suyo),jefe()?api('GET','/rest/v1/cambios?select=*&order=id.desc&limit=500'):[],T1('pqr','numero.desc',suyo)]);
  // Las firmas pesan más: se piden solo al abrir cada orden o visita
  actas=[...a,...actas.filter(x=>['recibe','entrega','desarme','acuerdo'].includes(x.tipo))];
}
function limpiarModulos(){saldos=[];bodegas=[];enBodega=[];traslados=[];pedidos=[];descuentos=[];gastos=[];recorridos=[];cuentasPago=[];actas=[];fichas=[];calificaciones=[];portales=[];cambios=[];pqr=[];antesDespues=null;factor=null;$('#formulario').close();pararGps();$('#detalle').close();document.querySelectorAll('.propio').forEach(f=>f.reset());donde=null}

// ---------- PDF y Excel de cualquier lista ----------
const SACA={
  registros:()=>({titulo:'Registros',cols:[['Fecha',95],['Tipo',80],['Detalle',245],['Quién',95]],filas:losRegistros().map(r=>[momento(r.en),r.tipo,r.texto,r.quien])}),
  pedidos:()=>({titulo:'Pedidos',cols:[['Pedido',60],['Fecha',62],['Cliente',140],['Teléfono',83],['Estado',75],['Total',95,'$']],filas:losPedidos().map(p=>[pd(p),fechaDia(p.fecha),p.cliente,p.telefono,PEDIDO[p.estado],p.total])}),
  clientes:()=>({titulo:'Clientes',cols:[['Cliente',170],['Teléfono',90],['Equipos',55,'n'],['Visitas',55,'n'],['Pedidos',55,'n'],['Debe',90,'$']],filas:clientesVistos().map(c=>[c.nombre,c.telefono,c.ordenes.length,c.visitas.length,c.pedidos.length,c.debe])}),
  productos:()=>({titulo:'Productos y precios',cols:[['Producto',185],['Clase',60],['Código',75],['Costo',65,'$'],['Precio',65,'$'],['Con descuento',65,'$']],filas:losProductos().map(p=>[p.nombre+(p.marca?' · '+p.marca:''),CLASES[p.tipo],p.codigo,preciosDe(p.id).costo??'',preciosDe(p.id).precio??'',precioHoy(p)??''])}),
  gastos:()=>({titulo:'Gastos',cols:[['Fecha',62],['Tipo',105],['Quién',100],['Medio',75],['Nota',93],['Valor',80,'$']],filas:losGastos().map(g=>[fechaDia(g.fecha),nombreGasto(g),nombreDe(g.creado_por)||$('#yo').textContent,MEDIOS[g.medio],g.nota,g.valor])})
};
async function sacarPdf({titulo,cols,filas}){
  const {H,fin}=await documento(titulo,fechaDia(HOY()),[['Registros',String(filas.length)]]),ver=(v,t)=>v===''||v==null?'':t==='$'?pesos(v):t==='n'?numero(v):v,ult=cols.length-1;
  const plata=cols.map((c,i)=>c[2]==='$'&&cols[ult][2]==='$'&&i===ult);
  if(filas.length)H.tabla(cols.map(([t,w,k])=>({t,w,...(k&&{a:'d'})})),[...filas.map(f=>f.map((v,i)=>ver(v,cols[i][2]))),...plata[ult]&&titulo!=='Productos y precios'?[{total:cols.map((c,i)=>i===ult?pesos(filas.reduce((a,f)=>a+Number(f[i]||0),0)):i?'':'Total')}]:[]]);else H.parrafo('No hay datos para mostrar.');
  return fin(`TODOHIDRAULICOS-${plano(titulo).replace(/[^a-z0-9]+/g,'-')}-${HOY()}`);
}
// Un Excel sencillo: título, encabezados y filas, con pesos y filtros
function sacarExcel({titulo,cols,filas}){
  const x=t=>String(t??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const letra=i=>String.fromCharCode(65+i),z=letra(cols.length-1),texto=(r,v,s)=>`<c r="${r}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  const cuerpo=filas.map((f,n)=>`<row r="${n+4}">${f.map((v,i)=>typeof v==='number'?`<c r="${letra(i)}${n+4}" s="${cols[i][2]==='$'?4:3}"><v>${v}</v></c>`:v==null||v===''?`<c r="${letra(i)}${n+4}" s="3"/>`:texto(letra(i)+(n+4),v,3)).join('')}</row>`).join('');
  const hoja=`${CAB}<worksheet xmlns="${NS}spreadsheetml/2006/main"><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${Math.round(c[1]/5)+4}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1" ht="28" customHeight="1">${texto('A1',`TODOHIDRAULICOS · ${titulo} · ${fechaDia(HOY())}`,1)}</row><row r="3">${cols.map((c,i)=>texto(letra(i)+3,c[0],2)).join('')}</row>${cuerpo}</sheetData><autoFilter ref="A3:${z}${filas.length+3}"/></worksheet>`;
  const borde='<border><left/><right/><top/><bottom style="thin"><color rgb="FFDDD6C2"/></bottom></border>',fmt=(n,f,r,b)=>`<xf numFmtId="${n}" fontId="${f}" fillId="${r}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="${b}"/></xf>`;
  const estilos=`${CAB}<styleSheet xmlns="${NS}spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;\\ #,##0"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="15"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF101B30"/></patternFill></fill></fills><borders count="2"><border/>${borde}</borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf xfId="0"/>${fmt(0,1,0,0)}${fmt(0,2,2,0)}${fmt(0,0,0,1)}${fmt(164,0,0,1)}</cellXfs></styleSheet>`;
  const rel=(...l)=>`${CAB}<Relationships xmlns="${NS}package/2006/relationships">${l.map(([t,r],i)=>`<Relationship Id="rId${i+1}" Type="${REL}/${t}" Target="${r}"/>`).join('')}</Relationships>`,tipo='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  return new File(comprimir([['[Content_Types].xml',`${CAB}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipo}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}styles+xml"/></Types>`],['_rels/.rels',rel(['officeDocument','xl/workbook.xml'])],['xl/workbook.xml',`${CAB}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="Datos" sheetId="1" r:id="rId1"/></sheets></workbook>`],['xl/_rels/workbook.xml.rels',rel(['worksheet','worksheets/sheet1.xml'],['styles','styles.xml'])],['xl/styles.xml',estilos],['xl/worksheets/sheet1.xml',hoja]]),`TODOHIDRAULICOS-${plano(titulo).replace(/[^a-z0-9]+/g,'-')}-${HOY()}.xlsx`,{type:tipo+'sheet'});
}
document.querySelectorAll('[data-saca]').forEach(b=>b.addEventListener('click',()=>crearArchivo(async()=>(b.dataset.como==='pdf'?sacarPdf:sacarExcel)(SACA[b.dataset.saca]()),$('#fallo'))));
document.querySelectorAll('.imprime').forEach(b=>b.addEventListener('click',()=>print()));

// Ventana con el detalle de un cliente, un recorrido o una ayuda
const X=$('#detalle');
function detalle(titulo,datos,botones,...cuerpo){
  atendiendo=null;$('#dtitulo').textContent=titulo;X.querySelector('dl').replaceChildren(...datos.filter(d=>d[1]).map(([t,d])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:d}))));
  X.querySelector('.par').replaceChildren(...botones);$('#dcuerpo').replaceChildren(...cuerpo);if(!X.open)X.showModal();
}

// ---------- Panel: los equipos por etapa ----------
function pintarKanban(){
  opciones($('#quienpanel'),gente(),el('option',{value:'',textContent:'Todos'}),el('option',{value:'nadie',textContent:'Sin asignar'}));
  const q=$('#quienpanel').value,l=porDias('panelhoy',ordenes,o=>o.creada_en).filter(o=>!q||(q==='nadie'?!o.tecnico_id:o.tecnico_id===q));
  $('#kanban').replaceChildren(...PASOS.slice(0,4).map(p=>{const x=l.filter(o=>o.estado===p);return el('div',{'data-paso':p},el('h2',{},TALLER[p],el('span',{textContent:x.length})),el('div',{className:'lista'},...x.length?x.slice(0,30).map(o=>{const t=tarjetaOrden(o);t.draggable=true;t.dataset.orden=o.id;return t}):[vacio('Sin equipos.')]))}));
}

// ---------- Registros: todo lo que ha pasado ----------
function losRegistros(){
  const r=[],pon=(en,tipo,texto,id,abrir)=>en&&r.push({en,tipo,texto,quien:nombreDe(id),abrir}),de=new Map(ordenes.map(o=>[o.id,o]));
  for(const o of ordenes){const a=()=>fichaOrden(o.id);pon(o.creada_en,'Equipo',`${ot(o)} recibido: ${o.equipo} de ${o.nombre}`,o.creada_por,a);pon(o.entregada_en,'Equipo',`${ot(o)} entregado a ${o.nombre}`,null,a)}
  for(const v of visitas)pon(v.creada_en,'Visita',`${v.nombre} pidió visita para el ${fechaDia(v.fecha)}`,v.creada_por,()=>ficha(v.id));
  for(const p of pagos){const o=de.get(p.orden_id);pon(p.creado_en,'Pago',`${pesos(p.valor)} de ${o?.nombre||''} (${o?ot(o):''})${p.anulado_en?', anulado':''}`,p.creado_por,o&&(()=>fichaOrden(o.id)))}
  for(const c of cotizas){const o=de.get(c.orden_id);pon(c.creada_en,'Cotización',`${cz(c)} por ${pesos(c.total)} para ${o?.nombre||''}`,c.creada_por,o&&(()=>fichaOrden(o.id)))}
  for(const p of pedidos)pon(p.creado_en,'Pedido',`${pd(p)} de ${p.cliente} por ${pesos(p.total)}, ${PEDIDO[p.estado].toLowerCase()}`,p.creado_por);
  for(const m of movimientos){const p=producto(m.producto_id);if(p)pon(m.creado_en,'Inventario',`${MUEVE[m.tipo]}: ${p.nombre}, ${cuanto(m.cantidad,p)}${m.anulado_en?' (anulada)':''}`,m.creado_por,()=>fichaProducto(p.id))}
  for(const g of gastos)pon(g.creado_en,'Gasto',`${nombreGasto(g)}: ${pesos(g.valor)}${g.anulado_en?', anulado':''}`,g.creado_por);
  const t=$('#tiporegistro').value,f=$('#fecharegistro').value,q=plano($('#buscarregistro').value.trim());
  return r.filter(x=>(!t||x.tipo===t)&&(!f||enBogota(x.en)===f)&&(!q||plano(x.texto+' '+x.quien).includes(q))).sort((a,b)=>a.en<b.en?1:-1);
}
function pintarRegistros(){
  if(!jefe())return;
  const l=losRegistros();
  $('#registrosl').replaceChildren(...l.length?l.slice(0,60).map(r=>fichita(r.texto,r.tipo,[momento(r.en),r.quien].filter(Boolean).join(' · '),...r.abrir?[boton('Abrir',r.abrir)]:[])):[vacio('No hay registros con esos datos.')]);
  $('#masregistros').textContent=l.length>60?`Se muestran los 60 más recientes de ${l.length}. El PDF y el Excel los llevan todos.`:'';
}

// ---------- Descuentos ----------
const vigente=d=>d.activo&&d.desde<=HOY()&&(!d.hasta||d.hasta>=HOY());
const descuentoDe=p=>descuentos.filter(d=>vigente(d)&&(!d.clase||d.clase===p.tipo)).sort((a,b)=>b.porcentaje-a.porcentaje)[0];
function precioHoy(p,cliente){const v=preciosDe(p.id).precio,d=Math.max(descuentoDe(p)?.porcentaje||0,tarifaDe(cliente));return v==null?null:Math.max(1,Math.round(v*(1-d/100)))}
const FD=$('#fdescuento');
opciones(FD.clase,CLASES,el('option',{value:'',textContent:'Todos los productos'}));
function pintarDescuentos(){
  const l=porDias('descuentos',descuentos,d=>[d.desde,d.hasta]);
  $('#ldescuentos').replaceChildren(...l.length?l.map(d=>fichita(d.nombre,numero(d.porcentaje)+' %',[d.clase?CLASES[d.clase]:'Todos los productos',`Desde el ${fechaDia(d.desde)}${d.hasta?' hasta el '+fechaDia(d.hasta):''}`,vigente(d)?'Vigente':d.activo?'Fuera de fecha':'Apagado'],boton(d.activo?'Apagar':'Encender',()=>intentar(async()=>{const [n]=await api('PATCH','/rest/v1/descuentos?id=eq.'+d.id,{activo:!d.activo});descuentos=descuentos.map(x=>x.id===d.id?n:x)},'Descuento actualizado.')))):[nadaPorDias('descuentos','Todavía no hay descuentos.')]);
}
FD.addEventListener('submit',e=>{e.preventDefault();crear(FD,'/rest/v1/descuentos',{nombre:FD.nombre.value.trim(),porcentaje:+FD.porcentaje.value,clase:FD.clase.value||null,desde:FD.desde.value,hasta:FD.hasta.value||null},n=>{descuentos.unshift(n);pintar();tostar('Descuento creado.')})});

// ---------- Productos: precios y ganancia ----------
function losProductos(){const q=plano($('#buscarproducto').value.trim());return porDiasProductos('precios',productos).filter(p=>p.activo&&q.split(/\s+/).every(w=>plano([p.nombre,p.marca,p.codigo,CLASES[p.tipo]].join(' ')).includes(w)))}
function pintarProductos(){
  if(rol==='tecnico')return;
  const l=losProductos();
  $('#lprecios').replaceChildren(...l.length?l.slice(0,100).map(p=>{
    const {costo,precio}=preciosDe(p.id),d=descuentoDe(p),h=precioHoy(p);
    return fichita(p.nombre,h==null?'Sin precio':pesos(h),[[CLASES[p.tipo],p.marca,p.codigo].filter(Boolean).join(' · '),d&&precio!=null&&`Antes ${pesos(precio)}. ${d.nombre}: ${numero(d.porcentaje)} % menos`,costo!=null&&h!=null&&`Costo ${pesos(costo)}. ${h>=costo?'Gana':'Pierde'} ${pesos(Math.abs(h-costo))} por ${UNIDADES[p.unidad][0]}`],boton('Cambiar',()=>{fichaProducto(p.id);$('#ddatos').open=true}),boton('Quitar',()=>quitarProducto(p)));
  }):[nadaPorDias('precios',productos.length?'No hay productos con esos datos.':'Todavía no hay productos.')]);
}
$('#productonuevo2').addEventListener('click',()=>fichaProducto());

// ---------- Clientes ----------
function losClientes(){
  const m=new Map(),de=(x,nombre)=>{const k=quien(x);if(!m.has(k))m.set(k,{clave:k,nombre,telefono:x.telefono,visitas:[],ordenes:[],pedidos:[],debe:0,ultimo:''});return m.get(k)},toca=(c,t,n)=>{if(t>c.ultimo){c.ultimo=t;c.nombre=n}};
  for(const o of ordenes){const c=de(o,o.nombre);c.ordenes.push(o);toca(c,o.creada_en,o.nombre)}
  for(const v of visitas){const c=de(v,v.nombre);c.visitas.push(v);toca(c,v.creada_en,v.nombre)}
  for(const p of pedidos){const c=de(p,p.cliente);c.pedidos.push(p);toca(c,p.creado_en,p.cliente)}
  for(const x of deudas()){const c=m.get(quien(x.o));if(c)c.debe+=x.saldo}
  const q=plano($('#buscarcliente').value.trim()),n=q.replace(/\D/g,'');
  return [...m.values()].filter(c=>!q||plano(c.nombre).includes(q)||n.length>3&&c.clave.includes(n)).sort((a,b)=>a.ultimo<b.ultimo?1:-1);
}
function verCliente(c){
  const abre=(t,d,l,f)=>fichita(t,d,l,boton('Abrir',()=>{X.close();f()}));
  detalle(c.nombre,[['Teléfono',c.telefono],['Correo',[...c.ordenes,...c.visitas].find(x=>x.correo)?.correo],['Debe',c.debe?pesos(c.debe):''],['Saldo a favor',saldoDe(c.telefono)?pesos(saldoDe(c.telefono)):'']],[ir('Llamar','tel:+'+celular(c.telefono)),ir('Escribir por WhatsApp','https://wa.me/'+celular(c.telefono)),boton('Hacer pedido',()=>{X.close();nuevoPedido(c)}),boton('Cuenta en línea',()=>portalDe(c.nombre,c.telefono)),...debePor(c.telefono).length?[boton('Recibir un pago',()=>pagarVarias(c.telefono))]:[],boton('Unir con otro',()=>unirCliente(c))],
    el('div',{className:'lista'},...c.ordenes.map(o=>abre(`${ot(o)} · ${o.equipo}`,TALLER[o.estado],momento(o.creada_en),()=>fichaOrden(o.id))),...c.visitas.map(v=>abre('Visita · '+v.equipo,NOMBRES[v.estado],`${fechaDia(v.fecha)} · ${HORAS[v.hora]}`,()=>ficha(v.id))),...c.pedidos.map(p=>fichita(pd(p),pesos(p.total),`${PEDIDO[p.estado]} · ${fechaDia(p.fecha)}`))));
}
const clientesVistos=()=>porDias('clientes',losClientes(),c=>[...c.ordenes.map(o=>o.creada_en),...c.visitas.map(v=>v.fecha),...c.pedidos.map(p=>p.creado_en)]);
function pintarClientes(){
  if(rol==='tecnico')return;
  const l=clientesVistos(),n=(x,u,v)=>x.length&&`${x.length} ${x.length===1?u:v}`;
  $('#lclientes').replaceChildren(...l.length?l.slice(0,60).map(c=>fichita(c.nombre,c.debe?'Debe '+pesos(c.debe):'',[c.telefono,[n(c.ordenes,'equipo','equipos'),n(c.visitas,'visita','visitas'),n(c.pedidos,'pedido','pedidos')].filter(Boolean).join(' · ')],boton('Ver historial',()=>verCliente(c)),ir('WhatsApp','https://wa.me/'+celular(c.telefono)))):[nadaPorDias('clientes','No hay clientes con esos datos.')]);
  $('#masclientes').textContent=l.length>60?`Se muestran 60 de ${l.length}. Use el buscador para ver los demás.`:'';
}

// ---------- Pedidos ----------
const PZ=$('#pedido'),FP=PZ.querySelector('form'),avisoP=FP.querySelector('.error');
function losPedidos(){const e=$('#estadopedido').value,q=plano($('#buscarpedido').value.trim());return porDias('pedidos',pedidos,p=>[p.fecha,p.creado_en]).filter(p=>(!e||p.estado===e)&&(!q||plano([pd(p),p.cliente,p.telefono,p.direccion].join(' ')).includes(q)))}
const itemsDe=p=>p.items.map(i=>[producto(i.p),i.c,i.v]).filter(x=>x[0]);
function cambiarPedido(p,datos,texto){return intentar(async()=>{const [n]=await api('PATCH','/rest/v1/pedidos?id=eq.'+p.id,datos);pedidos=pedidos.map(x=>x.id===p.id?n:x);if(datos.estado)await traerInventario()},texto)}
function fichaPedido(p){
  const medio=el('select',{'aria-label':'Medio de pago de '+pd(p)});opciones(medio,MEDIOS);
  const f=fichita(`${pd(p)} · ${p.cliente}`,pesos(p.total),[`${PEDIDO[p.estado]}${p.estado==='entregado'?' el '+momento(p.entregado_en)+' · '+MEDIOS[p.medio]:' · Entregar el '+fechaDia(p.fecha)}`,itemsDe(p).map(([x,c])=>`${cuanto(c,x)} de ${x.nombre}`).join(', '),p.direccion,nombreDe(p.responsable_id)&&'Lleva: '+nombreDe(p.responsable_id),p.nota],
    ...p.estado==='pendiente'?[medio,boton('Entregar y cobrar',()=>cambiarPedido(p,{estado:'entregado',medio:medio.value},'Pedido entregado. Se descontó del inventario.'),'fuerte')]:[],
    boton('PDF',()=>crearArchivo(()=>pdfPedido(p),$('#fallo'))),ir('WhatsApp',`https://wa.me/${celular(p.telefono)}?text=`+encodeURIComponent(`Hola, ${p.cliente}. Le escribimos de TODOHIDRAULICOS por su pedido ${pd(p)} de ${pesos(p.total)}.`)),
    ...p.estado==='pendiente'||p.estado==='entregado'&&jefe()?[boton('Anular',()=>confirm(p.estado==='entregado'?'¿Anular este pedido? Los productos vuelven al inventario y la venta queda anulada.':'¿Anular este pedido? Queda guardado como anulado.')&&cambiarPedido(p,{estado:'anulado'},'Pedido anulado.'),'peligro')]:[]);
  if(p.estado==='anulado')f.classList.add('anulado');
  return f;
}
function pintarPedidos(){
  if(rol==='tecnico')return;
  const mes=HOY().slice(0,7),pe=pedidos.filter(p=>p.estado==='pendiente'),en=pedidos.filter(p=>p.estado==='entregado'&&enBogota(p.entregado_en).slice(0,7)===mes),l=losPedidos();
  cifras('#cifraspedidos',[[pe.length,'Pendientes'],[pe.filter(p=>p.fecha<=HOY()).length,'Para hoy o atrasados'],[en.length,'Entregados este mes'],[corto(total(en,p=>p.total)),'Vendido en pedidos']]);
  // No se repinta mientras alguien está eligiendo el medio de pago
  if(!document.activeElement.matches('#lpedidos select'))$('#lpedidos').replaceChildren(...l.length?l.slice(0,60).map(fichaPedido):[nadaPorDias('pedidos','No hay pedidos para mostrar.')]);
  $('#recientesp').replaceChildren(...pedidos.length?pedidos.slice(0,5).map(p=>fichita(`${pd(p)} · ${p.cliente}`,pesos(p.total),`${PEDIDO[p.estado]} · Entrega: ${fechaDia(p.fecha)}`)):[vacio('Todavía no hay pedidos.')]);
  $('#lnombres').replaceChildren(...[...new Set([...ordenes,...visitas].map(x=>x.nombre).concat(pedidos.map(p=>p.cliente)))].map(n=>el('option',{value:n})));
}
const cifras=(id,l)=>$(id).replaceChildren(...l.map(([n,t])=>el('div',{},el('b',{textContent:n}),t)));
function filaP(caja=$('#itemsp'),sumar=totalP){
  const r=el('div',{className:'renglon'},el('label',{},'Producto',el('input',{className:'d',required:true,autocomplete:'off',list:'lproductos',placeholder:'Escriba y elija'})),el('label',{},'Cant.',el('input',{className:'c',type:'number',min:'0.01',max:'99999',step:'0.01',value:'1',required:true})),el('label',{},'Valor c/u',el('input',{className:'v',type:'number',inputMode:'numeric',min:'1',max:'999999999',step:'1',required:true})),boton('×',()=>quitarRenglon(r,sumar)));
  r.lastChild.setAttribute('aria-label','Quitar producto');caja.append(r);return r;
}
const elegido=t=>productos.find(x=>x.activo&&rotulo(x)===t.trim());
const itemsP=(caja=$('#itemsp'))=>[...caja.children].map(r=>({p:elegido(r.querySelector('.d').value)?.id,c:+r.querySelector('.c').value,v:+r.querySelector('.v').value}));
const totalP=()=>{$('#totalp').textContent='Total: '+pesos(total(itemsP(),i=>Math.round(i.c*i.v)))};
function nuevoPedido(c){
  FP.reset();avisoP.textContent='';$('#itemsp').replaceChildren();filaP();FP.fecha.value=HOY();FP.fecha.min=HOY();opciones(FP.responsable,gente(),el('option',{value:'',textContent:'Sin asignar'}));
  if(c){FP.cliente.value=c.nombre;FP.telefono.value=c.telefono}
  totalP();PZ.showModal();
}
$('#nuevopedido').addEventListener('click',()=>nuevoPedido());$('#nuevopedido2').addEventListener('click',()=>nuevoPedido());$('#otroitem').addEventListener('click',()=>{if($('#itemsp').children.length<30)filaP().querySelector('input').focus()});
FP.cliente.addEventListener('change',()=>{const c=!FP.telefono.value&&[...ordenes,...visitas].find(x=>x.nombre===FP.cliente.value.trim());if(c){FP.telefono.value=c.telefono;if(c.lugar&&!FP.direccion.value)FP.direccion.value=c.lugar}});
for(const [s,sumar,quien] of [['#itemsp',()=>totalP(),()=>FP.cliente.value],['#itemsv',()=>totalV(),()=>FVR.cliente.value]])$(s).addEventListener('change',e=>{const p=e.target.matches('.d')&&elegido(e.target.value),v=p&&precioHoy(p,quien());if(v!=null&&v!==false)e.target.closest('.renglon').querySelector('.v').value=v;sumar()});
$('#itemsp').addEventListener('input',totalP);
FP.addEventListener('submit',async e=>{
  e.preventDefault();
  const items=itemsP(),b=FP.querySelector('.fuerte'),fe=FP.fecha.value;
  if(items.some(i=>!i.p)){avisoP.textContent='Elija cada producto de la lista.';return}
  if(b.disabled)return;b.disabled=true;
  const dato=k=>FP[k].value.trim()||null;
  if(await intentar(async()=>{const n=await api('POST','/rest/v1/pedidos',enEntregas({cliente:dato('cliente'),telefono:dato('telefono'),direccion:dato('direccion'),fecha:fe,responsable_id:dato('responsable'),nota:dato('nota'),items},+FP.entregas.value||1,+FP.cadacuanto.value||7));pedidos.unshift(...n.sort((x,y)=>y.numero-x.numero))},'',avisoP)){PZ.close();tostar('Pedido guardado.')}
  b.disabled=false;
});
async function pdfPedido(p){
  const {P,H,fin}=await documento('Pedido',pd(p),[['Cliente',p.cliente],['Teléfono',p.telefono],['Dirección',p.direccion],['Fecha de entrega',fechaDia(p.fecha)],['Estado',PEDIDO[p.estado]],['Medio de pago',p.medio&&MEDIOS[p.medio]]]);
  H.titulo('Productos');H.tabla([{t:'Producto',w:265},{t:'Cantidad',w:80,a:'d'},{t:'Valor unitario',w:85,a:'d'},{t:'Total',w:85,a:'d',n:true}],[...itemsDe(p).map(([x,c,v])=>[rotulo(x),cuanto(c,x),pesos(v),pesos(Math.round(c*v))]),{total:['Total','','',pesos(p.total)]}]);
  if(p.nota){H.titulo('Nota');H.parrafo(p.nota)}
  if(p.estado==='pendiente')pdfCuentas(H);
  H.parrafo('Este documento no es una factura.',{t:8.5,c:GRIS});
  firmaPropia(P,H,p.creado_por,'Vendedor');
  return fin(`${pd(p)}-TODOHIDRAULICOS`);
}

// ---------- Mi ruta ----------
function pintarRuta(){
  const s=$('#quienruta'),f=$('#fecharuta').value||HOY();
  if(rol!=='tecnico')opciones(s,gente(),el('option',{value:'',textContent:'Todos'}));
  const q=rol==='tecnico'?'':s.value;
  const v=visitas.filter(x=>x.fecha===f&&(x.estado==='confirmada'||x.estado==='terminada')&&(!q||x.responsable_id===q)).sort(orden),p=pedidos.filter(x=>x.estado==='pendiente'&&x.direccion&&x.fecha===f&&(!q||x.responsable_id===q));
  const lugar=x=>x.latitud!=null?`${x.latitud},${x.longitud}`:(x.lugar||x.direccion)+', Huila, Colombia',paradas=[...v.filter(x=>x.estado==='confirmada'),...p].map(lugar).slice(0,10);
  $('#abrirruta').replaceChildren(...paradas.length>1?[ir(`Abrir la ruta completa (${paradas.length} paradas)`,`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(paradas.at(-1))}&waypoints=${encodeURIComponent(paradas.slice(0,-1).join('|'))}`)]:[]);
  $('#lruta').replaceChildren(...v.length+p.length?[...v.map(x=>fichita(`${HORAS[x.hora]} · ${x.nombre}`,NOMBRES[x.estado],[x.equipo,x.lugar||'Ubicación GPS','Falla: '+x.falla,nombreDe(x.responsable_id)?'Va: '+nombreDe(x.responsable_id):rol!=='tecnico'&&'Sin asignar'],boton('Ver mapa',()=>verMapa(x.nombre||x.cliente,lugar(x),[['Lugar',x.lugar||x.direccion]])),comoLlegar(lugar(x)),ir('Llamar','tel:+'+celular(x.telefono)),boton('Atender',()=>atender(x),'fuerte'),...rol==='tecnico'?[]:[boton('Abrir',()=>ficha(x.id))])),...p.map(x=>fichita(`Entrega · ${x.cliente}`,pd(x),[itemsDe(x).map(([y,c])=>`${cuanto(c,y)} de ${y.nombre}`).join(', '),x.direccion,nombreDe(x.responsable_id)?'Va: '+nombreDe(x.responsable_id):'Sin asignar'],boton('Ver mapa',()=>verMapa(x.nombre||x.cliente,lugar(x),[['Lugar',x.lugar||x.direccion]])),comoLlegar(lugar(x)),ir('Llamar','tel:+'+celular(x.telefono))))]:[vacio(rol==='tecnico'?'No tiene visitas asignadas para este día.':'No hay visitas confirmadas ni entregas para este día.')]);
}
$('#fresponsable').addEventListener('change',e=>poner({responsable_id:e.target.value||null},'Responsable guardado.'));

// ---------- Gastos ----------
const FG2=$('#fgasto');let donde=null;
opciones(FG2.categoria,GASTO);opciones(FG2.medio,MEDIOS);
const leerGps=()=>new Promise((si,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>si({latitud:p.coords.latitude,longitud:p.coords.longitude,precision_m:Math.round(p.coords.accuracy)}),no,{enableHighAccuracy:true,timeout:15000,maximumAge:30000}):no());
const SINGPS='No se pudo leer la ubicación. Active el GPS y permita la ubicación en el navegador.';
function losGastos(){const [i,z]=tramo($('#periodogasto').value,$('#fechagasto').value||HOY());return gastos.filter(g=>!g.anulado_en&&g.fecha>=i&&g.fecha<=z&&(!$('#quiengasto').value||g.creado_por===$('#quiengasto').value))}
function barras(l,nombre){
  const m=new Map();for(const g of l){const k=nombre(g);m.set(k,(m.get(k)||0)+g.valor)}
  const o=[...m].sort((a,b)=>b[1]-a[1]);
  return o.length?o.map(([k,v])=>{const f=fichita(k,pesos(v),[]);f.append(svg('svg',{class:'barra',viewBox:'0 0 100 8',width:'100%',preserveAspectRatio:'none','aria-hidden':'true'},svg('rect',{width:Math.max(1,v/o[0][1]*100),height:8})));return f}):[vacio('Sin gastos en este periodo.')];
}
function pintarGastos(){
  const h=HOY(),vivos=gastos.filter(g=>!g.anulado_en),en=p=>{const [i,z]=tramo(p,h);return corto(total(vivos.filter(g=>g.fecha>=i&&g.fecha<=z)))};
  cifras('#cifrasgasto',[[en('dia'),'Hoy'],[en('semana'),'Esta semana'],[en('mes'),'Este mes'],[en('año'),'Este año']]);
  if(jefe())opciones($('#quiengasto'),gente(),el('option',{value:'',textContent:'Todos'}));
  const l=losGastos(),yo=g=>nombreDe(g.creado_por)||$('#yo').textContent||'Yo';
  $('#gastopersona').replaceChildren(...barras(l,yo));$('#gastotipo').replaceChildren(...barras(l,nombreGasto));
  if(jefe()){const [i,z]=tramo($('#periodogasto').value,$('#fechagasto').value||h),r=total(ingresos().filter(x=>enBogota(x.creado_en)>=i&&enBogota(x.creado_en)<=z)),g=total(l);$('#balance').textContent=$('#quiengasto').value?'':`En este periodo entraron ${pesos(r)} y se gastaron ${pesos(g)}. ${r>=g?'Quedan':'Faltan'} ${pesos(Math.abs(r-g))}.`}
  $('#lgastos').replaceChildren(...l.length?l.slice(0,60).map(g=>{const o=g.orden_id&&ordenes.find(x=>x.id===g.orden_id);return fichita(nombreGasto(g),pesos(g.valor),[`${fechaDia(g.fecha)} · ${yo(g)} · ${MEDIOS[g.medio]}`,o&&`${ot(o)} · ${o.nombre}`,masDelGasto(g),g.nota],...g.latitud!=null?[boton('Ver dónde fue',()=>verMapa(nombreGasto(g),`${g.latitud},${g.longitud}`,[['Fecha',fechaDia(g.fecha)],['Precisión',`${g.precision_m} m`]]))]:[],...jefe()?[boton('Anular',()=>confirm('¿Anular este gasto? Queda guardado como anulado.')&&intentar(async()=>{const [n]=await api('PATCH','/rest/v1/gastos?id=eq.'+g.id,{anulado_en:new Date().toISOString()});gastos=gastos.map(x=>x.id===g.id?n:x)},'Gasto anulado.'),'peligro')]:[])}):[vacio('Sin gastos en este periodo.')]);
  opciones(FG2.orden,Object.fromEntries(ordenes.filter(enTaller).map(o=>[o.id,`${ot(o)} · ${o.nombre}`])),el('option',{value:'',textContent:'Ninguno'}));
  trasGastos();
}
$('#gpsgasto').addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='Buscando ubicación…';try{donde=await leerGps();b.textContent=`Ubicación agregada (±${donde.precision_m} m) ✓`}catch{donde=null;b.textContent='Agregar ubicación GPS';FG2.querySelector('.error').textContent=SINGPS}b.disabled=false});
FG2.addEventListener('submit',e=>{e.preventDefault();if(!sinRepetir(FG2.referencia.value))return;crear(FG2,'/rest/v1/gastos',{fecha:FG2.fecha.value,...delGasto(FG2),valor:+FG2.valor.value,medio:FG2.medio.value,nota:FG2.nota.value.trim()||null,orden_id:FG2.orden.value||null,...donde},n=>{gastos.unshift(n);donde=null;$('#gpsgasto').textContent='Agregar ubicación GPS';FG2.fecha.value=HOY();pintar();tostar('Gasto guardado.')})});

// ---------- GPS y recorridos: solo mientras el empleado lo tenga activo ----------
let vigia=null,ultimo=0,pantalla=null;
function pararGps(){if(vigia!=null)navigator.geolocation.clearWatch(vigia);vigia=null;ultimo=0;pantalla?.release?.().catch(()=>{});pantalla=null}
const abierto=()=>recorridos.find(r=>r.persona_id===miId&&!r.fin);
function seguirGps(id){
  if(!navigator.geolocation){tostar(SINGPS);return}
  pararGps();
  vigia=navigator.geolocation.watchPosition(async p=>{
    if(Date.now()-ultimo<30000)return;
    ultimo=Date.now();
    try{await api('POST','/rest/v1/ubicaciones',{recorrido_id:id,latitud:p.coords.latitude,longitud:p.coords.longitude,precision_m:Math.round(p.coords.accuracy)});$('#estadogps').textContent=`Última ubicación enviada: ${momento(new Date())}.`}
    catch(e){ultimo=0;$('#estadogps').textContent=e.estado===403?'Este recorrido ya terminó.':'Sin conexión: se intentará de nuevo.';if(e.estado===403)pararGps()}
  },()=>{pararGps();pintarRecorridos();$('#estadogps').textContent=SINGPS},{enableHighAccuracy:true,maximumAge:10000,timeout:30000});
  navigator.wakeLock?.request('screen').then(w=>{if(vigia==null)w.release();else pantalla=w},()=>{});
  $('#estadogps').textContent='Buscando ubicación…';
}
async function empezarGps(){
  if(!confirm('Mientras el recorrido esté activo, administración verá su ubicación. Puede terminarlo cuando quiera. ¿Empezar?'))return;
  if(await intentar(async()=>{const [r]=await api('POST','/rest/v1/recorridos',{nota:$('#notagps').value.trim()||null});recorridos.unshift(r)},'Recorrido iniciado.')){$('#notagps').value='';seguirGps(recorridos[0].id);pintarRecorridos()}
}
const terminarGps=r=>intentar(async()=>{const [n]=await api('PATCH','/rest/v1/recorridos?id=eq.'+r.id,{fin:new Date().toISOString()});pararGps();recorridos=recorridos.map(x=>x.id===r.id?n:x);$('#estadogps').textContent=''},'Recorrido terminado.');
function metros(a,b){const g=Math.PI/180,x=(b.longitud-a.longitud)*g*Math.cos((a.latitud+b.latitud)/2*g),y=(b.latitud-a.latitud)*g;return Math.hypot(x,y)*6371000}
async function verRecorrido(r){
  let l;try{l=(await traer(`/rest/v1/ubicaciones?select=*&recorrido_id=eq.${r.id}&order=tomada_en,id`)).filter(p=>p.precision_m==null||p.precision_m<=200)}catch(e){tostar(mensaje(e));return}
  const fin=l.at(-1),km=l.slice(1).reduce((a,p,i)=>a+metros(l[i],p),0)/1000,datos=[['Salió',momento(r.inicio)],['Terminó',r.fin?momento(r.fin):'Sigue activo'],['Motivo',r.nota],['Distancia aproximada',l.length>1&&numero(Math.round(km*10)/10)+' km'],['Última ubicación',fin&&momento(fin.tomada_en)]];
  let dibujo=vacio('Este recorrido no tiene ubicaciones todavía.');
  if(l.length){
    const k=Math.cos(l[0].latitud*Math.PI/180),xs=l.map(p=>p.longitud*k),ys=l.map(p=>-p.latitud),x0=Math.min(...xs),y0=Math.min(...ys),t=Math.max(Math.max(...xs)-x0,Math.max(...ys)-y0,1e-4),pt=l.map((_,i)=>[20+(xs[i]-x0)/t*360,20+(ys[i]-y0)/t*200]);
    dibujo=svg('svg',{class:'mapa',viewBox:'0 0 400 240',role:'img','aria-label':'Dibujo del recorrido'},svg('polyline',{points:pt.map(p=>p.map(n=>n.toFixed(1)).join()).join(' ')}),svg('circle',{class:'sale',cx:pt[0][0],cy:pt[0][1],r:6}),svg('circle',{class:'llega',cx:pt.at(-1)[0],cy:pt.at(-1)[1],r:6}));
  }
  detalle(nombreDe(r.persona_id)||$('#yo').textContent||'Mi recorrido',datos,l.length?[comoLlegar(`${fin.latitud},${fin.longitud}`),...l.length>1?[ir('Abrir en Google Maps',`https://www.google.com/maps/dir/?api=1&origin=${l[0].latitud},${l[0].longitud}&destination=${fin.latitud},${fin.longitud}`)]:[]]:[],...l.length?[mapaGoogle(`${fin.latitud},${fin.longitud}`,l.length>1&&`${l[0].latitud},${l[0].longitud}`),el('h3',{textContent:'Recorrido guardado'})]:[],dibujo,el('p',{className:'nota',textContent:l.length?'Verde: donde empezó. Naranja: última ubicación.':''}));
}
function pintarRecorridos(){
  const r=abierto(),activo=vigia!=null;
  $('#compartiendo').classList.toggle('activo',activo);$('#labelgps').hidden=!!r;
  $('#tgps').textContent=activo?'Está compartiendo su ubicación':r?'Tiene un recorrido sin terminar':'Compartir mi recorrido';
  $('#botonesgps').replaceChildren(...r?[...activo?[]:[boton('Seguir compartiendo',()=>{seguirGps(r.id);pintarRecorridos()},'fuerte')],boton('Terminar recorrido',()=>terminarGps(r),'peligro')]:[boton('Empezar recorrido',empezarGps,'fuerte')]);
  const l=porDias('recorridos',recorridos,x=>x.inicio).slice(0,60);
  $('#lrecorridos').replaceChildren(...l.length?l.map(x=>fichita(nombreDe(x.persona_id)||$('#yo').textContent||'Mi recorrido',x.fin?'Terminado':'Activo',[momento(x.inicio)+(x.fin?' a '+momento(x.fin):''),x.nota],boton('Ver recorrido',()=>verRecorrido(x)))):[nadaPorDias('recorridos','Todavía no hay recorridos.')]);
}

$('#miubicacion').addEventListener('click',async e=>{
  const b=e.currentTarget;b.disabled=true;$('#estadogps').textContent='Buscando ubicación…';
  try{const g=await leerGps();$('#estadogps').textContent='';verMapa('Mi ubicación',`${g.latitud},${g.longitud}`,[['Precisión',g.precision_m+' m']])}catch{$('#estadogps').textContent=SINGPS}
  b.disabled=false;
});

// ---------- Cuentas de pago ----------
const FC=$('#fcuenta');opciones(FC.tipo,BANCO);
const textoCuentas=l=>'Cuentas de pago de TODOHIDRAULICOS:\n'+l.map(c=>`• ${c.banco} (${BANCO[c.tipo]}): ${c.numero}. Titular: ${c.titular}`).join('\n');
function pintarCuentas(){
  const a=cuentasPago.filter(c=>c.activa);
  $('#mandarcuentas').replaceChildren(...a.length?[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(textoCuentas(a)))]:[]);
  $('#lcuentas').replaceChildren(...cuentasPago.length?cuentasPago.map(c=>fichita(c.banco,c.activa?'':'Apagada',[BANCO[c.tipo],c.numero,'Titular: '+c.titular],boton('Copiar número',async()=>{try{await navigator.clipboard.writeText(c.numero);tostar('Número copiado.')}catch{tostar('No se pudo copiar.')}}),...jefe()?[boton(c.activa?'Apagar':'Encender',()=>intentar(async()=>{const [n]=await api('PATCH','/rest/v1/cuentas_pago?id=eq.'+c.id,{activa:!c.activa});cuentasPago=cuentasPago.map(x=>x.id===c.id?n:x)},'Cuenta actualizada.'))]:[])):[vacio('Todavía no hay cuentas de pago.')]);
}
FC.addEventListener('submit',e=>{e.preventDefault();if(FC.tipo.value==='enlace'&&!/^https:\/\/(checkout\.wompi\.co|checkout\.bold\.co|payco\.link|mpago\.li|link\.mercadopago\.com\.co)\/[\w/?=&.%-]+$/.test(FC.numero.value.trim())){FC.querySelector('.error').textContent='Pegue el enlace completo de Wompi, Bold, ePayco o Mercado Pago.';return}crear(FC,'/rest/v1/cuentas_pago',{banco:FC.banco.value.trim(),tipo:FC.tipo.value,numero:FC.numero.value.trim(),titular:FC.titular.value.trim()},n=>{cuentasPago.push(n);pintar();tostar('Cuenta guardada.')})});
function pdfCuentas(H){const a=cuentasPago.filter(c=>c.activa&&c.tipo!=='enlace'),e=cuentasPago.filter(c=>c.activa&&c.tipo==='enlace');if(e.length){H.titulo('Pago en línea',50);H.parrafo(e.map(c=>`${c.banco}: ${c.numero}`).join('\n'))}if(a.length){H.titulo('Dónde pagar',80);H.tabla([{t:'Banco',w:125},{t:'Tipo',w:120},{t:'Número',w:130,n:true},{t:'Titular',w:140}],a.map(c=>[c.banco,BANCO[c.tipo],c.numero,c.titular]))}}

// ---------- Instalar, buscar actualización y actualizar ----------
let instalar=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instalar=e});
addEventListener('appinstalled',()=>{instalar=null;tostar('Aplicación instalada.')});
const APK='/todohidraulicos/app/TODOHIDRAULICOS.apk',MIA=$('meta[name=version]').content;
async function versionNueva(){
  const r=await fetch('/todohidraulicos/panel/version.json',{cache:'no-store'}),{version:v}=await r.json();
  if(!r.ok||!/^[\d.]+$/.test(v))throw 0;
  return v===MIA?'':v;
}
// Se actualiza sola al volver a la aplicación o cada 10 minutos. Si hay algo a medio escribir o una ventana abierta, espera para no perderlo.
let escribiendo=false,revisada=Date.now();
addEventListener('input',e=>{if(e.target.closest('form,dialog'))escribiendo=true},true);
addEventListener('click',e=>{if(e.target.matches('input[type=file]'))escribiendo=true},true);
addEventListener('reset',()=>{escribiendo=false},true);
async function ponerseAlDia(){
  if(document.hidden||!navigator.onLine||Date.now()-revisada<60000)return;
  revisada=Date.now();
  try{
    const v=await versionNueva();
    if(!v||sessionStorage.getItem('th-version')===v)return;
    if(escribiendo||armando||vigia!=null||document.querySelector('dialog[open]')){tostar('Hay una versión nueva. Toque «Buscar actualización» cuando termine.');return}
    sessionStorage.setItem('th-version',v);location.reload();
  }catch{/* sin conexión: se intenta después */}
}
document.addEventListener('visibilitychange',ponerseAlDia);setInterval(ponerseAlDia,600000);
// Ubicación de las sedes: administración se para en el sitio, revisa el punto en el mapa y lo guarda
const SEDES={neiva:['Comercial Neiva','Calle 2 # 3-06, Neiva, Huila, Colombia'],sur:['Sede Sur','Calle 4 Sur # 3A-07, Neiva, Huila, Colombia']};
async function guardarSede(s,g){
  try{await api('POST','/rest/v1/rpc/marcar_sede',{p_sede:s,p_latitud:g?+g.latitud.toFixed(6):null,p_longitud:g?+g.longitud.toFixed(6):null,p_precision:g?g.precision_m:null});tostar(g?'Listo. La página ya muestra esta ubicación.':'La página vuelve a usar la dirección escrita.');await ACCION.sedes()}
  catch(e){tostar(e.codigo==='23514'?'Ese punto queda fuera de Colombia. Revise el GPS e intente de nuevo.':mensaje(e))}
}
async function marcarSede(s,b){
  const t=b.textContent;b.disabled=true;b.textContent='Buscando ubicación…';let g;
  try{g=await leerGps()}catch{tostar(SINGPS)}
  b.disabled=false;b.textContent=t;if(!g)return;
  const lejos=g.precision_m>30;
  detalle('¿Este es el punto de '+SEDES[s][0]+'?',[['Precisión',`±${g.precision_m} m`],...lejos?[['Puede quedar corrido','Salga a la calle, espere unos segundos y toque «Medir otra vez».']]:[]],[boton('Guardar esta ubicación',e=>{e.currentTarget.disabled=true;guardarSede(s,g).finally(()=>{e.target.disabled=false})}),boton('Medir otra vez',e=>marcarSede(s,e.currentTarget))],mapaGoogle(`${g.latitud},${g.longitud}`));
}
const ACCION={
  async sedes(){
    let l;try{l=await api('GET','/rest/v1/sedes?select=sede,latitud,longitud,precision_m,marcada_en')}catch(e){tostar(mensaje(e));return}
    detalle('Ubicación de las sedes',[],[],el('p',{className:'nota',textContent:'Vaya hasta la sede, párese en la entrada y toque «Estoy aquí». Antes de guardar puede revisar el punto en el mapa.'}),...Object.entries(SEDES).map(([s,[n,d]])=>{
      const x=l.find(y=>y.sede===s),hay=x?.latitud!=null;
      return fichita(n,hay?'Marcada':'Por dirección',[d.replace(', Colombia',''),hay&&`Marcada el ${momento(x.marcada_en)}${x.precision_m!=null?` · ±${x.precision_m} m`:''}`],boton('Estoy aquí: marcar',e=>marcarSede(s,e.currentTarget)),boton('Ver en el mapa',()=>verMapa(n,hay?`${x.latitud},${x.longitud}`:d)),...hay?[boton('Usar la dirección',()=>{if(confirm('¿Quitar el punto marcado y volver a la dirección escrita?'))guardarSede(s)})]:[]);
    }));
  },
  async compartir(){
    const url=location.origin+'/app',text='Descargue la app de TODOHIDRAULICOS para Android (se actualiza sola)';
    // Con la imagen adjunta, WhatsApp la muestra grande y el enlace va debajo
    if(navigator.canShare)try{
      const r=await fetch('/todohidraulicos/img/compartir-app.jpg',{signal:AbortSignal.timeout(3000)}),files=[new File([await r.blob()],'todohidraulicos.jpg',{type:'image/jpeg'})];
      if(r.ok&&navigator.canShare({files})){await navigator.share({files,text:text+':\n'+url});return}
    }catch(e){if(e.name==='AbortError')return}
    if(navigator.share)try{await navigator.share({title:'TODOHIDRAULICOS',text,url});return}catch(e){if(e.name==='AbortError')return}
    detalle('Compartir TODOHIDRAULICOS',[['Enlace',url],['Quién puede entrar','Cualquiera ve el enlace, pero para entrar al panel necesita la cuenta que usted le cree en Empleados.']],[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(text+': '+url)),boton('Copiar enlace',async()=>{try{await navigator.clipboard.writeText(url);tostar('Enlace copiado.')}catch{tostar('No se pudo copiar. Mantenga el dedo sobre el enlace.')}})]);
  },
  async instalar(){
    if(matchMedia('(display-mode: standalone)').matches){tostar('La aplicación ya está instalada.');return}
    if(/Android/i.test(navigator.userAgent)){
      const a=el('a',{href:APK,download:'TODOHIDRAULICOS.apk'});document.body.append(a);a.click();a.remove();
      detalle('Instalar la aplicación',[['1. Abra el archivo','Se está descargando TODOHIDRAULICOS.apk. Al terminar, tóquelo en la notificación o en la carpeta Descargas.'],['2. Dé el permiso','La primera vez, el celular pide permiso para instalar aplicaciones desde el navegador. Actívelo y vuelva atrás.'],['3. Toque Instalar','Abra TODOHIDRAULICOS, entre con su correo y toque «Activar avisos» en Ajustes. Necesita tener Chrome.'],['Actualizaciones','La aplicación se actualiza sola. No tiene que descargar este archivo otra vez.']],[el('a',{className:'boton',href:APK,download:'TODOHIDRAULICOS.apk',textContent:'Descargar otra vez'})]);
      return;
    }
    if(instalar){const i=instalar;instalar=null;await i.prompt();return}
    detalle('Instalar la aplicación',[['En Android','Abra esta página en el celular y toque este mismo botón: se descarga la aplicación.'],['En iPhone','Abra esta página en Safari, toque Compartir y elija «Agregar a inicio».'],['En computador','En Chrome o Edge, toque el icono de instalar que sale en la barra de direcciones.']],[]);
  },
  async buscar(){
    try{
      const n=await versionNueva();
      if(!n)tostar(`Ya tiene la última versión (${MIA}).`);else if(confirm('Hay una versión nueva. ¿Actualizar ahora?'))location.reload();
    }catch{tostar('No se pudo buscar. Revise internet e intente de nuevo.')}
  },
  async actualizar(){if(desconectado){volverAInternet(true);return}tostar('Actualizando…');try{await cargar();tostar('Datos actualizados.')}catch(e){if(sesion)tostar(mensaje(e))}}
};
document.querySelectorAll('[data-accion]').forEach(b=>b.addEventListener('click',()=>ACCION[b.dataset.accion]()));

const MODULOS=[[pintarKanban,['#quienpanel']],[pintarRegistros,['#tiporegistro','#fecharegistro','#buscarregistro']],[pintarPedidos,['#estadopedido','#buscarpedido']],[pintarRuta,['#fecharuta','#quienruta']],[pintarClientes,['#buscarcliente']],[pintarProductos,['#buscarproducto']],[pintarDescuentos,[]],[pintarGastos,['#periodogasto','#fechagasto','#quiengasto']],[pintarRecorridos,[]],[pintarCuentas,[]]];
for(const [f,l] of MODULOS)for(const s of l)$(s).addEventListener('input',f);
function pintarModulos(){
  for(const s of ['#fecharuta','#fechagasto','#fechainicio'])if(!$(s).value)$(s).value=HOY();
  if(!FG2.fecha.value)FG2.fecha.value=HOY();if(!FD.desde.value)FD.desde.value=HOY();
  if(!$('#fechaanalisis').value)$('#fechaanalisis').value=HOY();
  for(const [f] of MODULOS)f();pintarAnalitica();pintarGrupos();pintarServicio();
}
;
// ===== panel/asistente.js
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
;
// ===== panel/actas.js
// Lo que se firma, se revisa o se mide en cada orden y visita. Todo queda con fecha, hora y autor
let actas=[],calificaciones=[],portales=[];
const ACTA={recibe:'Firma al recibir',entrega:'Firma al entregar',revision:'Lista de revisión',presion:'Prueba de presión',calidad:'Control de calidad',seguridad:'Lista de seguridad',tiempo:'Tiempo trabajado',externo:'Trabajo en otro taller',garantia:'Garantía',camino:'Aviso «voy en camino»',llegada:'Llegada al sitio',informe:'Informe de visita',mensaje:'Mensaje',pausa:'Trabajo en pausa',desarme:'Permiso para desarmar',medidas:'Medidas del cilindro',paso:'Paso de la guía',acuerdo:'Acuerdo de pago',fecha:'Cambió la fecha prometida'};
const PAUSA={repuesto:'Falta un repuesto',cliente:'El cliente no ha respondido',taller:'Está en otro taller',herramienta:'Falta una herramienta',personal:'Falta personal',otro:'Otro motivo'};
const MAQUINA=['Aceite de motor','Aceite hidráulico','Fugas visibles','Mangueras y acoples','Cilindros','Batería y luces','Frenos','Llantas u orugas','Cabina y mandos','Extintor'];
const REVISION={'Montacargas':[...MAQUINA,'Cadenas y horquillas'],'Bomba o cilindro hidráulico':['Vástago','Camisa','Sellos y empaques','Puertos y roscas','Fugas visibles','Golpes o deformación'],'Equipo neumático':['Mangueras','Válvulas','Filtro y lubricador','Manómetro','Fugas de aire'],'Motor diésel':['Aceite','Refrigerante','Correas','Filtros','Inyección','Arranque','Humo','Ruidos extraños']};
const LISTAS={calidad:['Se corrigió la falla reportada','Sin fugas','Prueba de funcionamiento','Presión dentro de lo indicado','Tornillería ajustada','Equipo limpio','Accesorios completos'],seguridad:['Elementos de protección puestos','Equipo apagado y bloqueado','Presión liberada','Equipo apoyado y calzado','Área señalizada','Extintor cerca','Herramienta en buen estado']};
const RESULTADO={bien:'Bien',falla:'Con falla',na:'No aplica'};

// ---------- Formulario que se arma según lo que se va a guardar ----------
const FMO=$('#formulario'),FF=FMO.querySelector('form'),avisoF=FMO.querySelector('.error');
let guardaF=null,leerF=[];
function campo([k,etiqueta,tipo='texto',x={}]){
  if(tipo==='firma')return campoFirma(k,etiqueta);
  if(tipo==='items')return campoItems(k,etiqueta,x);
  let e;
  if(tipo==='lista'){e=el('select');opciones(e,x.de,...x.vacio?[el('option',{value:'',textContent:x.vacio})]:[])}
  else if(tipo==='largo')e=el('textarea',{rows:3,maxLength:x.max||1000});
  else e=el('input',{type:{numero:'number',fecha:'date',hora:'time',tel:'tel',si:'checkbox'}[tipo]||'text',autocomplete:'off'});
  if(tipo==='texto'||tipo==='tel')e.maxLength=x.max||(tipo==='tel'?30:120);
  if(tipo==='numero'){e.inputMode='decimal';e.min=x.min??0;e.max=x.max??999999999;e.step=x.paso??1}
  if(x.lista)e.setAttribute('list',x.lista);if(x.guia)e.placeholder=x.guia;
  e.required=!!x.req;if(tipo==='si')e.checked=!!x.valor;else if(x.valor!=null)e.value=x.valor;
  leerF.push(()=>[k,tipo==='si'?e.checked:tipo==='numero'?e.value===''?null:+e.value:e.value.trim()||null]);
  if(tipo==='si'){e.classList.add('sino');return conInterruptor(e,etiqueta)}
  return el('label',{},etiqueta+(x.req||tipo==='lista'?'':' (opcional)'),e);
}
// La firma se guarda como un trazo, no como foto: pesa muy poco y no puede llevar nada más
function campoFirma(k,etiqueta){
  let d='',lapizAbajo=false;
  const p=svg('path',{d:''}),s=svg('svg',{class:'firma',viewBox:'0 0 300 130',role:'img','aria-label':etiqueta},p),aqui=e=>{const r=s.getBoundingClientRect();return `${Math.round((e.clientX-r.left)/r.width*300)} ${Math.round((e.clientY-r.top)/r.height*130)}`};
  s.addEventListener('pointerdown',e=>{s.setPointerCapture(e.pointerId);lapizAbajo=true;d+='M'+aqui(e);p.setAttribute('d',d)});
  s.addEventListener('pointermove',e=>{if(!lapizAbajo||d.length>40000)return;const a='L'+aqui(e);if(!d.endsWith(a)){d+=a;p.setAttribute('d',d)}});
  for(const n of ['pointerup','pointercancel'])s.addEventListener(n,()=>{lapizAbajo=false});
  leerF.push(()=>{if((d.match(/L/g)||[]).length<4)throw 'Falta la firma en el recuadro.';return [k,d]});
  return el('div',{},el('p',{className:'nota',textContent:etiqueta}),s,boton('Borrar y firmar de nuevo',()=>{d='';p.setAttribute('d','')}));
}
function campoItems(k,etiqueta,x){
  const caja=el('div'),fila=()=>{const r=el('div',{className:'renglon'},el('label',{},'Producto',el('input',{className:'d',required:true,autocomplete:'off',list:'lproductos',placeholder:'Escriba y elija'})),el('label',{},'Cant.',el('input',{className:'c',type:'number',min:'0.01',max:'99999',step:'0.01',value:'1',required:true})),el('label',{hidden:!!x.sinvalor},'Costo c/u',el('input',{className:'v',type:'number',inputMode:'numeric',min:'0',max:'999999999',step:'1',value:'0',required:true})),boton('×',()=>quitarRenglon(r)));r.lastChild.setAttribute('aria-label','Quitar producto');caja.append(r);return r};
  for(const i of x.valor?.length?x.valor:[null]){const r=fila();if(i){r.querySelector('.d').value=rotulo(producto(i.p));r.querySelector('.c').value=i.c;r.querySelector('.v').value=i.v}}
  caja.addEventListener('change',e=>{const p=e.target.matches('.d')&&elegido(e.target.value),c=p&&preciosDe(p.id).costo;if(c!=null&&c!==false)e.target.closest('.renglon').querySelector('.v').value=c});
  leerF.push(()=>[k,[...caja.children].map(r=>{const p=elegido(r.querySelector('.d').value);if(!p)throw 'Elija cada producto de la lista.';return {p:p.id,c:+r.querySelector('.c').value,v:+r.querySelector('.v').value}})]);
  return el('div',{},el('p',{className:'nota',textContent:etiqueta}),caja,boton('Agregar producto',()=>{if(caja.children.length<30)fila().querySelector('input').focus()}));
}
function formulario(titulo,campos,guardar,{boton:t='Guardar',nota='',todos=false}={}){
  leerF=[];guardaF=guardar;avisoF.textContent='';$('#fmtitulo').textContent=titulo;$('#fmnota').textContent=nota;$('#fmnota').hidden=!nota;
  $('#campos').replaceChildren(...campos.map(campo));if(todos){const g=el('div',{role:'group','aria-label':titulo}),l=[...$('#campos').querySelectorAll('.suiche')];l[0].before(g);g.append(...l);const t=encenderTodo(g);g.prepend(t);t.revisa()}FF.querySelector('.fuerte').textContent=t;if(!FMO.open)FMO.showModal();
}
FF.addEventListener('submit',async e=>{
  e.preventDefault();
  const b=FF.querySelector('.fuerte');if(b.disabled)return;
  let d;try{d=Object.fromEntries(leerF.map(f=>f()))}catch(x){avisoF.textContent=typeof x==='string'?x:'Revise los datos.';return}
  b.disabled=true;const hacer=guardaF;
  if(await intentar(()=>hacer(d),'',avisoF))FMO.close();
  b.disabled=false;
});
FMO.addEventListener('close',()=>{$('#campos').replaceChildren();leerF=[];guardaF=null});

// ---------- Actas ----------
const suyas=(o,v)=>actas.filter(a=>o?a.orden_id===o.id:a.visita_id===v.id);
async function nuevaActa(tipo,o,v,datos){const [a]=await api('POST','/rest/v1/actas',{tipo,datos,...(o?{orden_id:o.id}:{visita_id:v.id})});actas.unshift(a);repintarActas(o,v);return a}
async function cambiarFila(tabla,id,d){const [n]=await api('PATCH',`/rest/v1/${tabla}?id=eq.${id}`,d);if(!n)throw Object.assign(new Error('sin_permiso'),{estado:403});return n}
async function cambiarActa(a,d){const n=await cambiarFila('actas',a.id,d);actas=actas.map(x=>x.id===a.id?n:x);const o=ordenes.find(x=>x.id===n.orden_id);repintarActas(o,visitas.find(x=>x.id===n.visita_id))}
function repintarActas(o,v){if(o&&ordenAbierta===o.id)fichaActas(o);if(v&&atendiendo===v.id&&X.open)atender(v)}
const horas=a=>(new Date(a.datos.fin||Date.now())-new Date(a.datos.inicio))/36e5;
const duracion=h=>{const m=Math.round(h*60);return m<60?m+' min':`${Math.floor(m/60)} h ${m%60} min`};
function masMeses(f,n){const [a,m,d]=f.split('-').map(Number),ult=new Date(Date.UTC(a,m-1+n+1,0)).getUTCDate();return clave(new Date(Date.UTC(a,m-1+n,Math.min(d,ult))))}
const finGarantia=a=>{const o=ordenes.find(x=>x.id===a.orden_id);return masMeses(enBogota(o?.entregada_en||a.creado_en),a.datos.meses)};
const garantiaDe=o=>actas.find(a=>a.tipo==='garantia'&&a.orden_id===o.id&&!a.anulado_en&&finGarantia(a)>=HOY());
function resumenActa(a){
  const d=a.datos;
  if(d.r){const l=Object.entries(d.r),m=l.filter(x=>x[1]==='falla').map(x=>x[0]);return [`${l.filter(x=>x[1]==='bien').length} bien, ${m.length} con falla`,m.length&&'Con falla: '+m.join(', '),d.nota]}
  return {acuerdo:()=>[`${pesos(d.valor)} en ${d.cuotas===1?'1 cuota':d.cuotas+' cuotas'}. Firmó ${d.nombre}`],desarme:()=>['Autorizó desarmar el equipo: '+d.nombre],medidas:()=>[...desgaste(d),d.nota],paso:()=>[d.paso],fecha:()=>[`De ${fechaDia(d.antes)} a ${d.ahora?fechaDia(d.ahora):'sin fecha'}`],recibe:()=>['Firmó '+d.nombre],entrega:()=>['Firmó '+d.nombre],presion:()=>[`${d.punto}: ${numero(d.medida)} ${d.unidad}${d.esperada!=null?` (esperada: ${numero(d.esperada)} ${d.unidad})`:''}`,d.nota],
    tiempo:()=>[GUIA_TAREA[d.tarea],d.fin?`${duracion(horas(a))} · hasta ${momento(d.fin)}`:'En curso desde '+momento(d.inicio),d.nota],externo:()=>[`${d.taller}: ${d.trabajo}`,d.valor!=null&&'Costo '+pesos(d.valor),d.volvio?'Volvió el '+momento(d.volvio):d.regresa&&'Debe volver el '+fechaDia(d.regresa)],
    garantia:()=>[`${d.meses} ${d.meses===1?'mes':'meses'}, hasta el ${fechaDia(finGarantia(a))}${finGarantia(a)>=HOY()?' · vigente':' · vencida'}`,d.cubre],camino:()=>[`Llega en unos ${d.minutos} minutos`],llegada:()=>[d.latitud!=null?`Con ubicación (±${d.precision_m} m)`:'Sin ubicación GPS'],
    mensaje:()=>[d.texto],pausa:()=>[PAUSA[d.motivo],d.fin?`Paró ${duracion(horas(a))} · hasta ${momento(d.fin)}`:`Parado hace ${duracion(horas(a))}`,d.nota],
    informe:()=>['Encontró: '+d.hallazgos,'Hizo: '+d.trabajo,d.recomienda&&'Recomienda: '+d.recomienda]}[a.tipo]();
}
function filaActa(a,o,v){
  const f=fichita((a.tipo==='mensaje'&&nombreDe(a.creado_por)||ACTA[a.tipo])+(a.anulado_en?' (anulada)':''),'',[...resumenActa(a),[momento(a.creado_en),a.tipo!=='mensaje'&&nombreDe(a.creado_por)].filter(Boolean).join(' · ')],
    ...a.datos.trazo?[boton('Ver firma',()=>verFirma(a))]:[],...a.anulado_en?[]:[
      ...a.tipo==='tiempo'&&!a.datos.fin?[boton('Terminar',()=>intentar(()=>cambiarActa(a,{datos:{}}),'Tiempo guardado.'),'fuerte')]:[],...a.tipo==='pausa'&&!a.datos.fin?[boton('Seguir trabajando',()=>intentar(()=>cambiarActa(a,{datos:{}}),'El trabajo sigue.'),'fuerte')]:[],...a.tipo==='externo'&&!a.datos.volvio?[boton('Ya volvió',()=>intentar(()=>cambiarActa(a,{datos:{}}),'Guardado.'))]:[],
      ...a.tipo==='llegada'&&a.datos.latitud!=null?[boton('Ver en el mapa',()=>verMapa('Llegada',`${a.datos.latitud},${a.datos.longitud}`))]:[],
      ...a.tipo==='camino'&&v?[ir('Avisar por WhatsApp',`https://wa.me/${celular(v.telefono)}?text=`+encodeURIComponent(`Hola, ${v.nombre}. Le escribimos de TODOHIDRAULICOS: ya vamos en camino. Llegamos en unos ${a.datos.minutos} minutos.`))]:[],
      ...a.tipo!=='fecha'&&(rol!=='tecnico'||a.creado_por===miId)?[boton('Anular',()=>confirm('¿Anular este registro? No se borra: queda guardado como anulado.')&&intentar(()=>cambiarActa(a,{anulado_en:new Date().toISOString()}),'Registro anulado.'),'peligro')]:[]]);
  if(a.anulado_en)f.classList.add('anulado');return f;
}
const verFirma=a=>detalle(ACTA[a.tipo],[['Firmó',a.datos.nombre],['Fecha',momento(a.creado_en)]],[],svg('svg',{class:'firma',viewBox:'0 0 300 130',role:'img','aria-label':'Firma de '+a.datos.nombre},svg('path',{d:a.datos.trazo})));
function pedirActa(tipo,o,v){
  const x=o||v,guardar=(limpia=d=>d)=>async d=>{await nuevaActa(tipo,o,v,limpia(d))},lista=l=>[[...l.map((t,i)=>['r'+i,t,'lista',{de:RESULTADO,vacio:'Sin revisar',req:true}]),['nota','Nota','largo',{max:500}]],guardar(d=>({r:Object.fromEntries(l.map((t,i)=>[t,d['r'+i]])),nota:d.nota}))];
  const F1={desarme:()=>[[['nombre','Quién autoriza','texto',{req:true,valor:x.nombre}],['trazo','Autorizo desarmar el equipo para revisarlo. Firme con el dedo','firma']],guardar()],
    medidas:()=>[[['camisan','Camisa, medida de fábrica (mm)','numero',{max:9999,paso:.001}],['camisa','Camisa, medida de hoy (mm)','numero',{max:9999,paso:.001}],['vastagon','Vástago, medida de fábrica (mm)','numero',{max:9999,paso:.001}],['vastago','Vástago, medida de hoy (mm)','numero',{max:9999,paso:.001}],['nota','Nota','texto',{max:200}]],async d=>{if(d.camisa==null&&d.vastago==null)throw noVale('Escriba la medida de hoy de la camisa o del vástago.');await nuevaActa('medidas',o,v,d)}],
    recibe:()=>[[['nombre','Quién entrega el equipo','texto',{req:true,valor:x.nombre}],['trazo','Firme con el dedo dentro del recuadro','firma']],guardar()],entrega:()=>[[['nombre','Nombre de quien firma','texto',{req:true,valor:x.nombre}],['trazo','Firme con el dedo dentro del recuadro','firma']],guardar()],
    revision:()=>lista(REVISION[x.equipo]||MAQUINA),calidad:()=>lista(LISTAS.calidad),seguridad:()=>lista(LISTAS.seguridad),
    presion:()=>[[['punto','Dónde se midió','texto',{req:true,guia:'Bomba principal'}],['medida','Presión medida','numero',{req:true,max:99999,paso:.1}],['esperada','Presión esperada','numero',{max:99999,paso:.1}],['unidad','Unidad','lista',{de:{psi:'psi',bar:'bar'}}],['nota','Nota','texto',{max:200}]],guardar()],
    tiempo:()=>[[['tarea','Qué tarea empieza','lista',{de:GUIA_TAREA}],['nota','En qué va a trabajar','texto',{max:200}]],guardar()],externo:()=>[[['taller','Taller o empresa','texto',{req:true}],['trabajo','Qué le van a hacer','texto',{req:true,max:200}],['valor','Costo','numero'],['regresa','Cuándo vuelve','fecha']],guardar()],
    garantia:()=>[[['meses','Meses de garantía','numero',{req:true,min:1,max:60,valor:3}],['cubre','Qué cubre','largo',{max:400}]],guardar()],pausa:()=>[[['motivo','Por qué se para','lista',{de:PAUSA}],['nota','Nota','texto',{max:200}]],guardar()],camino:()=>[[['minutos','En cuántos minutos llega','numero',{req:true,min:1,max:600,valor:30}]],guardar()],
    informe:()=>[[['hallazgos','Qué encontró','largo',{req:true}],['trabajo','Qué hizo','largo',{req:true}],['recomienda','Qué recomienda','largo']],guardar()]}[tipo]();
  formulario(ACTA[tipo],...F1,{boton:tipo==='tiempo'?'Empezar a contar':'Guardar',nota:tipo==='entrega'&&x.accesorios?'Entregue también: '+x.accesorios+'.':tipo==='garantia'?'Se cuenta desde el día de la entrega.':tipo==='camino'?'Al guardar sale el botón para avisarle al cliente.':''});
}
async function traerFirmas(filtro){const l=await api('GET',`/rest/v1/actas?select=*&tipo=in.(recibe,entrega,desarme,acuerdo)&${filtro}`);actas=[...l,...actas.filter(a=>!l.some(x=>x.id===a.id))]}
let firmasDe=null;
function fichaActas(o){
  const l=suyas(o).filter(a=>a.tipo!=='mensaje').sort((a,b)=>a.creado_en<b.creado_en?1:-1),viva=l.filter(a=>!a.anulado_en),t=viva.filter(a=>a.tipo==='tiempo').reduce((s,a)=>s+horas(a),0),mia=viva.some(a=>a.tipo==='tiempo'&&!a.datos.fin&&a.creado_por===miId);
  if(firmasDe!==o.id){firmasDe=o.id;traerFirmas('orden_id=eq.'+o.id).then(()=>{if(ordenAbierta===o.id){fichaActas(o);if(rol!=='tecnico')pintarDinero()}},()=>{firmasDe=null})}
  $('#botonesacta').replaceChildren(...['recibe','desarme','revision','seguridad','medidas',...mia?[]:['tiempo'],...pausaDe(o)||!enTaller(o)?[]:['pausa'],'presion','calidad','entrega',...rol==='tecnico'?[]:['externo','garantia']].map(k=>boton(k==='tiempo'?'Empezar a contar tiempo':k==='pausa'?'Poner en pausa':ACTA[k],()=>pedirActa(k,o))));
  $('#lactas').replaceChildren(...l.length?[...graficaPresion(o),...t?[el('p',{textContent:'Tiempo total trabajado: '+duracion(t)+Object.entries(GUIA_TAREA).map(([k,n])=>[n,tiempoDe(o,k)]).filter(y=>y[1]).map(([n,h])=>`. ${n}: ${duracion(h)}`).join('')})]:[],...l.map(a=>filaActa(a,o))]:[vacio('Todavía no hay registros en esta orden.')]);
  // Avisa si la misma máquina volvió con la garantía de otro trabajo todavía vigente
  const serie=plano(o.serie),otra=serie&&ordenes.find(y=>y.id!==o.id&&plano(y.serie)===serie&&garantiaDe(y)),g=garantiaDe(o);
  $('#ogarantia').textContent=otra?`Esta máquina tiene garantía vigente por la orden ${ot(otra)}, hasta el ${fechaDia(finGarantia(garantiaDe(otra)))}.`:g?`Garantía vigente hasta el ${fechaDia(finGarantia(g))}.`:'';
  if(o.recoge&&o.estado!=='entregado')$('#ogarantia').textContent+=` El cliente autorizó a ${o.recoge} para recoger el equipo. Pídale la cédula.`;
  const c=calificaciones.find(y=>y.orden_id===o.id);$('#ocalifica').textContent=c?`El cliente calificó con ${c.estrellas} de 5${c.comentario?': '+c.comentario:'.'}`:'';
  pintarMensajes(o);pintarMas(o);masDeOrden(o);pintarGanancia(o);verCarga();
}
// Ganancia real: lo que se cobró menos repuestos, gastos y trabajos en otros talleres
function pintarGanancia(o){
  const caja=$('#oganancia');caja.replaceChildren();if(!jefe())return;
  const {r,g,e,sin}=costosDe(o),q=(o.valor||0)-r-g-e;
  caja.append(fichita(o.valor==null?'Costos hasta hoy':q>=0?'Ganancia de este trabajo':'Pérdida en este trabajo',pesos(Math.abs(o.valor==null?r+g+e:q)),[`Valor ${o.valor==null?'sin definir':pesos(o.valor)} · Repuestos ${pesos(r)} · Gastos ${pesos(g)} · Otros talleres ${pesos(e)}`,sin&&`${sin} ${sin===1?'producto no tiene':'productos no tienen'} costo: la cuenta está incompleta.`,'No incluye el salario de los técnicos.']));
}

// ---------- Visita: atención en el sitio ----------
let atendiendo=null;
X.addEventListener('close',()=>{atendiendo=null});
function atender(v){
  if(atendiendo!==v.id)traerFirmas('visita_id=eq.'+v.id).then(()=>{if(atendiendo===v.id)atender(v)},()=>{});
  const l=suyas(null,v).sort((a,b)=>a.creado_en<b.creado_en?1:-1);
  detalle(v.nombre,[['Cuándo',`${largo(v.fecha)} · ${HORAS[v.hora]}`],['Equipo',v.equipo],['Falla',v.falla]],[boton('Voy en camino',()=>pedirActa('camino',null,v)),boton('Ya llegué',e=>marcarLlegada(v,e.currentTarget)),...['seguridad','informe','entrega'].map(k=>boton(k==='entrega'?'Firma del cliente':ACTA[k],()=>pedirActa(k,null,v))),boton('PDF del informe',()=>crearArchivo(()=>pdfVisita(v)))],el('div',{className:'lista'},...l.length?l.map(a=>filaActa(a,null,v)):[vacio('Todavía no hay registros de esta visita.')]));
  atendiendo=v.id;
}
async function marcarLlegada(v,b){
  b.disabled=true;b.textContent='Buscando ubicación…';let g={};
  try{g=await leerGps()}catch{if(!confirm(SINGPS+' ¿Guardar la llegada sin ubicación?')){atender(v);return}}
  if(!await intentar(()=>nuevaActa('llegada',null,v,g),'Llegada guardada.'))atender(v);
}
const seccionActas=(H,l)=>{for(const a of l){H.titulo(ACTA[a.tipo],50);if(a.datos.r)H.tabla([{t:'Punto',w:375},{t:'Resultado',w:140,n:true}],Object.entries(a.datos.r).map(([k,r])=>[k,RESULTADO[r]]));else H.parrafo(resumenActa(a).filter(Boolean).join('\n'));if(a.datos.r&&a.datos.nota)H.parrafo(a.datos.nota)}};
const firmaDe=(l,tipo)=>l.filter(a=>a.tipo===tipo&&!a.anulado_en).sort((a,b)=>a.creado_en<b.creado_en?1:-1)[0];
async function pdfVisita(v){
  await traerFirmas('visita_id=eq.'+v.id);
  const l=suyas(null,v).filter(a=>!a.anulado_en),lle=l.find(a=>a.tipo==='llegada'),{P,H,fin}=await documento('Informe de visita',v.codigo,[['Cliente',v.nombre],['Teléfono',v.telefono],['Lugar',v.lugar||'Ubicación GPS'],['Equipo',v.equipo],['Visita',`${fechaDia(v.fecha)} · ${HORAS[v.hora]}`],['Llegada',lle&&momento(lle.creado_en)],['Técnico',nombreDe(v.responsable_id)||miNombre]]);
  H.titulo('Falla reportada');H.parrafo(v.falla);
  const i=l.filter(a=>a.tipo==='informe').reverse();if(!i.length){H.titulo('Trabajo realizado');H.parrafo('Pendiente.')}
  for(const a of i){H.titulo('Qué se encontró');H.parrafo(a.datos.hallazgos);H.titulo('Qué se hizo');H.parrafo(a.datos.trabajo);if(a.datos.recomienda){H.titulo('Recomendaciones');H.parrafo(a.datos.recomienda)}}
  seccionActas(H,l.filter(a=>a.tipo==='seguridad'));
  firmas(P,H,['Técnico responsable','Cliente'],[null,firmaDe(l,'entrega')]);
  return fin(`${v.codigo}-informe-visita-TODOHIDRAULICOS`);
}

async function pdfEtiqueta(o){
  const {P,H,fin}=await documento('Etiqueta del equipo',ot(o),[['Cliente',o.nombre],['Equipo',[o.equipo,o.marca,o.modelo].filter(Boolean).join(' ')],['Serie o placa',o.serie],['Recibido el',momento(o.creada_en)]]),q=codigoQR(`${location.origin}/panel#${ot(o)}`),t=7,x=297.5-q.length*t/2,y=H.y+30;
  P.caja(x-28,y-28,q.length*t+56,q.length*t+56,'#ffffff');q.forEach((f,i)=>f.forEach((v,j)=>v&&P.caja(x+j*t,y+i*t,t+.05,t+.05,'#000000')));
  P.texto(ot(o),297.5,y+q.length*t+72,{t:44,n:true,a:'c'});P.texto('Recórtela y péguela en el equipo. Al leer el código con el celular se abre la orden en el panel.',297.5,y+q.length*t+100,{t:9,c:GRIS,a:'c'});
  return fin(`${ot(o)}-etiqueta-TODOHIDRAULICOS`);
}
let ordenPedida=(location.hash.match(/^#OT-(\d{1,9})$/)||[])[1];
function abrirPedida(){if(!ordenPedida)return;const o=ordenes.find(x=>x.numero===+ordenPedida);ordenPedida=null;history.replaceState(null,'',location.pathname);if(o)fichaOrden(o.id);else tostar('No encuentro esa orden o no la tiene asignada.')}
addEventListener('hashchange',()=>{ordenPedida=(location.hash.match(/^#OT-(\d{1,9})$/)||[])[1];if(rol)abrirPedida()});
$('#petiqueta').addEventListener('click',()=>crearArchivo(()=>pdfEtiqueta(orden1())));

// ---------- Videos de la falla ----------
let enlacesVideo=[];
let videosDe=null;
async function verVideos(id){
  if(videosDe===id)return;videosDe=id;
  enlacesVideo.forEach(u=>URL.revokeObjectURL(u));enlacesVideo=[];$('#videos').replaceChildren();
  try{
    const l=await api('POST','/storage/v1/object/list/videos',{prefix:id+'/',limit:20});if(ordenAbierta!==id)return;
    $('#videos').replaceChildren(...l.map((f,i)=>{const b=boton('Ver video '+(i+1),async()=>{b.disabled=true;b.textContent='Cargando…';try{const u=URL.createObjectURL(await api('GET',`/storage/v1/object/authenticated/videos/${id}/${f.name}`));enlacesVideo.push(u);b.replaceWith(el('video',{src:u,controls:true,autoplay:true,playsInline:true}))}catch{b.disabled=false;b.textContent='No cargó. Reintentar'}});return b}));
  }catch{/* sin conexión: las fotos ya avisan */}
}
T.addEventListener('close',()=>{firmasDe=null;enlacesVideo.forEach(u=>URL.revokeObjectURL(u));enlacesVideo=[];videosDe=null;$('#videos').replaceChildren()});

// ---------- Leer el código de barras del producto ----------
$('#escanear').addEventListener('click',async()=>{
  if(!('BarcodeDetector' in window)||!navigator.mediaDevices){tostar('Este celular no puede leer códigos aquí. Escriba el código en el buscador.');return}
  let c;try{c=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch{tostar('No hay permiso para usar la cámara.');return}
  const v=el('video',{srcObject:c,autoplay:true,muted:true,playsInline:true}),lector=new BarcodeDetector();let sigue=true;
  detalle('Apunte al código de barras',[],[],v);X.addEventListener('close',()=>{sigue=false;c.getTracks().forEach(t=>t.stop())},{once:true});
  while(sigue){
    await new Promise(s=>setTimeout(s,250));
    const [h]=await lector.detect(v).catch(()=>[]);if(!h||!sigue)continue;
    X.close();$('#buscarinv').value=h.rawValue;pintarInventario();
    const p=productos.find(y=>plano(y.codigo)===plano(h.rawValue));if(p)fichaProducto(p.id);else tostar(`Código ${h.rawValue}: no hay un producto con ese código.`);
  }
});

// ---------- Enlaces que se le mandan al cliente ----------
const enlaceCliente=x=>`${location.origin}/cliente#${x}`;
function mandarEnlace(titulo,nombre,telefono,url,texto){
  detalle(titulo,[['Cliente',nombre],['Enlace',url]],[ir('Enviar por WhatsApp',`https://wa.me/${celular(telefono)}?text=`+encodeURIComponent(`Hola, ${nombre}. Le escribimos de TODOHIDRAULICOS. ${texto} ${url}`)),boton('Copiar enlace',async()=>{try{await navigator.clipboard.writeText(url);tostar('Enlace copiado.')}catch{tostar('No se pudo copiar.')}})],el('p',{className:'nota',textContent:'Quien tenga este enlace puede ver la información. Envíelo solo al cliente.'}));
}
const enviarCotiza=(c,o)=>mandarEnlace(cz(c),o.nombre,o.telefono,enlaceCliente('cotizacion='+c.enlace),`Aquí puede ver su cotización ${cz(c)} por ${pesos(c.total)} y aceptarla desde el celular:`);
async function portalDe(nombre,telefono){
  const t=telefono.replace(/\D/g,'').slice(-10);
  await intentar(async()=>{
    let p=portales.find(x=>x.telefono===t&&!x.nombre);
    if(!p){[p]=await api('POST','/rest/v1/portales',{telefono:t});portales.push(p)}
    if(!p.activo){if(!confirm('Este enlace está apagado. ¿Encenderlo de nuevo?'))return;p=await cambiarFila('portales',p.id,{activo:true});portales=portales.map(x=>x.id===p.id?p:x)}
    mandarEnlace('Cuenta del cliente',nombre,telefono,enlaceCliente('cuenta='+p.id),'Aquí puede ver todos sus equipos, cómo van y lo que tiene pendiente:');
    X.querySelector('.par').append(boton('Apagar enlace',()=>confirm('¿Apagar este enlace? El cliente ya no podrá abrirlo.')&&intentar(async()=>{const n=await cambiarFila('portales',p.id,{activo:false});portales=portales.map(x=>x.id===n.id?n:x.telefono===t?{...x,activo:false}:x);X.close()},'Enlace apagado.'),'peligro'));
    personasDe(nombre,telefono,t);verPortal(t);
  },'');
}
// Otras personas de la misma empresa: cada una con su enlace, que se apaga sin tocar los demás
function personasDe(empresa,telefono,t){
  const l=portales.filter(x=>x.telefono===t&&x.nombre).sort((a,b)=>a.nombre.localeCompare(b.nombre)),poner=n=>{portales=portales.map(x=>x.id===n.id?n:x)};
  const mandar=x=>detalle('Enlace de '+x.nombre,[['Empresa',empresa],['Ve los valores',x.ve_dinero?'Sí':'No'],['Enlace',enlaceCliente('cuenta='+x.id)]],[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(`Hola, ${x.nombre}. Le escribimos de TODOHIDRAULICOS. Aquí puede ver los equipos de ${empresa} y cómo van: ${enlaceCliente('cuenta='+x.id)}`)),boton('Copiar enlace',async()=>{try{await navigator.clipboard.writeText(enlaceCliente('cuenta='+x.id));tostar('Enlace copiado.')}catch{tostar('No se pudo copiar.')}}),boton('Volver',()=>portalDe(empresa,telefono))],el('p',{className:'nota',textContent:'WhatsApp le deja escoger a quién enviarlo. Este enlace es solo para '+x.nombre+'.'}));
  $('#dcuerpo').append(el('div',{className:'personas'},el('h3',{textContent:'Otras personas de esta empresa'}),el('div',{className:'lista'},...l.length?l.map(x=>fichita(x.nombre,x.activo?'':'Apagado',[x.ve_dinero?'Ve equipos y valores':'Ve los equipos, sin valores',x.ve_dinero&&textoPuede(x)],...x.activo?[boton('Enviar enlace',()=>mandar(x)),...x.ve_dinero?[boton('Qué puede aprobar',()=>cambiarPuede(x,()=>portalDe(empresa,telefono)))]:[],boton('Apagar',()=>confirm(`¿Apagar el enlace de ${x.nombre}?`)&&intentar(async()=>{poner(await cambiarFila('portales',x.id,{activo:false}));portalDe(empresa,telefono)},'Enlace apagado.'),'peligro')]:[boton('Encender',()=>intentar(async()=>{poner(await cambiarFila('portales',x.id,{activo:true}));portalDe(empresa,telefono)},'Enlace encendido.'))])):[vacio('Nadie más tiene enlace.')]),
    boton('Agregar persona',()=>formulario('Agregar persona',[['nombre','Nombre o cargo','texto',{req:true,max:80,guia:'Operador, contadora…'}],['dinero','Puede ver valores, pagos y cotizaciones','si'],...CAMPOSPUEDE()],async d=>{
      let n;try{[n]=await api('POST','/rest/v1/portales',{telefono:t,nombre:d.nombre,ve_dinero:d.dinero,...d.dinero&&{puede:d.puede,...d.tope&&{tope:d.tope}}})}catch(e){throw e.codigo==='23505'?Object.assign(new Error('persona_repetida'),{estado:400}):e}
      portales.push(n);mandar(n);
    },{nota:'Va a tener su propio enlace para ver los equipos de '+empresa+'.'}))));
}
$('#oportal').addEventListener('click',()=>{const o=orden1();portalDe(o.nombre,o.telefono)});

// Visitas que se repiten cada tanto: se agendan en la misma hora o en el siguiente día libre
$('#repetir').addEventListener('click',()=>{
  const v=visitas.find(x=>x.id===abierta);
  formulario('Repetir la visita',[['cada','Cada cuánto','lista',{de:{1:'Cada mes',2:'Cada 2 meses',3:'Cada 3 meses',6:'Cada 6 meses',s1:'Cada semana',s2:'Cada 15 días'}}],['veces','Cuántas visitas más','numero',{req:true,min:1,max:12,valor:3}]],async d=>{
    const hechas=[];
    for(let i=1;i<=d.veces;i++){
      let f=d.cada[0]==='s'?suma(v.fecha,7*d.cada[1]*i):masMeses(v.fecha,d.cada*i),n=0;
      while(n++<14&&!(f>HOY()&&new Date(f).getUTCDay()&&!festivos(+f.slice(0,4)).has(f)&&horasDe(new Date(f)).includes(v.hora)&&cabe(f,v.hora,v.turnos||1)))f=suma(f,1);
      if(n>14)continue;
      const [x]=await api('POST','/rest/v1/visitas',{nombre:v.nombre,telefono:v.telefono,correo:v.correo,lugar:v.lugar||`${v.latitud},${v.longitud}`,equipo:v.equipo,falla:v.falla,fecha:f,hora:v.hora,turnos:v.turnos||1,responsable_id:v.responsable_id,estado:'confirmada',autorizo_datos_en:v.autorizo_datos_en});
      visitas.push(x);hechas.push(f);
    }
    ficha(v.id,hechas.length?'Quedaron agendadas: '+hechas.map(fechaDia).join(', ')+'.':'No se encontraron días libres.');
  },{boton:'Agendar'});
});
$('#atendervisita').addEventListener('click',()=>{const v=visitas.find(x=>x.id===abierta);F.close();atender(v)});
;
// ===== panel/videos.js
// Videos de los equipos: grabar aquí mismo o escoger uno del celular. Pesan máximo 25 MB
const TOPE=26214400,DURA=60,GB=$('#grabadora'),VG=$('#vgraba'),AG=GB.querySelector('.error');
const FINES={'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'};
const tipoVideo=()=>window.MediaRecorder&&['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
const reloj2=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const esperar=(v,evento)=>new Promise((si,no)=>{v.addEventListener(evento,si,{once:true});v.addEventListener('error',()=>no(new Error('leer')),{once:true})});
let alListo=null,camara=null,grabador=null,tomado=null,ritmo=null,frente=false;

// Los videos de la cámara del celular pesan mucho: se vuelven a grabar más livianos aquí, sin mandarlos a ningún lado
async function prepararVideo(a,avisa){
  const tipo=a.type.split(';')[0];
  if(FINES[tipo]&&a.size<=TOPE)return new Blob([a],{type:tipo});
  const sale=tipoVideo();if(!sale)throw new Error('pesado');
  const url=URL.createObjectURL(a),v=el('video',{playsInline:true,preload:'auto'});let audio,sigue=true,pausa;
  try{
    const listo=esperar(v,'loadeddata');v.src=url;await listo;
    if(!(v.duration<=180))throw new Error('largo');
    const k=Math.min(1,1280/Math.max(v.videoWidth,v.videoHeight)),par=n=>Math.round(n*k/2)*2,c=el('canvas',{width:par(v.videoWidth),height:par(v.videoHeight)}),x=c.getContext('2d'),s=c.captureStream(30);
    audio=new AudioContext();await audio.resume();
    const d=audio.createMediaStreamDestination();audio.createMediaElementSource(v).connect(d);d.stream.getAudioTracks().forEach(t=>s.addTrack(t));
    const partes=[],m=new MediaRecorder(s,{mimeType:sale,videoBitsPerSecond:Math.min(1800000,Math.floor(TOPE*8*.75/v.duration)),audioBitsPerSecond:64000});
    m.ondataavailable=e=>e.data.size&&partes.push(e.data);
    const fin=new Promise((si,no)=>{m.onstop=si;m.onerror=()=>no(new Error('leer'))}),acaba=esperar(v,'ended');
    // Con la pantalla en otra aplicación el celular deja de dibujar: se espera a que vuelva
    pausa=()=>{if(document.hidden){v.pause();if(m.state==='recording')m.pause()}else if(sigue){if(m.state==='paused')m.resume();v.play().catch(()=>{})}};
    document.addEventListener('visibilitychange',pausa);
    const pinta=()=>{if(!sigue)return;x.drawImage(v,0,0,c.width,c.height);avisa(`Preparando video… ${Math.min(99,Math.round(v.currentTime/v.duration*100))} %. No salga de aquí.`);requestAnimationFrame(pinta)};
    m.start(1000);await v.play();pinta();await acaba;sigue=false;m.stop();await fin;
    const b=new Blob(partes,{type:sale.split(';')[0]});
    if(!b.size)throw new Error('leer');if(b.size>TOPE)throw new Error('pesado');
    return b;
  }finally{sigue=false;if(pausa)document.removeEventListener('visibilitychange',pausa);audio?.close();v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
}
const porQue=e=>({largo:'El video dura más de 3 minutos. Escoja uno más corto.',pesado:'El video pesa más de 25 MB. Grabe uno más corto.'})[e.message]||'No se pudo leer ese video. Use MP4 o grábelo aquí.';

// ---------- Grabadora ----------
const soltar=()=>{camara?.getTracks().forEach(t=>t.stop());camara=null;clearInterval(ritmo)};
function limpiarVista(){VG.srcObject=null;if(VG.src)cerrarVideo(VG);VG.controls=false}
function botonesGraba(modo){
  GB.dataset.modo=modo;$('#tiempo').textContent=modo==='listo'?'Revise el video':modo==='graba'?`● 0:00 de ${reloj2(DURA)}`:`Hasta ${DURA} segundos`;
  $('#gbotones').replaceChildren(...{
    espera:[],
    vivo:[boton('Empezar a grabar',empezar,'fuerte'),boton('Cambiar cámara',()=>{frente=!frente;encender()})],
    graba:[boton('Detener',()=>grabador?.stop(),'fuerte')],
    listo:[boton('Usar este video',()=>{const b=tomado,f=alListo;GB.close();f(b)},'fuerte'),boton('Repetir',encender)],
    falla:[boton('Usar la cámara del celular',()=>{const f=alListo;GB.close();alListo=f;$('#videocamara').click()},'fuerte')]}[modo]);
}
async function encender(){
  soltar();limpiarVista();tomado=null;AG.textContent='';botonesGraba('espera');
  if(!tipoVideo()||!navigator.mediaDevices){AG.textContent='Aquí no se puede grabar directamente.';botonesGraba('falla');return}
  const video={facingMode:frente?'user':'environment',width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}};
  try{
    let c;
    try{c=await navigator.mediaDevices.getUserMedia({video,audio:true})}
    catch{c=await navigator.mediaDevices.getUserMedia({video});AG.textContent='Sin permiso de micrófono: el video queda sin sonido.'}
    if(!GB.open){c.getTracks().forEach(t=>t.stop());return}
    camara=c;VG.muted=true;VG.srcObject=c;VG.play().catch(()=>{});botonesGraba('vivo');
  }catch{if(GB.open){AG.textContent='No hay permiso para usar la cámara. Actívelo en los permisos de la página o use la del celular.';botonesGraba('falla')}}
}
function empezar(){
  const tipo=tipoVideo(),partes=[],desde=Date.now();
  let m;try{m=grabador=new MediaRecorder(camara,{mimeType:tipo,videoBitsPerSecond:1800000,audioBitsPerSecond:64000});m.start(1000)}
  catch{soltar();AG.textContent='Este celular no pudo grabar aquí.';botonesGraba('falla');return}
  m.ondataavailable=e=>e.data.size&&partes.push(e.data);
  m.onstop=()=>{
    if(grabador===m)grabador=null;soltar();if(!GB.open)return;
    tomado=new Blob(partes,{type:tipo.split(';')[0]});
    if(!tomado.size){AG.textContent='No quedó nada grabado. Intente otra vez.';botonesGraba('falla');return}
    limpiarVista();VG.muted=false;VG.controls=true;VG.src=URL.createObjectURL(tomado);botonesGraba('listo');
  };
  botonesGraba('graba');
  ritmo=setInterval(()=>{const s=(Date.now()-desde)/1000;$('#tiempo').textContent=`● ${reloj2(s)} de ${reloj2(DURA)}`;if(s>=DURA&&m.state!=='inactive')m.stop()},250);
}
function grabar(listo){GB.showModal();alListo=listo;frente=false;encender()}
GB.addEventListener('close',()=>{if(grabador&&grabador.state!=='inactive')grabador.stop();soltar();limpiarVista();tomado=null});
function escoger(listo){alListo=listo;$('#video').click()}
for(const s of ['#video','#videocamara'])$(s).addEventListener('change',e=>{const a=e.target.files[0];e.target.value='';if(a&&alListo)alListo(a)});

// ---------- En la recepción: se guardan con la orden ----------
let preparando=0;
const vistasClip=new Map();
function cerrarVideo(v){const u=v.src;v.removeAttribute('src');v.load();URL.revokeObjectURL(u)}
function pintarClips(){
  for(const [b,v] of vistasClip)if(!clips.includes(b)){cerrarVideo(v);vistasClip.delete(b)}
  for(const b of clips)if(!vistasClip.has(b))vistasClip.set(b,el('video',{src:URL.createObjectURL(b),controls:true,playsInline:true,preload:'metadata'}));
  $('#clips').replaceChildren(...clips.map((b,i)=>el('div',{className:'clip'},vistasClip.get(b),boton('Quitar video '+(i+1),()=>{clips=clips.filter(x=>x!==b);$('#avisovideo').textContent='';pintarClips()}))));
  $('#grabarvideo').disabled=$('#subirvideo').disabled=clips.length+preparando>=3;
}
async function sumarClip(a){
  const de=recepcion,di=t=>{if(de===recepcion)$('#avisovideo').textContent=t};
  preparando++;pintarClips();di('Preparando video…');
  try{const b=await prepararVideo(a,di);if(de!==recepcion)return;clips.push(b);di(clips.length>=3?'Ya puso los 3 videos.':'Video listo. Se sube al guardar la recepción.')}catch(e){di(porQue(e))}
  finally{preparando--;pintarClips()}
}
$('#grabarvideo').addEventListener('click',()=>grabar(sumarClip));
$('#subirvideo').addEventListener('click',()=>escoger(sumarClip));

// ---------- En la orden: se suben de una vez ----------
async function videoEnOrden(id,a){
  const di=t=>{if(ordenAbierta===id)T.querySelector('.error').textContent=t};
  try{const video=await prepararVideo(a,di);await subirFotos(id,[...(faltan.get(id)||[]),{video}])}catch(e){di(porQue(e))}
}
$('#masvideo').addEventListener('click',()=>{const id=ordenAbierta;escoger(a=>videoEnOrden(id,a))});
$('#grabaorden').addEventListener('click',()=>{const id=ordenAbierta;grabar(a=>videoEnOrden(id,a))});
;
// ===== panel/fichas.js
// Compras, proveedores, herramientas, mantenimientos, contratos, personal, metas, caja, pendientes, opiniones, cambios y seguridad de la cuenta
let fichas=[],cambios=[];
const deTipo=t=>fichas.filter(f=>f.tipo===t&&f.estado==='activa');
const porFecha=(a,b)=>(a.fecha||a.hasta||'9')<(b.fecha||b.hasta||'9')?-1:1;
const wa=(tel,t)=>ir('WhatsApp',`https://wa.me/${celular(tel)}?text=`+encodeURIComponent(t));
const faltanDias=f=>Math.round((new Date(f)-new Date(HOY()))/DIA);
const cuando=f=>{const n=faltanDias(f);return n<0?`Venció hace ${-n} ${n===-1?'día':'días'}`:n===0?'Es hoy':n===1?'Falta 1 día':`Faltan ${n} días`};
const TURNO={turno:'Turno',descanso:'Descanso',permiso:'Permiso',vacaciones:'Vacaciones',incapacidad:'Incapacidad'};
const mesDicho=f=>mayus(fecha(new Date(f),{month:'long',year:'numeric'}));
const CADA={1:'Cada mes',2:'Cada 2 meses',3:'Cada 3 meses',6:'Cada 6 meses',12:'Cada año'};
// Cada tipo dice qué se pregunta (campos), qué se guarda (columnas; lo demás va en datos) y cómo se ve
const FICHA={
  compra:{uno:'Compra',otros:'Órdenes de compra',nueva:'Nueva compra',campos:(f,items)=>[['titulo','Proveedor','texto',{req:true,lista:'lproveedores',valor:f?.titulo}],['items','Productos','items',{valor:f?.datos.items||items}],['fecha','Cuándo llega','fecha',{valor:f?.fecha}],['nota','Nota','texto',{max:300,valor:f?.datos.nota}]],
    ver:f=>[pesos(total(f.datos.items,i=>Math.round(i.c*i.v))),[f.datos.items.map(i=>producto(i.p)&&`${cuanto(i.c,producto(i.p))} de ${producto(i.p).nombre}`).filter(Boolean).join(', '),f.fecha&&'Llega el '+fechaDia(f.fecha),f.datos.nota]],
    mas:f=>[boton('Ya llegó',()=>confirm('¿Recibir esta compra? Los productos entran al inventario y se actualiza el costo.')&&intentar(async()=>{await guardarFicha(f,{estado:'cerrada'});await traerInventario()},'Compra recibida. Ya está en el inventario.'),'fuerte'),boton('PDF',()=>crearArchivo(()=>pdfCompra(f),$('#fallo'))),...(p=>p?.datos.telefono?[wa(p.datos.telefono,`Hola, ${p.titulo}. Le escribimos de TODOHIDRAULICOS. Necesitamos: ${f.datos.items.map(i=>producto(i.p)&&`${cuanto(i.c,producto(i.p))} de ${rotulo(producto(i.p))}`).filter(Boolean).join('; ')}. ¿Nos confirma precio y entrega?`)]:[])(deTipo('proveedor').find(p=>plano(p.titulo)===plano(f.titulo)))]},
  proveedor:{uno:'Proveedor',otros:'Proveedores',nueva:'Nuevo proveedor',campos:f=>[['titulo','Nombre','texto',{req:true,valor:f?.titulo}],['telefono','Teléfono','tel',{req:true,valor:f?.datos.telefono}],['vende','Qué vende','texto',{max:200,valor:f?.datos.vende}],['precios','Precios o condiciones','largo',{max:600,valor:f?.datos.precios}]],
    ver:f=>['',[f.datos.telefono,f.datos.vende,f.datos.precios]],mas:f=>[wa(f.datos.telefono,`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS.`)]},
  compatible:{uno:'Repuesto compatible',otros:'Repuestos compatibles',nueva:'Agregar compatible',busca:true,campos:f=>[['titulo','Máquina','texto',{req:true,guia:'Retroexcavadora CAT 416E',valor:f?.titulo}],['producto','Repuesto que le sirve','texto',{req:true,lista:'lproductos',valor:f?.datos.producto}],['nota','Nota','texto',{max:200,valor:f?.datos.nota}]],
    ver:f=>{const p=productos.find(x=>rotulo(x)===f.datos.producto);return [p?`Hay ${cuanto(p.existencia,p)}`:'',[f.datos.producto,f.datos.nota]]}},
  herramienta:{uno:'Herramienta',otros:'Herramientas',nueva:'Nueva herramienta',campos:f=>[['titulo','Herramienta','texto',{req:true,valor:f?.titulo}],['codigo','Código o serie','texto',{max:60,valor:f?.datos.codigo}],['nota','Nota','texto',{max:200,valor:f?.datos.nota}]],
    ver:f=>[f.datos.tiene?'Prestada':'Disponible',[f.datos.codigo,f.datos.tiene&&`La tiene ${f.datos.tiene} desde el ${fechaDia(f.fecha)}`,f.datos.tiene&&f.hasta&&`Debe devolverla el ${fechaDia(f.hasta)}. ${cuando(f.hasta)}`,f.datos.nota]],
    mas:f=>[f.datos.tiene?boton('Ya la devolvió',()=>intentar(()=>guardarFicha(f,{persona_id:null,fecha:null,hasta:null,datos:{...f.datos,tiene:null}}),'Herramienta devuelta.'),'fuerte'):boton('Prestar',()=>formulario('Prestar '+f.titulo,[['persona','A quién','lista',{de:gente(),req:true}],['hasta','Cuándo la devuelve','fecha']],d=>guardarFicha(f,{persona_id:d.persona,fecha:HOY(),hasta:d.hasta,datos:{...f.datos,tiene:gente()[d.persona]}})),'fuerte')]},
  preventivo:{uno:'Mantenimiento',otros:'Mantenimientos programados',nueva:'Programar mantenimiento',campos:(f,o)=>[['titulo','Máquina','texto',{req:true,valor:f?.titulo||o&&[o.equipo,o.marca,o.modelo,o.serie].filter(Boolean).join(' ').slice(0,120)}],['cliente','Cliente','texto',{req:true,lista:'lnombres',valor:f?.datos.cliente||o?.nombre}],['telefono','Teléfono','tel',{req:true,valor:f?.datos.telefono||o?.telefono}],['fecha','Próximo mantenimiento','fecha',{req:true,valor:f?.fecha||masMeses(HOY(),3)}],['cada','Se repite','lista',{de:CADA,valor:f?.datos.cada||'3'}],['horometro','También al llegar a estas horas','numero',{max:9999999,valor:f?.datos.horometro}],['nota','Qué se le hace','largo',{max:400,valor:f?.datos.nota}]],
    ver:f=>[fechaDia(f.fecha),[f.datos.cliente+' · '+f.datos.telefono,`${cuando(f.fecha)} · ${CADA[f.datos.cada]}${f.datos.horometro?` · o a las ${numero(f.datos.horometro)} horas`:''}`,f.datos.nota,f.datos.ultimo&&'Último: '+fechaDia(f.datos.ultimo)]],
    mas:f=>[boton('Ya se hizo',()=>intentar(()=>guardarFicha(f,{fecha:masMeses(HOY(),+f.datos.cada),datos:{...f.datos,ultimo:HOY()}}),'Guardado. Quedó programado el siguiente.'),'fuerte'),wa(f.datos.telefono,`Hola, ${f.datos.cliente}. Le escribimos de TODOHIDRAULICOS. El ${fechaDia(f.fecha)} le toca mantenimiento a su máquina: ${f.titulo}. ¿Le agendamos la visita? ${location.origin}/#visita`)]},
  contrato:{uno:'Contrato',otros:'Contratos de mantenimiento',nueva:'Nuevo contrato',campos:f=>[['titulo','Cliente','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['telefono','Teléfono','tel',{req:true,valor:f?.datos.telefono}],['fecha','Empieza','fecha',{req:true,valor:f?.fecha||HOY()}],['hasta','Vence','fecha',{req:true,valor:f?.hasta||masMeses(HOY(),12)}],['valor','Valor al mes','numero',{valor:f?.datos.valor}],['visitas','Visitas incluidas al mes','numero',{min:0,max:60,valor:f?.datos.visitas}],['cubre','Qué incluye','largo',{max:800,valor:f?.datos.cubre}]],
    ver:f=>[f.datos.valor?pesos(f.datos.valor)+' al mes':'',[`Del ${fechaDia(f.fecha)} al ${fechaDia(f.hasta)}. ${cuando(f.hasta)}`,f.datos.visitas&&`Este mes van ${visitasContrato(f)} de ${f.datos.visitas} visitas`,f.datos.cobrado&&'Cobro enviado: '+mesContrato(f.datos.cobrado),f.datos.cubre]],mas:f=>[...f.datos.valor&&f.estado==='activa'&&f.datos.cobrado!==HOY().slice(0,7)?[boton('Cobrar este mes',()=>cobrarContrato(f))]:[],wa(f.datos.telefono,`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS. Su contrato de mantenimiento vence el ${fechaDia(f.hasta)}. ¿Lo renovamos?`)]},
  turno:{uno:'Turno',otros:'Turnos y permisos',nueva:'Nuevo turno o permiso',campos:f=>[['persona_id','Empleado','lista',{de:gente(),req:true,valor:f?.persona_id}],['clase','Qué es','lista',{de:TURNO,valor:f?.datos.clase}],['fecha','Desde','fecha',{req:true,valor:f?.fecha||HOY()}],['hasta','Hasta','fecha',{valor:f?.hasta}],['entra','Hora de entrada','hora',{valor:f?.datos.entra}],['sale','Hora de salida','hora',{valor:f?.datos.sale}],['nota','Nota','texto',{max:200,valor:f?.datos.nota}]],titulo:d=>TURNO[d.clase],
    ver:f=>[TURNO[f.datos.clase],[nombreDe(f.persona_id),fechaDia(f.fecha)+(f.hasta?' al '+fechaDia(f.hasta):''),f.datos.entra&&`${f.datos.entra} a ${f.datos.sale||'…'}`,f.datos.nota]],oculta:f=>(f.hasta||f.fecha)<suma(HOY(),-7)},
  curso:{uno:'Curso',otros:'Cursos y certificados',nueva:'Nuevo curso o certificado',campos:f=>[['persona_id','Empleado','lista',{de:gente(),req:true,valor:f?.persona_id}],['titulo','Curso o certificado','texto',{req:true,guia:'Trabajo en alturas',valor:f?.titulo}],['fecha','Lo hizo el','fecha',{valor:f?.fecha}],['hasta','Vence','fecha',{req:true,valor:f?.hasta}]],
    ver:f=>[fechaDia(f.hasta),[nombreDe(f.persona_id),cuando(f.hasta)]]},
  espera:{uno:'Persona en espera',otros:'Lista de espera',nueva:'Agregar a la espera',campos:f=>[['titulo','Cliente','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['telefono','Teléfono','tel',{req:true,valor:f?.datos.telefono}],['equipo','Equipo','texto',{req:true,max:60,lista:'equipos',valor:f?.datos.equipo}],['falla','Qué necesita','largo',{max:400,valor:f?.datos.falla}],['fecha','Para cuándo la quiere','fecha',{valor:f?.fecha}]],
    ver:f=>['',[f.datos.telefono,f.datos.equipo,f.datos.falla,f.fecha&&'La quiere para el '+fechaDia(f.fecha)]],mas:f=>[boton('Agendar',()=>{altaVisita();for(const [k,v] of Object.entries({nombre:f.titulo,telefono:f.datos.telefono,equipo:f.datos.equipo,falla:f.datos.falla}))if(FV[k])FV[k].value=v||''},'fuerte'),wa(f.datos.telefono,`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS: se abrió un espacio para su visita técnica. ¿Todavía la necesita?`)]},
  meta:{uno:'Meta',otros:'Metas del mes',nueva:'Poner metas del mes',campos:f=>[['mes','Mes (cualquier día)','fecha',{req:true,valor:f?.fecha||HOY()}],['dinero','Dinero por recibir','numero',{max:999999999999,valor:f?.datos.dinero}],['equipos','Equipos por entregar','numero',{max:9999,valor:f?.datos.equipos}],['visitas','Visitas por hacer','numero',{max:9999,valor:f?.datos.visitas}]],titulo:d=>'Metas de '+mesDicho(d.mes).toLowerCase(),arma:({mes,...d})=>({...d,fecha:mes.slice(0,8)+'01'}),
    ver:f=>['',[]],dibuja:f=>avanceMeta(f)},
  caja:{fija:true,uno:'Cierre de caja',otros:'Cierres de caja',nueva:'Cerrar la caja de hoy',campos:()=>[['base','Con cuánto empezó','numero',{req:true,valor:ultimoCierre($('#sedecaja').value||miSede())?.datos.contado||0}],['contado','Cuánto efectivo hay ahora','numero',{req:true}],['nota','Nota','texto',{max:300}]],titulo:()=>`Caja de ${SEDE[$('#sedecaja').value||miSede()]} del ${fechaDia($('#fechacaja').value||HOY())}`,arma:d=>{const f=$('#fechacaja').value||HOY(),s=$('#sedecaja').value||miSede(),c=cajaDe(f,s);return {...d,sede:s,fecha:f,entro:c.entro,salio:c.salio}},
    ver:f=>{const x=f.datos.contado-(f.datos.base+f.datos.entro-f.datos.salio);return [x===0?'Cuadró':(x>0?'Sobran ':'Faltan ')+pesos(Math.abs(x)),[`Empezó con ${pesos(f.datos.base)}, entró ${pesos(f.datos.entro)}, salió ${pesos(f.datos.salio)}, se contó ${pesos(f.datos.contado)}`,nombreDe(f.creado_por),f.datos.nota]]}}
};
const COLUMNAS=['titulo','persona_id','fecha','hasta'];
// Contratos de mantenimiento: visitas hechas en el mes y cobro mensual
const mesContrato=m=>fecha(new Date(m+'-01'),{month:'long',year:'numeric'}),visitasContrato=f=>visitas.filter(v=>v.estado==='terminada'&&v.fecha.slice(0,7)===HOY().slice(0,7)&&celular(v.telefono)===celular(f.datos.telefono)).length;
function cobrarContrato(f){
  const m=mesContrato(HOY().slice(0,7)),a=wa(f.datos.telefono,`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS. Le enviamos el cobro de su contrato de mantenimiento de ${m}: ${pesos(f.datos.valor)}. Puede pagar en la oficina o preguntar por los medios de pago. Gracias.`);
  detalle('Cobro del contrato',[['Cliente',f.titulo],['Mes',mayus(m)],['Valor',pesos(f.datos.valor)]],[a,boton('Marcar como cobrado',()=>intentar(()=>guardarFicha(f,{datos:{...f.datos,cobrado:HOY().slice(0,7)}}),'Anotado.').then(()=>X.close()),'fuerte')]);
}
async function guardarFicha(f,d){const n=f?await cambiarFila('fichas',f.id,d):(await api('POST','/rest/v1/fichas',d))[0];fichas=f?fichas.map(x=>x.id===n.id?n:x):[n,...fichas];return n}
function pedirFicha(tipo,f=null,extra){
  const c=FICHA[tipo];
  if(['turno','curso','tarea','anticipo','dotacion'].includes(tipo)&&!Object.keys(gente()).length){tostar('Primero cree los perfiles en Equipo.');return}
  formulario(f?'Cambiar: '+f.titulo:c.nueva,c.campos(f,extra),d=>{
    const t=c.titulo?.(d)||d.titulo,x=c.arma?c.arma(d,f):d,fila={titulo:t},datos={...f?.datos};
    for(const [k,v] of Object.entries(x))if(COLUMNAS.includes(k))fila[k]=v;else datos[k]=v;
    if(fila.fecha&&fila.hasta&&fila.hasta<fila.fecha)throw Object.assign(new Error('fechas'),{estado:400});
    return guardarFicha(f,{...fila,datos,...!f&&{tipo}});
  });
}
const escribe=t=>REGLA[t]?libroEscribe(t):jefe()||rol==='recepcion'&&!['tarifa','turno','curso','meta','anticipo','dotacion','accidente','jornada'].includes(t)||rol==='tecnico'&&t==='pieza';
const crea=t=>escribe(t)||t==='accidente';
function filaFicha(f){
  const c=FICHA[f.tipo],[m,d]=c.ver(f),x=fichita(f.titulo,m,d,...escribe(f.tipo)?[...c.mas?.(f)||[],...c.fija?[]:[boton('Cambiar',()=>pedirFicha(f.tipo,f))],...f.estado==='anulada'?[]:[boton('Quitar',()=>confirm(`¿Quitar «${f.titulo}» de la lista? No se borra: queda guardado como anulado.`)&&intentar(()=>guardarFicha(f,{estado:'anulada'}),'Quitado de la lista.'),'peligro')]]:f.persona_id===miId?c.propia?.(f)||[]:[]);
  if(c.dibuja)x.querySelector('.cabeza').after(...c.dibuja(f));return x;
}
function pintarFichas(){
  document.querySelectorAll('[data-fichas]').forEach(caja=>{
    const t=caja.dataset.fichas,c=FICHA[t],q=c.busca?plano($('#buscarcompatible').value.trim()):'',l=porDias(caja.closest('section').id,deTipo(t),fechasFicha,t).filter(f=>!c.oculta?.(f)&&(!q||plano(f.titulo+' '+f.datos.producto).includes(q)));
    l.sort(t==='caja'||t==='meta'?(a,b)=>a.creado_en<b.creado_en?1:-1:porFecha);caja.replaceChildren(...l.length?l.slice(0,60).map(filaFicha):[nadaPorDias(caja.closest('section').id,'No hay nada en esta lista.')]);
  });
  document.querySelectorAll('[data-crea]').forEach(b=>{b.hidden=!crea(b.dataset.crea)});
  $('#lproveedores').replaceChildren(...deTipo('proveedor').map(p=>el('option',{value:p.titulo})));
}
document.querySelectorAll('[data-crea]').forEach(b=>b.addEventListener('click',()=>pedirFicha(b.dataset.crea)));
$('#buscarcompatible').addEventListener('input',pintarFichas);
$('#programar').addEventListener('click',()=>pedirFicha('preventivo',null,orden1()));
const barraDe=k=>svg('svg',{class:'barra',viewBox:'0 0 100 8',width:'100%',preserveAspectRatio:'none','aria-hidden':'true'},svg('rect',{width:Math.min(100,Math.max(k?1:0,k*100)),height:8}));
function avanceMeta(f){
  const en=d=>d?.slice(0,7)===f.fecha.slice(0,7),v={dinero:total(ingresos().filter(p=>en(enBogota(p.creado_en)))),equipos:ordenes.filter(o=>o.estado==='entregado'&&en(enBogota(o.entregada_en))).length,visitas:visitas.filter(x=>x.estado==='terminada'&&en(x.fecha)).length};
  return [['dinero','Dinero recibido',pesos],['equipos','Equipos entregados',String],['visitas','Visitas terminadas',String]].filter(([k])=>f.datos[k]).map(([k,t,ver])=>el('div',{},el('small',{textContent:`${t}: ${ver(v[k])} de ${ver(f.datos[k])}. ${v[k]>=f.datos[k]?'Meta cumplida':'Falta '+ver(f.datos[k]-v[k])}`}),barraDe(v[k]/f.datos[k])));
}
async function pdfCompra(f){
  const {P,H,fin}=await documento('Orden de compra',fechaDia(enBogota(f.creado_en)),[['Proveedor',f.titulo],['Teléfono',deTipo('proveedor').find(p=>plano(p.titulo)===plano(f.titulo))?.datos.telefono],['Fecha esperada',fechaDia(f.fecha)]]),l=f.datos.items.map(i=>[producto(i.p),i.c,i.v]).filter(x=>x[0]);
  H.titulo('Productos');H.tabla([{t:'Producto',w:265},{t:'Cantidad',w:80,a:'d'},{t:'Costo unitario',w:85,a:'d'},{t:'Total',w:85,a:'d',n:true}],[...l.map(([p,c,v])=>[rotulo(p),cuanto(c,p),pesos(v),pesos(Math.round(c*v))]),{total:['Total','','',pesos(total(l,([,c,v])=>Math.round(c*v)))]}]);
  if(f.datos.nota){H.titulo('Nota');H.parrafo(f.datos.nota)}
  if(f.datos.aprobada||jefe())firmas(P,H,['Autoriza por TODOHIDRAULICOS'],[miFirma()]);
  return fin(`TODOHIDRAULICOS-compra-${enBogota(f.creado_en)}`);
}

// ---------- Caja diaria ----------
function cajaDe(f,sede=''){
  const e=ingresos().filter(p=>enBogota(p.creado_en)===f&&(!sede||enSede(p)===sede)),s=gastos.filter(g=>!g.anulado_en&&g.fecha===f&&(!sede||enSede(g)===sede)),ef=l=>total(l.filter(x=>x.medio==='efectivo'));
  // Lo que se pasa al banco o a la caja menor también sale de esta caja. Lo que se paga desde otra cuenta no
  const t=deTipo('trasladodinero').filter(x=>x.fecha===f&&(!sede||enSede(x.datos)===sede)),pasa=k=>total(t.filter(x=>x.datos[k]==='caja'),x=>x.datos.valor);
  return {e,s,t,entro:ef(e)+pasa('a'),salio:ef(s.filter(g=>!g.cuenta_id))+pasa('de'),otros:total(e)-ef(e)};
}
function pintarCaja(){
  if(rol==='tecnico')return;
  if(!$('#fechacaja').value)$('#fechacaja').value=HOY();
  const f=$('#fechacaja').value,c=cajaDe(f,$('#sedecaja').value);
  cifras('#cifrascaja',[[corto(c.entro),'Entró en efectivo'],[corto(c.salio),'Salió en efectivo'],[corto(c.otros),'Entró por otros medios'],[(c.entro<c.salio?'−':'')+corto(Math.abs(c.entro-c.salio)),'Queda en efectivo']]);
  const l=[...c.e.map(p=>fichita((p.valor<0?'Devolución · ':'Entró · ')+MEDIOS[p.medio],conSigno(p.valor),p.orden_id?ot(ordenes.find(o=>o.id===p.orden_id)||{numero:0}):p.nota)),...c.s.map(g=>fichita('Salió · '+nombreGasto(g),pesos(g.valor),[g.cuenta_id?'De la cuenta '+nombreCuenta(g.cuenta_id):MEDIOS[g.medio],g.nota])),...c.t.map(f=>fichita('Se pasó dinero',pesos(f.datos.valor),`De ${nombreCuenta(f.datos.de)} a ${nombreCuenta(f.datos.a)}`))];
  $('#lcaja').replaceChildren(...l.length?l:[vacio('No hubo movimientos ese día.')]);
  $('#notacaja').textContent=jefe()?'':'En los gastos solo se cuentan los que usted registró.';
}
$('#fechacaja').addEventListener('input',pintarCaja);

// ---------- Pendientes: lo que está por vencer y a quién llamar ----------
function porVencer(){
  const l=[],h=HOY(),pon=(f,t,d,...b)=>l.push({f,t,d,b}),mana=suma(h,1);
  for(const v of visitas.filter(v=>v.estado==='confirmada'&&proximoDia(h).includes(v.fecha)))pon(v.fecha,`Visita ${v.fecha===mana?'mañana':'el lunes'}: ${v.nombre}`,`${HORAS[v.hora]} · ${v.equipo}`,wa(v.telefono,`Hola, ${v.nombre}. Le recordamos su visita técnica de TODOHIDRAULICOS ${v.fecha===mana?'mañana':'el lunes'} a las ${HORAS[v.hora]}. Si necesita cambiarla: ${location.origin}/#cambiar`));
  for(const f of deTipo('preventivo'))if(f.fecha<=suma(h,15))pon(f.fecha,'Mantenimiento: '+f.titulo,f.datos.cliente,...FICHA.preventivo.mas(f));
  if(oficina())for(const f of deTipo('contrato'))if(f.datos.valor&&f.fecha<=h&&f.hasta>=h&&f.datos.cobrado!==h.slice(0,7)&&+h.slice(8)>=5)pon(h,'Cobrar contrato: '+f.titulo,`${pesos(f.datos.valor)} de ${mesContrato(h.slice(0,7))}`,boton('Cobrar',()=>cobrarContrato(f)));
  for(const f of deTipo('contrato'))if(f.hasta<=suma(h,30))pon(f.hasta,'Contrato: '+f.titulo,'Vence el '+fechaDia(f.hasta),...FICHA.contrato.mas(f));
  for(const f of deTipo('curso'))if(f.hasta<=suma(h,30))pon(f.hasta,`${f.titulo}: ${nombreDe(f.persona_id)}`,'Certificado, vence el '+fechaDia(f.hasta));
  for(const f of deTipo('herramienta'))if(f.datos.tiene&&f.hasta&&f.hasta<h)pon(f.hasta,'Herramienta sin devolver: '+f.titulo,'La tiene '+f.datos.tiene);
  for(const a of actas)if(a.tipo==='externo'&&!a.anulado_en&&!a.datos.volvio&&a.datos.regresa&&a.datos.regresa<=h){const o=ordenes.find(x=>x.id===a.orden_id);if(o)pon(a.datos.regresa,`${ot(o)} en otro taller: ${a.datos.taller}`,a.datos.trabajo,boton('Abrir',()=>fichaOrden(o.id)))}
  for(const c of cotizas)if(c.estado==='enviada'){const o=ordenes.find(x=>x.id===c.orden_id),f=suma(enBogota(c.creada_en),c.dias);if(o&&enTaller(o)&&f>=h&&f<=suma(h,3))pon(f,`${cz(c)} sin respuesta: ${o.nombre}`,`${pesos(c.total)} · vence el ${fechaDia(f)}`,boton('Enviar enlace',()=>enviarCotiza(c,o)))}
  otrosPorVencer(pon,h);librosPorVencer(pon,h);masPorVencer(pon,h);
  return l.sort((a,b)=>a.f<b.f?-1:1);
}
function pintarPendientes(){
  if(rol==='tecnico')return;
  const l=porDias('porvencer',porVencer(),x=>x.f,'vence'),lim=suma(HOY(),-180),n=losClientesTodos().filter(c=>enBogota(c.ultimo)<lim&&!c.ordenes.some(enTaller));
  $('#lvencer').replaceChildren(...l.length?[...l.slice(0,200).map(x=>fichita(x.t,cuando(x.f),x.d,...x.b)),...l.length>200?[vacio(`Hay ${l.length-200} más. Resuelva estos primero.`)]:[]]:[nadaPorDias('porvencer','No hay nada por vencer.')]);
  $('#lvolver').replaceChildren(...n.length?n.slice(0,30).map(c=>fichita(c.nombre,'',[c.telefono,'Última vez: '+fechaDia(enBogota(c.ultimo))],wa(c.telefono,`Hola, ${c.nombre}. Le escribimos de TODOHIDRAULICOS. Hace un tiempo no revisamos sus equipos. ¿Quiere que le agendemos un mantenimiento? ${location.origin}/#visita`))):[vacio('Todos los clientes han vuelto en los últimos 6 meses.')]);
}
function losClientesTodos(){const b=$('#buscarcliente'),v=b.value;b.value='';const l=losClientes();b.value=v;return l}

// ---------- Opiniones y cambios ----------
function pintarOpiniones(){
  if(rol==='tecnico')return;
  const n=calificaciones.length,p=n?calificaciones.reduce((a,c)=>a+c.estrellas,0)/n:0;
  const l=porDias('opiniones',calificaciones,c=>c.creado_en);
  const barras=[5,4,3,2,1].map(k=>{const v=calificaciones.filter(c=>c.estrellas===k).length,b=el('i',{},el('i'));b.firstChild.style.setProperty('--lleva',n?v/n:0);return el('li',{ariaLabel:`${k} estrellas: ${v}`},el('span',{textContent:k+' ★'}),b,el('span',{textContent:n?Math.round(v/n*100)+' %':''}))});
  $('#promedio').hidden=!n;$('#promedio').replaceChildren(...n?[el('p',{},el('b',{textContent:p.toLocaleString('es-CO',{minimumFractionDigits:1,maximumFractionDigits:1})}),el('span',{textContent:`de 5, con ${n} ${n===1?'calificación':'calificaciones'}`})),el('ul',{},...barras)]:[]);
  $('#lopiniones').replaceChildren(...l.length?l.map(c=>{const o=ordenes.find(x=>x.id===c.orden_id);return fichita(o?.nombre||'Cliente',c.estrellas+' de 5',[c.comentario,o&&`${ot(o)} · ${o.equipo}`,c.autoriza?c.visible?'Sale en la página':'El cliente permite publicarla':'El cliente no autorizó publicarla'],...jefe()&&c.autoriza&&c.comentario?[boton(c.visible?'Quitar de la página':'Publicar en la página',()=>intentar(async()=>{const x=await cambiarFila('calificaciones',c.id,{visible:!c.visible});calificaciones=calificaciones.map(y=>y.id===x.id?x:y)},c.visible?'Ya no sale en la página.':'Publicada en la página.'))]:[])}):[nadaPorDias('opiniones','Todavía no hay opiniones. El cliente califica en la página, en «Mi orden», cuando ya recibió su equipo.')]);
}
const TABLA={ordenes:'Orden',visitas:'Visita',cotizaciones:'Cotización',pagos:'Pago',pedidos:'Pedido',productos:'Producto',productos_precios:'Precio',gastos:'Gasto',cuentas_pago:'Cuenta de pago',fichas:'Ficha',pqr:'Queja o solicitud',administradores:'Empleado'};
const PALABRA={tecnico_id:'técnico',responsable_id:'responsable',persona_id:'empleado',anulado_en:'anulado',entregada_en:'entregada',entregado_en:'entregado',prometida:'entrega prometida',vence:'plazo de pago',ubicacion:'ubicación',diagnostico:'diagnóstico',solucion:'solución',horometro:'horómetro',respondida_en:'respondida',respondida_por:'respondió',minimo:'mínimo',activo:'activo',rol:'perfil'};
const valorDe=(k,v)=>v==null||v===''?'nada':typeof v==='boolean'?v?'sí':'no':/_id$/.test(k)?nombreDe(v)||'otro':/_en$/.test(k)?momento(v):['valor','total','costo','precio'].includes(k)?pesos(v):typeof v==='object'?'datos nuevos':(TALLER[v]||NOMBRES[v]||String(v)).slice(0,80);
function pintarCambios(){
  if(!jefe())return;
  const q=plano($('#buscarcambio').value.trim()),l=porDias('cambios',cambios,c=>c.en).map(c=>({c,q:nombreDe(c.quien)||(c.quien?'Usuario retirado':'El cliente o el sistema'),t:`${TABLA[c.tabla]||c.tabla} ${c.cual||''}`})).filter(x=>!q||plano(x.t+' '+x.q).includes(q));
  $('#lcambios').replaceChildren(...l.length?l.slice(0,80).map(({c,q,t})=>fichita(t,q,[momento(c.en),...Object.entries(c.despues).map(([k,v])=>`${mayus(PALABRA[k]||k.replace(/_/g,' '))}: de ${valorDe(k,c.antes?.[k])} a ${valorDe(k,v)}`)])):[nadaPorDias('cambios','No hay cambios para mostrar.')]);
}
$('#buscarcambio').addEventListener('input',pintarCambios);

// ---------- Pantalla grande para el taller: sin teléfonos ni valores ----------
function pintarPantalla(){
  const l=ordenes.filter(enTaller).sort((a,b)=>['emergencia','urgente','normal'].indexOf(a.prioridad)-['emergencia','urgente','normal'].indexOf(b.prioridad)||a.numero-b.numero);
  $('#horapantalla').textContent=`${largo(HOY())} · ${l.length} ${l.length===1?'equipo':'equipos'} en el taller`;
  $('#lpantalla').replaceChildren(...l.length?l.slice(0,24).map(o=>el('div',{className:'grande '+(atrasada(o)?'tarde':'')},el('b',{textContent:ot(o)}),el('span',{className:'etiqueta '+o.estado,textContent:TALLER[o.estado]}),el('strong',{textContent:[o.equipo,o.marca].filter(Boolean).join(' ')}),el('small',{textContent:[nombreDe(o.tecnico_id)||'Sin técnico',o.prometida&&'Entrega '+fechaDia(o.prometida),o.ubicacion].filter(Boolean).join(' · ')}),...senales(o))):[vacio('No hay equipos en el taller.')]);
}
$('#completa').addEventListener('click',()=>{const s=$('#pantalla');if(document.fullscreenElement)document.exitFullscreen();else if(s.requestFullscreen)s.requestFullscreen().catch(()=>{});else tostar('Este equipo no permite pantalla completa.')});

// ---------- Panel: arrastrar una tarjeta a otra etapa (en el celular se cambia desde la orden) ----------
$('#kanban').addEventListener('dragstart',e=>{const t=e.target.closest?.('[data-orden]');if(t)e.dataTransfer.setData('text/plain',t.dataset.orden)});
$('#kanban').addEventListener('dragover',e=>{if(e.target.closest('[data-paso]'))e.preventDefault()});
$('#kanban').addEventListener('drop',e=>{
  const c=e.target.closest('[data-paso]'),o=ordenes.find(x=>x.id===e.dataTransfer.getData('text/plain'));if(!c)return;e.preventDefault();
  if(o&&o.estado!==c.dataset.paso)intentar(async()=>{const n=await cambiarFila('ordenes',o.id,{estado:c.dataset.paso});ordenes=ordenes.map(x=>x.id===n.id?n:x)},`${ot(o)} pasó a: ${TALLER[c.dataset.paso]}.`);
});

// ---------- Doble verificación: contraseña más un código del celular ----------
const DC=$('#codigo');let factor=null,anteriores=null;
async function comprobar(id,codigo){const c=await api('POST',`/auth/v1/factors/${id}/challenge`,{});return api('POST',`/auth/v1/factors/${id}/verify`,{challenge_id:c.id,code:codigo})}
const malCodigo=x=>x.estado===422||x.estado===400?/ip/.test(x.codigo)?'Cambió de red mientras entraba. Intente de nuevo.':'Ese código no es correcto o ya venció. Escriba el que sale ahora.':x.estado===429?'Demasiados intentos. Espere unos minutos.':mensaje(x);
// Si la cuenta la tiene activa, la base no deja ver nada hasta que se escriba el código
async function faltaCodigo(){
  const u=await api('GET','/auth/v1/user').catch(()=>null);factor=u?.factors?.find(f=>f.status==='verified');if(!factor)return false;
  $('#entrada').hidden=false;$('#panel').hidden=true;$('#entrar').hidden=O.hidden=true;DC.hidden=false;DC.reset();DC.querySelector('.error').textContent='';DC.numero.focus();return true;
}
DC.addEventListener('submit',async e=>{
  e.preventDefault();const b=DC.querySelector('.fuerte'),err=DC.querySelector('.error');b.disabled=true;err.textContent='';
  try{guardar(await comprobar(factor.id,DC.numero.value.trim()));DC.hidden=true;$('#entrar').hidden=false;await abrir()}catch(x){if(sesion){DC.hidden=false;$('#entrar').hidden=true;err.textContent=malCodigo(x)}}
  b.disabled=false;
});
$('#volver2').addEventListener('click',()=>{DC.hidden=true;cerrarSesion()});
$('#doble').addEventListener('click',async()=>{
  try{
    const u=await api('GET','/auth/v1/user'),activo=u.factors?.find(f=>f.status==='verified');
    if(activo){detalle('Doble verificación',[['Estado','Activa: al entrar se pide un código del celular.']],[boton('Desactivar',()=>confirm('¿Desactivar la doble verificación? La cuenta queda protegida solo con la contraseña.')&&intentar(async()=>{await api('DELETE','/auth/v1/factors/'+activo.id);X.close()},'Doble verificación desactivada.').then(()=>api('GET','/auth/v1/user')).then(protegerCuenta,()=>{}),'peligro')]);return}
    for(const f of u.factors||[])await api('DELETE','/auth/v1/factors/'+f.id);
    const f=await api('POST','/auth/v1/factors',{factor_type:'totp',friendly_name:'Celular',issuer:'TODOHIDRAULICOS'});
    formulario('Activar doble verificación',[['codigo','Código de 6 números que muestra la aplicación','texto',{req:true,max:6}]],async d=>{
      try{guardar(await comprobar(f.id,d.codigo))}catch(x){throw Object.assign(new Error('codigo_malo'),{estado:x.estado,codigo:x.codigo})}
      tostar('Doble verificación activa.');
    },{boton:'Activar',nota:'1. Instale Google Authenticator en su celular. 2. Lea este código con la aplicación, o escriba la clave a mano. 3. Escriba aquí el número que aparece. Guarde la clave en un lugar seguro: si pierde el celular, la necesita para entrar.'});
    const q=new DOMParser().parseFromString(f.totp.qr_code,'image/svg+xml').documentElement,s=svg('svg',{class:'qr',viewBox:q.getAttribute('viewBox')||`0 0 ${parseInt(q.getAttribute('width'))} ${parseInt(q.getAttribute('height'))}`,role:'img','aria-label':'Código QR para la aplicación'});
    for(const n of q.querySelectorAll('path,rect')){const c=svg(n.localName);for(const k of ['d','x','y','width','height','transform'])if(n.hasAttribute(k))c.setAttribute(k,n.getAttribute(k));c.setAttribute('fill',/#?(fff|white)/i.test((n.getAttribute('fill')||'')+(n.getAttribute('style')||''))?'#fff':'#000');s.append(c)}
    $('#campos').prepend(s,el('p',{className:'claveqr',textContent:f.totp.secret.replace(/(.{4})(?=.)/g,'$1 ')}));
  }catch(x){tostar(mensaje(x))}
});

// ---------- Avisos al celular, aunque el panel esté cerrado ----------
const deB64=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
let conPush=false;
function pintarAvisos(){$('#avisos').setAttribute('aria-checked',conPush)}
async function verPush(){try{const r=await navigator.serviceWorker?.getRegistration('/todohidraulicos/panel/'),s=await r?.pushManager?.getSubscription();conPush=!!s;pintarAvisos();return s}catch{return null}}
$('#avisos').addEventListener('click',async e=>{
  const b=e.currentTarget;sonido??=new AudioContext();b.disabled=true;
  try{
    const ya=await verPush();
    if(ya){await api('DELETE','/rest/v1/suscripciones?destino=eq.'+encodeURIComponent(ya.endpoint));await ya.unsubscribe();conPush=false;pintarAvisos();tostar('Este celular ya no recibe avisos.')}
    else if(!('serviceWorker' in navigator)||!('PushManager' in window))tostar('Aquí solo suena mientras el panel esté abierto. En iPhone, primero agregue el panel a la pantalla de inicio.');
    else if(await Notification.requestPermission()!=='granted')tostar('No dio permiso. Actívelo en los ajustes del navegador.');
    else{
      const {publica}=await api('GET','/functions/v1/avisos');await navigator.serviceWorker.register('/todohidraulicos/panel/avisos-sw.js');
      const r=await navigator.serviceWorker.getRegistration('/todohidraulicos/panel/');
      if(!r.active)await new Promise(s=>{const w=r.installing||r.waiting;w.addEventListener('statechange',()=>w.state==='activated'&&s())});
      const s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:deB64(publica)});
      try{await api('POST','/rest/v1/suscripciones',{destino:s.endpoint})}catch(x){if(x.codigo!=='23505'){await s.unsubscribe();throw x}}
      conPush=true;pintarAvisos();tostar('Listo: le llegará un aviso cuando entre una visita.');
    }
  }catch(x){tostar(x.estado?mensaje(x):'No se pudieron activar los avisos en este equipo.')}
  b.disabled=false;
});
verPush();

// ---------- Copia de respaldo ----------
async function todosLosDatos(){
  const t={visitas,bloqueos,ordenes,pagos,cotizaciones:cotizas,productos,precios,movimientos,pedidos,descuentos,gastos,recorridos,cuentas_pago:cuentasPago,actas:await traer('/rest/v1/actas?select=*&order=creado_en,id'),fichas,calificaciones,pqr,cambios:await traer('/rest/v1/cambios?select=*&order=id'),equipo};
  return JSON.stringify({empresa:'TODOHIDRAULICOS',fecha:new Date().toISOString(),datos:t});
}
const copiaHoy=()=>crearArchivo(async()=>new File([await todosLosDatos()],`TODOHIDRAULICOS-respaldo-${HOY()}.json`,{type:'application/json'}),$('#fallo'));
$('#respaldo').addEventListener('click',copiaHoy);

MODULOS.push([pintarFichas,[]],[pintarCaja,[]],[pintarPendientes,[]],[pintarOpiniones,[]],[pintarCambios,[]],[pintarPantalla,[]]);
;
// ===== panel/extras.js
// Lectura de placas, copias automáticas, factura electrónica, fotos de antes y después e informe del mes
let antesDespues=null;

// ---------- Leer la placa con la cámara ----------
// El lector corre en el celular: la foto no se manda a ningún lado. Se carga solo la primera vez que se usa
const OCR='/todohidraulicos/panel/ocr';
let lectorPlaca=null;
async function prepararLector(){
  if(!window.Tesseract)await new Promise((si,no)=>{const s=el('script',{src:OCR+'/tesseract.min.js',onload:si,onerror:()=>{s.remove();no(new Error('red'))}});document.head.append(s)});
  const w=await Tesseract.createWorker('eng',1,{workerPath:OCR+'/worker.min.js',corePath:OCR+'/tesseract-core-simd-lstm.wasm.js',langPath:OCR,workerBlobURL:false});
  await w.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-./: '});
  return w;
}
async function leerPlaca(archivo){
  const b=await createImageBitmap(archivo),k=Math.min(2,1800/Math.max(b.width,b.height)),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)}),x=c.getContext('2d');
  x.drawImage(b,0,0,c.width,c.height);b.close();
  // En gris y con más contraste, que es como mejor se leen las placas grabadas
  const d=x.getImageData(0,0,c.width,c.height),p=d.data;let min=255,max=0;
  for(let i=0;i<p.length;i+=4){const g=p[i]*.3+p[i+1]*.59+p[i+2]*.11;p[i]=p[i+1]=p[i+2]=g;if(g<min)min=g;if(g>max)max=g}
  for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=(p[i]-min)/Math.max(1,max-min)*255;
  x.putImageData(d,0,0);
  const w=await (lectorPlaca??=prepararLector().catch(e=>{lectorPlaca=null;throw e})),{data}=await w.recognize(c);
  return {crudo:data.text,partes:partesPlaca(data.text),l:[...new Set((data.text.toUpperCase().match(/[A-Z0-9][A-Z0-9\-/.]{2,}/g)||[]).map(t=>t.replace(/[-/.]+$/,'')).filter(t=>/\d/.test(t)&&t.length>2))].slice(0,12)};
}
$('#leerplaca').addEventListener('click',()=>$('#fotoplaca').click());
$('#fotoplaca').addEventListener('change',async e=>{
  const a=e.target.files[0],b=$('#leerplaca');e.target.value='';if(!a||b.disabled)return;
  b.disabled=true;b.textContent='Leyendo… puede tardar un poco';
  try{
    const {l,partes}=await leerPlaca(a),hay=Object.entries(partes).filter(x=>x[1]),pon=(n,t)=>{$('#recibir').elements[n].value=t;tostar(n==='serie'?'Serie copiada.':'Modelo copiado.')};
    detalle('Lo que se leyó en la placa',hay.map(([k,v])=>[{marca:'Marca',modelo:'Modelo',serie:'Serie'}[k],v]),hay.length?[boton('Poner estos datos',()=>{for(const [k,v] of hay)FA[k].value=v;X.close();tostar('Datos puestos. Compárelos con la placa.')},'fuerte')]:[],el('div',{className:'lista'},...l.length?l.map(t=>fichita(t,'',null,boton('Es la serie',()=>pon('serie',t)),boton('Es el modelo',()=>pon('modelo',t)))):[vacio('No se pudo leer. Tome la foto de cerca, de frente y con buena luz.')],el('p',{className:'nota',textContent:'Compare siempre con la placa: puede confundir letras y números parecidos, como O y 0.'})));
  }catch{tostar('No se pudo leer la placa. Revise internet la primera vez, o escriba el número.')}
  b.disabled=false;b.textContent='Leer placa con la cámara';
});

// ---------- Copias automáticas ----------
$('#copias').addEventListener('click',async()=>{
  try{
    const l=await api('POST','/rest/v1/rpc/respaldos',{});
    detalle('Copias automáticas',[],[],el('div',{className:'lista'},...l.length?l.map(r=>fichita(momento(r.en),r.bytes<1048576?Math.ceil(r.bytes/1024)+' KB':numero(r.bytes/1048576)+' MB',null,boton('Descargar',()=>{X.close();crearArchivo(async()=>new File([JSON.stringify({empresa:'TODOHIDRAULICOS',fecha:r.en,datos:await api('POST','/rest/v1/rpc/respaldo',{p_id:r.id})})],`TODOHIDRAULICOS-respaldo-${enBogota(r.en)}.json`,{type:'application/json'}),$('#fallo'))}))):[vacio('Todavía no hay copias.')]));
  }catch(x){tostar(mensaje(x))}
});

// ---------- Factura electrónica: se hace gratis en la DIAN y aquí queda el número ----------
$('#datosfactura').addEventListener('click',async()=>{
  const o=orden1(),c=cotizas.find(x=>x.orden_id===o.id&&x.estado==='aceptada'),t=[`Orden: ${ot(o)}`,`Cliente: ${o.nombre}`,`Teléfono: ${o.telefono}`,o.correo&&`Correo: ${o.correo}`,`Equipo: ${[o.equipo,o.marca,o.modelo,o.serie].filter(Boolean).join(' ')}`,...c?[...c.items.map(i=>`- ${i.d}: ${numero(i.c)} x ${pesos(i.v)}`),c.iva&&`IVA: ${c.iva} %`]:[o.solucion&&`Trabajo: ${o.solucion}`],$('#ovalor').value&&`Total: ${pesos(+$('#ovalor').value)}`].filter(Boolean).join('\n');
  try{await navigator.clipboard.writeText(t);dice('Datos copiados. Péguelos en la página de la DIAN.')}catch{dice('No se pudo copiar.')}
});

// ---------- Antes y después ----------
async function pintarAntes(){
  if(!jefe()||vista!=='opiniones')return;
  if(!antesDespues){antesDespues=[];try{antesDespues=await api('GET','/rest/v1/antes_despues?select=*&order=creado_en.desc,id')}catch{antesDespues=null;return}}
  const foto=(r,t)=>{const f=el('figure',{},el('figcaption',{textContent:t}));fetch(BD+'/storage/v1/object/public/trabajos/'+r).then(x=>x.ok?x.blob():Promise.reject()).then(b=>dibujar(b,500)).then(c=>{c.setAttribute('role','img');c.setAttribute('aria-label','Foto: '+t);f.prepend(c)},()=>{});return f};
  $('#lantes').replaceChildren(...antesDespues.length?antesDespues.map(a=>{const f=fichita(a.titulo,a.visible?'Sale en la página':'Oculto',null,boton(a.visible?'Quitar de la página':'Mostrar en la página',()=>intentar(async()=>{const n=await cambiarFila('antes_despues',a.id,{visible:!a.visible});antesDespues=antesDespues.map(x=>x.id===n.id?n:x)},'Listo.')));f.insertBefore(el('div',{className:'comparar'},foto(a.antes,'Antes'),foto(a.despues,'Después')),f.lastChild);return f}):[vacio('Todavía no hay fotos de antes y después.')]);
}
document.querySelector('#menu [data-vista=opiniones]').addEventListener('click',pintarAntes);
const FAD=$('#fantes');
FAD.addEventListener('submit',async e=>{
  e.preventDefault();const b=FAD.querySelector('.fuerte');if(b.disabled)return;b.disabled=true;
  const ok=await intentar(async()=>{
    const r=[];for(const k of ['antes','despues']){const n=crypto.randomUUID()+'.jpg';await api('POST','/storage/v1/object/trabajos/'+n,await reducir(FAD[k].files[0]));r.push(n)}
    const [n]=await api('POST','/rest/v1/antes_despues',{titulo:FAD.titulo.value.trim(),antes:r[0],despues:r[1]});antesDespues=[n,...antesDespues||[]];
  },'Publicado en la página.',FAD.querySelector('.error'));
  if(ok)FAD.reset();b.disabled=false;
});

// ---------- Informe del mes que acaba de cerrar: sale en Inicio los primeros 7 días ----------
function pintarCierre(){
  const h=HOY(),c=$('#cierre');c.hidden=!jefe()||+h.slice(8)>7;if(c.hidden)return;
  const f=suma(h.slice(0,8)+'01',-1);
  c.replaceChildren(el('b',{textContent:'Ya está el informe del mes pasado'}),boton('Descargar PDF',()=>{$('#periodo').value='mes';$('#fechainicio').value=f;pintarInicio();const d=informeInicio();crearArchivo(()=>hacerPdf(d),$('#avisoinicio'))}));
}
MODULOS.push([pintarAntes,[]],[pintarCierre,[]]);
;
// ===== panel/datos.js
// Exportar datos en PDF, Excel o CSV, y copias protegidas con contraseña
const fila=(titulo,ayuda,hacer)=>el('button',{type:'button',onclick:hacer},el('span',{},el('b',{textContent:titulo}),el('small',{textContent:ayuda})));

// ---------- CSV: se abre en Excel, Google Sheets y otros programas ----------
const CSV={
  Equipos:()=>[['Orden','Llegó','Estado','Prioridad','Cliente','Teléfono','Equipo','Marca','Modelo','Serie','Falla','Diagnóstico','Solución','Técnico','Entrega prometida','Entregado','Valor'],...ordenes.map(o=>[ot(o),enBogota(o.creada_en),TALLER[o.estado],PRIORIDAD[o.prioridad],o.nombre,o.telefono,o.equipo,o.marca,o.modelo,o.serie,o.falla,o.diagnostico,o.solucion,nombreDe(o.tecnico_id),o.prometida,o.entregada_en&&enBogota(o.entregada_en),o.valor])],
  Visitas:()=>[['Código','Fecha','Hora','Estado','Cliente','Teléfono','Correo','Lugar','Equipo','Falla'],...visitas.map(v=>[v.codigo,v.fecha,HORAS[v.hora],NOMBRES[v.estado],v.nombre,v.telefono,v.correo,v.lugar,v.equipo,v.falla])],
  Clientes:()=>[['Cliente','Teléfono','Equipos','Visitas','Pedidos','Debe'],...losClientesTodos().map(c=>[c.nombre,c.telefono,c.ordenes.length,c.visitas.length,c.pedidos.length,c.debe])],
  Pagos:()=>[['Fecha','Orden','Cliente','Medio','Valor','Anulado'],...pagos.map(p=>{const o=ordenes.find(x=>x.id===p.orden_id);return [enBogota(p.creado_en),o&&ot(o),o?.nombre,MEDIOS[p.medio],p.valor,p.anulado_en?'Sí':'No']})],
  Pedidos:()=>[['Pedido','Fecha','Cliente','Teléfono','Dirección','Estado','Total'],...pedidos.map(p=>[pd(p),p.fecha,p.cliente,p.telefono,p.direccion,PEDIDO[p.estado],p.total])],
  Inventario:()=>[['Producto','Marca','Código','Clase','Cantidad','Mínimo','Costo','Precio'],...productos.filter(p=>p.activo).map(p=>[p.nombre,p.marca,p.codigo,CLASES[p.tipo],p.existencia,p.minimo,preciosDe(p.id).costo,preciosDe(p.id).precio])],
  Gastos:()=>[['Fecha','Tipo','Quién','Medio','Nota','Valor','Anulado'],...gastos.map(g=>[g.fecha,nombreGasto(g),nombreDe(g.creado_por),MEDIOS[g.medio],g.nota,g.valor,g.anulado_en?'Sí':'No'])]
};
// Un texto que empieza como fórmula se deja como texto, para que Excel no lo ejecute
const celdaCsv=v=>typeof v==='number'?String(v).replace('.',','):`"${String(v??'').replace(/^(?=[=+\-@\t\r])/,"'").replace(/"/g,'""')}"`;
const hacerCsv=n=>new File(['\ufeff'+CSV[n]().map(f=>f.map(celdaCsv).join(';')).join('\r\n')],`TODOHIDRAULICOS-${n.toLowerCase()}-${HOY()}.csv`,{type:'text/csv'});
$('#exportar').addEventListener('click',()=>{
  const v=vista;vista='tablero';pintarTablero();vista=v;
  const d=tab.informe,crea=f=>()=>{X.close();crearArchivo(f,$('#fallo'))};
  detalle('Exportar datos',[],[],
    el('div',{className:'filas'},fila('Informe PDF','Con gráficas: '+d.periodo,crea(()=>hacerPdf(d))),fila('Excel con dashboard','Con gráficas y todas las tablas: '+d.periodo,crea(()=>hacerExcel(d))),fila('Escoger qué incluye','Otro mes u otras partes',()=>{X.close();abrirInforme()}),fila('Respaldo completo','Todos los datos en un archivo, sin contraseña',()=>{X.close();copiaHoy()})),
    el('h3',{textContent:'CSV de una lista'}),el('div',{className:'par'},...Object.keys(CSV).map(n=>boton(n,crea(()=>hacerCsv(n))))));
});

// ---------- Respaldo cifrado (AES-256): la contraseña no se guarda en ninguna parte ----------
const VUELTAS=600000,aB64=b=>{let t='';for(let i=0;i<b.length;i+=32768)t+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(t)};
async function llave(clave,sal,uso){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(clave.normalize()),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:sal,iterations:VUELTAS},k,{name:'AES-GCM',length:256},false,[uso]);
}
async function cifrar(texto,clave){
  const sal=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const c=await crypto.subtle.encrypt({name:'AES-GCM',iv},await llave(clave,sal,'encrypt'),new TextEncoder().encode(texto));
  return JSON.stringify({empresa:'TODOHIDRAULICOS',cifrado:1,sal:aB64(sal),iv:aB64(iv),datos:aB64(new Uint8Array(c))});
}
async function descifrar(a,clave){
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:deB64(a.iv)},await llave(clave,deB64(a.sal),'decrypt'),deB64(a.datos)));
}
const taparClaves=n=>$('#campos').querySelectorAll('input').forEach(e=>{e.type='password';e.autocomplete=n;e.maxLength=128});
$('#cifrar').addEventListener('click',()=>{
  formulario('Crear respaldo cifrado',[['clave','Contraseña del respaldo','texto',{req:true}],['otra','Escríbala otra vez','texto',{req:true}]],async d=>{
    await crearArchivo(async()=>new File([await cifrar(await todosLosDatos(),d.clave)],`TODOHIDRAULICOS-respaldo-cifrado-${HOY()}.json`,{type:'application/json'}),avisoF);
  },{boton:'Crear respaldo',nota:'Mínimo 12 letras o números. Anótela en un lugar seguro: si la olvida, nadie puede abrir la copia, ni nosotros.'});
  taparClaves('new-password');
  leerF.push(()=>{const [a,b]=[...$('#campos').querySelectorAll('input')].map(e=>e.value.trim());if(a.length<12)throw 'La contraseña debe tener mínimo 12 letras o números.';if(a!==b)throw 'Las dos contraseñas no son iguales.';return ['igual',true]});
});
function verCopia(texto){
  const c=JSON.parse(texto),n=Object.entries(c.datos).filter(([,l])=>Array.isArray(l));
  detalle('Lo que tiene la copia',[['Fecha',momento(c.fecha)],...n.map(([k,l])=>[mayus(k.replaceAll('_',' ')),numero(l.length)])],[boton('Descargar sin contraseña',()=>{X.close();crearArchivo(()=>new File([texto],`TODOHIDRAULICOS-respaldo-${enBogota(c.fecha)}.json`,{type:'application/json'}),$('#fallo'))})],el('p',{className:'nota',textContent:'Aquí solo se revisa: no cambia los datos del panel.'}));
}
$('#descifrar').addEventListener('click',()=>{
  const e=el('input',{type:'file',accept:'.json,application/json'});
  e.addEventListener('change',async()=>{
    let a;try{a=JSON.parse(await e.files[0].text());if(a.empresa!=='TODOHIDRAULICOS'||!a.datos)throw 0;if(!a.cifrado){verCopia(JSON.stringify(a));return}}catch{tostar('Ese archivo no es un respaldo de TODOHIDRAULICOS.');return}
    formulario('Abrir respaldo cifrado',[['clave','Contraseña del respaldo','texto',{req:true}]],async d=>{
      let t;try{t=await descifrar(a,d.clave)}catch{throw Object.assign(new Error('clave_respaldo'),{codigo:'clave_respaldo'})}
      verCopia(t);
    },{boton:'Abrir'});
    taparClaves('off');
  });
  e.click();
});
;
// ===== panel/analisis.js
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
;
// ===== panel/negocio.js
// Más análisis: dinero, ventas, inventario, taller y control. Todo sale de lo que ya está guardado; no cambia la base
const cienDe=(a,b)=>b?Math.round(a/b*100):0;
const conSigno=v=>(v<0?'−':'')+pesos(Math.abs(v));
const cortoSigno=v=>(v<0?'−':'')+corto(Math.abs(v));
const enTramo=(d,[i,z])=>!!d&&d>=i&&d<=z;
const diaDe=x=>enBogota(x.creado_en);
const mediaDe=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:0;
const unDecimal=n=>n.toLocaleString('es-CO',{maximumFractionDigits:1});
const enDias=n=>`${unDecimal(n)} ${n===1?'día':'días'}`;
const mayorA=(a,b)=>b[1]-a[1];
const agrupar=(l,clave,valor=()=>1)=>{const m=new Map();for(const x of l){const k=clave(x);if(k!=null&&k!=='')m.set(k,(m.get(k)||0)+valor(x))}return m};
const gastosDe=t=>gastos.filter(g=>!g.anulado_en&&enTramo(g.fecha,t));
const ingresosDe=t=>ingresos().filter(p=>enTramo(diaDe(p),t));
const recibidasDe=t=>ordenes.filter(o=>o.estado!=='anulado'&&enTramo(enBogota(o.creada_en),t));
const entregadasDe=t=>ordenes.filter(o=>o.estado==='entregado'&&enTramo(o.entregada_en&&enBogota(o.entregada_en),t));
// Lo que costó lo vendido en el mostrador
const costoVendido=l=>l.reduce((a,m)=>a+m.cantidad*(preciosDe(m.producto_id).costo||0),0);
// Un grupo de barras: [nombre, número, cómo se ve, detalle, botones]
function enBarras(l,nada){const max=Math.max(1,...l.map(x=>Math.abs(x[1])));return {lista:l.map(([t,v,ve,d,...b])=>{const f=fichita(t,ve,d||[],...b);f.querySelector('.cabeza').after(barraDe(Math.max(0,v)/max));return f}),nada}}
const paresDe=l=>l.map(x=>[x[0],x[2]]);
// Los últimos meses completos, del más viejo al más nuevo
const mesesAntes=(n,f=HOY())=>Array.from({length:n},(_,k)=>tramo('mes',masMeses(f.slice(0,8)+'01',k-n)));
const gastoFijo=g=>['arriendo','servicios','nomina'].includes(g.categoria);

Object.assign(ANALISIS,{
  utilidad:['Ganancia del mes','Todo lo que entró menos los gastos anotados y el costo de lo que se vendió. Si falta anotar un gasto, la ganancia se ve más alta de lo que es.',t=>{
    const e=ingresosDe(t),v=e.filter(x=>x.producto_id),g=gastosDe(t),cv=costoVendido(v),entra=total(e),sale=total(g)+cv,q=entra-sale,sin=v.filter(m=>preciosDe(m.producto_id).costo==null).length;
    const l=[['Pagos de trabajos',total(e)-total(v),1],['Ventas de mostrador',total(v),1],['Costo de lo vendido',cv,-1],...[...agrupar(g,nombreGasto,x=>x.valor)].sort(mayorA).map(([k,n])=>[k,n,-1])].filter(x=>x[1]);
    return {cifras:[[corto(entra),'Entró'],[corto(sale),'Salió'],[cortoSigno(q),q<0?'Pérdida':'Ganancia'],[cienDe(q,entra)+' %','Le queda']],...enBarras(l.map(([k,n,s])=>[k,n,(s<0?'− ':'')+pesos(n),[s>0?'Entró':'Salió']]),'No hay dinero anotado en este periodo.'),
      botones:sin?[el('small',{textContent:`${sin} ${sin===1?'venta no tiene':'ventas no tienen'} costo guardado: la ganancia real es menor.`})]:[],tabla:[['Concepto','Valor'],[...l.map(([k,n,s])=>[k,(s<0?'− ':'')+pesos(n)]),...l.length?[['Queda',conSigno(q)]]:[]]]};
  }],
  salud:['Salud del negocio','Cinco luces para mirar rápido cómo va el mes. Se comparan con los tres meses anteriores.',()=>{
    const t=tramo('mes',HOY()),e=total(ingresosDe(t)),g=total(gastosDe(t)),avance=+HOY().slice(8)/+t[1].slice(8),antes=mediaDe(mesesAntes(3).map(m=>total(ingresosDe(m))))*avance,d=deudas(),venc=d.filter(x=>x.atraso).reduce((a,x)=>a+x.saldo,0),debe=d.reduce((a,x)=>a+x.saldo,0),act=ordenes.filter(enTaller),tarde=act.filter(atrasada).length,ped=pedido().length,activos=productos.filter(p=>p.activo).length;
    const luz=(n,verde,amarilla)=>n<=verde?0:n<=amarilla?1:2,l=[
      ['Ventas',antes?luz(-e/antes,-.95,-.75):e?0:1,antes?`Va en ${cienDe(e,antes)} % de lo normal a esta altura del mes`:'Todavía no hay meses anteriores para comparar'],
      ['Gastos',e?luz(g/e,.6,.85):g?2:1,e?`Se ha gastado ${cienDe(g,e)} % de lo que entró`:'Todavía no ha entrado dinero este mes'],
      ['Cartera',debe?luz(venc/debe,.2,.5):0,debe?`${cienDe(venc,debe)} % de lo que le deben ya venció`:'Nadie debe nada'],
      ['Entregas a tiempo',act.length?luz(tarde/act.length,.1,.3):0,`${tarde} de ${act.length} equipos están atrasados`],
      ['Inventario',activos?luz(ped/activos,.1,.3):1,activos?`${ped} de ${activos} productos están por pedir`:'Todavía no hay productos cargados']],NOM=['Bien','Cuidado','Atender'];
    return {cifras:[0,1,2].map(k=>[l.filter(x=>x[1]===k).length,NOM[k]]),lista:l.map(([k,n,x])=>{const f=fichita(k,NOM[n],[x]);f.classList.add('neg-luz','neg-'+['verde','amarilla','roja'][n]);return f}),tabla:[['Tema','Estado','Por qué'],l.map(([k,n,x])=>[k,NOM[n],x])],fijo:true};
  }],
  equilibrio:['Cuánto debe vender para no perder','Suma arriendo, servicios y nómina de los últimos tres meses y le resta lo que cuestan los productos y materiales.',()=>{
    const M=mesesAntes(3).filter(m=>gastosDe(m).length||ingresosDe(m).length),fijos=mediaDe(M.map(m=>total(gastosDe(m).filter(gastoFijo)))),e=mediaDe(M.map(m=>total(ingresosDe(m)))),vari=mediaDe(M.map(m=>total(gastosDe(m).filter(g=>!gastoFijo(g)))+costoVendido(ingresosDe(m).filter(x=>x.producto_id)))),margen=e?1-vari/e:0,meta=margen>0?Math.round(fijos/margen):0,va=total(ingresosDe(tramo('mes',HOY())));
    if(!M.length||!fijos)return {cifras:[],lista:[],tabla:[[''],[]],nada:'Anote el arriendo, los servicios y la nómina de al menos un mes completo para hacer la cuenta.',fijo:true};
    if(!meta)return {cifras:[[corto(fijos),'Gastos fijos al mes']],lista:[],tabla:[[''],[]],nada:'Los materiales y productos le están costando más de lo que entra. Así ninguna venta alcanza: revise precios y gastos.',fijo:true};
    const l=[['Gastos fijos al mes',pesos(fijos)],['De cada $ 100.000 que entran, le quedan',pesos(Math.round(margen*1e5))],['Debe recibir al mes',pesos(meta)],['Debe recibir por día de trabajo (26 días)',pesos(Math.round(meta/26))]];
    const f=fichita('Este mes',`${cienDe(va,meta)} %`,[va>=meta?'Ya cubrió los gastos del mes.':`Le faltan ${pesos(meta-va)} para cubrir los gastos.`]);f.querySelector('.cabeza').after(barraDe(va/meta));
    return {cifras:[[corto(meta),'Debe recibir al mes'],[corto(va),'Lleva este mes']],lista:[f,...l.map(([k,v])=>fichita(k,v,[]))],tabla:[['Concepto','Valor'],l],fijo:true};
  }],
  escenarios:['¿Qué pasa si las ventas cambian?','Usa el promedio de los últimos tres meses completos. Los gastos fijos no cambian; los demás suben o bajan con las ventas.',()=>{
    const M=mesesAntes(3).filter(m=>ingresosDe(m).length);if(!M.length)return {cifras:[],lista:[],tabla:[[''],[]],nada:'Hace falta al menos un mes completo con ventas.',fijo:true};
    const e=mediaDe(M.map(m=>total(ingresosDe(m)))),f=mediaDe(M.map(m=>total(gastosDe(m).filter(gastoFijo)))),v=mediaDe(M.map(m=>total(gastosDe(m).filter(g=>!gastoFijo(g)))+costoVendido(ingresosDe(m).filter(x=>x.producto_id))));
    const l=[-30,-20,-10,0,10,20,30].map(k=>{const q=Math.round((e-v)*(1+k/100)-f);return [k?`Si las ventas ${k<0?'bajan':'suben'} ${Math.abs(k)} %`:'Como va hoy',q,Math.round(e*(1+k/100))]});
    return {cifras:[[corto(e),'Entra al mes'],[corto(f),'Gastos fijos'],[corto(v),'Gastos que cambian']],lista:l.map(([t,q,x])=>fichita(t,conSigno(q),[`Entrarían ${pesos(x)}`,q<0?'Tendría pérdida':'Le quedaría esa ganancia'])),tabla:[['Escenario','Entra','Queda'],l.map(([t,q,x])=>[t,pesos(x),conSigno(q)])],fijo:true};
  }],
  impuestos:['Ahorro para impuestos','Una guía para separar dinero cada semana. El porcentaje exacto se lo da su contador.',t=>{
    const e=ingresosDe(t),P=[5,10,15,19],l=P.map(p=>[`Si separa ${p} %`,pesos(Math.round(total(e)*p/100))]);
    return {cifras:[[corto(total(e)),'Recibido']],lista:e.length?l.map(([k,v])=>fichita(k,v,[])):[],tabla:[['Porcentaje','Separar'],e.length?l:[]],nada:'No ha entrado dinero en este periodo.'};
  }],
  flujo:['¿Alcanza el dinero?','Lo que espera recibir y lo que debe pagar en los próximos 30 días. Solo cuenta lo que está anotado.',()=>{
    const h=HOY(),z=suma(h,30),entra=[...deudas().filter(x=>x.vence<=z).map(x=>[x.vence<h?h:x.vence,`Cobrar a ${x.o.nombre}`,x.saldo]),...ordenes.filter(o=>o.estado==='listo'&&o.valor>abonado(o.id)).map(o=>[h,`Entregar ${ot(o)} de ${o.nombre}`,o.valor-abonado(o.id)])],sale=deTipo('porpagar').filter(f=>f.hasta&&f.hasta<=z).map(f=>[f.hasta<h?h:f.hasta,'Pagar a '+f.titulo,-(Number(f.datos.valor)||0)]).filter(x=>x[2]);
    let q=0;const l=[...entra,...sale].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:b[2]-a[2]).map(x=>[...x,q+=x[2]]),peor=Math.min(0,...l.map(x=>x[3]));
    return {cifras:[[corto(entra.reduce((a,x)=>a+x[2],0)),'Por recibir'],[corto(-sale.reduce((a,x)=>a+x[2],0)),'Por pagar'],[cortoSigno(q),'Diferencia'],[peor<0?corto(-peor):'$0','Necesita tener']],lista:l.map(([f,t,v,s])=>fichita(t,conSigno(v),[f===h?'Hoy':fechaDia(f),`Después de esto: ${conSigno(s)}`])),tabla:[['Fecha','Qué es','Valor','Va quedando'],l.map(([f,t,v,s])=>[fechaDia(f),t,conSigno(v),conSigno(s)])],nada:'No hay cobros ni pagos anotados para los próximos 30 días.',fijo:true};
  }],
  porcliente:['Ganancia por cliente','Lo que dejó cada cliente después de restar repuestos, gastos y otros talleres.',t=>{
    const m=new Map();for(const o of entregadasDe(t).filter(o=>o.valor!=null)){const k=quien(o),c=m.get(k)||{n:o.nombre,v:0,c:0,q:0};c.v+=o.valor;c.c+=costosDe(o).todo;c.q++;m.set(k,c)}
    const l=[...m.values()].sort((a,b)=>(b.v-b.c)-(a.v-a.c));
    return {cifras:[[l.length,'Clientes'],[cortoSigno(l.reduce((a,x)=>a+x.v-x.c,0)),'Ganancia total']],...enBarras(l.map(x=>[x.n,x.v-x.c,conSigno(x.v-x.c),[`${x.q} ${x.q===1?'trabajo':'trabajos'} · Pagó ${pesos(x.v)} · Costó ${pesos(x.c)}`]]),'No hay trabajos entregados con valor en este periodo.'),tabla:[['Cliente','Trabajos','Ganancia'],l.map(x=>[x.n,String(x.q),conSigno(x.v-x.c)])]};
  }],
  dificiles:['Deudas difíciles de cobrar','Saldos con más de 60 días de atraso.',()=>{
    const l=porCliente(deudas().filter(x=>x.atraso>60)).sort((a,b)=>b.atraso-a.atraso);
    return {cifras:[[l.length,'Clientes'],[corto(l.reduce((a,x)=>a+x.saldo,0)),'Dinero en riesgo']],lista:l.map(x=>fichita(x.nombre,pesos(x.saldo),[`${x.atraso} días de atraso`,x.lista.map(y=>ot(y.o)).join(', ')],ir('Cobrar por WhatsApp',cobrar(x)))),tabla:[['Cliente','Atraso','Saldo'],l.map(x=>[x.nombre,x.atraso+' días',pesos(x.saldo)])],nada:'No hay deudas con más de 60 días.',fijo:true};
  }],
  confirmar:['Transferencias por revisar','Pagos por transferencia o Nequi de los últimos siete días, para compararlos con su banco.',()=>{
    const l=ingresos().filter(p=>['transferencia','nequi'].includes(p.medio)&&diaDe(p)>=suma(HOY(),-7));
    return {cifras:[[l.length,'Pagos'],[corto(total(l)),'Deben estar en el banco']],lista:l.map(p=>{const o=ordenes.find(x=>x.id===p.orden_id);return fichita(o?`${ot(o)} · ${o.nombre}`:p.cliente||'Venta de mostrador',pesos(p.valor),[`${MEDIOS[p.medio]} · ${momento(p.creado_en)}`,p.nota,nombreDe(p.creado_por)&&'Lo recibió '+nombreDe(p.creado_por)])}),tabla:[['Fecha','Medio','Valor'],l.map(p=>[momento(p.creado_en),MEDIOS[p.medio],pesos(p.valor)])],nada:'No hay transferencias en los últimos siete días.',fijo:true};
  }],
  repetidos:['Gastos y pagos repetidos','El mismo valor anotado dos veces el mismo día. Puede estar bien, pero vale la pena mirarlo.',t=>{
    const busca=(l,k)=>{const m=new Map();for(const x of l){const c=k(x);m.set(c,[...m.get(c)||[],x])}return [...m.values()].filter(x=>x.length>1)};
    const g=busca(gastosDe(t),x=>[x.fecha,x.categoria,x.valor]+''),p=busca(pagos.filter(x=>!x.anulado_en&&enTramo(diaDe(x),t)),x=>[diaDe(x),x.orden_id,x.valor]+''),l=[...g.map(x=>['Gasto: '+GASTO[x[0].categoria],x[0].valor,x.length,x[0].fecha,x]),...p.map(x=>['Pago: '+ot(ordenes.find(o=>o.id===x[0].orden_id)||{numero:0}),x[0].valor,x.length,diaDe(x[0]),x])];
    return {cifras:[[l.length,'Por revisar'],[corto(l.reduce((a,x)=>a+x[1]*(x[2]-1),0)),'Valor en duda']],lista:l.map(([k,v,n,f,x])=>fichita(k,pesos(v),[`Está ${n} veces el ${fechaDia(f)}`,x.map(y=>nombreDe(y.creado_por)).filter((y,i,a)=>y&&a.indexOf(y)===i).join(', '),x.map(y=>y.nota).filter(Boolean).join(' · ')])),tabla:[['Qué','Fecha','Veces','Valor'],l.map(([k,v,n,f])=>[k,fechaDia(f),String(n),pesos(v)])],nada:'No hay valores repetidos en este periodo.'};
  }],
  raros:['Movimientos para revisar','Pagos, ventas y gastos anulados, y ventas por debajo del costo.',t=>{
    const l=[...pagos.filter(p=>p.anulado_en&&enTramo(enBogota(p.anulado_en),t)).map(p=>[p.anulado_en,'Pago anulado',p.valor,ot(ordenes.find(o=>o.id===p.orden_id)||{numero:0}),p.creado_por]),...movimientos.filter(m=>m.tipo==='venta'&&m.anulado_en&&enTramo(enBogota(m.anulado_en),t)).map(m=>[m.anulado_en,'Venta anulada',m.valor,detalleVenta(m),m.creado_por]),...gastos.filter(g=>g.anulado_en&&enTramo(enBogota(g.anulado_en),t)).map(g=>[g.anulado_en,'Gasto anulado',g.valor,GASTO[g.categoria],g.creado_por]),
      ...ventas().filter(m=>enTramo(diaDe(m),t)&&m.cantidad*(preciosDe(m.producto_id).costo||0)>m.valor).map(m=>[m.creado_en,'Venta por debajo del costo',m.valor,`${detalleVenta(m)}. Costó ${pesos(m.cantidad*preciosDe(m.producto_id).costo)}`,m.creado_por])].sort((a,b)=>a[0]<b[0]?1:-1);
    return {cifras:[[l.length,'Movimientos'],[corto(l.reduce((a,x)=>a+x[2],0)),'Valor']],lista:l.map(([f,k,v,d,q])=>fichita(k,pesos(v),[d,momento(f),nombreDe(q)&&'Lo registró '+nombreDe(q)])),tabla:[['Fecha','Qué pasó','Detalle','Valor'],l.map(([f,k,v,d])=>[momento(f),k,d,pesos(v)])],nada:'No hay nada raro en este periodo.'};
  }],
  hora:['Ventas por hora y por día','Todo el dinero que entró, según la hora en que se registró.',t=>{
    const e=ingresosDe(t),b=x=>new Date(+new Date(x.creado_en)-5*36e5),D=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],h=[...agrupar(e,x=>b(x).getUTCHours(),x=>x.valor)].sort((a,c)=>a[0]-c[0]),d=[...agrupar(e,x=>b(x).getUTCDay(),x=>x.valor)].sort(mayorA),H=n=>`${n%12||12} ${n<12?'a. m.':'p. m.'}`,l=[...d.map(([k,v])=>[D[k],v,pesos(v)]),...h.map(([k,v])=>[`${H(k)} a ${H((k+1)%24)}`,v,pesos(v)])],mejor=[...h].sort(mayorA)[0];
    return {cifras:[[d[0]?D[d[0][0]]:'Sin datos','Mejor día'],[mejor?H(mejor[0]):'Sin datos','Mejor hora']],...enBarras(l,'No ha entrado dinero en este periodo.'),tabla:[['Cuándo','Recibido'],paresDe(l)]};
  }],
  vendedores:['Ventas por persona','Ventas de mostrador que registró cada quien.',t=>{
    const m=new Map();for(const v of vendidas().filter(x=>enTramo(diaDe(x),t))){const k=nombreDe(v.creado_por)||'Sin nombre',c=m.get(k)||{v:0,n:new Set()};c.v+=v.valor;c.n.add(v.grupo||v.id);m.set(k,c)}
    const l=[...m].map(([k,c])=>[k,c.v,pesos(c.v),[`${c.n.size} ${c.n.size===1?'venta':'ventas'} · Promedio ${pesos(Math.round(c.v/c.n.size))}`]]).sort(mayorA);
    return {cifras:[[l.length,'Personas'],[corto(l.reduce((a,x)=>a+x[1],0)),'Vendido']],...enBarras(l,'No hay ventas de mostrador en este periodo.'),tabla:[['Persona','Vendido'],paresDe(l)]};
  }],
  juntos:['Productos que se venden juntos','Salieron en la misma venta. Sirve para ofrecer el filtro cuando compran el aceite.',t=>{
    const g=new Map();for(const v of ventas().filter(x=>x.grupo&&enTramo(diaDe(x),t)))g.set(v.grupo,(g.get(v.grupo)||new Set()).add(v.producto_id));
    const m=new Map();for(const s of g.values()){const a=[...s].sort();a.forEach((x,i)=>a.slice(i+1).forEach(y=>m.set(x+'|'+y,(m.get(x+'|'+y)||0)+1)))}
    const l=[...m].sort(mayorA).slice(0,40).map(([k,n])=>[k.split('|').map(i=>producto(i)?.nombre||'Producto').join(' + '),n,`${n} ${n===1?'vez':'veces'}`]);
    return {cifras:[[g.size,'Ventas de varios productos'],[l.length,'Parejas']],...enBarras(l,'No hay ventas con varios productos en este periodo.'),tabla:[['Productos','Veces'],paresDe(l)]};
  }],
  ganadas:['Cotizaciones ganadas y perdidas','Según la respuesta guardada en cada cotización.',t=>{
    const c=cotizas.filter(x=>enTramo(enBogota(x.creada_en),t)),de=e=>c.filter(x=>x.estado===e),si=de('aceptada'),no=de('rechazada');
    return {cifras:[[c.length,'Enviadas'],[si.length,'Aceptadas'],[cienDe(si.length,si.length+no.length)+' %','Ganadas'],[corto(total(si,x=>x.total)),'Valor ganado']],...enBarras(c.length?Object.entries(COTIZA).map(([k,n])=>[n==='Enviada'?'Sin respuesta':n,de(k).length,String(de(k).length),[pesos(total(de(k),x=>x.total))]]):[],'No hay cotizaciones en este periodo.'),tabla:[['Respuesta','Cantidad','Valor'],c.length?Object.entries(COTIZA).map(([k,n])=>[n==='Enviada'?'Sin respuesta':n,String(de(k).length),pesos(total(de(k),x=>x.total))]):[]]};
  }],
  porvencerse:['Cotizaciones por vencer','Las que siguen sin respuesta, de la que vence primero a la última.',()=>{
    const l=cotizas.filter(x=>x.estado==='enviada').map(x=>({x,o:ordenes.find(o=>o.id===x.orden_id),f:suma(enBogota(x.creada_en),x.dias)})).filter(y=>y.o&&enTaller(y.o)).sort((a,b)=>a.f<b.f?-1:1);
    return {cifras:[[l.length,'Sin respuesta'],[l.filter(y=>y.f<HOY()).length,'Vencidas'],[corto(total(l,y=>y.x.total)),'Valor en espera']],lista:l.map(({x,o,f})=>fichita(`${cz(x)} · ${o.nombre}`,pesos(x.total),[`${o.equipo} · vence el ${fechaDia(f)}`,cuando(f)],wa(o.telefono,`Hola, ${o.nombre}. Le escribimos de TODOHIDRAULICOS. La cotización ${cz(x)} por ${pesos(x.total)} ${f<HOY()?'venció':'vence'} el ${fechaDia(f)}. ¿Seguimos con el trabajo?`),abrirOrden(o))),tabla:[['Cotización','Cliente','Vence','Valor'],l.map(({x,o,f})=>[cz(x),o.nombre,fechaDia(f),pesos(x.total)])],nada:'Todas las cotizaciones tienen respuesta.',fijo:true};
  }],
  ausentes:['Clientes que no han vuelto','Clientes sin ningún equipo, visita ni pedido en los últimos seis meses.',()=>{
    const m=new Map(),pon=(x,n,f)=>{const k=quien(x),c=m.get(k);if(!c||c.f<f)m.set(k,{n,t:x.telefono,f,v:c?.v||0});};
    ordenes.filter(o=>o.estado!=='anulado').forEach(o=>pon(o,o.nombre,enBogota(o.creada_en)));visitas.forEach(v=>pon(v,v.nombre,v.fecha));pedidos.forEach(p=>pon(p,p.cliente,p.fecha));
    const lim=masMeses(HOY(),-6),l=[...m.values()].filter(x=>x.f<lim).sort((a,b)=>a.f<b.f?1:-1);
    return {cifras:[[m.size,'Clientes'],[l.length,'No han vuelto']],lista:l.map(x=>fichita(x.n,`Hace ${Math.round(diasEntre(x.f,HOY())/30)} meses`,['Última vez: '+fechaDia(x.f)],wa(x.t,`Hola, ${x.n}. Le escribimos de TODOHIDRAULICOS. ¿Cómo va su máquina? Si necesita una revisión o un repuesto, con gusto le ayudamos.`))),tabla:[['Cliente','Teléfono','Última vez'],l.map(x=>[x.n,x.t,fechaDia(x.f)])],nada:'Todos sus clientes han venido en los últimos seis meses.',fijo:true};
  }],
  nuevos:['Clientes nuevos','La primera vez que cada cliente trajo un equipo, mes a mes.',(_,f)=>{
    const m=new Map();for(const o of ordenes.filter(x=>x.estado!=='anulado')){const k=quien(o),d=enBogota(o.creada_en);if(!m.has(k)||m.get(k)>d)m.set(k,d)}
    const a=f.slice(0,4),l=[...agrupar([...m.values()].filter(d=>d.startsWith(a)),d=>d.slice(0,7))].sort((x,y)=>x[0]<y[0]?-1:1).map(([k,n])=>[mesDicho(k+'-01'),n,String(n)]);
    return {cifras:[[l.reduce((x,y)=>x+y[1],0),'Nuevos en '+a],[m.size,'Clientes en total']],...enBarras(l,'No hubo clientes nuevos en '+a+'.'),tabla:[['Mes','Clientes nuevos'],paresDe(l)]};
  }],
  pronostico:['Pronóstico de ventas','Un cálculo sencillo con el promedio de los últimos tres meses y el mismo mes del año pasado. No es una promesa.',()=>{
    const M=mesesAntes(3),v=M.map(m=>total(ingresosDe(m))),con=v.filter(Boolean);if(!con.length)return {cifras:[],lista:[],tabla:[[''],[]],nada:'Hace falta al menos un mes completo con ventas.',fijo:true};
    const h=HOY(),base=mediaDe(con),l=[0,1,2].map(k=>{const f=masMeses(h.slice(0,8)+'01',k),x=total(ingresosDe(tramo('mes',masMeses(f,-12))));return [mesDicho(f),Math.round(x?(base*2+x)/3:base),x]});
    return {cifras:[[corto(l[0][1]),'Esperado este mes'],[corto(total(ingresosDe(tramo('mes',h)))),'Lleva este mes']],...enBarras([...M.map((m,i)=>[mesDicho(m[0]),v[i],pesos(v[i]),['Real']]),...l.map(([n,x,p])=>[n,x,pesos(x),['Pronóstico',p?'El año pasado: '+pesos(p):'']])],''),tabla:[['Mes','Tipo','Valor'],[...M.map((m,i)=>[mesDicho(m[0]),'Real',pesos(v[i])]),...l.map(([n,x])=>[n,'Pronóstico',pesos(x)])]],fijo:true};
  }],
  abc:['Productos A, B y C','Los A son pocos y traen el 80 % de las ventas: nunca deben faltar. Los C casi no mueven dinero.',t=>{
    const m=[...agrupar(vendidas().filter(x=>enTramo(diaDe(x),t)),x=>x.producto_id,x=>x.valor)].sort(mayorA),s=m.reduce((a,x)=>a+x[1],0);let ac=0;
    const l=m.map(([k,v])=>{const c=ac<s*.8?'A':ac<s*.95?'B':'C';ac+=v;const p=producto(k);return [p?.nombre||'Producto',v,pesos(v),[`Clase ${c}`,p&&'Hay '+cuanto(p.existencia,p)],c]});
    return {cifras:['A','B','C'].map(c=>[l.filter(x=>x[4]===c).length,'Clase '+c]),...enBarras(l.map(x=>x.slice(0,4)),'No hay ventas de productos en este periodo.'),tabla:[['Producto','Clase','Vendido'],l.map(x=>[x[0],x[4],x[2]])]};
  }],
  alcanza:['Para cuántos días alcanza','Según lo que salió en los últimos 90 días.',()=>{
    const m=consumo(),l=productos.filter(p=>p.activo&&m.get(p.id)>0).map(p=>({p,d:Math.floor(p.existencia/(m.get(p.id)/90))})).sort((a,b)=>a.d-b.d);
    return {cifras:[[l.filter(x=>x.d<15).length,'Menos de 15 días'],[l.filter(x=>x.d>=15&&x.d<45).length,'De 15 a 45 días'],[l.filter(x=>x.d>=45).length,'Más de 45 días']],lista:l.map(({p,d})=>fichita(p.nombre,d?enDias(d):'Se acabó',[`Hay ${cuanto(p.existencia,p)} · salen ${unDecimal(m.get(p.id)/3)} al mes`])),tabla:[['Producto','Hay','Alcanza'],l.map(({p,d})=>[rotulo(p),cuanto(p.existencia,p),d?enDias(d):'Se acabó'])],nada:'Todavía no hay salidas de productos para hacer la cuenta.',fijo:true};
  }],
  incompletos:['Productos incompletos','Les falta el precio, el costo, el código o el lugar donde se guardan.',()=>{
    const l=productos.filter(p=>p.activo).map(p=>({p,f:[preciosDe(p.id).precio==null&&'precio',preciosDe(p.id).costo==null&&'costo',!p.codigo&&'código',!p.ubicacion&&'ubicación'].filter(Boolean)})).filter(x=>x.f.length).sort((a,b)=>b.f.length-a.f.length);
    return {cifras:[['precio','Sin precio'],['costo','Sin costo'],['código','Sin código'],['ubicación','Sin ubicación']].map(([k,t])=>[l.filter(x=>x.f.includes(k)).length,t]),lista:l.map(({p,f})=>fichita(p.nombre,`Faltan ${f.length}`,['Falta: '+f.join(', ')],boton('Completar',()=>fichaProducto(p.id)))),tabla:[['Producto','Le falta'],l.map(({p,f})=>[rotulo(p),f.join(', ')])],nada:'Todos los productos están completos.',fijo:true};
  }],
  parecidos:['Productos repetidos','Nombres casi iguales. Si son el mismo, pase las unidades a uno y retire el otro.',()=>{
    const m=new Map();for(const p of productos.filter(x=>x.activo)){const k=plano(p.nombre).split(/[^a-z0-9]+/).filter(w=>w&&!['de','para','el','la','x'].includes(w)).sort().join(' ');m.set(k,[...m.get(k)||[],p])}
    const l=[...m.values()].filter(x=>x.length>1);
    return {cifras:[[l.length,'Grupos parecidos']],lista:l.map(x=>fichita(x[0].nombre,`${x.length} iguales`,x.map(p=>`${rotulo(p)}: hay ${cuanto(p.existencia,p)}`),...x.slice(0,4).map((p,i)=>boton('Abrir '+(i+1),()=>fichaProducto(p.id))))),tabla:[['Producto','Repetidos'],l.map(x=>[x[0].nombre,x.map(rotulo).join('; ')])],nada:'No hay productos repetidos.',fijo:true};
  }],
  conteo:['Conteo sorpresa de hoy','Cinco productos distintos cada día. Cuéntelos y corrija si no coinciden.',()=>{
    const n=+HOY().replace(/-/g,''),peso=p=>{let h=n;for(const c of p.id)h=(h*31+c.charCodeAt(0))>>>0;return h},l=productos.filter(p=>p.activo&&p.existencia>0).sort((a,b)=>peso(a)-peso(b)).slice(0,5);
    return {cifras:[[l.length,'Para contar hoy']],lista:l.map(p=>fichita(p.nombre,cuanto(p.existencia,p),[p.ubicacion?'Está en '+p.ubicacion:'Sin ubicación anotada'],boton('Abrir',()=>fichaProducto(p.id)))),tabla:[['Producto','Lugar','Debe haber','Contado'],l.map(p=>[rotulo(p),p.ubicacion||'',cuanto(p.existencia,p),'________'])],nada:'No hay productos con existencia.',fijo:true};
  }],
  quienmueve:['Movimientos de inventario por persona','Entradas, salidas, conteos y ventas que hizo cada quien.',t=>{
    const m=new Map();for(const x of movimientos.filter(y=>!y.anulado_en&&enTramo(diaDe(y),t))){const k=nombreDe(x.creado_por)||'Sin nombre',c=m.get(k)||{};c[x.tipo]=(c[x.tipo]||0)+1;m.set(k,c)}
    const l=[...m].map(([k,c])=>[k,Object.values(c).reduce((a,b)=>a+b,0),c]).sort(mayorA).map(([k,n,c])=>[k,n,String(n),[Object.entries(c).map(([x,y])=>`${MUEVE[x]}: ${y}`).join(' · ')]]);
    return {cifras:[[l.length,'Personas'],[l.reduce((a,x)=>a+x[1],0),'Movimientos']],...enBarras(l,'No hay movimientos en este periodo.'),tabla:[['Persona','Movimientos','Detalle'],l.map(x=>[x[0],x[2],x[3][0]])]};
  }],
  prioridad:['Qué arreglar primero','Ordena los equipos por urgencia, fecha prometida y días en el taller.',()=>{
    const h=HOY(),l=ordenes.filter(o=>enTaller(o)&&o.estado!=='listo').map(o=>{const d=o.prometida?diasEntre(h,o.prometida):null,e=diasEntre(enBogota(o.creada_en),h);return {o,p:({normal:0,urgente:40,emergencia:80})[o.prioridad]+(d==null?0:d<0?40+Math.min(30,-d*3):d<=2?25:d<=5?10:0)+Math.min(20,e),d,e}}).sort((a,b)=>b.p-a.p);
    return {cifras:[[l.length,'Por terminar'],[l.filter(x=>x.d!=null&&x.d<0).length,'Atrasados'],[l.filter(x=>x.o.prioridad!=='normal').length,'Urgentes']],lista:l.map(({o,d,e},i)=>fichita(`${i+1}. ${ot(o)} · ${o.nombre}`,PRIORIDAD[o.prioridad],[[o.equipo,o.marca].filter(Boolean).join(' '),`${TALLER[o.estado]} · lleva ${enDias(e)}`,d==null?'Sin fecha prometida':d<0?`Atrasado ${enDias(-d)}`:d===0?'Se prometió para hoy':`Se entrega en ${enDias(d)}`,nombreDe(o.tecnico_id)||'Sin técnico'],abrirOrden(o))),tabla:[['Orden','Equipo','Estado','Prometida'],l.map(({o})=>[ot(o)+' · '+o.nombre,o.equipo,TALLER[o.estado],fechaDia(o.prometida)])],nada:'No hay equipos por terminar.',fijo:true};
  }],
  etapas:['Dónde se acumulan los equipos','Cuántos equipos hay en cada etapa y cuánto llevan en el taller.',()=>{
    const h=HOY(),l=PASOS.slice(0,4).map(e=>{const x=ordenes.filter(o=>o.estado===e);return [TALLER[e],x.length,String(x.length),[x.length?`Llevan en promedio ${enDias(mediaDe(x.map(o=>diasEntre(enBogota(o.creada_en),h))))} en el taller`:'']]}),todos=l.reduce((a,x)=>a+x[1],0),mas=[...l].sort(mayorA)[0];
    return {cifras:[[todos,'En el taller'],[todos?mas[0]:'Ninguna','Donde hay más']],...enBarras(todos?l:[],'No hay equipos en el taller.'),tabla:[['Etapa','Equipos'],todos?paresDe(l):[]],fijo:true};
  }],
  tiempos:['Tiempo de entrega y cumplimiento','Días desde que se recibe hasta que se entrega, y cuántos salieron en la fecha prometida.',t=>{
    const s=entregadasDe(t),d=o=>diasEntre(enBogota(o.creada_en),enBogota(o.entregada_en)),con=s.filter(o=>o.prometida),ok=con.filter(o=>enBogota(o.entregada_en)<=o.prometida),m=new Map();for(const o of s)m.set(o.equipo,[...m.get(o.equipo)||[],d(o)]);
    const l=[...m].map(([k,x])=>[k,mediaDe(x),enDias(mediaDe(x)),[`${x.length} ${x.length===1?'equipo entregado':'equipos entregados'}`]]).sort(mayorA);
    return {cifras:[[s.length,'Entregados'],[enDias(mediaDe(s.map(d))),'Promedio'],[con.length?cienDe(ok.length,con.length)+' %':'Sin fechas','A tiempo']],...enBarras(l,'No hay equipos entregados en este periodo.'),tabla:[['Equipo','Entregados','Promedio'],l.map(x=>[x[0],String(m.get(x[0]).length),x[2]])]};
  }],
  maquinas:['Máquinas más atendidas','Por tipo de equipo y por marca.',t=>{
    const s=recibidasDe(t),e=[...agrupar(s,o=>o.equipo)].sort(mayorA),b=[...agrupar(s,o=>o.marca&&mayus(o.marca.trim()))].sort(mayorA),l=[...e.map(([k,n])=>[k,n,String(n),['Equipo']]),...b.map(([k,n])=>[k,n,String(n),['Marca']])];
    return {cifras:[[s.length,'Recibidos'],[e[0]?.[0]||'Sin datos','El más común']],...enBarras(l,'No se recibieron equipos en este periodo.'),tabla:[['Nombre','Tipo','Veces'],l.map(x=>[x[0],x[3][0],x[2]])]};
  }],
  portecnico:['Trabajos por técnico','Lo que entregó cada técnico, cuánto tardó y cuántos cumplió.',t=>{
    const m=new Map();for(const o of entregadasDe(t)){const k=nombreDe(o.tecnico_id)||'Sin técnico';m.set(k,[...m.get(k)||[],o])}
    const l=[...m].map(([k,x])=>{const c=x.filter(o=>o.prometida),ok=c.filter(o=>enBogota(o.entregada_en)<=o.prometida).length;return [k,x.length,String(x.length),[`Promedio ${enDias(mediaDe(x.map(o=>diasEntre(enBogota(o.creada_en),enBogota(o.entregada_en)))))}`,c.length&&`Cumplió la fecha en ${ok} de ${c.length}`]]}).sort(mayorA);
    return {cifras:[[l.length,'Técnicos'],[l.reduce((a,x)=>a+x[1],0),'Entregados']],...enBarras(l,'No hay equipos entregados en este periodo.'),tabla:[['Técnico','Entregados','Promedio'],l.map(x=>[x[0],x[2],x[3][0].replace('Promedio ','')])]};
  }],
  promedio:['Valor promedio por orden','Cuánto deja cada trabajo entregado, según su tamaño.',t=>{
    const s=entregadasDe(t).filter(o=>o.valor>0),v=s.map(o=>o.valor).sort((a,b)=>a-b),R=[['Menos de $ 500.000',0,5e5],['De $ 500.000 a $ 2 millones',5e5,2e6],['De $ 2 a $ 5 millones',2e6,5e6],['Más de $ 5 millones',5e6,1/0]],l=s.length?R.map(([k,a,b])=>{const x=v.filter(n=>n>=a&&n<b);return [k,x.length,String(x.length),[pesos(x.reduce((p,q)=>p+q,0))]]}):[];
    return {cifras:[[s.length,'Órdenes'],[corto(Math.round(mediaDe(v))),'Promedio'],[corto(v[Math.floor(v.length/2)]||0),'La de la mitad']],...enBarras(l,'No hay trabajos entregados con valor en este periodo.'),tabla:[['Tamaño','Órdenes','Valor'],l.map(x=>[x[0],x[2],x[3][0]])]};
  }],
  ocupacion:['Días más ocupados','Equipos recibidos y visitas según el día de la semana.',t=>{
    const D=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],d=f=>new Date(f).getUTCDay(),o=recibidasDe(t),v=visitas.filter(x=>x.estado!=='cancelada'&&enTramo(x.fecha,t)),l=[1,2,3,4,5,6,0].map(k=>{const a=o.filter(x=>d(enBogota(x.creada_en))===k).length,b=v.filter(x=>d(x.fecha)===k).length;return [D[k],a+b,String(a+b),[`${a} equipos · ${b} visitas`]]}).filter(x=>x[1]);
    return {cifras:[[o.length,'Equipos'],[v.length,'Visitas'],[[...l].sort(mayorA)[0]?.[0]||'Sin datos','El más ocupado']],...enBarras(l,'No hay equipos ni visitas en este periodo.'),tabla:[['Día','Total','Detalle'],l.map(x=>[x[0],x[2],x[3][0]])]};
  }]
});
// El selector queda por temas para encontrar rápido cada análisis
const TEMAS_ANALISIS={'Dinero':['salud','semana','utilidad','ganancia','porcliente','equilibrio','escenarios','flujo','esperado','impuestos','pronostico','dificiles','anio'],'Ventas y clientes':['ganadas','porvencerse','perdidas','vendedores','hora','juntos','nuevos','ausentes'],'Taller':['prioridad','etapas','tiempos','portecnico','promedio','maquinas','ocupacion','pausas','fallas','reingresos'],'Inventario':['pedido','alcanza','abc','quietos','costos','conteo','incompletos','parecidos','quienmueve'],'Control':['confirmar','repetidos','raros']};
function temasAnalisis(){$('#cualanalisis').replaceChildren(...Object.entries(TEMAS_ANALISIS).map(([t,l])=>el('optgroup',{label:t},...l.filter(k=>ANALISIS[k]).map(k=>el('option',{value:k,textContent:ANALISIS[k][0]})))))}
temasAnalisis();

// ---------- Cierre del día: todo lo de hoy en una pantalla, listo para enviar ----------
function datosCierre(f=HOY()){
  const e=ingresos().filter(p=>diaDe(p)===f),g=gastos.filter(x=>!x.anulado_en&&x.fecha===f),man=suma(f,1),c=cajaDe(f);
  return {f,e,g,c,medios:[...agrupar(e,x=>MEDIOS[x.medio],x=>x.valor)].sort(mayorA),
    filas:[['Dinero recibido',pesos(total(e))],['Gastos',pesos(total(g))],['Queda del día',conSigno(total(e)-total(g))],['Efectivo que debe haber entrado',conSigno(c.entro-c.salio)],['Equipos recibidos',String(ordenes.filter(o=>o.estado!=='anulado'&&enBogota(o.creada_en)===f).length)],['Equipos entregados',String(ordenes.filter(o=>o.estado==='entregado'&&o.entregada_en&&enBogota(o.entregada_en)===f).length)],['Ventas de mostrador',String(new Set(ventas().filter(m=>diaDe(m)===f).map(m=>m.grupo||m.id)).size)],['Visitas terminadas',String(visitas.filter(v=>v.fecha===f&&v.estado==='terminada').length)]],
    falta:[[ordenes.filter(o=>o.estado==='listo').length,'equipos listos sin entregar'],[ordenes.filter(atrasada).length,'equipos atrasados'],[visitas.filter(v=>v.fecha===man&&viva(v)).length,'visitas para mañana'],[visitas.filter(v=>v.estado==='solicitada').length,'visitas por confirmar'],[pedidos.filter(p=>p.estado==='pendiente').length,'pedidos por entregar'],[pedido().length,'productos por pedir']].filter(x=>x[0])};
}
function verCierre(){
  const d=datosCierre(),t=[`TODOHIDRAULICOS. Resumen del ${fechaDia(d.f)}`,...d.filas.map(([k,v])=>`${k}: ${v}`),...d.medios.length?['','Por medio de pago:',...d.medios.map(([k,v])=>`${k}: ${pesos(v)}`)]:[],...d.falta.length?['','Queda pendiente:',...d.falta.map(([n,x])=>`${n} ${x}`)]:[]].join('\n');
  detalle('Cierre del día',d.filas,[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(t)),boton('PDF',()=>crearArchivo(()=>pdfCierre(d),$('#fallo')))],
    ...d.medios.map(([k,v])=>fichita(k,pesos(v),[])),el('h3',{textContent:'Para mañana'}),...d.falta.length?d.falta.map(([n,x])=>fichita(mayus(x),String(n),[])):[vacio('No queda nada pendiente.')]);
}
async function pdfCierre(d){
  const {H,fin}=await documento('Cierre del día',fechaDia(d.f),[['Fecha',fechaDia(d.f)]]);
  H.titulo('El día');H.tabla([{t:'Concepto',w:360},{t:'Valor',w:155,a:'d',n:true}],d.filas);
  if(d.medios.length){H.titulo('Por medio de pago');H.tabla([{t:'Medio',w:360},{t:'Valor',w:155,a:'d',n:true}],d.medios.map(([k,v])=>[k,pesos(v)]))}
  if(d.falta.length){H.titulo('Queda pendiente');H.tabla([{t:'Qué',w:360},{t:'Cantidad',w:155,a:'d',n:true}],d.falta.map(([n,x])=>[mayus(x),String(n)]))}
  return fin(`TODOHIDRAULICOS-cierre-${d.f}`);
}
$('#vercierre').addEventListener('click',verCierre);

// ---------- Precio según la ganancia y cambio de precios en grupo ----------
// Redondea hacia arriba a la centena: nunca queda por debajo de la ganancia pedida
const precioCon=(costo,g)=>Math.ceil(costo/(1-g/100)/100)*100;
$('#precioganancia').addEventListener('click',()=>{
  const c=+FG.costo.value;if(!(c>0)){avisoG.textContent='Escriba primero el costo del producto.';FG.costo.focus();return}
  formulario('Precio según la ganancia',[['g','Ganancia que quiere (%)','numero',{req:true,min:1,max:90,valor:30}]],d=>{const g=+d.g;if(!(g>=1&&g<=90))throw Object.assign(new Error('ganancia'),{estado:400,codigo:'23514'});FG.precio.value=precioCon(c,g);avisoG.textContent=`Con ${numero(g)} % de ganancia el precio es ${pesos(precioCon(c,g))}. Toque «Guardar» para dejarlo.`});
});

// ---------- Ocultar los valores en la pantalla y cierre por inactividad ----------
const guardaLocal=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch{/* este navegador no deja guardar */}};
const leeLocal=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
function taparValores(si){document.body.classList.toggle('neg-tapado',si);const b=$('#tapar');b.setAttribute('aria-checked',si);b.querySelector('small').textContent=si?'El dinero está tapado':'Tapa el dinero cuando otra persona mira su pantalla';guardaLocal('th-tapado',si?'1':'')}
$('#tapar').addEventListener('click',()=>taparValores(!document.body.classList.contains('neg-tapado')));
taparValores(leeLocal('th-tapado')==='1');
let ultimoToque=Date.now();
for(const e of ['pointerdown','keydown','scroll'])addEventListener(e,()=>{ultimoToque=Date.now()},{passive:true,capture:true});
const IN=$('#inactividad');IN.value=leeLocal('th-inactividad')||'0';
IN.addEventListener('change',()=>{guardaLocal('th-inactividad',IN.value==='0'?'':IN.value);ultimoToque=Date.now();tostar(IN.value==='0'?'La sesión no se cerrará sola.':`La sesión se cerrará tras ${IN.value} minutos sin uso.`)});
// No se cierra mientras haya algo guardado en el celular sin enviar
function revisarQuieto(){const m=+IN.value;if(m&&sesion&&!$('#panel').hidden&&!porSubir.length&&Date.now()-ultimoToque>m*6e4)cerrarSesion('Se cerró la sesión porque nadie estaba usando el panel. Entre de nuevo.')}
setInterval(revisarQuieto,2e4);document.addEventListener('visibilitychange',()=>{if(!document.hidden)revisarQuieto()});
;
// ===== panel/proteccion.js
// Destello del interruptor: solo cuando la persona lo enciende, no al abrir la pantalla
function brillar(s){s.classList.remove('brilla');void s.offsetWidth;s.classList.add('brilla');setTimeout(()=>s.classList.remove('brilla'),900)}
document.addEventListener('change',e=>{if(e.target.matches?.('input.sw.destello')&&e.target.checked)brillar(e.target)});

// Protección de la cuenta: avisa lo que la deja débil y lleva a arreglarlo
let claveDebil='',usuarioActual=null;
// La contraseña se revisa aquí mismo al entrar. Nunca se guarda ni se envía: solo se consulta un pedazo de su huella
async function revisarClave(secreto){
  claveDebil=secreto.length<12?'Su contraseña es corta. Use mínimo 12 letras o números.':'';
  if(!claveDebil&&await filtrada(secreto))claveDebil='Su contraseña ya apareció en robos de datos de otras páginas. Cámbiela hoy.';
  if(sesion)protegerCuenta();
}
async function cerrarOtras(){try{await pedir('POST','/auth/v1/logout?scope=others');return true}catch{return false}}
async function protegerCuenta(u=usuarioActual){
  usuarioActual=u;const caja=$('#proteccion');
  if(!sesion||!u||desconectado){caja.hidden=true;return}
  const l=[],doble=!!u.factors?.some(f=>f.status==='verified'),bd=$('#doble');if(doble&&bd.dataset.vista==='no')brillar(bd.querySelector('.sw'));bd.dataset.vista=doble?'si':'no';bd.setAttribute('aria-checked',doble);
  if(claveDebil)l.push([claveDebil,boton('Cambiar contraseña',()=>pedirClave('Cambiar contraseña'),'fuerte')]);
  const de=u.user_metadata?.clave_en||u.created_at?.slice(0,10);if(!claveDebil&&de&&de<masMeses(HOY(),-6))l.push([`Lleva más de seis meses con la misma contraseña (desde el ${fechaDia(de)}). Conviene cambiarla.`,boton('Cambiar contraseña',()=>pedirClave('Cambiar contraseña'),'fuerte')]);
  if(!doble&&jefe())l.push(['Falta la doble verificación. Con ella, nadie entra aunque sepa su contraseña.',boton('Activar doble verificación',()=>$('#doble').click(),'fuerte')]);
  if(l.length||jefe())try{
    const s=await api('POST','/rest/v1/rpc/mis_sesiones',{}),n=s.filter(x=>!x.actual).length;
    if(n>3)l.push([`Su cuenta está abierta en ${n} sesiones más. Cierre las que no usa.`,boton('Cerrar las demás',()=>confirm('¿Cerrar todas las demás sesiones? Este aparato sigue abierto y en los otros habrá que entrar de nuevo.')&&intentar(async()=>{if(!await cerrarOtras())throw new Error('no');await protegerCuenta()},'Se cerraron las demás sesiones.'))]);
  }catch{/* sin este dato igual se muestra lo demás */}
  if(!sesion)return;
  caja.hidden=!l.length;caja.replaceChildren(...l.length?[el('h2',{textContent:'Proteja la cuenta'}),...l.map(([t,b])=>el('div',{className:'pro-fila'},el('p',{textContent:t}),b))]:[]);
}
// Al activar o quitar la doble verificación se vuelve a revisar
$('#formulario').addEventListener('close',()=>{if(sesion&&!desconectado&&$('#fmtitulo').textContent==='Activar doble verificación')api('GET','/auth/v1/user').then(protegerCuenta,()=>{})});
;
// ===== panel/grupos.js
// Trabajo interno, kits, cuentas por pagar, créditos, vehículos, personal y jornada. Usa las mismas fichas de «Compras» y «Mantenimientos»
const LABOR={altura:'Trabajo en alturas',caliente:'Soldadura o corte',confinado:'Espacio confinado',electrico:'Trabajo eléctrico',izaje:'Izaje de cargas'};
const REVISA_LABOR={sitio:'Sitio revisado y señalizado',epp:'Elementos de protección completos',energia:'Energía y presión bloqueadas',extintor:'Extintor cerca',capacitado:'Personal con certificado vigente'};
const SUCESO={casi:'Casi accidente o riesgo',leve:'Accidente sin incapacidad',grave:'Accidente que necesitó atención'};
const hecha=t=>f=>[boton(t,()=>intentar(()=>guardarFicha(f,{estado:'cerrada'}),'Listo. Quedó como terminado.'),'fuerte')];
const ordenesDe=()=>Object.fromEntries(ordenes.filter(enTaller).map(o=>[o.id,`${ot(o)} · ${o.nombre} · ${o.equipo}`]));
const deCualOrden=f=>{const o=ordenes.find(x=>x.id===f.datos.orden);return o&&`${ot(o)} · ${o.nombre}`};
const debeDe=n=>deudas().filter(x=>plano(x.o.nombre)===plano(n)).reduce((a,x)=>a+x.saldo,0);
const apartadoDe=p=>deTipo('apartado').filter(f=>f.datos.producto===rotulo(p)).reduce((a,f)=>a+f.datos.cantidad,0);
const productoDe=f=>productos.find(x=>rotulo(x)===f.datos.producto);
const cerca=(...l)=>l.filter(Boolean).sort()[0]||null;
Object.assign(FICHA,{
  torno:{uno:'Orden de torno',otros:'Órdenes de torno',nueva:'Nueva orden de torno',nota:'Lo que el taller le pide al torno. Quien la tiene asignada la da por terminada.',campos:f=>[['titulo','Pieza o trabajo','texto',{req:true,guia:'Rectificar vástago',valor:f?.titulo}],['orden','Para qué orden','lista',{de:ordenesDe(),vacio:'Ninguna',valor:f?.datos.orden||''}],['persona_id','Quién la hace','lista',{de:gente(),vacio:'Sin asignar',valor:f?.persona_id||''}],['hasta','Para cuándo','fecha',{valor:f?.hasta}],['material','Material','texto',{max:100,valor:f?.datos.material}],['medidas','Medidas y tolerancias','largo',{max:800,valor:f?.datos.medidas}]],
    ver:f=>[f.hasta?cuando(f.hasta):'',[deCualOrden(f),nombreDe(f.persona_id)||'Sin asignar',f.datos.material&&'Material: '+f.datos.material,f.datos.medidas]],mas:hecha('Ya está hecha'),propia:hecha('Ya está hecha')},
  pieza:{uno:'Pieza desarmada',otros:'Piezas desarmadas',nueva:'Anotar pieza',nota:'Para que no se pierda nada al desarmar un equipo.',campos:f=>[['orden','De qué orden','lista',{de:ordenesDe(),vacio:'Ninguna',valor:f?.datos.orden||''}],['titulo','Pieza','texto',{req:true,valor:f?.titulo}],['cantidad','Cantidad','numero',{min:1,max:9999,valor:f?.datos.cantidad??1}],['donde','Dónde quedó','texto',{req:true,max:100,guia:'Caja 3, estante B',valor:f?.datos.donde}]],
    ver:f=>[f.datos.cantidad>1?numero(f.datos.cantidad)+' piezas':'',[deCualOrden(f),'Está en: '+f.datos.donde,'Anotó '+(nombreDe(f.creado_por)||'el equipo')]],mas:hecha('Ya se montó')},
  labor:{uno:'Permiso de trabajo',otros:'Permisos de trabajo',nueva:'Nuevo permiso de trabajo',nota:'Se llena antes de empezar un trabajo de alto riesgo. No reemplaza el formato que exija la ley o el cliente.',campos:f=>[['titulo','Trabajo y sitio','texto',{req:true,valor:f?.titulo}],['clase','Clase de trabajo','lista',{de:LABOR,valor:f?.datos.clase}],['persona_id','Responsable','lista',{de:gente(),vacio:'Sin asignar',valor:f?.persona_id||''}],['fecha','Fecha','fecha',{req:true,valor:f?.fecha||HOY()}],...Object.entries(REVISA_LABOR).map(([k,t])=>[k,t,'si',{valor:f?.datos[k]}]),['nota','Nota','texto',{max:300,valor:f?.datos.nota}]],
    ver:f=>{const n=Object.keys(REVISA_LABOR).filter(k=>!f.datos[k]);return [n.length?'Falta revisar':'Todo revisado',[`${LABOR[f.datos.clase]} · ${fechaDia(f.fecha)}`,nombreDe(f.persona_id),...n.map(k=>'Falta: '+REVISA_LABOR[k]),f.datos.nota]]},mas:hecha('Terminó el trabajo')},
  plantilla:{uno:'Plantilla',otros:'Plantillas de trabajo',nueva:'Nueva plantilla',nota:'Textos listos para los trabajos que se repiten. Se escogen dentro de la orden, en «Trabajo y diagnóstico».',campos:f=>[['titulo','Nombre','texto',{req:true,guia:'Cambio de sellos de cilindro',valor:f?.titulo}],['diagnostico','Diagnóstico','largo',{max:1500,valor:f?.datos.diagnostico}],['solucion','Solución','largo',{max:1500,valor:f?.datos.solucion}]],
    ver:f=>['',[f.datos.diagnostico,f.datos.solucion]]},
  plano:{uno:'Plano o manual',otros:'Planos y manuales',nueva:'Agregar plano o manual',nota:'Guarde el enlace del archivo en Drive o de la página del fabricante.',campos:f=>[['titulo','Nombre','texto',{req:true,valor:f?.titulo}],['maquina','Máquina','texto',{max:100,valor:f?.datos.maquina}],['enlace','Enlace (empieza por https://)','texto',{req:true,max:500,guia:'https://',valor:f?.datos.enlace}]],
    ver:f=>['',[f.datos.maquina]],abre:f=>/^https:\/\//.test(f.datos.enlace)?[ir('Abrir',f.datos.enlace)]:[]},
  kit:{uno:'Kit',otros:'Kits de productos',nueva:'Nuevo kit',nota:'Productos que se venden juntos. En «Venta rápida» se agregan de una sola vez.',campos:f=>[['titulo','Nombre del kit','texto',{req:true,guia:'Kit cambio de aceite',valor:f?.titulo}],['items','Productos','items',{sinvalor:true,valor:f?.datos.items}]],
    ver:f=>{const l=f.datos.items.map(i=>[producto(i.p),i.c]).filter(x=>x[0]),n=Math.min(...l.map(([p,c])=>Math.floor(p.existencia/c)));return [l.length?`Alcanza para ${numero(Math.max(0,n))}`:'',l.map(([p,c])=>`${cuanto(c,p)} de ${rotulo(p)}`)]}},
  apartado:{uno:'Apartado',otros:'Productos apartados',nueva:'Apartar producto',nota:'Apartar no descuenta del inventario: solo avisa cuánto queda libre.',campos:f=>[['titulo','Para quién','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['producto','Producto','texto',{req:true,lista:'lproductos',valor:f?.datos.producto}],['cantidad','Cantidad','numero',{req:true,min:.01,paso:.01,max:99999,valor:f?.datos.cantidad??1}],['hasta','Se guarda hasta','fecha',{valor:f?.hasta}]],
    ver:f=>{const p=productoDe(f),q=p&&p.existencia-apartadoDe(p);return [p?cuanto(f.datos.cantidad,p):numero(f.datos.cantidad),[f.datos.producto,p&&(q<0?`Hay ${cuanto(p.existencia,p)}: no alcanza para todo lo apartado`:`Quedan libres ${cuanto(q,p)}`),f.hasta&&`Hasta el ${fechaDia(f.hasta)}. ${cuando(f.hasta)}`]]},mas:hecha('Ya se entregó')},
  lote:{uno:'Lote',otros:'Lotes con vencimiento',nueva:'Agregar lote',nota:'Para aceites, sellantes y químicos que se vencen.',campos:f=>[['producto','Producto','texto',{req:true,lista:'lproductos',valor:f?.datos.producto}],['lote','Número de lote','texto',{req:true,max:60,valor:f?.datos.lote}],['cantidad','Cantidad','numero',{min:.01,paso:.01,max:99999,valor:f?.datos.cantidad}],['hasta','Vence','fecha',{req:true,valor:f?.hasta}]],titulo:d=>('Lote '+d.lote+': '+d.producto).slice(0,120),
    ver:f=>[fechaDia(f.hasta),[f.datos.cantidad&&'Cantidad: '+numero(f.datos.cantidad),cuando(f.hasta)]],mas:hecha('Ya se acabó')},
  porpagar:{uno:'Cuenta por pagar',otros:'Cuentas por pagar',nueva:'Nueva cuenta por pagar',nota:'Lo que la empresa debe a proveedores y servicios. Si sale de la caja, anótelo también en Gastos.',campos:f=>[['titulo','A quién','texto',{req:true,lista:'lproveedores',valor:f?.titulo}],['valor','Valor','numero',{req:true,min:1,valor:f?.datos.valor}],['factura','Factura o recibo','texto',{max:60,valor:f?.datos.factura}],['hasta','Pagar antes del','fecha',{req:true,valor:f?.hasta}],['nota','Nota','texto',{max:300,valor:f?.datos.nota}]],
    ver:f=>[pesos(f.datos.valor),[f.datos.factura&&'Factura '+f.datos.factura,`${fechaDia(f.hasta)}. ${cuando(f.hasta)}`,f.datos.nota]],mas:hecha('Ya se pagó')},
  plan:{uno:'Plan de pagos',otros:'Planes de pago',nueva:'Nuevo plan de pagos',nota:'Recuerda las cuotas acordadas. El dinero recibido se anota en la orden, como siempre.',campos:f=>[['titulo','Cliente','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['telefono','Teléfono','tel',{req:true,valor:f?.datos.telefono}],['valor','Valor de cada cuota','numero',{req:true,min:1,valor:f?.datos.valor}],['cuotas','Cuotas que faltan','numero',{req:true,min:1,max:60,valor:f?.datos.cuotas}],['hasta','Próxima cuota','fecha',{req:true,valor:f?.hasta||masMeses(HOY(),1)}],['nota','Nota','texto',{max:300,valor:f?.datos.nota}]],
    ver:f=>[pesos(f.datos.valor),[`Faltan ${f.datos.cuotas} ${f.datos.cuotas===1?'cuota':'cuotas'}: ${pesos(f.datos.valor*f.datos.cuotas)}`,`Próxima: ${fechaDia(f.hasta)}. ${cuando(f.hasta)}`,f.datos.nota]],
    mas:f=>[boton('Pagó la cuota',()=>intentar(()=>guardarFicha(f,f.datos.cuotas>1?{hasta:masMeses(f.hasta,1),datos:{...f.datos,cuotas:f.datos.cuotas-1}}:{estado:'cerrada',datos:{...f.datos,cuotas:0}}),'Cuota anotada. No olvide registrar el pago en la orden.'),'fuerte'),wa(f.datos.telefono,`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS. Su próxima cuota es de ${pesos(f.datos.valor)} para el ${fechaDia(f.hasta)}.`)]},
  credito:{uno:'Límite de crédito',otros:'Límites de crédito',nueva:'Poner límite de crédito',nota:'Avisa en Pendientes cuando un cliente debe más de lo permitido.',campos:f=>[['titulo','Cliente','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['valor','Puede deber hasta','numero',{req:true,min:1,valor:f?.datos.valor}]],
    ver:f=>{const d=debeDe(f.titulo);return [pesos(f.datos.valor),[`Debe ${pesos(d)}`,d>f.datos.valor?'Pasó el límite por '+pesos(d-f.datos.valor):'Le quedan '+pesos(f.datos.valor-d)]]},dibuja:f=>[barraDe(debeDe(f.titulo)/f.datos.valor)]},
  vehiculo:{uno:'Vehículo',otros:'Vehículos',nueva:'Agregar vehículo',campos:f=>[['titulo','Placa','texto',{req:true,max:20,valor:f?.titulo}],['marca','Marca y modelo','texto',{max:80,valor:f?.datos.marca}],['soat','Vence el SOAT','fecha',{valor:f?.datos.soat}],['tecno','Vence la tecnomecánica','fecha',{valor:f?.datos.tecno}],['km','Kilómetros hoy','numero',{max:9999999,valor:f?.datos.km}],['aceite','Cambiar aceite a los (km)','numero',{max:9999999,valor:f?.datos.aceite}]],arma:d=>({...d,hasta:cerca(d.soat,d.tecno)}),
    ver:f=>[f.datos.km!=null?numero(f.datos.km)+' km':'',[f.datos.marca,f.datos.soat&&`SOAT: ${fechaDia(f.datos.soat)}. ${cuando(f.datos.soat)}`,f.datos.tecno&&`Tecnomecánica: ${fechaDia(f.datos.tecno)}. ${cuando(f.datos.tecno)}`,f.datos.aceite&&(f.datos.km>=f.datos.aceite?'Ya le toca cambio de aceite':`Aceite a los ${numero(f.datos.aceite)} km`)]]},
  tarea:{uno:'Tarea',otros:'Tareas del equipo',nueva:'Nueva tarea',nota:'Cada persona ve las suyas en «Jornada y tareas».',campos:f=>[['titulo','Qué hay que hacer','texto',{req:true,valor:f?.titulo}],['persona_id','Quién','lista',{de:gente(),req:true,valor:f?.persona_id}],['hasta','Para cuándo','fecha',{valor:f?.hasta||HOY()}],['nota','Detalle','largo',{max:600,valor:f?.datos.nota}]],
    ver:f=>[f.hasta?cuando(f.hasta):'',[nombreDe(f.persona_id),f.datos.nota]],mas:hecha('Ya está hecha'),propia:hecha('Ya la hice')},
  anticipo:{uno:'Anticipo',otros:'Anticipos y préstamos',nueva:'Nuevo anticipo o préstamo',nota:'Solo lo ven la administración y el empleado.',campos:f=>[['persona_id','Empleado','lista',{de:gente(),req:true,valor:f?.persona_id}],['valor','Valor','numero',{req:true,min:1,valor:f?.datos.valor}],['fecha','Fecha','fecha',{req:true,valor:f?.fecha||HOY()}],['nota','Cómo se descuenta','texto',{max:300,valor:f?.datos.nota}]],titulo:()=>'Anticipo',
    ver:f=>[pesos(f.datos.valor),[nombreDe(f.persona_id),fechaDia(f.fecha),f.datos.nota]],mas:hecha('Ya se descontó')},
  dotacion:{fija:true,uno:'Entrega de dotación',otros:'Dotación entregada',nueva:'Entregar dotación',nota:'El empleado firma en esta pantalla. Lo firmado no se puede cambiar.',campos:()=>[['persona_id','Empleado','lista',{de:gente(),req:true}],['titulo','Qué se entrega','texto',{req:true,guia:'Botas, guantes y casco'}],['fecha','Fecha','fecha',{req:true,valor:HOY()}],['trazo','Firma de quien recibe','firma']],
    ver:f=>[fechaDia(f.fecha),[nombreDe(f.persona_id)]],dibuja:f=>[svg('svg',{class:'firma',viewBox:'0 0 300 130',role:'img','aria-label':'Firma de quien recibió'},svg('path',{d:f.datos.trazo}))]},
  charla:{uno:'Charla',otros:'Charlas de seguridad',nueva:'Nueva charla de seguridad',campos:f=>[['titulo','Tema','texto',{req:true,valor:f?.titulo}],['fecha','Fecha','fecha',{req:true,valor:f?.fecha||HOY()}],['dicta','Quién la dio','texto',{max:100,valor:f?.datos.dicta??miNombre}],['asisten','Quiénes asistieron','largo',{max:1500,valor:f?.datos.asisten??Object.values(gente()).join(', ')}],['nota','Qué se dijo','largo',{max:1000,valor:f?.datos.nota}]],
    ver:f=>[fechaDia(f.fecha),[f.datos.dicta&&'La dio '+f.datos.dicta,f.datos.asisten&&'Asistieron: '+f.datos.asisten,f.datos.nota]]},
  accidente:{uno:'Reporte',otros:'Accidentes y riesgos',nueva:'Reportar un accidente o riesgo',nota:'Si hay alguien herido, primero llame al 123 y a la ARL. Este reporte solo lo ven la administración y quien lo hace.',campos:f=>[['titulo','Qué pasó','texto',{req:true,valor:f?.titulo}],['clase','Qué fue','lista',{de:SUCESO,valor:f?.datos.clase}],['fecha','Fecha','fecha',{req:true,valor:f?.fecha||HOY()}],['lugar','Dónde','texto',{req:true,max:120,valor:f?.datos.lugar}],['detalle','Cómo pasó y qué se hizo','largo',{max:1500,valor:f?.datos.detalle}]],arma:d=>({...d,persona_id:miId}),
    ver:f=>[SUCESO[f.datos.clase],[`${fechaDia(f.fecha)} · ${f.datos.lugar}`,'Reportó '+(nombreDe(f.creado_por)||'el equipo'),f.datos.detalle]],mas:hecha('Ya se atendió')}
});

// ---------- Una lista con selector para no llenar la pantalla de botones ----------
const LEE_TECNICO=['torno','pieza','labor','plantilla','plano','kit','anticipo','dotacion','charla','accidente','tarea'];
function pintarGrupo(g){
  const s=g.querySelector('select'),l=g.dataset.grupo.split(',').filter(t=>(t!=='vehiculo'||tiene('gastos'))&&(jefe()||(rol==='recepcion'?escribe(t)||['anticipo','dotacion','accidente'].includes(t):LEE_TECNICO.includes(t)))),t=l.includes(s.value)?s.value:l[0];
  g.hidden=!t;if(!t)return;
  opciones(s,Object.fromEntries(l.map(k=>[k,`${FICHA[k].otros} (${deTipo(k).length})`])));s.value=t;
  const c=FICHA[t],b=g.querySelector('.fuerte');b.textContent=c.nueva;b.hidden=!crea(t);
  g.querySelector('.nota').textContent=c.nota||'';g.querySelector('.nota').hidden=!c.nota;
  const f=[...porDias(g.closest('section').id,deTipo(t),fechasFicha,'grupo')].sort(['charla','accidente','dotacion','anticipo'].includes(t)?(a,b)=>a.fecha<b.fecha?1:-1:(a,b)=>(a.hasta||a.fecha||'9')<(b.hasta||b.fecha||'9')?-1:1);
  g.querySelector('.lista').replaceChildren(...f.length?f.slice(0,80).map(x=>{const y=filaFicha(x),a=c.abre?.(x)||[];if(a.length){let p=y.querySelector('.par');if(!p)y.append(p=el('div',{className:'par'}));p.prepend(...a)}return y}):[nadaPorDias(g.closest('section').id,'No hay nada en esta lista.')]);
}
document.querySelectorAll('.grupo').forEach(g=>{
  g.querySelector('select').addEventListener('change',()=>pintarGrupo(g));
  g.querySelector('.fuerte').addEventListener('click',()=>pedirFicha(g.querySelector('select').value));
});
function otrosPorVencer(pon,h){
  for(const f of deTipo('porpagar'))if(f.hasta<=suma(h,7))pon(f.hasta,'Por pagar: '+f.titulo,pesos(f.datos.valor),...FICHA.porpagar.mas(f));
  for(const f of deTipo('plan'))if(f.hasta<=suma(h,5))pon(f.hasta,'Cuota de '+f.titulo,pesos(f.datos.valor),...FICHA.plan.mas(f));
  for(const f of deTipo('lote'))if(f.hasta<=suma(h,30))pon(f.hasta,f.titulo,'Se vence el '+fechaDia(f.hasta));
  for(const f of deTipo('vehiculo'))for(const [k,t] of [['soat','SOAT'],['tecno','Tecnomecánica']])if(f.datos[k]&&f.datos[k]<=suma(h,30))pon(f.datos[k],`${t} de ${f.titulo}`,'Vence el '+fechaDia(f.datos[k]));
  for(const f of deTipo('torno'))if(f.hasta&&f.hasta<=suma(h,1))pon(f.hasta,'Torno: '+f.titulo,deCualOrden(f)||nombreDe(f.persona_id));
  for(const f of deTipo('credito')){const d=debeDe(f.titulo);if(d>f.datos.valor)pon(h,`${f.titulo} pasó su límite de crédito`,`Debe ${pesos(d)} y puede deber ${pesos(f.datos.valor)}`)}
}
function pintarPorPagar(){
  if(rol==='tecnico'||!tiene('dinero'))return;
  const l=deTipo('porpagar'),v=x=>total(x,f=>f.datos.valor),h=HOY();
  cifras('#cifrasporpagar',[[corto(v(l)),'Por pagar'],[corto(v(l.filter(f=>f.hasta<h))),'Vencido'],[corto(v(l.filter(f=>f.hasta>=h&&f.hasta<=suma(h,7)))),'Esta semana'],[corto(total(deTipo('plan'),f=>f.datos.valor*f.datos.cuotas)),'Cuotas por recibir']]);
}

// ---------- Jornada: la hora la pone el servidor, no el celular ----------
const hora=t=>new Date(t).toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour:'numeric',minute:'2-digit'});
const jornadas=()=>fichas.filter(f=>f.tipo==='jornada'&&f.estado!=='anulada');
const mapa=l=>ir('Ver lugar',`https://www.google.com/maps?q=${l.a},${l.o}`);
async function marcar(f,b){
  b.disabled=true;b.textContent='Buscando ubicación…';let lugar=null;
  try{const g=await leerGps();lugar={a:g.latitud,o:g.longitud,m:g.precision_m}}catch{/* se marca sin ubicación */}
  if(await intentar(()=>guardarFicha(f,f?{estado:'cerrada',datos:{lugar}}:{tipo:'jornada',titulo:'Jornada',persona_id:miId,datos:{lugar}}),(f?'Salida marcada.':'Entrada marcada.')+(lugar?'':' No se pudo guardar la ubicación.')))return;
  b.disabled=false;b.textContent=f?'Marcar salida':'Marcar entrada';
}
function pintarJornada(){
  const a=jornadas().find(f=>f.persona_id===miId&&f.estado==='activa'),u=jornadas().filter(f=>f.persona_id===miId&&f.datos.sale).slice(0,5),b=boton(a?'Marcar salida':'Marcar entrada',()=>marcar(a,b),'fuerte');
  $('#mijornada').replaceChildren(el('p',{textContent:a?`Entró el ${fechaDia(a.fecha)} a las ${hora(a.datos.entra)}.`:'No tiene una jornada abierta.'}),b,el('p',{className:'nota',textContent:'Al marcar se guardan la hora y el lugar donde está. Los ve la administración.'}),...u.map(f=>el('small',{className:'renglonhora',textContent:`${fechaDia(f.fecha)}: ${hora(f.datos.entra)} a ${hora(f.datos.sale)} · ${duracion(dura(f,0))}`})));
  const t=[...deTipo('tarea'),...deTipo('torno')].filter(f=>f.persona_id===miId).sort((x,y)=>(x.hasta||'9')<(y.hasta||'9')?-1:1);
  $('#mistareas').replaceChildren(...t.length?t.map(filaFicha):[vacio('No tiene tareas pendientes.')]);
  if(jefe())pintarHoras();
}
const dura=(f,almuerzo)=>{const h=(new Date(f.datos.sale)-new Date(f.datos.entra))/36e5;return h>6?Math.max(0,h-almuerzo/60):h};
const lunesDe=f=>suma(f,-((new Date(f).getUTCDay()+6)%7));
// Horas del periodo por persona. Las extra salen de semanas completas (lunes a domingo) que terminan dentro del periodo
function horasEquipo(){
  const d=$('#horasdesde').value,z=$('#horashasta').value,lim=+$('#horassemana').value||42,al=+$('#horasalmuerzo').value||0;if(!d||!z||z<d)return [];
  const m=new Map();for(const f of jornadas()){const p=m.get(f.persona_id)||{id:f.persona_id,lista:[],semanas:new Map()};m.set(f.persona_id,p);
    if(f.fecha>=d&&f.fecha<=z)p.lista.push(f);const s=lunesDe(f.fecha),fin=suma(s,6);if(f.datos.sale&&fin>=d&&fin<=z)p.semanas.set(s,(p.semanas.get(s)||0)+dura(f,al))}
  return [...m.values()].map(p=>({...p,dias:new Set(p.lista.map(f=>f.fecha)).size,horas:p.lista.filter(f=>f.datos.sale).reduce((a,f)=>a+dura(f,al),0),extra:[...p.semanas.values()].reduce((a,h)=>a+Math.max(0,h-lim),0),abiertas:p.lista.filter(f=>!f.datos.sale).length,anticipos:total(deTipo('anticipo').filter(f=>f.persona_id===p.id),f=>f.datos.valor)})).filter(p=>p.lista.length||p.extra).sort((a,b)=>(nombreDe(a.id)||'').localeCompare(nombreDe(b.id)||'','es'));
}
function pintarHoras(){
  const h=HOY();if(!$('#horasdesde').value){const q=+h.slice(8)>15;$('#horasdesde').value=h.slice(0,8)+(q?'16':'01');$('#horashasta').value=q?tramo('mes',h)[1]:h.slice(0,8)+'15'}
  const l=horasEquipo();
  $('#lhoras').replaceChildren(...l.length?l.map(p=>fichita(nombreDe(p.id)||'Usuario retirado',duracion(p.horas),[`${p.dias} ${p.dias===1?'día':'días'} · extra: ${duracion(p.extra)}`,p.abiertas&&`${p.abiertas} sin marcar salida: no ${p.abiertas===1?'suma':'suman'}`,p.anticipos&&'Anticipos por descontar: '+pesos(p.anticipos)],boton('Ver días',()=>verDias(p.id)))):[vacio('Nadie ha marcado jornada en estas fechas.')]);
}
function verDias(id){
  const p=horasEquipo().find(x=>x.id===id);if(!p)return;
  detalle(nombreDe(id)||'Usuario retirado',[['Días',String(p.dias)],['Horas',duracion(p.horas)],['Extra',duracion(p.extra)]],[],el('div',{className:'lista'},...p.lista.sort((a,b)=>a.datos.entra<b.datos.entra?1:-1).map(f=>fichita(fechaDia(f.fecha),f.datos.sale?duracion(dura(f,+$('#horasalmuerzo').value||0)):'Sin salida',[`${hora(f.datos.entra)} a ${f.datos.sale?hora(f.datos.sale):'…'}`,f.datos.corrigio&&'Corrigió '+(nombreDe(f.datos.corrigio)||'la administración'),!f.datos.lugar&&'Sin ubicación al entrar'],...f.datos.lugar?[mapa(f.datos.lugar)]:[],boton('Corregir horas',()=>corregirHoras(f)),boton('Quitar',()=>confirm('¿Quitar esta jornada? Queda guardada como anulada.')&&intentar(async()=>{await guardarFicha(f,{estado:'anulada'});X.close()},'Jornada quitada.'),'peligro')))));
}
const aHora=t=>new Date(new Date(t)-5*36e5).toISOString().slice(11,16);
function corregirHoras(f){
  formulario('Corregir: '+fechaDia(f.fecha),[['entra','Entrada','hora',{req:true,valor:aHora(f.datos.entra)}],['sale','Salida','hora',{req:true,valor:f.datos.sale?aHora(f.datos.sale):''}]],async d=>{
    const e=f.fecha+'T'+d.entra+':00-05:00',s=(d.sale<=d.entra?suma(f.fecha,1):f.fecha)+'T'+d.sale+':00-05:00';
    await guardarFicha(f,{datos:{corrige:'si',entra:e,sale:s}});X.close();
  },{nota:'Queda guardado quién corrigió. Si salió después de medianoche, escriba la hora normal.'});
}
for(const s of ['#horasdesde','#horashasta','#horassemana','#horasalmuerzo'])$(s).addEventListener('change',pintarHoras);
$('#pdfhoras').addEventListener('click',()=>crearArchivo(async()=>{
  const l=horasEquipo(),{H,fin}=await documento('Horas trabajadas',`${fechaDia($('#horasdesde').value)} al ${fechaDia($('#horashasta').value)}`,[['Horas por semana',$('#horassemana').value],['Almuerzo',$('#horasalmuerzo').value+' minutos']]);
  H.titulo('Resumen');if(l.length)H.tabla([{t:'Empleado',w:175},{t:'Días',w:55,a:'d'},{t:'Horas',w:95,a:'d'},{t:'Extra',w:95,a:'d'},{t:'Anticipos',w:95,a:'d',n:true}],l.map(p=>[nombreDe(p.id)||'Usuario retirado',String(p.dias),duracion(p.horas),duracion(p.extra),pesos(p.anticipos)]));else H.parrafo('Nadie marcó jornada en estas fechas.');
  H.parrafo('Es un resumen de lo marcado. No es una liquidación de nómina: falta confirmar recargos, festivos y descuentos.',{t:8.5,c:GRIS});
  return fin(`TODOHIDRAULICOS-horas-${$('#horasdesde').value}`);
},$('#fallo')));

// ---------- Plantillas en la orden y kits en la venta ----------
$('#oplantilla').addEventListener('change',e=>{
  const f=deTipo('plantilla').find(x=>x.id===e.target.value);e.target.value='';if(!f)return;
  for(const [s,t] of [['#odiagnostico',f.datos.diagnostico],['#osolucion',f.datos.solucion]])if(t){const c=$(s);c.value=[c.value.trim(),t].filter(Boolean).join('\n').slice(0,c.maxLength);c.dispatchEvent(new Event('input',{bubbles:true}))}
  tostar('Plantilla agregada. Revise el texto y guarde.');
});
$('#vkit').addEventListener('change',e=>{
  const f=deTipo('kit').find(x=>x.id===e.target.value),caja=$('#itemsv');e.target.value='';if(!f)return;
  for(const i of f.datos.items){const p=producto(i.p);if(!p?.activo||caja.children.length>=30)continue;const libre=[...caja.children].find(r=>!r.querySelector('.d').value.trim()),r=libre||otraV();r.querySelector('.d').value=rotulo(p);r.querySelector('.c').value=i.c;r.querySelector('.v').value=precioHoy(p)??''}
  totalV();
});
function pintarGrupos(){
  document.querySelectorAll('.grupo').forEach(pintarGrupo);pintarPorPagar();pintarJornada();
  for(const [s,caja,t] of [['#oplantilla','#dplantilla','plantilla'],['#vkit','#dkit','kit']]){const l=deTipo(t);$(caja).hidden=!l.length;opciones($(s),Object.fromEntries(l.map(f=>[f.id,f.titulo])),el('option',{value:'',textContent:'Escoja'}))}
}
;
// ===== panel/servicio.js
// Lo que llega de la página: quejas, solicitudes y la tienda de repuestos
let pqr=[];
const CLASEPQR={peticion:'Petición',queja:'Queja',reclamo:'Reclamo',sugerencia:'Sugerencia',trabajo:'Quiere trabajar aquí',llamada:'Pide que lo llamen',pregunta:'Pregunta para la página',volumen:'Precio por volumen',reserva:'Separar un repuesto',capacitacion:'Inscripción a capacitación',convenio:'Convenio para empresa',proveedor:'Quiere ser proveedor',maquina:'Máquina usada',consulta:'Pregunta sobre una orden',recogida:'Recogida de equipo',garantia:'Reporte de garantía',credito:'Solicitud de crédito',referido:'Cliente recomendado',video:'Videollamada',tecnico:'Calificación de una visita',traspaso:'Venta de una máquina',cierre:'Cerró su cuenta',canje:'Cambio de puntos',cancelar:'Cancelar un pedido',falla:'Falla de una máquina',avisame:'Avisar cuando llegue un producto',llegada:'Viene en camino con un equipo'},ESTADOPQR={nueva:'Sin responder',proceso:'En revisión',cerrada:'Respondida'};
const DEPQR=['peticion','queja','reclamo','sugerencia'];
const responderPqr=q=>formulario(`${CLASEPQR[q.clase]} número ${q.numero}`,[['estado','Cómo va','lista',{de:ESTADOPQR,valor:q.estado==='nueva'?'proceso':q.estado}],['respuesta','Respuesta para la persona','largo',{max:2000,valor:q.respuesta||''}]],async d=>{
  if(d.estado==='cerrada'&&!d.respuesta)throw Object.assign(new Error('falta_respuesta'),{estado:400});
  const n=await cambiarFila('pqr',q.id,{estado:d.estado,respuesta:d.respuesta||null,...q.publicado&&d.estado!=='cerrada'&&{publicado:false}});pqr=pqr.map(y=>y.id===n.id?n:y);
},{nota:q.portal_id?'El cliente ve esta respuesta en su cuenta en línea.':'La persona ve esta respuesta en la página con su número y su teléfono.'});
function pintarServicio(){
  if(rol==='tecnico')return;
  const v=$('#verbuzon').value,l=porDias('buzon',pqr,q=>q.creada_en).filter(q=>v==='abiertas'?q.estado!=='cerrada'&&q.clase!=='trabajo':v==='cerrada'?q.estado==='cerrada'&&q.clase!=='trabajo':v==='quejas'?DEPQR.includes(q.clase):v==='cuenta'?!!q.portal_id:q.clase===v),cual=q=>`${CLASEPQR[q.clase]} número ${q.numero}`;
  $('#lbuzon').replaceChildren(...l.length?l.slice(0,100).map(q=>fichita(q.nombre,`N.º ${q.numero}`,[`${CLASEPQR[q.clase]} · ${ESTADOPQR[q.estado]} · ${momento(q.creada_en)}`,[q.telefono,q.correo,q.orden&&'Orden '+q.orden].filter(Boolean).join(' · '),q.mensaje,...datosPqr(q),q.publicado&&'Está a la vista en la página',q.respuesta&&'Respuesta: '+q.respuesta],boton(q.respuesta?'Cambiar respuesta':'Responder',()=>responderPqr(q)),...botonesPqr(q),wa(q.telefono,`Hola, ${q.nombre}. Le escribimos de TODOHIDRAULICOS por su mensaje: ${cual(q)}.${q.respuesta?' '+q.respuesta:''}`))):[nadaPorDias('buzon',v==='cerrada'?'Todavía no hay respuestas.':v==='abiertas'?'No hay mensajes sin responder.':'Nadie ha escrito por esto todavía.')]);
}
$('#verbuzon').addEventListener('input',pintarServicio);

// Tienda: nada sale en la página hasta que alguien lo marque aquí
async function publicarEnTienda(l,si){
  const ids=l.map(p=>p.id);await api('POST','/rest/v1/rpc/publicar_productos',{p_ids:ids,p_si:si});productos=productos.map(p=>ids.includes(p.id)?{...p,publicado:si}:p);
}
let listaTienda=[];
function botonTienda(l,filtro){
  listaTienda=l;const b=$('#todostienda');b.hidden=rol==='tecnico'||!l.length||!['web','noweb'].includes(filtro);
  b.textContent=filtro==='web'?`Quitar ${l.length===1?'este producto':'estos '+l.length} de la tienda`:`Mostrar ${l.length===1?'este producto':'estos '+l.length} en la tienda`;b.dataset.si=filtro==='noweb'?'1':'';
}
$('#todostienda').addEventListener('click',()=>{const l=listaTienda,si=!!$('#todostienda').dataset.si;if(confirm(si?`¿Mostrar ${l.length} en la tienda de la página? Todos podrán ver el nombre y el precio de venta.`:`¿Quitar ${l.length} de la tienda de la página?`))intentar(()=>publicarEnTienda(l,si),si?'Ya salen en la tienda.':'Ya no salen en la tienda.')});
$('#enlatienda').addEventListener('click',()=>{const p=producto(productoAbierto);enG(()=>publicarEnTienda([p],!p.publicado).then(()=>{}),p.publicado?'Ya no sale en la tienda.':'Ya sale en la tienda de la página.')});
;
// ===== panel/calculos.js
// Ayudas que calculan con lo que ya está guardado: ruta, kilómetros, conteo, proveedores, retenciones, banco y resumen de la semana

// ---------- Resumen de la semana pasada, de lunes a domingo ----------
ANALISIS.semana=['Resumen de la semana pasada','De lunes a domingo. Se compara con la semana anterior.',()=>{
  const [i]=tramo('semana',HOY()),una=n=>{
    const a=suma(i,-7*n),z=suma(a,6),en=x=>!!x&&enBogota(x)>=a&&enBogota(x)<=z;
    return {a,z,entro:total(ingresos().filter(p=>en(p.creado_en))),gasto:total(gastos.filter(g=>!g.anulado_en&&g.fecha>=a&&g.fecha<=z)),llegaron:ordenes.filter(o=>o.estado!=='anulado'&&en(o.creada_en)).length,salieron:ordenes.filter(o=>o.estado==='entregado'&&en(o.entregada_en)).length,visitas:visitas.filter(v=>v.estado==='terminada'&&v.fecha>=a&&v.fecha<=z).length};
  },s=una(1),b=una(2),filas=[['Dinero recibido',pesos(s.entro),pesos(b.entro)],['Gastos',pesos(s.gasto),pesos(b.gasto)],['Equipos recibidos',String(s.llegaron),String(b.llegaron)],['Equipos entregados',String(s.salieron),String(b.salieron)],['Visitas terminadas',String(s.visitas),String(b.visitas)],['Equipos atrasados hoy',String(ordenes.filter(atrasada).length),''],['Le deben a la empresa hoy',pesos(total(deudas(),x=>x.saldo)),'']];
  const titulo=`Semana del ${fechaDia(s.a)} al ${fechaDia(s.z)}`;
  return {fijo:true,cifras:[[corto(s.entro),'Recibido'],[corto(s.gasto),'Gastos'],[s.salieron,'Entregados'],[s.visitas,'Visitas']],lista:filas.map(([t,x,y])=>fichita(t,x,y?['Semana anterior: '+y]:[])),tabla:[['Dato','Esta semana','Semana anterior'],filas],nada:'',
    botones:[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent([`TODOHIDRAULICOS · ${titulo}`,'',...filas.map(([t,x])=>`${t}: ${x}`)].join('\n')))]};
}];
temasAnalisis();

// ---------- Ruta: la parada más cercana primero ----------
function paradasDe(){
  const f=$('#fecharuta').value||HOY(),q=rol==='tecnico'?'':$('#quienruta').value,mio=x=>x.fecha===f&&(!q||x.responsable_id===q);
  return [...visitas.filter(x=>mio(x)&&x.estado==='confirmada').map(x=>({t:x.nombre,d:`Visita de las ${HORAS[x.hora]}`,h:x.hora,l:x.lugar,latitud:x.latitud,longitud:x.longitud,equipo:x.equipo,falla:x.falla})),...pedidos.filter(x=>mio(x)&&x.estado==='pendiente'&&x.direccion).map(x=>({t:x.cliente,d:'Entrega '+pd(x),l:x.direccion,latitud:null,longitud:null}))];
}
const puntoDe=x=>x.latitud!=null?`${x.latitud},${x.longitud}`:x.l+', Huila, Colombia';
function ordenarParadas(desde,l){
  const quedan=l.filter(x=>x.latitud!=null),sinGps=l.filter(x=>x.latitud==null),o=[];let aqui=desde;
  while(quedan.length){let m=0;quedan.forEach((x,i)=>{if(metros(aqui,x)<metros(aqui,quedan[m]))m=i});const [x]=quedan.splice(m,1);o.push({...x,km:metros(aqui,x)/1000});aqui=x}
  return [...o,...sinGps];
}
$('#ordenarruta').addEventListener('click',async e=>{
  const b=e.currentTarget,l=paradasDe();if(!l.length){tostar('No hay visitas confirmadas ni entregas para ese día.');return}
  b.disabled=true;let g;try{g=await leerGps()}catch{tostar(SINGPS)}b.disabled=false;if(!g)return;
  const o=ordenarParadas(g,l),van=o.slice(0,10).map(puntoDe),horas=o.filter(x=>x.h).map(x=>x.h),choca=horas.some((h,i)=>i&&h<horas[i-1]);
  detalle('Ruta más corta',[],[ir('Abrir en Google Maps',`https://www.google.com/maps/dir/?api=1&origin=${g.latitud},${g.longitud}&destination=${encodeURIComponent(van.at(-1))}${van.length>1?'&waypoints='+encodeURIComponent(van.slice(0,-1).join('|')):''}`)],
    el('p',{className:'nota',textContent:(choca?'Atención: este orden no coincide con las horas acordadas. Avise a los clientes antes de cambiarlo. ':'')+'La distancia es en línea recta. Las direcciones sin GPS quedan de últimas.'}),
    el('div',{className:'lista'},...o.map((x,i)=>fichita(`${i+1}. ${x.t}`,x.km!=null?`${numero(Math.round(x.km*10)/10)} km`:'Sin GPS',[x.d,x.l]))));
});
// Qué llevar: lo básico, y los repuestos que le sirven a cada máquina según «Herramientas y compatibles»
const LLEVAR=['Caja de herramientas','Manómetros y acoples','Mangueras y racores de repuesto','Aceite hidráulico','Sellos y empaques','Trapos y recipiente para el aceite usado','Casco, guantes, gafas y botas','Botiquín y extintor','Celular cargado y documentos del vehículo'];
$('#quellevar').addEventListener('click',()=>{
  const f=$('#fecharuta').value||HOY(),v=paradasDe().filter(x=>x.equipo),k='th-llevar-'+f;let ya;try{ya=new Set(JSON.parse(sessionStorage.getItem(k)||'[]'))}catch{ya=new Set()}
  const sirve=[...new Set(v.flatMap(x=>deTipo('compatible').filter(c=>{const m=plano(c.titulo),q=plano(x.equipo);return m.includes(q)||q.includes(m)}).map(c=>c.datos.producto)))],l=[...LLEVAR,...sirve];
  detalle('Lista para llevar',[['Día',fechaDia(f)],['Visitas',v.map(x=>`${x.t}: ${x.equipo}`).join(', ')]],[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(`Lista para llevar el ${fechaDia(f)}\n\n`+l.map(x=>'☐ '+x).join('\n')))],
    ...l.map(t=>{const c=el('input',{type:'checkbox',checked:ya.has(t)});c.addEventListener('change',()=>{if(c.checked)ya.add(t);else ya.delete(t);sessionStorage.setItem(k,JSON.stringify([...ya]))});return el('label',{className:'permiso'},c,el('span',{textContent:t}))}));
});
// Ayuda en carretera o en una finca: primero la línea de emergencias, y la ubicación por WhatsApp
$('#pedirayuda').addEventListener('click',()=>{
  const p=el('p',{className:'nota',textContent:'Buscando su ubicación…'}),caja=el('div',{className:'par'});
  const poner=t=>caja.replaceChildren(ir('Enviar aviso por WhatsApp','https://wa.me/573158540467?text='+encodeURIComponent(t)));
  const yo=$('#yo').textContent||'del equipo';poner(`NECESITO AYUDA. Soy ${yo}. No pude leer mi ubicación.`);
  detalle('Pedir ayuda',[],[ir('Llamar al 123','tel:123'),ir('Llamar a la oficina','tel:+573208542694')],caja,p);
  leerGps().then(g=>{poner(`NECESITO AYUDA. Soy ${yo}. Estoy aquí: https://www.google.com/maps?q=${g.latitud},${g.longitud}`);p.textContent=`Ubicación lista (±${g.precision_m} m). El mensaje se envía cuando usted lo confirme en WhatsApp.`},()=>{p.textContent=SINGPS});
});

// ---------- Costo por kilómetro del mes ----------
$('#costokm').addEventListener('click',async e=>{
  const b=e.currentTarget,[i,z]=tramo('mes',HOY()),r=recorridos.filter(x=>x.fin&&enBogota(x.inicio)>=i&&enBogota(x.inicio)<=z).slice(0,100);
  b.disabled=true;let km=0;
  try{
    const l=r.length?await traer(`/rest/v1/ubicaciones?select=recorrido_id,latitud,longitud,precision_m&recorrido_id=in.(${r.map(x=>x.id).join()})&order=recorrido_id,tomada_en,id`):[];
    const s=l.filter(p=>p.precision_m==null||p.precision_m<=200);s.forEach((p,k)=>{if(k&&s[k-1].recorrido_id===p.recorrido_id)km+=metros(s[k-1],p)/1000});
  }catch(x){tostar(mensaje(x));b.disabled=false;return}
  b.disabled=false;
  const de=c=>total(gastos.filter(g=>!g.anulado_en&&g.categoria===c&&g.fecha>=i&&g.fecha<=z)),c=de('combustible'),p=de('peajes');
  detalle('Costo por kilómetro',[['Periodo',`${fechaDia(i)} al ${fechaDia(z)}`],['Recorridos terminados',String(r.length)],['Kilómetros con GPS',numero(Math.round(km*10)/10)],['Combustible',pesos(c)],['Peajes y parqueo',pesos(p)],['Cada kilómetro cuesta',km>=1?pesos((c+p)/km):'Todavía no hay kilómetros suficientes']],[],el('p',{className:'nota',textContent:'Solo cuenta los kilómetros que se recorrieron con «Compartir mi recorrido». Si faltan recorridos, el costo sale más alto de lo real.'}));
});

// ---------- Conteo del inventario por zonas ----------
$('#contarzona').addEventListener('click',()=>{
  const act=productos.filter(p=>p.activo),zonas=[...new Set(act.map(p=>p.ubicacion||''))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));if(!act.length){tostar('Todavía no hay productos.');return}
  const s=el('select',{},...zonas.map(t=>el('option',{value:t,textContent:`${t||'Sin lugar escrito'} (${act.filter(p=>(p.ubicacion||'')===t).length})`}))),lista=el('div',{className:'lista'}),nota=el('p',{className:'nota'});nota.setAttribute('role','status');
  let campos=[];
  const pinta=()=>{nota.textContent='';campos=act.filter(p=>(p.ubicacion||'')===s.value).map(p=>({p,i:el('input',{type:'number',inputMode:'decimal',min:'0',max:'99999',step:'0.01',placeholder:'Contado'})}));lista.replaceChildren(...campos.map(({p,i})=>el('label',{},rotulo(p),i)))};
  s.addEventListener('change',pinta);pinta();
  const guarda=boton('Guardar conteo',async()=>{
    const l=campos.filter(x=>x.i.value!=='');if(!l.length){nota.textContent='Escriba cuánto contó de al menos un producto.';return}
    if(l.some(x=>!x.i.checkValidity())){nota.textContent='Revise las cantidades.';return}
    guarda.disabled=true;let n=0,igual=0;const dif=[];
    try{for(const {p,i} of l){const hay=producto(p.id).existencia,c=+i.value;if(c===hay)igual++;else{await mover({producto_id:p.id,tipo:'conteo',cantidad:c,nota:('Conteo por zona: '+(s.value||'sin lugar')).slice(0,200)});n++;dif.push(`${p.nombre}: había ${numero(hay)}, se contó ${numero(c)}`)}i.value=''}nota.textContent=`${igual} ${igual===1?'cuadró':'cuadraron'} y ${n} ${n===1?'se corrigió':'se corrigieron'}. ${dif.join('. ')}`}
    catch(x){nota.textContent=`Se guardaron ${n}. ${mensaje(x)}`}
    guarda.disabled=false;pintar();
  },'fuerte');
  detalle('Contar por zonas',[],[],el('div',{className:'lista'},el('label',{},'Dónde está contando',s)),el('p',{className:'nota',textContent:'Escriba lo que contó. Lo que deje vacío no cambia.'}),lista,el('div',{className:'par ajusta'},guarda),nota);
});

// ---------- Comparar proveedores por el costo de cada compra recibida ----------
$('#compararprov').addEventListener('click',()=>{
  const m=new Map();
  for(const f of fichas.filter(x=>x.tipo==='compra'&&x.estado!=='anulada').sort((a,b)=>a.creado_en<b.creado_en?-1:1))for(const i of f.datos.items||[])if(i.v>0&&producto(i.p)){const x=m.get(i.p)||new Map();x.set(f.titulo,{v:i.v,en:f.creado_en});m.set(i.p,x)}
  const l=[...m].map(([p,x])=>({p:producto(p),o:[...x].map(([t,y])=>({t,...y})).sort((a,b)=>a.v-b.v)})).sort((a,b)=>b.o.length-a.o.length||a.p.nombre.localeCompare(b.p.nombre,'es'));
  detalle('Comparar proveedores',[],[],el('p',{className:'nota',textContent:'Se compara el último costo que cobró cada proveedor en las compras guardadas.'}),el('div',{className:'lista'},...l.length?l.slice(0,100).map(({p,o})=>fichita(rotulo(p),pesos(o[0].v),[o.length>1?`Más barato: ${o[0].t}. Ahorra ${pesos(o.at(-1).v-o[0].v)} por ${UNIDADES[p.unidad][0]}.`:'Solo lo ha comprado en un sitio.',...o.map(x=>`${x.t}: ${pesos(x.v)} (${fechaDia(enBogota(x.en))})`)])):[vacio('Todavía no hay compras con costo.')]));
});

// ---------- IVA y retenciones: los porcentajes los pone la empresa ----------
$('#retenciones').addEventListener('click',()=>{
  let v;try{v=JSON.parse(localStorage.getItem('th-retenciones'))||{}}catch{v={}}
  const c=(k,t,x={})=>{const i=el('input',{type:'number',inputMode:'decimal',min:'0',max:'100',step:'0.001',value:v[k]??'',...x});return [k,i,el('label',{},t,i)]},l=[c('base','Valor antes de IVA',{max:'99999999999',step:'1',value:''}),c('iva','IVA (%)',{value:v.iva??19}),c('fuente','Retención en la fuente (%)'),c('reteiva','Retención de IVA (% del IVA)'),c('ica','Retención de ICA (por mil)')],sale=el('dl',{});sale.setAttribute('aria-live','polite');
  const calcula=()=>{
    const d=Object.fromEntries(l.map(([k,i])=>[k,+i.value||0]));if(l.some(([,i])=>!i.checkValidity())){sale.replaceChildren(vacio('Revise los números.'));return}
    const iva=Math.round(d.base*d.iva/100),f=Math.round(d.base*d.fuente/100),r=Math.round(iva*d.reteiva/100),a=Math.round(d.base*d.ica/1000);
    localStorage.setItem('th-retenciones',JSON.stringify({iva:d.iva,fuente:d.fuente,reteiva:d.reteiva,ica:d.ica}));
    sale.replaceChildren(...[['IVA',iva],['Total de la factura',d.base+iva],['Retención en la fuente','−'+pesos(f)],['Retención de IVA','−'+pesos(r)],['Retención de ICA','−'+pesos(a)],['Lo que le pagan',d.base+iva-f-r-a]].map(([t,x])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:typeof x==='number'?pesos(x):x}))));
  };
  for(const [,i] of l)i.addEventListener('input',calcula);
  detalle('IVA y retenciones',[],[],el('div',{className:'lista'},...l.map(x=>x[2])),sale,el('p',{className:'nota',textContent:'Los porcentajes dependen del trabajo, del cliente y del municipio. Pídaselos a su contador. Este celular los recuerda para la próxima vez.'}));calcula();
});

// ---------- Revisar el banco: cada consignación contra los pagos guardados ----------
const PLATAB=/valor|cr[eé]dito|abono|ingreso|consignaci/i;
function fechaBanco(t){
  if(typeof t==='number')return t>30000&&t<80000?clave(new Date(Date.UTC(1899,11,30)+Math.floor(t)*DIA)):null;
  let m=String(t).match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);if(m)m=[m[1],m[2],m[3]];else{m=String(t).match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);if(!m)return null;m=[m[3],m[2],m[1]]}
  const f=`${m[0]}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}`;return isNaN(new Date(f))||clave(new Date(f))!==f?null:f;
}
function cruzarBanco(filas){
  const c=filas.findIndex(f=>f.some(x=>/fecha/i.test(x))&&f.some(x=>PLATAB.test(x)));if(c<0)throw new Error('columnas');
  const cab=filas[c],kf=cab.findIndex(x=>/fecha/i.test(x)),kv=[/cr[eé]dito|abono|ingreso|consignaci/i,/valor/i].map(r=>cab.findIndex(x=>r.test(x))).find(k=>k>=0),kd=cab.findIndex(x=>/descrip|detalle|concepto|referencia/i.test(x));
  const l=filas.slice(c+1).map(f=>({f:fechaBanco(f[kf]??''),v:Math.round(aNumero(f[kv]??'')),d:kd<0?'':String(f[kd]??'')})).filter(x=>x.f&&x.v>0),libres=ingresos().filter(p=>p.medio!=='efectivo').map(p=>({p,f:enBogota(p.creado_en)}));
  for(const x of l){const o=libres.filter(y=>!y.usado&&y.p.valor===x.v&&Math.abs(diasEntre(x.f,y.f))<=3).sort((a,b)=>Math.abs(diasEntre(x.f,a.f))-Math.abs(diasEntre(x.f,b.f)))[0];if(o){o.usado=true;x.p=o.p}}
  const fs=l.map(x=>x.f).sort();return {l,faltan:libres.filter(y=>!y.usado&&fs.length&&y.f>=fs[0]&&y.f<=fs.at(-1))};
}
$('#revisarbanco').addEventListener('click',()=>$('#archivobanco').click());
$('#archivobanco').addEventListener('change',async e=>{
  const a=e.target.files[0];e.target.value='';if(!a)return;
  let r;try{r=cruzarBanco(await filasDe(a))}catch(x){tostar({columnas:'El archivo debe tener una columna «Fecha» y una «Valor» o «Crédito».',grande:'El archivo es muy grande. Descargue solo un mes.'}[x.message]||'No se pudo leer el archivo. Descárguelo del banco como Excel (.xlsx) o CSV.');return}
  const sin=r.l.filter(x=>!x.p),pinta=(l,n)=>el('div',{className:'lista'},...l.length?l.slice(0,100):[vacio(n)]);
  detalle('Revisar el banco',[['Entraron al banco',`${r.l.length} por ${pesos(total(r.l,x=>x.v))}`],['Coinciden con un pago',String(r.l.length-sin.length)]],[],
    el('p',{className:'nota',textContent:'Se comparan el valor exacto y la fecha, con 3 días de margen. El archivo no se guarda ni se cambia ningún pago.'}),
    el('h3',{textContent:`En el banco, sin pago guardado (${sin.length})`}),pinta(sin.map(x=>fichita(x.d||'Consignación',pesos(x.v),[fechaDia(x.f)])),'Todo lo del banco está guardado.'),
    el('h3',{textContent:`Guardados, sin aparecer en el banco (${r.faltan.length})`}),pinta(r.faltan.map(({p,f})=>{const o=ordenes.find(y=>y.id===p.orden_id);return fichita(o?`${ot(o)} · ${o.nombre}`:'Venta',pesos(p.valor),[`${fechaDia(f)} · ${MEDIOS[p.medio]}`],...o?[boton('Abrir '+ot(o),()=>{X.close();fichaOrden(o.id)})]:[])}),'Todos los pagos aparecen en el banco.'));
});
;
// ===== panel/orden.js
// Lo que pasa alrededor de una orden: mensajes, pausas, dibujo sobre fotos, cotizaciones perdidas, precio por cliente y dispositivos conectados

// ---------- Mensajes del equipo en la orden ----------
function pintarMensajes(o){
  const l=suyas(o).filter(a=>a.tipo==='mensaje').sort((a,b)=>a.creado_en<b.creado_en?-1:1);
  $('#tmensajes').textContent=l.length?`Mensajes del equipo (${l.filter(a=>!a.anulado_en).length})`:'Mensajes del equipo';
  $('#lmensajes').replaceChildren(...l.length?l.slice(-60).map(a=>filaActa(a,o)):[vacio('Escriba aquí lo que el equipo debe saber de este trabajo.')]);
}
$('#fmensaje').addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.currentTarget,b=f.querySelector('button'),texto=f.texto.value.trim(),o=orden1();if(!texto||!o||b.disabled)return;
  b.disabled=true;
  if(await intentar(()=>nuevaActa('mensaje',o,null,{texto}),'',$('#avisomensaje')))f.reset();
  b.disabled=false;
});

// ---------- Trabajo en pausa ----------
const pausaDe=o=>actas.find(a=>a.tipo==='pausa'&&a.orden_id===o.id&&!a.anulado_en&&!a.datos.fin);
ANALISIS.pausas=['Por qué se para el trabajo','Suma el tiempo de cada pausa que empezó en el periodo.',([i,z])=>{
  const l=actas.filter(a=>a.tipo==='pausa'&&!a.anulado_en&&enBogota(a.creado_en)>=i&&enBogota(a.creado_en)<=z),g=Object.entries(PAUSA).map(([k,t])=>({t,l:l.filter(a=>a.datos.motivo===k)})).filter(x=>x.l.length).map(x=>({...x,h:x.l.reduce((s,a)=>s+horas(a),0)})).sort((a,b)=>b.h-a.h),abiertas=ordenes.filter(o=>enTaller(o)&&pausaDe(o)).length;
  return {cifras:[[l.length,'Pausas'],[duracion(l.reduce((s,a)=>s+horas(a),0)),'Tiempo parado'],[abiertas,'En pausa hoy']],lista:g.map(x=>{const f=fichita(x.t,duracion(x.h),[`${x.l.length} ${x.l.length===1?'vez':'veces'}`]);f.append(barraDe(x.h/(g[0].h||1)));return f}),tabla:[['Motivo','Veces','Tiempo'],g.map(x=>[x.t,String(x.l.length),duracion(x.h)])],nada:'No hubo pausas en este periodo.'};
}];

// ---------- Cotizaciones que no se vendieron ----------
const PERDIDA={precio:'Le pareció caro',demora:'Se demoraba mucho',otro_taller:'Lo hizo en otro taller',sin_dinero:'No tenía el dinero',no_responde:'No volvió a responder',otro:'Otro motivo'};
function perderCotiza(c){formulario('¿Por qué no aceptó?',[['motivo','Motivo','lista',{de:PERDIDA}]],d=>ponerCotiza(c.id,'rechazada',d.motivo),{nota:`${cz(c)} por ${pesos(c.total)}. Sirve para saber qué mejorar.`})}
ANALISIS.perdidas=['Cotizaciones que no aceptaron','Por el motivo que se marcó al rechazarla.',([i,z])=>{
  const l=cotizas.filter(c=>enBogota(c.creada_en)>=i&&enBogota(c.creada_en)<=z),no=l.filter(c=>c.estado==='rechazada'),si=l.filter(c=>c.estado==='aceptada').length,g=[...Object.entries(PERDIDA),[null,'Sin motivo escrito']].map(([k,t])=>({t,l:no.filter(c=>(c.motivo||null)===k)})).filter(x=>x.l.length).map(x=>({...x,v:total(x.l,c=>c.total)})).sort((a,b)=>b.v-a.v);
  return {cifras:[[l.length,'Enviadas'],[si,'Aceptadas'],[no.length,'No aceptadas'],[corto(total(no,c=>c.total)),'No se vendió']],lista:g.map(x=>{const f=fichita(x.t,pesos(x.v),[`${x.l.length} ${x.l.length===1?'cotización':'cotizaciones'}: ${x.l.slice(0,6).map(cz).join(', ')}`]);f.append(barraDe(x.v/g[0].v));return f}),tabla:[['Motivo','Cotizaciones','Valor'],g.map(x=>[x.t,String(x.l.length),pesos(x.v)])],nada:'No hay cotizaciones rechazadas en este periodo.'};
}];
temasAnalisis();

// ---------- Otro equipo del mismo cliente ----------
function otroEquipo(o){T.close();altaOrden();for(const k of ['nombre','telefono','correo'])FA[k].value=o[k]||'';masFA={relacion:String(o.numero)};verMasFA();$('#viene').textContent=`Otro equipo de ${o.nombre}. Cada equipo queda con su propia orden.`;FA.equipo.focus()}

// ---------- Dibujar sobre una foto. La foto original no cambia: el dibujo se guarda como otra foto ----------
$('#dibujarfoto').addEventListener('click',()=>{
  const id=ordenAbierta,l=[...document.querySelectorAll('#fotos canvas')];if(!l.length){T.querySelector('.error').textContent='Primero agregue una foto.';return}
  if(l.length===1){dibujarSobre(id,l[0]);return}
  detalle('¿Sobre cuál foto?',[],[],el('div',{className:'elegirfoto'},...l.map((c,i)=>{const m=el('canvas',{width:200,height:Math.round(200*c.height/c.width)});m.getContext('2d').drawImage(c,0,0,m.width,m.height);const b=el('button',{type:'button',onclick:()=>dibujarSobre(id,c)},m);b.setAttribute('aria-label',`Foto ${i+1} de ${l.length}`);return b})));
});
function dibujarSobre(id,foto){
  const c=el('canvas',{className:'lienzo',width:foto.width,height:foto.height}),g=c.getContext('2d'),rayas=[],p=el('p',{className:'error'});let r=null;p.setAttribute('role','status');c.setAttribute('role','img');c.setAttribute('aria-label','Foto para dibujar encima');
  const pinta=()=>{g.drawImage(foto,0,0);g.strokeStyle='#ff2d2d';g.lineWidth=Math.max(5,c.width/120);g.lineCap=g.lineJoin='round';for(const y of rayas){g.beginPath();y.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.stroke()}},aqui=e=>{const k=c.getBoundingClientRect();return [(e.clientX-k.left)/k.width*c.width,(e.clientY-k.top)/k.height*c.height]};
  c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);const a=aqui(e);r=[a,a];rayas.push(r);pinta()});
  c.addEventListener('pointermove',e=>{if(r){r.push(aqui(e));pinta()}});
  for(const n of ['pointerup','pointercancel'])c.addEventListener(n,()=>{r=null});
  const guarda=boton('Guardar dibujo',()=>{if(!rayas.length){p.textContent='Marque algo con el dedo.';return}guarda.disabled=true;c.toBlob(f=>{X.close();if(f&&f.size<=2097152)subirFotos(id,[...(faltan.get(id)||[]),{foto:f,lado:9}]);else tostar('No se pudo guardar el dibujo.')},'image/jpeg',.8)},'fuerte');
  pinta();detalle('Marque el daño con el dedo',[],[],c,el('div',{className:'par ajusta'},guarda,boton('Deshacer',()=>{rayas.pop();pinta()})),p);
}

// ---------- Precio especial por cliente ----------
FICHA.tarifa={uno:'Precio por cliente',otros:'Precios por cliente',nueva:'Poner precio a un cliente',nota:'El descuento sale solo en ventas y pedidos cuando se escribe ese nombre. Si hay una promoción mayor, se usa la promoción.',campos:f=>[['titulo','Cliente o empresa','texto',{req:true,lista:'lnombres',valor:f?.titulo}],['porcentaje','Descuento (%)','numero',{req:true,min:.5,max:90,paso:.5,valor:f?.datos.porcentaje}],['nota','Nota','texto',{max:200,valor:f?.datos.nota}]],ver:f=>[`${numero(f.datos.porcentaje)} %`,[f.datos.nota]]};
const tarifaDe=n=>{const q=plano((n||'').trim());return q?Math.max(0,...deTipo('tarifa').filter(f=>plano(f.titulo.trim())===q).map(f=>f.datos.porcentaje)):0};
function repreciar(caja,antes,ahora,sumar){for(const r of $(caja).children){const p=elegido(r.querySelector('.d').value),v=r.querySelector('.v');if(p&&+v.value===precioHoy(p,antes)){const n=precioHoy(p,ahora);if(n!=null)v.value=n}}sumar()}
for(const [f,caja,sumar] of [[FP,'#itemsp',()=>totalP()],[$('#fventa'),'#itemsv',()=>totalV()]]){
  let antes='';f.cliente.addEventListener('change',()=>{const n=f.cliente.value,t=tarifaDe(n);repreciar(caja,antes,n,sumar);if(t&&t!==tarifaDe(antes))tostar(`${n.trim()} tiene ${numero(t)} % de descuento.`);antes=n});f.addEventListener('reset',()=>{antes=''});
}

// ---------- Dispositivos conectados ----------
const aparato=t=>{t=t||'';const n=/Android/.test(t)?'Celular Android':/iPhone|iPad/.test(t)?'iPhone o iPad':/Windows/.test(t)?'Computador con Windows':/Mac OS/.test(t)?'Mac':/Linux/.test(t)?'Computador con Linux':'Otro aparato',b=/Edg\//.test(t)?'Edge':/Firefox\//.test(t)?'Firefox':/Chrome\//.test(t)?'Chrome':/Safari\//.test(t)?'Safari':'';return b?`${n} · ${b}`:n};
$('#dispositivos').addEventListener('click',async()=>{
  let l;try{l=await api('POST','/rest/v1/rpc/mis_sesiones',{})}catch(e){tostar(mensaje(e));return}
  detalle('Dispositivos conectados',[],[],el('p',{className:'nota',textContent:'Son los aparatos donde está abierta su cuenta. Si no reconoce uno, ciérrelo y cambie la contraseña. Al cerrarlo puede tardar hasta una hora en salir.'}),el('div',{className:'lista'},...l.map(s=>fichita(aparato(s.aparato),s.actual?'Este aparato':'',['Entró el '+momento(s.entro),'Último uso: '+momento(s.ultimo)],...s.actual?[]:[boton('Cerrar',()=>confirm('¿Cerrar la cuenta en ese aparato?')&&intentar(async()=>{await api('POST','/rest/v1/rpc/cerrar_sesion',{p_id:s.id});X.close()},'Cerrada en ese aparato.'),'peligro')]))));
});
// Avisa una sola vez en cada aparato cuando la cuenta se abrió en otro
let vistosDe=null;
async function mirarIngresos(){
  if(vistosDe===miId||desconectado||!miId)return;vistosDe=miId;
  try{
    const l=await api('POST','/rest/v1/rpc/mis_sesiones',{}),k='th-ingresos-'+miId,antes=JSON.parse(localStorage.getItem(k)||'null'),nuevos=antes?l.filter(s=>!s.actual&&!antes.includes(s.id)):[];
    localStorage.setItem(k,JSON.stringify(l.map(s=>s.id)));
    if(nuevos.length)tostar(`Su cuenta se abrió en otro aparato: ${aparato(nuevos[0].aparato)}, ${momento(nuevos[0].entro)}. Revise en Ajustes, «Dispositivos conectados».`);
  }catch{/* sin conexión: se mira la próxima vez */}
}
;
// ===== panel/bodegas.js
// Varias bodegas, foto de cada producto y entrar con la huella
let bodegas=[],enBodega=[],traslados=[];
// ---------- Bodegas: la principal es todo lo que no esté en otra ----------
const nombreBodega=id=>id?bodegas.find(b=>b.id===id)?.nombre||'Otra bodega':'Principal';
const hayEn=(p,id)=>id?enBodega.find(x=>x.bodega_id===id&&x.producto_id===p.id)?.cantidad||0:Math.round((p.existencia-enBodega.reduce((a,x)=>a+(x.producto_id===p.id?x.cantidad:0),0))*100)/100;
const listaBodegas=()=>[null,...bodegas.filter(b=>b.activa).map(b=>b.id)];
async function traerBodegas(){
  [bodegas,enBodega,traslados]=await Promise.all([traer('/rest/v1/bodegas?select=*&order=nombre,id'),traer('/rest/v1/existencias_bodega?select=*&cantidad=gt.0&order=bodega_id,producto_id'),rol==='tecnico'?[]:api('GET','/rest/v1/traslados?select=*&order=creado_en.desc,id&limit=300')]);
}
function pintarBodegas(p){
  const d=$('#dbodegas'),f=$('#trasladar'),hay=p?.activo&&!desconectado&&bodegas.length>0;d.hidden=!hay;if(!hay)return;
  $('#prbodegas').replaceChildren(...listaBodegas().map(b=>fichita(nombreBodega(b),cuanto(hayEn(p,b),p))));
  f.hidden=rol==='tecnico';f.reset();for(const k of ['de','a'])f[k].replaceChildren(...listaBodegas().map(b=>el('option',{value:b||'',textContent:nombreBodega(b)})));
  f.de.value=listaBodegas().find(b=>hayEn(p,b)>0)||'';f.a.value=listaBodegas().find(b=>(b||'')!==f.de.value)||'';
  $('#prtraslados').replaceChildren(...traslados.filter(t=>t.producto_id===p.id).slice(0,10).map(t=>fichita(`${nombreBodega(t.de)} → ${nombreBodega(t.a)}`,cuanto(t.cantidad,p),[[momento(t.creado_en),nombreDe(t.creado_por)].filter(Boolean).join(' · '),t.nota])));
}
$('#trasladar').addEventListener('submit',e=>{
  e.preventDefault();const f=e.currentTarget,p=producto(productoAbierto),de=f.de.value||null,a=f.a.value||null,cantidad=+f.cantidad.value;
  if(de===a){avisoG.textContent='Escoja dos bodegas distintas.';return}
  if(cantidad>hayEn(p,de)){avisoG.textContent=`En ${nombreBodega(de)} solo hay ${cuanto(hayEn(p,de),p)}.`;return}
  enG(async()=>{await api('POST','/rest/v1/traslados',{producto_id:p.id,de,a,cantidad,nota:f.nota.value.trim()||null});await traerBodegas()},`Pasó a ${nombreBodega(a)}.`);
});
function verBodegas(){
  const deAqui=id=>productos.filter(p=>p.activo&&hayEn(p,id)>0),suyo=rol!=='tecnico';
  const nueva=b=>formulario(b?'Cambiar nombre':'Bodega nueva',[['nombre','Nombre de la bodega','texto',{req:true,max:60,valor:b?.nombre}]],async d=>{
    if(plano(d.nombre)==='principal')throw Object.assign(new Error('bodega_principal'),{estado:400});
    try{if(b)await cambiarFila('bodegas',b.id,{nombre:d.nombre});else await api('POST','/rest/v1/bodegas',{nombre:d.nombre})}catch(e){throw e.codigo==='23505'?Object.assign(new Error('bodega_repetida'),{estado:400}):e}
    await traerBodegas();verBodegas();
  },{nota:b?'':'Por ejemplo: camioneta, contenedor o segundo piso.'});
  const cambiar=(b,activa)=>intentar(async()=>{await cambiarFila('bodegas',b.id,{activa});await traerBodegas();verBodegas()},activa?'Bodega abierta.':'Bodega cerrada.');
  detalle('Bodegas',[],suyo?[boton('Crear bodega',()=>nueva(),'fuerte')]:[],el('p',{className:'nota',textContent:'Las ventas y los repuestos de las órdenes salen de la Principal. Para pasar un producto, ábralo y toque «Bodegas».'}),el('div',{className:'lista'},...[null,...bodegas.map(b=>b.id)].map(id=>{
    const b=bodegas.find(x=>x.id===id),l=deAqui(id);
    return fichita(nombreBodega(id),b&&!b.activa?'Cerrada':`${l.length} ${l.length===1?'producto':'productos'}`,[],...[...l.length?[boton('Ver qué hay',()=>detalle('En '+nombreBodega(id),l.slice(0,300).map(p=>[p.nombre,cuanto(hayEn(p,id),p)]),[boton('Volver',verBodegas)]))]:[],...suyo&&b?[boton('Cambiar nombre',()=>nueva(b)),b.activa?boton('Cerrar bodega',()=>l.length?tostar(AVISOS.bodega_con_producto):confirm(`¿Cerrar la bodega ${b.nombre}? Su historial queda guardado.`)&&cambiar(b,false),'peligro'):boton('Abrir de nuevo',()=>cambiar(b,true))]:[]]);
  })));
}
$('#verbodegas').addEventListener('click',verBodegas);

// ---------- Foto del producto ----------
async function fotoChica(archivo){
  const b=await createImageBitmap(archivo),k=Math.min(1,800/Math.max(b.width,b.height)),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)}),x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);b.close();
  for(const q of [.8,.6,.4]){const j=await new Promise(s=>c.toBlob(s,'image/jpeg',q));if(j&&j.size<=524288)return j}
  throw Object.assign(new Error('foto_mala'),{estado:400});
}
function pintarFoto(p){
  const m=$('#prfoto');m.replaceChildren();$('#fotoproducto').hidden=!p?.activo||rol==='tecnico'||desconectado;if(!p)return;
  $('#ponerfoto').textContent=p.foto?'Cambiar la foto':'Poner una foto';$('#quitarfoto').hidden=!p.foto;
  if(p.foto&&!desconectado)fetch(BD+'/storage/v1/object/public/productos/'+p.foto).then(r=>r.ok?r.blob():Promise.reject()).then(b=>dibujar(b,500)).then(c=>{if(productoAbierto!==p.id||producto(p.id)?.foto!==p.foto)return;c.setAttribute('role','img');c.setAttribute('aria-label','Foto de '+p.nombre);m.replaceChildren(c)},()=>{});
}
async function cambiarFoto(p,foto){await api('POST','/rest/v1/rpc/foto_producto',{p_id:p.id,p_foto:foto});productos=productos.map(x=>x.id===p.id?{...x,foto}:x)}
$('#ponerfoto').addEventListener('click',()=>$('#archivofoto').click());
$('#archivofoto').addEventListener('change',e=>{
  const a=e.target.files[0],p=producto(productoAbierto);e.target.value='';if(!a||!p)return;
  enG(async()=>{let j;try{j=await fotoChica(a)}catch{throw Object.assign(new Error('foto_mala'),{estado:400})}const n=crypto.randomUUID()+'.jpg';await api('POST','/storage/v1/object/productos/'+n,j);await cambiarFoto(p,n)},p.publicado?'Foto guardada. Ya sale en la tienda.':'Foto guardada.');
});
$('#quitarfoto').addEventListener('click',()=>{const p=producto(productoAbierto);if(confirm('¿Quitar la foto de este producto?'))enG(()=>cambiarFoto(p,null),'Foto quitada.')});

// ---------- Entrar con la huella: la huella nunca sale del celular, solo una firma ----------
const HUELLA=!!(window.PublicKeyCredential&&navigator.credentials),a64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),de64=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const conIds=l=>(l||[]).map(x=>({...x,id:de64(x.id)})),marcaHuella=si=>{try{si?localStorage.setItem('th-huella','1'):localStorage.removeItem('th-huella')}catch{/* este navegador no guarda */}verHuella()};
function verHuella(){let si=false;try{si=HUELLA&&localStorage.getItem('th-huella')==='1'}catch{/* igual */}$('#conhuella').hidden=!HUELLA;$('#conhuella').dataset.lista=si?'1':''}
const falloHuella=x=>x.texto?x.texto:x.name==='NotAllowedError'||x.name==='AbortError'?'No se reconoció la huella o el rostro. Intente de nuevo.':x.name==='InvalidStateError'||x.codigo==='webauthn_credential_exists'?'Este celular ya está guardado para entrar con huella o rostro.':x.apagada?'La entrada con huella o rostro todavía no está activada.':x.estado===429?'Demasiados intentos. Espere unos minutos.':/^webauthn/.test(x.codigo)?'Ese acceso ya no sirve. Entre con la contraseña y guárdelo de nuevo.':x.estado?'No se pudo. Entre con la contraseña.':x.name==='NotSupportedError'||x.name==='SecurityError'?'Este celular no permite entrar con huella o rostro.':'No hay conexión. Para trabajar sin internet, entre con la contraseña.';
// La animación acompaña al celular: el que reconoce la huella o el rostro es el teléfono, no la página
const RO=$('#rostro');let cortarRostro=null;
const AVISOROSTRO={mira:'Ponga la huella o mire su celular',verifica:'Verificando…',listo:'Listo',mal:'No se pudo entrar'},pausaRostro=ms=>new Promise(s=>setTimeout(s,ms));
function verRostro(k){RO.dataset.paso=k;if(AVISOROSTRO[k])$('#rtexto').textContent=AVISOROSTRO[k];$('#rcancelar').hidden=k!=='mira';if(!RO.open)RO.showModal()}
function mirarRostro(){cortarRostro=new AbortController();verRostro('mira');return cortarRostro.signal}
async function malRostro(){if(RO.open&&RO.dataset.paso!=='marca'&&!cortarRostro?.signal.aborted){verRostro('mal');await pausaRostro(900)}RO.close()}
$('#rcancelar').addEventListener('click',()=>cortarRostro?.abort());
RO.addEventListener('cancel',e=>{e.preventDefault();if(RO.dataset.paso==='mira')cortarRostro?.abort()});
async function guardarHuella(clave){
  // Pide la contraseña: quien encuentre el panel abierto no puede dejar su propia huella
  const entra='/auth/v1/token?grant_type=password',datos=await conRobot(entra,{email:miCorreo,password:clave});
  const r=await fetch(BD+entra,{method:'POST',headers:{apikey:CLAVE_PUBLICA,'Content-Type':'application/json'},body:JSON.stringify(datos),signal:AbortSignal.timeout(15000)});
  if(!r.ok){const robot=(await r.json().catch(()=>null))?.error_code==='captcha_failed';throw Object.assign(new Error(robot?'':r.status===400?'clave_mala':''),{estado:r.status,...(robot&&{texto:FALLO_ROBOT})})}
  const s=await r.json();fetch(BD+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:CLAVE_PUBLICA,Authorization:'Bearer '+s.access_token}}).catch(()=>{});
  try{
    const {challenge_id,options:o}=await api('POST','/auth/v1/passkeys/registration/options',{});
    const c=await navigator.credentials.create({signal:mirarRostro(),publicKey:{...o,challenge:de64(o.challenge),user:{...o.user,id:de64(o.user.id)},excludeCredentials:conIds(o.excludeCredentials),authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',requireResidentKey:true,userVerification:'required'}}});
    verRostro('verifica');await api('POST','/auth/v1/passkeys/registration/verify',{challenge_id,credential:{id:c.id,rawId:a64(c.rawId),type:c.type,authenticatorAttachment:c.authenticatorAttachment,clientExtensionResults:c.getClientExtensionResults(),response:{clientDataJSON:a64(c.response.clientDataJSON),attestationObject:a64(c.response.attestationObject),transports:c.response.getTransports?.()||[]}}});
    verRostro('listo');await pausaRostro(1000);RO.close();
  }catch(x){await malRostro();throw Object.assign(new Error('huella'),{estado:400,texto:falloHuella(x)})}
  marcaHuella(true);
}
const ponerHuella=()=>{formulario('Entrar con huella o rostro',[['clave','Su contraseña','texto',{req:true}]],async d=>{try{await guardarHuella(d.clave)}catch(x){if(x.texto)AVISOS.huella=x.texto;throw x}tostar('Listo. La próxima vez puede entrar con la huella o el rostro.')},{boton:'Activar en este celular',nota:'El celular le pide la huella, el rostro o el PIN. El rostro solo sale si su celular lo permite para claves de acceso. No lo active en un celular que usen varias personas.'});taparClaves('current-password')};
$('#huella').addEventListener('click',async()=>{
  if(!HUELLA){tostar('Este celular no permite entrar con huella o rostro.');return}
  let l;try{l=await api('GET','/auth/v1/passkeys')}catch(x){tostar(x.apagada?falloHuella(x):mensaje(x));return}
  if(!l.length){ponerHuella();return}
  detalle('Entrar con huella o rostro',[],[boton('Agregar este celular',ponerHuella,'fuerte')],el('p',{className:'nota',textContent:'Estos aparatos pueden entrar a su cuenta con huella o rostro. Si pierde uno, quítelo aquí y cierre su sesión en «Dispositivos conectados».'}),el('div',{className:'lista'},...l.map(k=>fichita(k.friendly_name||'Celular','',['Activado el '+momento(k.created_at),k.last_used_at&&'Último uso: '+momento(k.last_used_at)],...[boton('Quitar',()=>confirm('¿Quitar este acceso? Ese aparato tendrá que entrar con la contraseña.')&&intentar(async()=>{await api('DELETE','/auth/v1/passkeys/'+k.id);if(l.length===1)marcaHuella(false);X.close()},'Acceso quitado.'),'peligro')]))));
});
$('#conhuella').addEventListener('click',async e=>{
  const b=e.currentTarget,err=$('#entrar .error');err.textContent='';
  if(!b.dataset.lista){err.textContent='Primero entre con su contraseña. Después actívelo en Ajustes, «Entrar con huella o rostro».';return}
  b.disabled=true;
  try{
    guardar(null);
    const {challenge_id,options:o}=await pedir('POST','/auth/v1/passkeys/authentication/options',{});
    const c=await navigator.credentials.get({signal:mirarRostro(),publicKey:{...o,challenge:de64(o.challenge),allowCredentials:conIds(o.allowCredentials),userVerification:'required'}}),r=c.response;
    verRostro('verifica');const s=await pedir('POST','/auth/v1/passkeys/authentication/verify',{challenge_id,credential:{id:c.id,rawId:a64(c.rawId),type:c.type,authenticatorAttachment:c.authenticatorAttachment,clientExtensionResults:c.getClientExtensionResults(),response:{clientDataJSON:a64(r.clientDataJSON),authenticatorData:a64(r.authenticatorData),signature:a64(r.signature),userHandle:r.userHandle?a64(r.userHandle):undefined}}});
    guardar(s.session||s);vista='resumen';verRostro('listo');
    // Los datos se cargan mientras se ve la animación
    const carga=abrir();carga.catch(()=>{});await pausaRostro(900);if(RO.open)verRostro('marca');await Promise.all([carga,pausaRostro(1500)]);RO.close();
    if(sesion&&rol&&(await leerDe('cola').catch(()=>[])).length)tostar('Hay registros sin subir en este celular. Salga y entre con la contraseña para subirlos.');
  }catch(x){await malRostro();err.textContent=falloHuella(x)}
  b.disabled=false;
});
verHuella();
;
// ===== panel/listasmas.js
// Más listas para «Controles y listas». Mismo formato de listas.js, que las suma a las suyas
const MASLIBRO={
'Taller':[
  ['medidasello','T','inventario','Medida de sello','Medidas de sellos','titulo:Nombre o referencia*|dentro:Diámetro de adentro (mm)*:n|fuera:Diámetro de afuera (mm)*:n|alto:Altura (mm)*:n|material:Material:[Poliuretano,Nitrilo,Vitón,Teflón,Otro]|producto:Producto del inventario:P|donde:Dónde está',{revisa:d=>d.fuera<=d.dentro?'El diámetro de afuera debe ser mayor que el de adentro.':'',nota:'Para encontrar uno por sus medidas use «Buscar un sello», en Ayudas.'}],
  ['vidautil','T','equipos','Pieza por cambiar','Vida útil de las piezas','titulo:Pieza (sellos, filtro, manguera)*|cliente:Cliente:c|telefono:Teléfono|maquina:Máquina*|orden:Orden donde se cambió:o|fecha:Se cambió el:f*|horas:Cuántas horas dura:n|hasta:Cuándo conviene cambiarla:f*',{aviso:15,fin:'Ya se cambió',wa:(f,d)=>`Hola, ${d.cliente||''}. Le escribimos de TODOHIDRAULICOS. A su máquina (${d.maquina}) ya le conviene el cambio de: ${f.titulo}. ¿Le agendamos la revisión?`}],
  ['pidealmacen','T',null,'Pedido a almacén','Repuestos pedidos a almacén','titulo:Qué necesita*|cantidad:Cantidad*:n|orden:Para qué orden:o|hasta:Para cuándo:f*|nota:Medida o referencia',{aviso:0,fin:'Entregado',falla:'No hay: pedir al proveedor',nota:'También se pide desde la orden. Aparece en «Pendientes» de la oficina.'}],
  ['relevo','T',null,'Relevo de turno','Relevos de turno','titulo:Qué quedó pendiente*|detalle:En qué va y con qué tener cuidado:T|orden:Orden:o|persona_id:Quién sigue:p|donde:Dónde quedaron las piezas',{fin:'Recibido',x:(d,f)=>'Lo entregó '+(nombreDe(f.creado_por)||'el equipo')+' · '+momento(f.creado_en)}],
  ['casotaller','T','equipos','Caso resuelto','Biblioteca de reparaciones','titulo:Equipo y falla*|causa:Qué era*:T|solucion:Cómo se arregló*:T|repuestos:Repuestos que llevó|orden:Orden, para ver sus fotos:o',{nota:'Las órdenes terminadas con diagnóstico y solución también salen en «Reparaciones parecidas», en Ayudas.'}],
  ['segundaopinion','T','equipos','Segunda opinión','Segundas opiniones','orden:Orden:o*|titulo:Cuál es la duda*|ya:Qué se ha revisado:T|persona_id:A quién le pide revisar:p',{fin:'Dar mi opinión',pide:'opinion:Qué opina*:T'}],
  ['fabricada','T','equipos','Pieza fabricada','Piezas fabricadas','titulo:Pieza*|orden:Orden:o|material:Material*|medidas:Medidas:T|tiempo:Horas que tomó:n|costo:Costo del material:$|persona_id:Quién la hizo:p',{botones:f=>[boton(f.datos.trazo?'Cambiar el dibujo':'Dibujarla',()=>pedirTrazo(f,'Dibujo de la pieza','Dibuje la pieza con el dedo'))]}],
  ['probado','T','equipos','Equipo probado','Equipos probados','orden:Orden:o*|titulo:Qué se probó*|presion:Presión de la prueba (psi):n|minutos:Minutos de prueba:n|persona_id:Quién lo probó:p*|fecha:Fecha:f*',{botones:f=>[boton('Sello para pegar',()=>crearArchivo(()=>pdfSello(f),$('#fallo')))]}],
  ['despacho','T','equipos','Revisión antes de despachar','Revisiones antes de despachar','orden:Orden:o*|titulo:Equipo*|limpio:Está limpio:s|tapas:Puertos con tapa:s|pintura:Pintura completa:s|aceite:Sin aceite por fuera:s|accesorios:Van todos los accesorios:s|papeles:Van los documentos y la garantía:s|empaque:Bien empacado y amarrado:s|nota:Qué falta',{x:d=>{const n=['limpio','tapas','pintura','aceite','accesorios','papeles','empaque'].filter(k=>!d[k]).length;return n?`Faltan ${n} de 7`:'Listo para salir'}}],
  ['explicacion','T','equipos','Explicación de entrega','Lo que se le explicó al cliente','orden:Orden:o*|titulo:Quién recibió la explicación*|hizo:Qué se le hizo al equipo:s|uso:Cómo se debe usar:s|aceite:Qué aceite lleva:s|proximo:Cuándo es el próximo mantenimiento:s|garantia:Qué cubre la garantía:s|nota:Otras recomendaciones:T',{botones:f=>[boton(f.datos.trazo?'Firmó':'Firma del cliente',()=>pedirTrazo(f,'Firma del cliente','Recibí la explicación. Firme con el dedo'))]}],
  ['bloquehidraulico','T','equipos','Bloque hidráulico','Diseños de bloques hidráulicos','titulo:Nombre del bloque*|version:Versión*:n|cambio:Qué cambió en esta versión:T|medidas:Medidas y material|valvulas:Válvulas y puertos:T|presion:Presión de trabajo (psi):n|enlace:Enlace del plano:e',{botones:f=>[boton(f.datos.trazo?'Cambiar el dibujo':'Dibujarlo',()=>pedirTrazo(f,'Dibujo del bloque','Dibuje el bloque con el dedo')),boton('Nueva versión',()=>formulario('Nueva versión de '+f.titulo,[['cambio','Qué cambió','largo',{req:true,max:800}]],async d=>{await guardarFicha(null,{tipo:'bloquehidraulico',titulo:f.titulo,datos:{...f.datos,version:(+f.datos.version||1)+1,cambio:d.cambio}});await guardarFicha(f,{estado:'cerrada',datos:{...f.datos,como:'Reemplazada por una versión nueva',cuando:HOY()}})},{nota:'La versión anterior queda en «Terminados».'}))]}],
  ['bodegaje','J',null,'Cobro de bodegaje','Cobro de bodegaje','titulo:Nombre de la regla*|dias:Días gratis después de avisar que está listo*:n|valor:Valor de cada día*:$',{nota:'La orden calcula sola el cobro. Nada se suma hasta que usted toque «Sumar a la orden». Avise esta condición en el recibo.'}]],
'Seguridad en el trabajo':[
  ['evacuacion','L',null,'Ruta de evacuación','Plano de evacuación','titulo:Sede o área*|ruta:Por dónde se sale*:T|punto:Punto de encuentro*|encargado:Quién dirige la salida|enlace:Enlace del plano:e',{nota:'Agregue una foto del plano para verlo aquí.'}],
  ['riesgoavisa','J',null,'Riesgo avisado sin nombre','Riesgos avisados sin nombre','titulo:Qué pasa*|donde:Dónde|detalle:Detalle:T',{fin:'Ya se arregló',nota:'Los escribe cualquier empleado en Ayudas, «Avisar un riesgo». No queda guardado quién fue.'}]],
'Empleados':[
  ['cartelera','L',null,'Noticia','Cartelera interna','titulo:Título*|texto:Noticia*:T|fecha:Fecha:f*',{lee:'Ya la leí'}],
  ['reglamento','L',null,'Regla','Reglamento interno','titulo:Artículo o tema*|texto:Texto*:T|enlace:Enlace del documento completo:e',{lee:'Leí y acepto'}],
  ['cursocorto','L',null,'Curso corto','Cursos cortos','titulo:Tema*|enlace:Enlace del video*:e|p1:Pregunta 1*|r1:Respuestas de la 1, separadas por punto y coma. Primero la correcta*|p2:Pregunta 2*|r2:Respuestas de la 2. Primero la correcta*|p3:Pregunta 3*|r3:Respuestas de la 3. Primero la correcta*',{curso:1,revisa:d=>['r1','r2','r3'].some(k=>String(d[k]||'').split(';').filter(x=>x.trim()).length<2)?'Cada pregunta necesita al menos dos respuestas separadas por punto y coma.':'',nota:'Al presentarlo, las respuestas salen en desorden.'}],
  ['llamado','E',null,'Llamado de atención','Llamados de atención','persona_id:Empleado:p*|titulo:Motivo*|detalle:Qué pasó*:T|fecha:Fecha:f*',{lee:'Responder',pideNota:1,nota:'Solo lo ven la administración y ese empleado, que puede responder una vez.'}],
  ['directorio','L',null,'Contacto interno','Directorio interno','titulo:Nombre*|cargo:Cargo*|telefono:Teléfono*|sede:Sede:[Calle 2,Sede Sur,Las dos]',{llama:1,wa:f=>`Hola, ${f.titulo}.`}],
  ['desprendible','E',null,'Desprendible de pago','Desprendibles de pago','persona_id:Empleado:p*|titulo:Periodo (ejemplo: 1 al 15 de enero)*|sueldo:Sueldo del periodo*:$|extras:Horas extra y recargos:$|transporte:Auxilio de transporte:$|otros:Otros pagos:$|salud:Descuento de salud:$|pension:Descuento de pensión:$|anticipo:Anticipos y otros descuentos:$',{x:d=>'Neto a pagar: '+pesos(netoDe(d)),nota:'Lo ve solo ese empleado. Los valores los da quien lleva la nómina: el panel solo suma.',botones:f=>[boton('PDF',()=>crearArchivo(()=>pdfDesprendible(f),$('#fallo')))]}],
  ['papelempleado','J',null,'Documento de empleado','Documentos de los empleados','persona_id:Empleado:p*|titulo:Documento (contrato, certificado)*|fecha:Fecha:f*|enlace:Enlace del archivo:e',{nota:'No guarde aquí exámenes ni datos de salud.'}],
  ['primerdia','O',null,'Primer día','Primer día de un empleado','titulo:Nombre*|persona_id:Su perfil:p|fecha:Entra el:f*|contrato:Firmó el contrato:s|arl:Está afiliado a la ARL:s|dotacion:Recibió dotación:s|epp:Recibió elementos de protección:s|recorrido:Conoció el taller y las salidas:s|reglas:Leyó el reglamento:s|usuario:Tiene su usuario del panel:s',{x:d=>{const n=['contrato','arl','dotacion','epp','recorrido','reglas','usuario'].filter(k=>!d[k]).length;return n?`Faltan ${n} de 7`:'Todo entregado'},fin:'Todo quedó listo'}],
  ['retiro','J',null,'Retiro de empleado','Retiro de empleados','persona_id:Empleado:p*|titulo:Motivo*|fecha:Último día:f*|herramienta:Devolvió la herramienta:s|dotacion:Devolvió la dotación:s|llaves:Devolvió llaves y carné:s|cuentas:Entregó dinero y cuentas:s|trabajos:Entregó sus trabajos:s',{x:(d,f)=>{const n=nombreDe(f.persona_id),l=deTipo('herramienta').filter(h=>n&&h.datos.tiene&&plano(h.datos.tiene)===plano(n));return l.length?'Todavía tiene: '+l.map(h=>h.titulo).join(', '):'No tiene herramienta anotada a su nombre'},fin:'Terminó el retiro',botones:f=>jefe()?[boton('Cerrar su acceso',()=>{ver('empleados');tostar('Toque «Cambiar» en esa persona y luego «Suspender acceso».')})]:[]}],
  ['animo','J',null,'Respuesta','Encuesta del ambiente de trabajo','titulo:Tema*|nota5:Calificación:5|detalle:Comentario:T',{nota:'Se responde una vez al mes en Ayudas, «Cómo se siente en el trabajo». No queda guardado quién respondió.'}]],
'Clientes y ventas':[
  ['cupon','O',null,'Cupón','Cupones','titulo:Código*|porcentaje:Descuento (%)*:n|hasta:Vence el:f*|usos:Cuántas veces se puede usar:n',{aviso:3,fin:'Terminar cupón',x:d=>`Usado ${numero(d.usado||0)} ${d.usado===1?'vez':'veces'}`,revisa:d=>!(d.porcentaje>0&&d.porcentaje<=90)?'El descuento va de 1 a 90 %.':'',nota:'Se aplica en Venta rápida, con «Usar cupón».'}],
  ['pidedescuento','M',null,'Descuento por aprobar','Descuentos por aprobar','titulo:Cliente*:c|porcentaje:Descuento que pide (%)*:n|para:Para qué producto o trabajo*|motivo:Por qué:T',{aprueba:1,si:'Aprobar descuento',no:'No aprobar',nota:'La administración lo ve en «Pendientes» y responde desde el celular.'}],
  ['campanaweb','O',null,'Campaña','Campañas y anuncios','titulo:Nombre de la campaña*|codigo:Código corto (letras y números)*|red:Dónde se publica:[Facebook,Instagram,WhatsApp,Volante,Radio,Otro]|costo:Cuánto costó:$|fecha:Empezó:f*',{revisa:d=>/^[a-z0-9]{2,20}$/i.test(d.codigo||'')?'':'El código lleva solo letras y números, sin espacios.',nota:'Ponga el enlace en el anuncio. En Ayudas, «Visitas de la página», se ve cuántas personas trajo.',botones:f=>[boton('Copiar enlace',()=>navigator.clipboard.writeText(`${location.origin}/?c=${f.datos.codigo.toLowerCase()}`).then(()=>tostar('Enlace copiado.'),()=>tostar('No se pudo copiar.')))]}],
  ['metavendedor','E',null,'Meta de una persona','Metas por vendedor','persona_id:Vendedor:p*|titulo:Nombre de la meta*|fecha:Mes (cualquier día):f*|ventas:Ventas de mostrador del mes:$|visitas:Visitas terminadas:n',{x:(d,f)=>avanceVendedor(d,f)}],
  ['remision','O',null,'Remisión','Remisiones de entrega','titulo:Cliente:c*|telefono:Teléfono|direccion:Dónde se entrega|que:Qué se entrega (un renglón por producto)*:T|fecha:Fecha:f*|lleva:Quién lo lleva',{fin:'Entregada',botones:f=>[boton(f.datos.trazo?'Volver a firmar':'Firma de quien recibe',()=>pedirTrazo(f,'Firma de quien recibe','Recibí completo. Firme con el dedo',1)),boton('PDF',()=>crearArchivo(()=>pdfRemision(f),$('#fallo')))]}],
  ['domicilio','T',null,'Domicilio','Entregas a domicilio','titulo:Cliente:c*|telefono:Teléfono*|direccion:Dirección*|que:Qué se lleva*|persona_id:Quién lo lleva:p|hasta:Para cuándo:f*|valor:Cuánto debe cobrar:$',{aviso:0,fin:'Entregado',pide:'recibe:Quién lo recibió*',wa:f=>`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS. Su pedido va en camino.`,botones:f=>f.estado==='activa'?[comoLlegar(f.datos.direccion)]:[]}],
  ['googleresena','L',null,'Enlace de reseñas','Enlace de reseñas en Google','titulo:Sede*|enlace:Enlace para dejar la reseña*:e',{nota:'Está en su perfil de Google, en «Pedir reseñas». Al entregar un equipo sale el botón para enviarlo.'}],
  ['tarifaemergencia','O',null,'Tarifa de emergencia','Tarifas de emergencia','titulo:Nombre*|base:Salida, en horario normal*:$|noche:Recargo de noche (%):n|festivo:Recargo de domingo o festivo (%):n|km:Valor por kilómetro:$',{nota:'Se calcula en Ayudas, «Cuánto cobrar por una emergencia».'}]],
'Compras e inventario':[
  ['recuperado','L','inventario','Repuesto recuperado','Repuestos usados o recuperados','titulo:Repuesto*|estadop:Estado:[Como nuevo,Bueno,Sirve con arreglo]|cantidad:Cantidad*:n|valor:Precio de venta:$|donde:Dónde está|origen:De dónde salió',{fin:'Ya se usó o se vendió',nota:'Va separado del inventario nuevo. Dígale siempre al cliente que es usado.'}],
  ['temporada','O','inventario','Mínimo por temporada','Mínimos por temporada','titulo:Producto:P*|desde:Desde el mes*:[1 Enero,2 Febrero,3 Marzo,4 Abril,5 Mayo,6 Junio,7 Julio,8 Agosto,9 Septiembre,10 Octubre,11 Noviembre,12 Diciembre]|hastames:Hasta el mes*:[1 Enero,2 Febrero,3 Marzo,4 Abril,5 Mayo,6 Junio,7 Julio,8 Agosto,9 Septiembre,10 Octubre,11 Noviembre,12 Diciembre]|minimo:Mínimo en esos meses*:n',{nota:'En esos meses «Por pedir» usa este mínimo si es mayor que el del producto.'}],
  ['tamborabierto','T','inventario','Tambor abierto','Aceite por litros','titulo:Aceite:P*|capacidad:Litros que trae*:n|donde:Dónde está',{x:d=>`Quedan ${numero(quedaTambor(d))} de ${numero(d.capacidad)} litros`,fin:'Ya se acabó',nota:'Al abrirlo, saque el tambor del inventario una sola vez. Aquí se descuentan los litros.',botones:f=>f.estado==='activa'?[boton('Usar litros',()=>usarTambor(f),'fuerte')]:[]}],
  ['presentacion','L','inventario','Presentación','Cajas, galones y otras unidades','titulo:Producto:P*|nombre:Presentación (caja, galón)*|trae:Cuántas unidades trae*:n|precio:Precio de la presentación:$',{nota:'En Venta rápida, «Vender por caja» descuenta las unidades correctas.'}],
  ['descontinuado','L','inventario','Producto descontinuado','Productos descontinuados','titulo:Producto que ya no se consigue:P*|nuevo:Producto que lo reemplaza:P*|nota:Con qué tener cuidado:T'],
  ['notaproducto','L',null,'Consejo de instalación','Notas de los productos','titulo:Producto:P*|texto:Consejo*:T'],
  ['facturaprov','O','inventario','Factura de proveedor','Facturas de proveedores','titulo:Proveedor:r*|numero:Número*|valor:Valor*:$|fecha:Fecha:f*|enlace:Enlace del archivo:e',{suma:'valor'}],
  ['compraurgente','O','inventario','Compra urgente','Compras urgentes','titulo:Producto*|proveedor:Dónde se compró:r|valor:Cuánto costó*:$|normal:Cuánto cuesta normalmente*:$|motivo:Por qué fue urgente:T|fecha:Fecha:f*',{x:d=>'Costó de más: '+pesos(Math.max(0,d.valor-d.normal)),suma:'valor'}],
  ['compraobra','O','inventario','Compra para una obra','Compras por obra o cliente','titulo:Obra o cliente:c*|que:Qué se compró*|proveedor:Proveedor:r|valor:Valor*:$|orden:Orden:o|fecha:Fecha:f*',{suma:'valor'}],
  ['limitecompra','J',null,'Límite de compras','Compras que usted debe aprobar','titulo:Nombre*|valor:Las compras de más de este valor las aprueba usted*:$',{nota:'La oficina puede hacer la orden de compra, pero no recibirla hasta que usted la apruebe.'}]],
'Dinero':[
  ['presupuesto','J',null,'Presupuesto','Presupuesto por área','titulo:Nombre*|categoria:Categoría de gasto:gasto|valor:Cuánto se puede gastar al mes*:$',{x:d=>avancePresupuesto(d)}],
  ['notagrafica','O',null,'Nota en una gráfica','Notas de las gráficas','titulo:Qué pasó (ejemplo: hubo paro)*|fecha:Fecha:f*',{nota:'Salen debajo de las gráficas del Tablero, en ese mes.'}]],
'Viajes y vehículos':[
  ['parqueoobra','T',null,'Entrada de una obra','Parqueo y entrada de las obras','titulo:Obra o empresa:c*|entrada:Por dónde se entra*:T|parqueo:Dónde se parquea|porteria:Qué piden en la portería|telefono:Teléfono de la portería',{llama:1,botones:f=>[boton('Guardar esta ubicación',()=>intentar(async()=>{const g=await leerGps().catch(()=>{throw noVale(SINGPS)});await guardarFicha(f,{datos:{...f.datos,lat:g.latitud,lon:g.longitud}})},'Ubicación guardada.')),...f.datos.lat!=null?[comoLlegar(`${f.datos.lat},${f.datos.lon}`)]:[]]}],
  ['revisacarro','T',null,'Revisión de la camioneta','Revisión de la camioneta antes de salir','titulo:Placa*|fecha:Fecha:f*|km:Kilometraje:n|llantas:Llantas y repuesto:s|frenos:Frenos:s|luces:Luces y direccionales:s|aceite:Aceite y agua:s|papeles:SOAT, tecnomecánica y licencia:s|equipo:Equipo de carretera y extintor:s|nota:Qué falta',{x:d=>{const n=['llantas','frenos','luces','aceite','papeles','equipo'].filter(k=>!d[k]).length;return n?`Atención: faltan ${n} de 6 puntos`:'Puede salir'}}],
  ['bitacoraviaje','T',null,'Día de viaje','Bitácora de los viajes','titulo:Lugar*|fecha:Día:f*|texto:Qué se hizo*:T|pendiente:Qué quedó pendiente:T']],
'Página web y sistema':[
  ['campopropio','L',null,'Campo propio','Campos propios de las órdenes','titulo:Nombre del dato (ejemplo: Color)*|clase:Clase:[Texto,Número]',{nota:'Salen en «Más datos» de cada orden. Máximo 10.'}]]
};
// Listas donde cada renglón puede llevar fotos o PDF
const CON_ADJUNTOS=new Set(['fuerahorario','viaje','extintor','ordencompra','piezascambiadas','facturaprov','papelempleado','bitacoraviaje','parqueoobra','evacuacion','bloquehidraulico','fabricada','casotaller','remision','domicilio','desprendible','noconforme','multa','bloqueo','reintegro','relevo','contratoprov','arriendo','seguro','accidente','medidasello']);
;
// ===== panel/listas.js
// Controles y listas: cada renglón de LIBRO es una libreta completa. Todas usan la tabla de fichas.
// [clase, quién la usa, módulo, uno, otros, preguntas, opciones]
// Quién: J solo administración · O oficina · L escribe la oficina y leen todos · T escriben y leen todos · M cada empleado pide lo suyo y administración responde · P personal, solo la ve su dueño · E la escribe administración y la ve ese empleado
// Preguntas: clave:Pregunta:tipo, separadas por |. Con * es obligatoria. Tipos: T texto largo, n número, $ dinero, f fecha, h hora, s sí o no, p empleado, o orden, c cliente, P producto, r proveedor, e enlace, [a,b,c] lista
const libro=(d,...k)=>k.every(x=>d[x]!=null),entre=(a,b)=>b?a/b:0;
const LIBRO={
'Taller':[
  ['subtrabajo','T','equipos','Parte de un trabajo','Partes de los trabajos','orden:Orden:o*|titulo:Qué hay que hacer*|persona_id:Quién lo hace:p',{fin:'Ya quedó'}],
  ['tiemponormal','L','equipos','Tiempo normal','Tiempos normales','titulo:Equipo (cilindro, bomba, motor)*|tarea:Tarea:[Desarmar,Rectificar,Armar,Probar,Lavar,Otra tarea,Todo el trabajo]|horas:Horas normales*:n',{nota:'La orden avisa cuando una tarea pasa de este tiempo. Se compara con el cronómetro de la orden.'}],
  ['guiapasos','L','equipos','Guía paso a paso','Guías paso a paso','titulo:Para qué trabajo o equipo*|pasos:Escriba un paso en cada renglón*:T',{nota:'En la orden, con «Seguir una guía», cada paso se marca y puede llevar foto.'}],
  ['fuerahorario','T','equipos','Equipo recibido fuera de horario','Equipos recibidos fuera de horario','titulo:Qué dejaron*|cliente:Quién lo dejó*:c|telefono:Teléfono|placa:Placa del vehículo|fecha:Fecha:f*|entra:Hora:h|nota:Cómo llegó:T',{fin:'Ya tiene orden',llama:1}],
  ['entregaparcial','O','equipos','Entrega parcial','Entregas parciales','orden:Orden:o*|titulo:Qué se llevó*|recibe:Quién lo recibió*|queda:Qué queda en el taller*|fecha:Fecha:f*',{fin:'Ya se llevó todo'}],
  ['piezascambiadas','T','equipos','Piezas cambiadas','Piezas cambiadas','orden:Orden:o*|titulo:Qué piezas*|como2:Qué decidió el cliente:[Se las lleva,Las deja en el taller,Falta preguntarle]|recibe:Quién las recibió|fecha:Fecha:f*'],
  ['abandonado','O','equipos','Equipo abandonado','Equipos abandonados','orden:Orden:o*|titulo:Equipo*|fecha:Primer aviso:f*|hasta:Próximo aviso:f*|avisos:Avisos enviados y por dónde:T',{aviso:3,fin:'Ya lo recogió',nota:'Guarde aquí cada aviso y su fecha. Antes de vender o botar un equipo, consulte con su abogado.'}],
  ['trasladosede','T','equipos','Traslado entre sedes','Traslados entre sedes','orden:Orden:o*|titulo:Equipo o pieza*|desde:Sale de:[Calle 2,Sede Sur]|llega:Llega a:[Sede Sur,Calle 2]|lleva:Quién lo lleva*|fecha:Salió el:f*',{fin:'Ya lo recibieron',pide:'recibe:Quién lo recibió*'}],
  ['equipotaller','O','equipos','Máquina del taller','Máquinas del taller','titulo:Máquina (torno, prensa, compresor)*|serie:Serie|trabajo:Qué se le hace:T|hasta:Próximo mantenimiento:f*|cada:Se repite:cada',{aviso:7,vuelve:1}],
  ['codigofalla','T','equipos','Código de falla','Códigos de falla','titulo:Código*|marca:Marca*|modelo:Modelo|significa:Qué significa*:T|solucion:Qué revisar:T'],
  ['temperatura','T','equipos','Temperatura del aceite','Temperaturas del aceite','orden:Orden:o|titulo:Equipo*|antes:Antes (°C)*:n|despues:Después (°C):n|fecha:Fecha:f*',{x:d=>libro(d,'antes','despues')&&`${d.despues<=d.antes?'Bajó':'Subió'} ${numero(Math.abs(d.antes-d.despues))} °C`}],
  ['analisisaceite','T','equipos','Análisis de aceite','Análisis de aceite','titulo:Máquina*|cliente:Cliente:c|codigo:Limpieza ISO 4406 (18/16/13)|meta:Limpieza que necesita (18/16/13)|agua:Agua (ppm):n|estado:Resultado:[Bueno,Vigilar,Cambiar]|fecha:Fecha:f*|nota:Nota:T',{x:d=>{const a=(d.codigo||'').split('/').map(Number),b=(d.meta||'').split('/').map(Number);return a.length===3&&b.length===3&&[...a,...b].every(n=>n>0)&&(a.every((n,i)=>n<=b[i])?'Cumple la limpieza':'No cumple la limpieza')}}],
  ['caudal','T','equipos','Prueba de caudal','Pruebas de caudal','orden:Orden:o|titulo:Bomba*|medido:Caudal medido (L/min)*:n|esperado:Caudal esperado (L/min)*:n|presion:Presión de la prueba (psi):n|fecha:Fecha:f*',{x:d=>{const p=Math.round(entre(d.medido,d.esperado)*100);return `Entrega ${p} % de lo esperado`}}],
  ['causafalla','T','equipos','Causa de una falla','Causas de las fallas','orden:Orden:o*|titulo:Qué se dañó*|causa:Causa principal:[Suciedad en el aceite,Desgaste normal,Mal uso,Falta de mantenimiento,Golpe,Repuesto defectuoso,Mal montaje,Otra]|consejo:Recomendación al operador:T',{cuenta:'causa'}],
  ['retrabajo','T','equipos','Trabajo repetido','Trabajos repetidos','orden:Orden:o*|titulo:Qué hubo que repetir*|motivo:Por qué*:T|horas:Horas perdidas:n|valor:Costo aproximado:$|fecha:Fecha:f*'],
  ['soldadura','T','equipos','Soldadura','Control de soldadura','orden:Orden:o|titulo:Pieza*|persona_id:Quién soldó:p|material:Electrodo o alambre|revision:Revisión:[Pendiente,Aprobada,Se debe repetir]|fecha:Fecha:f*',{cuenta:'revision'}],
  ['cromado','T','equipos','Cromado','Control de cromado','orden:Orden:o|titulo:Pieza*|antes:Medida antes (mm):n|despues:Medida después (mm):n|rugosidad:Rugosidad Ra (µm):n|limite:Rugosidad máxima (µm):n|fecha:Fecha:f*',{x:d=>[libro(d,'antes','despues')&&`Diferencia: ${numero(Math.round((d.despues-d.antes)*1000)/1000)} mm`,libro(d,'rugosidad','limite')&&(d.rugosidad<=d.limite?'Rugosidad dentro del límite':'Rugosidad por encima del límite')].filter(Boolean).join(' · ')}],
  ['manguera','T','equipos','Manguera a la medida','Mangueras a la medida','titulo:Cliente:c*|maquina:Máquina y lugar*|diametro:Diámetro*|largo:Largo (cm)*:n|acople1:Acople de un lado*|acople2:Acople del otro lado*|presion:Presión de trabajo (psi):n|fecha:Fecha:f*'],
  ['consumible','T','equipos','Consumible usado','Consumibles por trabajo','orden:Orden:o*|titulo:Material (soldadura, discos, lijas)*|cantidad:Cantidad*:n|valor:Costo:$'],
  ['prestamoequipo','O','equipos','Equipo prestado','Equipos prestados a clientes','titulo:Equipo que se presta*|cliente:Cliente*:c|telefono:Teléfono*|fecha:Entregado el:f*|hasta:Debe devolverlo el:f*|estado:Cómo va:T',{aviso:1,fin:'Ya lo devolvió',wa:(f,d)=>`Hola, ${d.cliente}. Le escribimos de TODOHIDRAULICOS para recordarle la devolución de: ${f.titulo}, el ${fechaDia(f.hasta)}.`}],
  ['lavado','T','equipos','Lavado de piezas','Lavado de piezas','orden:Orden:o|titulo:Piezas*|persona_id:Responsable:p|fecha:Entraron el:f*|entra:Hora de entrada:h',{fin:'Ya salieron'}],
  ['secado','T','equipos','Secado o curado','Secado y curado','orden:Orden:o|titulo:Qué se está secando*|fecha:Empezó el:f*|entra:Hora en que empezó:h*|horas:Horas que necesita*:n',{fin:'Ya está listo',x:(d,f)=>{const m=Date.parse(`${f.fecha}T${d.entra}:00-05:00`)+d.horas*36e5;return m<=Date.now()?'Ya debe estar listo':'Queda listo: '+momento(m)}}],
  ['pintura','T','equipos','Pintura usada','Pintura usada','orden:Orden:o|titulo:Equipo*|color:Color*|codigo:Código|marca:Marca|cantidad:Cantidad'],
  ['sobrante','T','equipos','Sobrante de material','Sobrantes de material','titulo:Material*|medidas:Medidas*|donde:Dónde está*',{fin:'Ya se usó'}],
  ['izaje','T','equipos','Planilla de izaje','Planillas de izaje','titulo:Qué se va a levantar*|peso:Peso (kg)*:n|capacidad:Capacidad del equipo (kg)*:n|equipo:Grúa o polipasto*|eslingas:Eslingas y ángulo*|persona_id:Responsable:p|fecha:Fecha:f*',{x:d=>{const p=Math.round(entre(d.peso,d.capacidad)*100);return p>100?`No se puede: pesa ${p} % de la capacidad`:`Usa ${p} % de la capacidad`}}],
  ['reserva','T','equipos','Reserva de grúa o puesto','Reservas de grúa y puestos','titulo:Qué se reserva:[Grúa,Montacargas,Torno,Prensa,Banco de pruebas]|fecha:Día:f*|entra:Desde:h*|sale:Hasta:h*|persona_id:Para quién:p|nota:Para qué',{revisa:(d,yo)=>{if(d.sale<=d.entra)return 'La hora final debe ser después de la inicial.';const x=deTipo('reserva').find(f=>f.id!==yo?.id&&f.titulo===d.titulo&&f.fecha===d.fecha&&f.datos.entra<d.sale&&f.datos.sale>d.entra);return x&&`${d.titulo} ya está reservado de ${x.datos.entra} a ${x.datos.sale}.`},fin:'Ya terminó'}],
  ['limpieza','T',null,'Limpieza del puesto','Limpieza de los puestos','titulo:Puesto o área*|piso:Piso limpio y seco:s|herramienta:Herramienta guardada:s|residuos:Trapos y aceite en su lugar:s|apagado:Máquinas apagadas:s|persona_id:Quién revisó:p|fecha:Fecha:f*']],
'Calidad':[
  ['calibracion','O','equipos','Instrumento','Calibración de instrumentos','titulo:Manómetro, micrómetro u otro*|serie:Serie|empresa:Quién lo calibra|fecha:Última calibración:f|hasta:Próxima calibración:f*|cada:Se repite:cada',{aviso:30,vuelve:1}],
  ['noconforme','T','equipos','Producto no conforme','Productos no conformes','orden:Orden:o|titulo:Qué salió mal*|accion:Qué se hizo*:T|persona_id:Responsable:p|fecha:Fecha:f*',{fin:'Ya se corrigió'}],
  ['mejora','O',null,'Acción de mejora','Acciones de mejora','titulo:Qué se va a mejorar*|causa:Por qué pasó:T|persona_id:Responsable:p|hasta:Para cuándo:f*',{aviso:3,fin:'Ya se hizo'}],
  ['auditoria','O',null,'Pregunta de auditoría','Auditoría interna','titulo:Pregunta o requisito*|resultado:Resultado:[Cumple,No cumple,Cumple en parte,Sin revisar]|hallazgo:Hallazgo:T|fecha:Fecha:f*',{cuenta:'resultado'}],
  ['documento','L',null,'Documento controlado','Control de documentos','titulo:Nombre del formato*|codigo:Código|version:Versión*|enlace:Enlace del archivo:e|fecha:Fecha de la versión:f*|hasta:Revisarlo otra vez el:f',{aviso:15}]],
'Seguridad en el trabajo':[
  ['extintor','T',null,'Extintor o botiquín','Extintores y botiquines','titulo:Cuál y dónde está*|revision:Estado:[Bien,Recargar o completar,Cambiar]|fecha:Última revisión:f*|hasta:Vence o se revisa el:f*|nota:Nota',{aviso:15,cuenta:'revision'}],
  ['simulacro','L',null,'Simulacro','Simulacros','titulo:Clase de simulacro*|fecha:Fecha:f*|asisten:Quiénes participaron:T|minutos:Minutos de evacuación:n|mejoras:Qué hay que mejorar:T'],
  ['eppTarea','L',null,'Protección por tarea','Elementos de protección por tarea','titulo:Tarea (soldar, levantar, pintar)*|usar:Qué se debe usar*:T|cuidado:Con qué tener cuidado:T'],
  ['riesgo','L',null,'Riesgo','Matriz de riesgos','titulo:Peligro*|area:Área*|probable:Qué tan probable:[1 Baja,2 Media,3 Alta]|grave:Qué tan grave:[1 Leve,2 Seria,3 Muy grave]|control:Cómo se controla*:T|persona_id:Responsable:p',{x:d=>{const n=parseInt(d.probable)*parseInt(d.grave);return `Nivel ${n>=6?'alto':n>=3?'medio':'bajo'} (${n} de 9)`}}],
  ['comite','L',null,'Acta del comité','Comité de seguridad','titulo:Tema*|fecha:Fecha:f*|asisten:Asistentes:T|acuerdos:Acuerdos y tareas*:T|hasta:Próxima reunión:f',{aviso:3}],
  ['bloqueo','T',null,'Bloqueo de máquina','Bloqueo de máquinas','titulo:Máquina bloqueada*|candado:Número del candado*|persona_id:Quién la bloqueó:p*|motivo:Motivo*|fecha:Fecha:f*',{fin:'Ya se desbloqueó',pregunta:'¿Quien puso el candado ya lo retiró y no hay nadie en la máquina?'}],
  ['eslinga','T',null,'Eslinga o cadena','Eslingas y cadenas','titulo:Cuál (número o color)*|capacidad:Capacidad (kg):n|revision:Estado:[Buena,Vigilar,No usar]|fecha:Última revisión:f*|hasta:Próxima revisión:f*',{aviso:7,cuenta:'revision'}],
  ['aseo','T',null,'Revisión de orden y aseo','Orden y aseo por área','titulo:Área*|nota5:Calificación:[5 Excelente,4 Buena,3 Regular,2 Mala,1 Muy mala]|mejorar:Qué mejorar:T|fecha:Fecha:f*'],
  ['residuo','O',null,'Entrega de residuos','Residuos y aceite usado','titulo:Residuo:[Aceite usado,Filtros usados,Trapos con aceite,Baterías,Otro]|cantidad:Cantidad*:n|unidad:Unidad:[Galones,Kilos,Unidades,Canecas]|empresa:A quién se entregó*|certificado:Número del certificado|fecha:Fecha:f*',{suma:'cantidad'}],
  ['fumigacion','O',null,'Fumigación o aseo del local','Fumigación y aseo del local','titulo:Servicio*|empresa:Quién lo hace|valor:Valor:$|hasta:Próxima vez:f*|cada:Se repite:cada',{aviso:7,vuelve:1}],
  ['hojaseguridad','L',null,'Hoja de seguridad','Hojas de seguridad','titulo:Producto químico*|enlace:Enlace de la hoja*:e|cuidado:Qué hacer si hay contacto o derrame:T']],
'Empleados':[
  ['solicitud','M',null,'Permiso o vacaciones','Permisos y vacaciones','titulo:Qué pide:[Permiso,Vacaciones,Cambio de turno,Compensatorio]|fecha:Desde:f*|hasta:Hasta:f*|con:Si es cambio de turno, con quién|motivo:Motivo (opcional):T',{aprueba:1}],
  ['pidecompra','M',null,'Solicitud de compra','Solicitudes de compra','titulo:Qué hace falta*|cantidad:Cantidad*:n|para:Para qué trabajo|urgente:Es urgente:s',{aprueba:1}],
  ['idea','M',null,'Idea','Buzón de ideas','titulo:Su idea*|detalle:Cómo ayudaría:T',{aprueba:1,si:'La vamos a hacer',no:'Por ahora no'}],
  ['reintegro','M',null,'Reintegro','Reintegros a empleados','titulo:Qué compró*|valor:Valor*:$|soporte:Número del recibo*|fecha:Fecha:f*',{aprueba:1,si:'Ya se le pagó'}],
  ['reconocimiento','T',null,'Reconocimiento','Reconocimientos','persona_id:A quién:p*|titulo:Por qué lo felicita*|fecha:Fecha:f*'],
  ['sabe','L',null,'Habilidad','Qué sabe hacer cada uno','persona_id:Empleado:p*|titulo:Qué sabe hacer*|nivelsabe:Nivel:[Aprende,Lo hace solo,Puede enseñar]'],
  ['cumple','L',null,'Cumpleaños','Cumpleaños','titulo:Nombre*|hasta:Próximo cumpleaños:f*|telefono:Teléfono|cada:Se repite:anual',{aviso:1,vuelve:1,hecho:'Ya lo felicité',wa:f=>`¡Feliz cumpleaños, ${f.titulo}! Le deseamos un gran día de parte de todo el equipo de TODOHIDRAULICOS.`}],
  ['emergencia','J',null,'Contacto de emergencia','Contactos de emergencia','persona_id:Empleado:p*|titulo:A quién llamar*|parentesco:Parentesco|telefono:Teléfono*',{llama:1}],
  ['talla','O',null,'Tallas','Tallas de dotación','persona_id:Empleado:p*|titulo:Camisa y pantalón*|botas:Botas|guantes:Guantes'],
  ['fincontrato','J',null,'Contrato de empleado','Contratos de empleados','persona_id:Empleado:p*|titulo:Clase de contrato*|fecha:Empezó:f*|hasta:Termina:f*',{aviso:35}],
  ['examen','J',null,'Examen médico','Próximos exámenes médicos','persona_id:Empleado:p*|titulo:Clase de examen:[Ingreso,Periódico,Retiro]|hasta:Fecha del próximo:f*',{aviso:15,fin:'Ya se hizo',nota:'Guarde solo la fecha. No escriba resultados ni enfermedades.'}],
  ['compensa','E',null,'Compensatorio','Días compensatorios','persona_id:Empleado:p*|titulo:Por qué se le debe*|dias:Días que se le deben*:n|fecha:Fecha:f*',{fin:'Ya los tomó',suma:'dias'}],
  ['aprender','E',null,'Meta de aprendizaje','Plan de aprendizaje','persona_id:Empleado:p*|titulo:Qué va a aprender*|con:Quién le enseña|hasta:Para cuándo:f*',{aviso:7,fin:'Ya lo aprendió'}],
  ['sena','O',null,'Practicante','Practicantes del SENA','titulo:Nombre*|programa:Programa*|tutor:Tutor en la empresa*|horas:Horas cumplidas:n|necesita:Horas que necesita:n|hasta:Termina:f*',{aviso:15,x:d=>libro(d,'horas','necesita')&&`Lleva ${Math.round(entre(d.horas,d.necesita)*100)} % de las horas`}],
  ['contratista','O',null,'Contratista','Contratistas','titulo:Nombre o empresa*|trabajo:Qué hace*|telefono:Teléfono|valor:Valor acordado:$|social:Seguridad social al día:s|hasta:Termina o se revisa:f*',{aviso:7}],
  ['vacante','J',null,'Candidato','Vacantes y candidatos','titulo:Nombre del candidato*|cargo:Para qué cargo*|telefono:Teléfono|etapa:Etapa:[Hoja de vida,Entrevista,Prueba,Elegido,No sigue]|nota:Nota:T',{cuenta:'etapa'}],
  ['evaluacion','E',null,'Evaluación','Evaluación de empleados','persona_id:Empleado:p*|titulo:Periodo (ejemplo: 2026)*|metas:Metas que cumplió:T|fortalezas:Fortalezas:T|mejorar:Qué puede mejorar:T|fecha:Fecha:f*'],
  ['reunion','L',null,'Reunión','Reuniones','titulo:Tema*|fecha:Fecha:f*|asisten:Quiénes:T|acuerdos:Acuerdos y responsables*:T'],
  ['emergenciaturno','L',null,'Turno de emergencia','Turnos de emergencia','persona_id:Quién contesta:p*|titulo:Horario (noche, domingo)*|telefono:Teléfono*|fecha:Desde:f*|hasta:Hasta:f*',{llama:1}]],
'Clientes y ventas':[
  ['puntos','J',null,'Regla de puntos','Programa de puntos y recomendados','titulo:Nombre del programa*|cada:Cuántos pesos pagados dan un punto*:$|vale:Cuánto vale cada punto en descuento*:$|fecha:Se cuentan los pagos desde:f*|referido:Beneficio por recomendar a otro cliente:T',{fin:'Apagar el programa',revisa:d=>!(d.cada>0)||!(d.vale>0)?'Los dos valores deben ser mayores que cero.':d.vale>=d.cada?'Cada punto vale lo mismo o más de lo que el cliente paga por ganarlo. Baje el descuento.':'',x:d=>`Es el ${numero(d.vale/d.cada*100)} % de lo que pagan`,nota:'El cliente ve sus puntos en su cuenta en línea y pide cambiarlos. Mientras no haya una regla, nadie ve puntos. Vale la última que esté activa.'}],
  ['alertacliente','O','clientes','Alerta de un cliente','Alertas de clientes','titulo:Cliente*:c|telefono:Teléfono|aviso:Qué hay que saber*:[Pide factura,Llamar antes de hacer algo,Pago por adelantado,Cliente preferencial,Otro]|nota:Nota:T',{nota:'Sale al recibirle un equipo y al abrir sus órdenes. Solo la ve la oficina.'}],
  ['clienteunido','O','clientes','Cliente unido','Clientes unidos','titulo:Nombre que queda*|principal:Teléfono que queda*|otro:Teléfono repetido*',{nota:'El historial de los dos teléfonos se ve junto. Para separarlos toque «Quitar»: las órdenes no cambian.',revisa:d=>diez(d.principal).length<7||diez(d.otro).length<7||diez(d.principal)===diez(d.otro)?'Escriba dos teléfonos distintos y completos.':''}],
  ['oportunidad','O','clientes','Oportunidad de venta','Oportunidades de venta','titulo:Cliente:c*|telefono:Teléfono*|interes:Qué le interesa*|valor:Valor posible:$|etapa:Etapa:[Interesado,Cotizado,Negociando,Ganada,Perdida]|paso:Próximo paso|hasta:Cuándo:f*',{aviso:0,cuenta:'etapa',suma:'valor',fin:'Terminó',wa:f=>`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS.`}],
  ['llamada','O',null,'Llamada pendiente','Llamadas por hacer','titulo:A quién llamar:c*|telefono:Teléfono*|motivo:Para qué*|hasta:Cuándo:f*',{aviso:0,fin:'Ya lo llamé',llama:1,wa:f=>`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS.`}],
  ['contacto','O','clientes','Contacto de una empresa','Contactos por empresa','titulo:Empresa u obra:c*|nombre:Nombre de la persona*|area:Se encarga de:[Compras,Mantenimiento,Pagos,Recibe en la obra,Autoriza el trabajo,Otro]|telefono:Teléfono*',{llama:1,wa:(f,d)=>`Hola, ${d.nombre}. Le escribimos de TODOHIDRAULICOS.`}],
  ['ingresoobra','L',null,'Requisito de ingreso','Requisitos para entrar a una obra','titulo:Empresa u obra:c*|pide:Cursos y papeles que piden*:T|horario:Horario de ingreso|parqueo:Entrada y parqueo'],
  ['segundavisita','O','visitas','Segunda visita','Segundas visitas pendientes','titulo:Cliente:c*|telefono:Teléfono*|falto:Qué faltó*:T|hasta:Para cuándo:f*',{aviso:2,fin:'Ya se terminó',wa:f=>`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS para coordinar la visita que falta. ¿Le queda bien el ${fechaDia(f.hasta)}?`}],
  ['licitacion','J',null,'Licitación','Licitaciones','titulo:Empresa y objeto*|papeles:Papeles que piden:T|valor:Valor:$|resultado:Resultado:[En preparación,Enviada,Ganada,Perdida]|hasta:Fecha límite:f*',{aviso:7,cuenta:'resultado',fin:'Terminó'}],
  ['ordencompra','O','dinero','Orden de compra del cliente','Órdenes de compra de clientes','titulo:Cliente:c*|numero:Número*|orden:Orden del taller:o|valor:Valor:$|enlace:Enlace del archivo:e|fecha:Fecha:f*'],
  ['descuentocantidad','L','inventario','Descuento por cantidad','Descuentos por cantidad','titulo:Producto*:P|desde:Desde qué cantidad*:n|porcentaje:Descuento (%)*:n',{nota:'El precio baja solo en ventas y pedidos al llegar a esa cantidad. No se suma a otros descuentos: queda el que más le sirve al cliente.',revisa:d=>!productos.some(p=>p.activo&&rotulo(p).slice(0,120)===d.titulo)?'Elija el producto de la lista.':d.porcentaje>=.5&&d.porcentaje<=90?'':'El descuento va de 0,5 a 90 %.'}],
  ['frase','L',null,'Respuesta para el cliente','Respuestas para objeciones','titulo:Lo que dice el cliente*|responde:Qué responder*:T'],
  ['mensajewa','O',null,'Mensaje de WhatsApp','Mensajes de WhatsApp','titulo:Nombre del mensaje*|texto:Mensaje*:T',{mensaje:1}],
  ['perdida','O',null,'Venta perdida','Ventas perdidas por falta de producto','titulo:Producto que pidieron*|cantidad:Cantidad:n|cliente:Cliente:c|telefono:Teléfono|valor:Valor que se dejó de vender:$|fecha:Fecha:f*',{suma:'valor',wa:(f,d)=>`Hola${d.cliente?', '+d.cliente:''}. Le escribimos de TODOHIDRAULICOS. Ya tenemos ${f.titulo}. ¿Todavía lo necesita?`}],
  ['vale','O','dinero','Vale de compra','Vales de compra','titulo:Para quién:c*|codigo:Código*|valor:Valor*:$|hasta:Vence:f*',{fin:'Ya lo usó',suma:'valor'}],
  ['alquiler','O','dinero','Equipo alquilado','Alquiler de equipos','titulo:Equipo*|cliente:Cliente:c*|telefono:Teléfono*|valor:Valor del alquiler*:$|deposito:Depósito:$|fecha:Entregado el:f*|hasta:Debe devolverlo el:f*',{aviso:1,fin:'Lo devolvió',pide:'devuelto:Cuánto depósito se le devolvió:$',suma:'valor',wa:(f,d)=>`Hola, ${d.cliente}. Le recordamos que el alquiler de ${f.titulo} termina el ${fechaDia(f.hasta)}. TODOHIDRAULICOS.`}],
  ['muestra','O',null,'Muestra entregada','Muestras gratis','titulo:Producto*|cliente:A quién:c*|cantidad:Cantidad:n|fecha:Fecha:f*'],
  ['regalo','O',null,'Regalo','Regalos de fin de año','titulo:Cliente:c*|que:Qué se le da*|persona_id:Quién lo entrega:p|entregado:Ya se entregó:s'],
  ['obra','O',null,'Obra de la región','Obras de la región','titulo:Obra o empresa*|lugar:Municipio*|contacto:Contacto|telefono:Teléfono|maquinas:Máquinas que tienen:T|hasta:Visitarla el:f',{aviso:2}],
  ['competencia','J',null,'Precio de la competencia','Precios de la competencia','titulo:Producto o servicio*|quien:Quién lo vende*|valor:Precio de ellos*:$|mio:Precio nuestro:$|fecha:Fecha:f*',{x:d=>libro(d,'mio','valor')&&(d.mio===d.valor?'Mismo precio':`Nuestro precio es ${Math.abs(Math.round(entre(d.mio-d.valor,d.valor)*100))} % más ${d.mio>d.valor?'alto':'bajo'}`)}],
  ['publicacion','O',null,'Publicación','Calendario de publicaciones','titulo:Qué se va a publicar*|red:Dónde:[Facebook,Instagram,WhatsApp,Todas]|texto:Texto:T|hasta:Fecha:f*',{aviso:0,fin:'Ya se publicó'}],
  ['datopersonal','J',null,'Solicitud de datos personales','Solicitudes de datos personales','titulo:Quién lo pide*|telefono:Teléfono o correo*|pide:Qué pide:[Ver sus datos,Corregirlos,Borrarlos,No recibir mensajes]|hasta:Responder antes del:f*',{aviso:5,fin:'Ya se respondió'}],
  ['visitante','T',null,'Visitante','Visitantes del taller','titulo:Nombre*|empresa:Empresa|busca:A quién busca|fecha:Fecha:f*|entra:Hora de entrada:h*',{fin:'Ya salió'}]],
'Compras e inventario':[
  ['equivalente','L','inventario','Repuesto equivalente','Repuestos equivalentes','titulo:Referencia original*|otra:Marca y referencia que también sirve*|nota:Con qué tener cuidado:T'],
  ['devproveedor','O','inventario','Devolución a proveedor','Devoluciones a proveedores','titulo:Producto*|proveedor:Proveedor:r*|cantidad:Cantidad*:n|motivo:Motivo*:T|fecha:Se envió el:f*|hasta:Debe responder el:f',{aviso:1,fin:'Ya respondió',nota:'Esta lista no cambia las existencias. Haga la salida en Inventario.'}],
  ['garantiarep','O','inventario','Garantía de repuesto','Garantías de repuestos','titulo:Repuesto*|proveedor:Proveedor:r*|factura:Factura|orden:En qué orden se puso:o|hasta:Garantía hasta:f*',{aviso:10}],
  ['nucleo','O','inventario','Núcleo por devolver','Núcleos por devolver','titulo:Pieza vieja*|cliente:Quién la debe entregar:c*|telefono:Teléfono|valor:Valor del núcleo:$|hasta:Plazo:f*',{aviso:2,fin:'Ya la entregó',wa:(f,d)=>`Hola, ${d.cliente}. Le recordamos entregar la pieza usada: ${f.titulo}, antes del ${fechaDia(f.hasta)}. TODOHIDRAULICOS.`}],
  ['danado','O','inventario','Producto perdido o dañado','Productos perdidos o dañados','titulo:Producto:P*|cantidad:Cantidad*:n|motivo:Motivo*|persona_id:Responsable:p|valor:Costo:$|fecha:Fecha:f*',{suma:'valor',nota:'Esta lista no cambia las existencias. Haga la salida en Inventario.'}],
  ['guia','O','inventario','Envío en camino','Compras que vienen en camino','titulo:Qué viene*|proveedor:Proveedor:r|transporta:Transportadora*|guia:Número de guía*|hasta:Llega el:f*',{aviso:0,fin:'Ya llegó'}],
  ['reciclaje','O','gastos','Venta de reciclaje','Material reciclable','titulo:Material*|kilos:Kilos*:n|valor:Dinero recibido*:$|empresa:Comprador|fecha:Fecha:f*',{suma:'valor'}],
  ['califica','O','inventario','Calificación de proveedor','Calificación de proveedores','titulo:Proveedor:r*|calidad:Calidad (1 a 5)*:5|precio:Precio (1 a 5)*:5|cumple:Cumplimiento (1 a 5)*:5|nota:Nota:T',{x:d=>`Promedio: ${numero(Math.round((d.calidad+d.precio+d.cumple)/3*10)/10)} de 5`}],
  ['condicion','O','inventario','Condición de proveedor','Plazos y días de despacho','titulo:Proveedor:r*|plazo:Días de plazo para pagar:n|dias:Qué días despacha*|minimo:Pedido mínimo:$|preferido:Para qué productos es el preferido:T'],
  ['contratoprov','J',null,'Contrato con proveedor','Contratos con proveedores','titulo:Proveedor:r*|condiciones:Condiciones*:T|fecha:Empieza:f*|hasta:Termina:f*',{aviso:30}],
  ['prontopago','O','dinero','Descuento por pronto pago','Descuentos por pronto pago','titulo:Proveedor:r*|valor:Valor de la factura*:$|porciento:Descuento (%)*:n|hasta:Pagar antes del:f*',{aviso:3,fin:'Ya se pagó',x:d=>`Se ahorra ${pesos(Math.round(d.valor*d.porciento/100))} si paga a tiempo`}],
  ['importacion','J',null,'Importación','Compras de importación','titulo:Producto*|unidades:Unidades*:n|dolares:Costo total en dólares*:n|tasa:Valor del dólar*:n|flete:Flete:$|impuestos:Impuestos y trámites:$|hasta:Llega el:f',{aviso:1,fin:'Ya llegó',x:d=>{const t=Math.round(d.dolares*d.tasa+(d.flete||0)+(d.impuestos||0));return `Costo final: ${pesos(t)} · ${pesos(Math.round(entre(t,d.unidades)))} por unidad`}}],
  ['consigna','O','inventario','Producto en consignación','Productos en consignación','titulo:Producto*|proveedor:De quién es:r*|cantidad:Cantidad recibida*:n|vendidas:Cuántas se han vendido:n|valor:Se le paga por cada una*:$',{x:d=>`Se le debe ${pesos(Math.round((d.vendidas||0)*d.valor))} · quedan ${numero(d.cantidad-(d.vendidas||0))}`}],
  ['corte','T','inventario','Herramienta de corte','Brocas e insertos gastados','titulo:Broca, inserto o disco*|cantidad:Cuántos se gastaron*:n|orden:En qué orden:o|valor:Costo:$|fecha:Fecha:f*'],
  ['anticipoprov','O','dinero','Anticipo a proveedor','Anticipos a proveedores','titulo:Proveedor:r*|valor:Valor*:$|para:Para qué*|fecha:Fecha:f*|hasta:Debe entregar el:f*',{aviso:1,fin:'Ya cumplió',suma:'valor'}]],
'Dinero':[
  ['arqueo','O','gastos','Conteo de caja','Conteos de caja','titulo:Caja*|fecha:Día:f*|contado:Contado*:$|esperado:Debía haber*:n',{nota:'Es más fácil desde Caja diaria, con «Contar billetes».',x:d=>{const n=d.contado-d.esperado;return n?`${n>0?'Sobraron':'Faltaron'} ${pesos(Math.abs(n))}`:'Cuadró'}}],
  ['categoriagasto','L',null,'Categoría de gasto','Categorías de gasto propias','titulo:Nombre*|grupo:Se suma en:gasto',{nota:'Salen en la lista de tipos al anotar un gasto.'}],
  ['gastofijo','J','gastos','Gasto fijo','Gastos fijos automáticos','titulo:Qué es (arriendo, luz, internet)*|categoria:Categoría:gasto|valor:Valor de cada mes*:$|medio:Cómo se paga:medio|hasta:Próximo cobro:f*',{suma:'valor',nota:'Ese día el sistema lo anota solo en Gastos, y repite cada mes. No paga nada: usted hace el pago.',revisa:d=>d.hasta<HOY()&&'La fecha del próximo cobro no puede haber pasado.'}],
  ['impuesto','O','dinero','Fecha de impuestos','Calendario de impuestos','titulo:Impuesto o trámite*|hasta:Fecha límite:f*|valor:Valor aproximado:$|cada:Se repite:cada|nota:Nota',{aviso:8,vuelve:1,hecho:'Ya se presentó',nota:'Confirme las fechas con su contador.'}],
  ['promesa','O','dinero','Promesa de pago','Promesas de pago','titulo:Cliente:c*|telefono:Teléfono*|orden:Orden:o|valor:Cuánto prometió*:$|hasta:Qué día*:f',{aviso:0,suma:'valor',fin:'Cumplió',falla:'No cumplió',wa:(f,d)=>`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS. Quedamos en su pago de ${pesos(d.valor)} para el ${fechaDia(f.hasta)}. ¿Nos confirma, por favor?`}],
  ['cheque','O','dinero','Cheque','Cheques','titulo:De quién:c*|numero:Banco y número*|valor:Valor*:$|hasta:Se cobra el:f*',{aviso:0,suma:'valor',fin:'Ya se cobró',falla:'Lo devolvieron'}],
  ['prestamo','J','dinero','Préstamo del negocio','Préstamos del negocio','titulo:Banco o persona*|valor:Valor de la cuota*:$|cuotas:Cuotas que faltan*:n|interes:Interés al mes (%):n|hasta:Próxima cuota:f*',{aviso:3,cuota:1,x:d=>`Falta pagar ${pesos(Math.round(d.valor*d.cuotas))}`}],
  ['desgaste','J',null,'Equipo propio','Desgaste de sus equipos','titulo:Equipo*|valor:Cuánto costó*:$|anios:Años de vida útil*:n|fecha:Lo compró el:f*',{x:(d,f)=>{const a=(new Date(HOY())-new Date(f.fecha))/DIA/365.25;return `Hoy vale cerca de ${pesos(Math.max(0,Math.round(d.valor*(1-entre(a,d.anios)))))}`},nota:'Cuenta sencilla: pierde el mismo valor cada año. No reemplaza la del contador.'}],
  ['socio','J',null,'Movimiento de socio','Socios','titulo:Socio*|clase:Qué fue:[Aporte,Retiro,Reparto de ganancias]|valor:Valor*:$|fecha:Fecha:f*|nota:Nota',{cuenta:'clase'}],
  ['seguro','J',null,'Seguro','Seguros de la empresa','titulo:Qué cubre*|empresa:Aseguradora*|poliza:Número de póliza|valor:Valor:$|hasta:Vence:f*',{aviso:30}],
  ['arriendo','J',null,'Contrato de arriendo','Contratos de arriendo','titulo:Local o equipo*|dueno:Dueño*|telefono:Teléfono|valor:Valor al mes*:$|sube:Aumento de cada año (%):n|hasta:Vence:f*',{aviso:60,x:d=>d.sube&&`Con el aumento quedaría en ${pesos(Math.round(d.valor*(1+d.sube/100)))}`}],
  ['donacion','J',null,'Donación o patrocinio','Donaciones y patrocinios','titulo:A quién*|que:Qué se dio*|valor:Valor:$|fecha:Fecha:f*',{suma:'valor'}]],
'Viajes y vehículos':[
  ['viaje','O','gastos','Cuentas de un viaje','Cuentas de los viajes','persona_id:Quién viaja:p*|titulo:A dónde*|entregado:Dinero entregado*:$|comida:Comida:$|hotel:Hotel:$|peajes:Peajes:$|otros:Gasolina y otros:$|fecha:Fecha:f*',{fin:'Cuentas cerradas',x:d=>{const s=d.entregado-(d.comida||0)-(d.hotel||0)-(d.peajes||0)-(d.otros||0);return s>=0?`Sobran ${pesos(s)}`:`Hay que devolverle ${pesos(-s)}`}}],
  ['gasolina','T',null,'Tanqueada','Gasolina y rendimiento','titulo:Placa*|galones:Galones*:n|valor:Valor*:$|km:Kilometraje*:n|fecha:Fecha:f*',{suma:'valor',x:(d,f)=>{const a=deTipo('gasolina').filter(x=>plano(x.titulo)===plano(f.titulo)&&x.datos.km<d.km).sort((x,y)=>y.datos.km-x.datos.km)[0];return a&&`${numero(Math.round(entre(d.km-a.datos.km,d.galones)*10)/10)} km por galón`}}],
  ['multa','O','gastos','Multa o peaje','Multas y peajes por vehículo','titulo:Placa*|clase:Qué fue:[Multa,Peaje,Parqueadero]|valor:Valor*:$|persona_id:Quién manejaba:p|fecha:Fecha:f*',{suma:'valor',cuenta:'clase'}],
  ['camioneta','T',null,'Préstamo de camioneta','Quién tiene la camioneta','titulo:Placa*|persona_id:Quién la tiene:p*|para:Para qué*|km:Kilometraje al salir:n|fecha:Salió el:f*|entra:Hora:h',{fin:'Ya la devolvió'}],
  ['llanta','O','gastos','Cambio de llantas o aceite','Llantas y aceite de los vehículos','titulo:Placa*|que:Qué se cambió*|km:Kilometraje:n|valor:Valor:$|hasta:Próximo cambio:f*|cada:Se repite:cada',{aviso:7,vuelve:1}],
  ['hotel','L',null,'Hotel recomendado','Hoteles recomendados','titulo:Hotel*|lugar:Municipio*|telefono:Teléfono|valor:Precio por noche:$|nota:Qué tal es:T',{llama:1}],
  ['telefonoayuda','L',null,'Teléfono de emergencia','Teléfonos de emergencia','titulo:Hospital, bomberos o policía*|lugar:Municipio*|telefono:Teléfono*',{llama:1}]],
'Página web y sistema':[
  ['avisoweb','J',null,'Aviso en la página','Avisos y promociones en la página','clase:Qué es:[Aviso,Promoción,Horario especial,Noticia,Feria o evento]|titulo:Título*|texto:Texto corto*:T|fecha:Se muestra desde:f*|hasta:Se quita el:f*|dia:Si es horario especial, qué día:f|abre:Ese día abre a las:h|cierra:Ese día cierra a las:h|cerrado:Ese día no se abre:s',{nota:'Sale arriba en la página web y se quita solo cuando pasa la fecha. No escriba datos de clientes.',x:(d,f)=>f.fecha>HOY()?'Todavía no sale':f.hasta<HOY()?'Ya se quitó de la página':'Está en la página'}],
  ['recordatorio','P',null,'Recordatorio','Mis recordatorios','titulo:Qué debe recordar*|hasta:Qué día:f*|entra:Hora:h|nota:Nota:T',{aviso:0,mio:1,fin:'Ya lo hice'}]],
'La página web':[
  ['personaweb','J',null,'Persona del equipo','Equipo que sale en la página','titulo:Nombre*|cargo:Cargo*',{nota:'Sale en «La empresa». Pida permiso a cada persona antes de publicar su nombre y su foto.',botones:f=>jefe()?[boton(f.datos.foto?'Cambiar foto':'Poner foto',()=>fotoPersona(f))]:[],x:d=>d.foto?'Con foto':'Sin foto'}],
  ['hitoweb','J',null,'Momento de la historia','Historia de la empresa','ano:Año*:n|titulo:Qué pasó*|texto:Cuéntelo en pocas palabras:T',{revisa:d=>d.ano<1950||d.ano>+HOY().slice(0,4)||d.ano%1?'Revise el año.':'',nota:'Sale en orden de año en «La empresa».'}],
  ['casoweb','J',null,'Caso de éxito','Casos de éxito','titulo:Título*|problema:El problema*:T|solucion:La solución*:T|resultado:El resultado*:T',{nota:'Sale en la página. No escriba el nombre del cliente sin su permiso.'}],
  ['marcaweb','J',null,'Marca que atienden','Marcas que atienden','titulo:Marca*|texto:Qué hacen para esa marca*:T',{nota:'Sale en la página.'}],
  ['aliadoweb','J',null,'Aliado','Talleres y transportadores aliados','titulo:Nombre*|que:Qué hace*|ciudad:Ciudad',{nota:'Sale en la página. Pídale permiso antes de publicarlo.'}],
  ['cursoweb','O',null,'Capacitación','Capacitaciones abiertas al público','titulo:Curso*|hasta:Qué día es:f*|entra:Hora:h|lugar:Lugar*|cupos:Cupos:n|texto:De qué trata:T',{aviso:3,fin:'Ya se dictó',nota:'La gente se inscribe en la página hasta que se llenen los cupos.',revisa:d=>d.cupos!=null&&(d.cupos<1||d.cupos>9999||d.cupos%1)?'Los cupos van en números enteros.':'',x:(d,f)=>{const n=inscritos(f.id);return `Inscritos: ${n}${d.cupos?' de '+d.cupos:''}`}}],
  ['constancia','O',null,'Constancia','Constancias de capacitación','titulo:Nombre de quien asistió*|curso:Curso*|horas:Cuántas horas:n|fecha:Fecha del curso:f*',{nota:'Cada constancia lleva un código. Cualquiera puede confirmarlo en la página, en «Verificar un documento».',botones:f=>f.estado==='activa'?[boton('Constancia en PDF',()=>crearArchivo(()=>pdfConstancia(f),$('#fallo')))]:[]}],
  ['ofertaweb','O','inventario','Oferta','Ofertas de un producto','titulo:Producto*:P|porcentaje:Descuento en %*:n|hasta:Se acaba el:f*',{aviso:2,fin:'Terminar oferta',nota:'Baja el precio solo en la tienda de la página. El producto debe estar publicado en la tienda.',revisa:d=>!elegido(d.titulo)?'Elija el producto de la lista.':!(d.porcentaje>=.5&&d.porcentaje<=90)?'El descuento va de 0,5 a 90.':'',x:(d,f)=>{const p=elegido(f.titulo),v=p&&preciosDe(p.id);return p&&v.precio?`Queda en ${pesos(Math.round(v.precio*(1-d.porcentaje/100)))}${v.costo&&v.precio*(1-d.porcentaje/100)<v.costo?'. Está por debajo del costo':''}${p.publicado?'':'. No sale: falta publicarlo en la tienda'}`:''}}],
  ['fallaapp','M',null,'Falla de la aplicación','Fallas de la aplicación','titulo:Qué pasó*|detalle:Qué estaba haciendo:T|pantalla:En qué pantalla|aparato:Aparato|version:Versión',{aprueba:1,si:'Ya se arregló',no:'No era una falla',botones:f=>f.datos.foto?[boton('Ver captura',()=>verCaptura(f.datos.foto))]:[]}],
  ['enviozona','O','pedidos','Envío','Valor del envío por ciudad','titulo:Ciudad*|valor:Valor del envío:$|minimo:Pedido mínimo:$|demora:Cuánto se demora',{nota:'Sale en la tienda. Si deja el valor vacío, dice que se confirma por WhatsApp.'}]]
};
// ---------- De cada renglón sale una libreta con su formulario, su lista y sus avisos ----------
const noVale=t=>Object.assign(new Error(t),{texto:t});
const REGLA={},CADA_LIBRO={0:'No se repite',...CADA};
const DINERO_LIBRO=new Set();
function preguntasDe(texto){
  return texto.split('|').map(p=>{const i=p.indexOf(':');let r=p.slice(i+1),tipo='';const m=r.match(/:(\[.*\]|[a-zA-Z$5]+\*?)$/);if(m){tipo=m[1];r=r.slice(0,-m[0].length)}
    const req=/\*$/.test(r)||/\*$/.test(tipo);return {k:p.slice(0,i),t:r.replace(/\*$/,''),tipo:tipo.replace(/\*$/,''),req}});
}
const ordenesLibro=()=>Object.fromEntries(ordenes.filter(o=>o.estado!=='anulado').slice(0,300).map(o=>[o.id,`${ot(o)} · ${o.nombre} · ${o.equipo}`]));
function campoLibro(q,f){
  const v=COLUMNAS.includes(q.k)?f?.[q.k]:f?.datos[q.k],x={req:q.req,valor:v},lis=l=>({de:Object.fromEntries(l.map(a=>[a,a])),valor:v??l[0]});
  if(q.tipo[0]==='[')return [q.k,q.t,'lista',lis(q.tipo.slice(1,-1).split(','))];
  return {T:()=>[q.k,q.t,'largo',{...x,max:800}],n:()=>[q.k,q.t,'numero',{...x,paso:.001}],5:()=>[q.k,q.t,'numero',{...x,min:1,max:5}],$:()=>[q.k,q.t,'numero',x],f:()=>[q.k,q.t,'fecha',{...x,valor:v??(q.k==='fecha'&&!f?.id?HOY():undefined)}],h:()=>[q.k,q.t,'hora',x],s:()=>[q.k,q.t,'si',x],
    p:()=>[q.k,q.t,'lista',{de:gente(),valor:v??'',...!q.req&&{vacio:'Sin escoger'}}],o:()=>[q.k,q.t,'lista',{de:ordenesLibro(),valor:v??'',...!q.req&&{vacio:'Ninguna'}}],c:()=>[q.k,q.t,'texto',{...x,lista:'lnombres'}],P:()=>[q.k,q.t,'texto',{...x,lista:'lproductos'}],r:()=>[q.k,q.t,'texto',{...x,lista:'lproveedores'}],
    e:()=>[q.k,q.t,'texto',{...x,max:500,guia:'https://'}],cada:()=>[q.k,q.t,'lista',{de:CADA_LIBRO,valor:v??'0'}],anual:()=>[q.k,q.t,'lista',{de:{12:'Cada año'},valor:'12'}],gasto:()=>[q.k,q.t,'lista',{de:GASTO,valor:v??'arriendo'}],medio:()=>[q.k,q.t,'lista',{de:MEDIOS,valor:v??'transferencia'}]}[q.tipo]?.()||[q.k,q.t,q.k==='telefono'?'tel':'texto',{...x,max:q.k==='titulo'?120:160}];
}
function decir(q,f){
  const v=COLUMNAS.includes(q.k)?f[q.k]:f.datos[q.k];if(v==null||v===''||q.tipo==='e')return '';
  const t={$:()=>pesos(v),n:()=>numero(v),5:()=>numero(v),f:()=>fechaDia(v),s:()=>v?'Sí':'No',p:()=>nombreDe(v)||'Usuario retirado',o:()=>{const o=ordenes.find(x=>x.id===v);return o?`${ot(o)} · ${o.nombre}`:'Orden que usted no ve'},cada:()=>+v?CADA_LIBRO[v]:'',anual:()=>'',gasto:()=>GASTO[v],medio:()=>MEDIOS[v]}[q.tipo]?.()??String(v);
  return t&&`${q.t}: ${t}`;
}
const suyaLibro=f=>f.persona_id===miId;
function botonesLibro(f){
  const g=REGLA[f.tipo],x=g.x7,d=f.datos,abierta=f.estado==='activa',l=[];
  const cerrar=(como,pide)=>pide?formulario(como,preguntasDe(pide).map(q=>campoLibro(q)),r=>guardarFicha(f,{estado:'cerrada',datos:{...d,...r,como,cuando:HOY()}})):(!x.pregunta||confirm(x.pregunta))&&intentar(()=>guardarFicha(f,{estado:'cerrada',datos:{...d,como,cuando:HOY()}}),'Listo. Quedó en «Terminados».');
  if(abierta&&x.aprueba&&jefe())l.push(boton(x.si||'Aprobar',()=>responderLibro(f,x.si||'Aprobado'),'fuerte'),boton(x.no||'No aprobar',()=>responderLibro(f,x.no||'No aprobado')));
  if(abierta&&(escribe(f.tipo)||x.mio&&suyaLibro(f))){
    if(x.cuota)l.push(boton('Pagó la cuota',()=>confirm('¿Marcar pagada esta cuota?')&&intentar(()=>guardarFicha(f,d.cuotas>1?{hasta:masMeses(f.hasta,1),datos:{...d,cuotas:d.cuotas-1}}:{estado:'cerrada',datos:{...d,cuotas:0,como:'Pagado completo',cuando:HOY()}}),'Cuota anotada. Regístrela también en Gastos.'),'fuerte'));
    if(x.vuelve)l.push(boton(x.hecho||'Ya se hizo',()=>intentar(()=>{const n=+d.cada;if(!n)return guardarFicha(f,{estado:'cerrada',datos:{...d,como:x.hecho||'Ya se hizo',cuando:HOY()}});let s=masMeses(f.hasta,n);while(s<=HOY())s=masMeses(s,n);return guardarFicha(f,{hasta:s,datos:{...d,ultimo:HOY()}})},+d.cada?'Listo. Quedó la próxima fecha.':'Listo.'),'fuerte'));
    if(x.fin)l.push(boton(x.fin,()=>cerrar(x.fin,x.pide),'fuerte'));if(x.falla)l.push(boton(x.falla,()=>cerrar(x.falla)));
  }
  if(!abierta&&escribe(f.tipo)&&!(x.aprueba&&f.estado==='cerrada'))l.push(boton('Volver a abrir',()=>intentar(()=>guardarFicha(f,{estado:'activa',datos:{...d,como:null,cuando:null}}),'Quedó abierto otra vez.')));
  if(d.telefono&&/\d{7}/.test(String(d.telefono).replace(/\D/g,''))){if(x.llama)l.push(ir('Llamar','tel:'+String(d.telefono).replace(/[^\d+]/g,'')));if(x.wa&&abierta)l.push(wa(d.telefono,x.wa(f,d)))}
  if(x.botones&&(abierta||f.tipo!=='bloquehidraulico')&&(escribe(f.tipo)||x.llama||suyaLibro(f)))l.push(...x.botones(f));
  if(x.lee&&abierta)l.push(...botonesLeer(f,x));if(x.curso&&abierta)l.push(...botonesCurso(f));
  if(CON_ADJUNTOS.has(f.tipo)&&f.estado!=='anulada')l.push(...botonesAdjunto(f));
  if(x.mensaje)l.push(ir('Abrir en WhatsApp','https://wa.me/?text='+encodeURIComponent(d.texto)),boton('Copiar',()=>navigator.clipboard.writeText(d.texto).then(()=>tostar('Copiado.'),()=>tostar('No se pudo copiar.'))));
  if(/^https:\/\/[^\s<>"]+$/.test(d.enlace||''))l.push(ir('Abrir archivo',d.enlace));
  return l;
}
function responderLibro(f,como){formulario(como,[['nota','Respuesta para el empleado','texto',{max:200}]],r=>guardarFicha(f,{estado:'cerrada',datos:{...f.datos,como,respuesta:r.nota,cuando:HOY()}}))}
function verLibro(f){
  const g=REGLA[f.tipo],d=f.datos,m=g.dinero&&d[g.dinero]!=null?pesos(d[g.dinero]):f.hasta&&f.estado==='activa'?fechaDia(f.hasta):'';
  let extra='';try{extra=g.x7.x?.(d,f)||''}catch{/* faltan datos para la cuenta */}
  return [m,[f.estado!=='activa'&&[d.como||(f.estado==='anulada'?'Quitado':'Terminado'),d.cuando&&fechaDia(d.cuando),d.respuesta].filter(Boolean).join(' · '),extra,...g.p.filter(q=>q.k!=='titulo'&&q.k!==g.dinero).map(q=>decir(q,f)),g.quien==='M'&&'Lo pidió '+(nombreDe(f.persona_id)||'alguien del equipo'),f.estado==='activa'&&f.hasta&&g.x7.aviso!=null&&cuando(f.hasta)]];
}
for(const [a,l] of Object.entries(MASLIBRO))(LIBRO[a]??=[]).push(...l);
for(const [area,l] of Object.entries(LIBRO))for(const [t0,quien,modulo,uno,otros,texto,x={}] of l){
  const t=t0.toLowerCase(),p=preguntasDe(texto),dinero=p.find(q=>q.tipo==='$')?.k;
  REGLA[t]={area,quien,modulo,p,x7:x,dinero};
  FICHA[t]={uno,otros,nueva:'Agregar',nota:x.nota,campos:(f,e)=>p.map(q=>campoLibro(q,f||e)),ver:verLibro,mas:botonesLibro,propia:botonesLibro,
    arma:(d,f)=>{for(const q of p)if(q.tipo==='e'&&d[q.k]&&!/^https:\/\/[^\s<>"]+$/.test(d[q.k]))throw noVale('El enlace debe empezar por https://');const no=x.revisa?.(d,f);if(no)throw noVale(no);return t==='gastofijo'?{...d,dia:+d.hasta.slice(8)}:quien==='M'||quien==='P'?{...d,persona_id:f?.persona_id||miId}:d}};
}
const libroPuede=t=>{const g=REGLA[t];return g&&(!g.modulo||tiene(g.modulo))&&(jefe()||!(g.quien==='J'||g.quien==='O'&&rol!=='recepcion'))};
const libroEscribe=t=>{const q=REGLA[t].quien;return q==='P'||jefe()||(q==='T'||'OL'.includes(q)&&rol==='recepcion')};
const libroCrea=t=>libroPuede(t)&&(libroEscribe(t)||REGLA[t].quien==='M');

// ---------- La pantalla: se escoge la lista y se ve lo que tiene ----------
let listaDe='',ultimaLista=null;
const buscaL=$('#buscarlista'),estadoL=$('#estadolista');
const textoFicha=f=>plano([f.titulo,nombreDe(f.persona_id),...verLibro(f)[1]].filter(Boolean).join(' '));
const abiertas=new Set(['Taller']);
function pintarListas(){
  if(!rol||vista!=='listas')return;
  const q=plano(buscaL.value.trim()),todas=Object.keys(REGLA).filter(libroPuede);
  $('#indicelistas').hidden=!!listaDe;$('#unalista').hidden=!listaDe;
  if(!listaDe){
    const halla=q?fichas.filter(f=>REGLA[f.tipo]&&f.estado!=='anulada'&&todas.includes(f.tipo)&&textoFicha(f).includes(q)).slice(0,20):[];
    $('#hallado').replaceChildren(...halla.length?[el('h2',{textContent:'Encontrado'}),...halla.map(f=>{const y=filaFicha(f);y.querySelector('.cabeza').before(el('small',{textContent:FICHA[f.tipo].otros}));return y})]:[]);
    const grupos=Object.keys(LIBRO).map(a=>[a,todas.filter(t=>REGLA[t].area===a&&(!q||plano(FICHA[t].otros+' '+FICHA[t].uno+' '+a).includes(q)))]).filter(x=>x[1].length);
    $('#temaslistas').replaceChildren(...grupos.length?grupos.map(([a,l])=>el('details',{className:'li-tema',open:!!$('#buscarlista').value.trim()||abiertas.has(a),ontoggle:e=>{if($('#buscarlista').value.trim())return;abiertas[e.target.open?'add':'delete'](a)}},el('summary',{textContent:`${a} (${l.length})`}),el('div',{className:'li-botones'},...l.map(t=>{const n=deTipo(t).length,b=boton(FICHA[t].otros,()=>abrirLista(t));if(n)b.append(el('span',{className:'li-cuenta',textContent:n}));return b})))):halla.length?[]:[vacio('No hay listas con ese nombre.')]);
    return;
  }
  const c=FICHA[listaDe],g=REGLA[listaDe],e=estadoL.value,l=porDias('listas',fichas.filter(f=>f.tipo===listaDe&&f.estado===e),fechasFicha).filter(f=>(g.quien!=='P'||suyaLibro(f))&&(!q||textoFicha(f).includes(q))).sort(g.x7.aviso!=null&&e==='activa'?(a,b)=>(a.hasta||'9')<(b.hasta||'9')?-1:1:(a,b)=>(a.fecha||a.creado_en)<(b.fecha||b.creado_en)?1:-1);
  $('#nombrelista').textContent=c.otros;$('#notalista').textContent=c.nota||'';$('#notalista').hidden=!c.nota;$('#agregarlista').hidden=!libroCrea(listaDe);$('#pdflista').hidden=!l.length;
  const s=g.x7.suma,k=g.x7.cuenta,n=k?[...l.reduce((m,f)=>m.set(f.datos[k],(m.get(f.datos[k])||0)+1),new Map())].sort((a,b)=>b[1]-a[1]).slice(0,3):[];
  cifras('#cifraslista',[[l.length,l.length===1?'Anotado':'Anotados'],...s&&l.length?[[g.p.find(q=>q.k===s).tipo==='$'?corto(total(l,f=>+f.datos[s]||0)):numero(total(l,f=>+f.datos[s]||0)),'En total']]:[],...n.filter(x=>x[0]).map(([t,v])=>[v,t])].slice(0,4));
  $('#llistas').replaceChildren(...l.length?l.slice(0,100).map(filaFicha):[nadaPorDias('listas',q?'No hay nada con esas palabras.':e==='activa'?'No hay nada anotado todavía.':'No hay nada aquí.')]);
  ultimaLista={c,l};
}
function abrirLista(t){listaDe=t;buscaL.value='';estadoL.value='activa';delete diasDe.listas;pintarBarraDias('listas');ver('listas');scrollTo(0,0);$('#nombrelista').focus()}
$('#volverlistas').addEventListener('click',()=>{listaDe='';buscaL.value='';pintarListas();scrollTo(0,0)});
$('#agregarlista').addEventListener('click',()=>pedirFicha(listaDe));
buscaL.addEventListener('input',pintarListas);estadoL.addEventListener('change',pintarListas);
$('#pdflista').addEventListener('click',()=>crearArchivo(async()=>{
  const {c,l}=ultimaLista,{H,fin}=await documento('Lista',c.otros,[['Cantidad',String(l.length)],['Estado',estadoL.selectedOptions[0].textContent]]);
  H.titulo(c.otros);for(const f of l){const [m,d]=verLibro(f);H.pares([[m||' ',f.titulo]]);H.y-=14;H.parrafo(d.filter(Boolean).join('\n')||' ',{t:8.5,c:GRIS})}
  return fin(`TODOHIDRAULICOS-${plano(c.otros).replace(/\W+/g,'-')}-${HOY()}`);
},$('#fallo')));
// Lo que tiene fecha entra solo a «Pendientes», con sus botones
function librosPorVencer(pon,h){
  for(const f of fichas){const g=REGLA[f.tipo];if(!g||f.estado!=='activa'||!libroPuede(f.tipo)||g.x7.mio&&!suyaLibro(f))continue;
    if(g.x7.aprueba){if(jefe())pon(f.fecha||enBogota(f.creado_en),`${FICHA[f.tipo].uno}: ${f.titulo}`,'Lo pidió '+(nombreDe(f.persona_id)||'alguien del equipo')+'. Falta su respuesta.',...botonesLibro(f))}
    else if(g.x7.aviso!=null&&f.hasta&&f.hasta<=suma(h,g.x7.aviso))pon(f.hasta,`${FICHA[f.tipo].uno}: ${f.titulo}`,verLibro(f)[1].filter(Boolean).slice(0,2),...botonesLibro(f))}
}
MODULOS.push([pintarListas,[]]);
;
// ===== panel/automatico.js
// Piloto automático: mensajes ya escritos, tareas que hace el servidor y el asistente que entiende órdenes habladas o escritas
const TAREA_AUTO={gastos:['Anotar los gastos fijos','El día del cobro los pasa solos a Gastos.'],compras:['Pedir lo que se está acabando','Cada mañana anota en «Solicitudes de compra» lo que llegó al mínimo.'],avisos:['Avisar lo que se vence','A las 7:30 a. m. manda un aviso al celular si hay algo por vencer.'],extrano:['Decirles «lo extrañamos» a los clientes',''],arm:['Hacer seguimiento a las ventas','De lunes a viernes, a las 9 a. m. y a las 3 p. m.: le recuerda la cotización, una sola vez, al cliente que prendió los avisos en su cuenta, y le avisa al equipo si alguien lleva más de dos horas sin respuesta.']};
// Cuántos días sin venir para escribirle. Lo cambia la administración
const reglaDias=()=>fichas.find(f=>f.tipo==='regla'&&f.titulo==='extrano_dias'&&f.estado==='activa'),diasSinVenir=()=>Math.min(730,Math.max(30,+reglaDias()?.datos.dias||90));
const apagadaAuto=k=>fichas.find(f=>f.tipo==='regla'&&f.titulo===k&&f.estado==='activa'&&f.datos.activa===false);
const yaEnviado=(k,dias)=>fichas.some(f=>f.tipo==='enviado'&&f.titulo===k&&f.fecha>suma(HOY(),-dias));
function mensajesListos(){
  const l=[],h=HOY(),T='Le escribimos de TODOHIDRAULICOS.',pon=(k,dias,clase,nombre,tel,porque,texto)=>{if(tel&&!yaEnviado(k,dias))l.push({k,clase,nombre,tel,porque,texto})};
  if(tiene('visitas'))for(const v of visitas.filter(v=>v.estado==='confirmada'&&proximoDia(h).includes(v.fecha)))pon('visita:'+v.id,30,'Visitas que se acercan',v.nombre,v.telefono,`${HORAS[v.hora]} · ${v.equipo}`,`Hola, ${v.nombre}. Le recordamos su visita técnica de TODOHIDRAULICOS ${v.fecha===suma(h,1)?'mañana':'el lunes'} a las ${HORAS[v.hora]}. Si necesita cambiarla: ${location.origin}/#cambiar`);
  if(tiene('equipos'))for(const o of ordenes){
    if(o.estado==='listo')pon('listo:'+o.id,5,'Equipos por recoger',o.nombre,o.telefono,`${ot(o)} · ${o.equipo}`,`Hola, ${o.nombre}. ${T} Su equipo (${o.equipo}, orden ${ot(o)}) está listo para recoger. Atendemos de lunes a viernes de 8 a. m. a 6 p. m. y los sábados de 8 a. m. a 1 p. m.`);
    if(o.estado==='entregado'&&o.entregada_en){const d=diasEntre(enBogota(o.entregada_en),h);if(d>=28&&d<=60)pon('encuesta:'+o.id,90,'Un mes después',o.nombre,o.telefono,`${ot(o)} · ${o.equipo} · entregado hace ${d} días`,`Hola, ${o.nombre}. ${T} Hace un mes le entregamos su equipo (${o.equipo}). ¿Cómo ha funcionado? Si tiene alguna molestia, cuéntenos para revisarla.`)}
  }
  if(tiene('dinero')){
    for(const c of porCliente(deudas()).filter(c=>c.atraso))pon('cobro:'+celular(c.telefono),7,'Cobros vencidos',c.nombre,c.telefono,`Debe ${pesos(c.saldo)}`,`Hola, ${c.nombre}. ${T} Le recordamos un saldo pendiente de ${pesos(c.saldo)}. ¿Nos confirma qué día puede hacer el pago? Si ya lo hizo, no tenga en cuenta este mensaje.`);
    for(const c of cotizas)if(c.estado==='enviada'&&diasEntre(enBogota(c.creada_en),h)>=2){const o=ordenes.find(x=>x.id===c.orden_id);if(o&&enTaller(o)&&suma(enBogota(c.creada_en),c.dias)>=h)pon('cotiza:'+c.id,7,'Cotizaciones sin respuesta',o.nombre,o.telefono,`${cz(c)} · ${pesos(c.total)}`,`Hola, ${o.nombre}. ${T} ¿Pudo revisar la cotización ${cz(c)} de su equipo (${o.equipo}) por ${pesos(c.total)}? Quedamos atentos para empezar.`)}
  }
  if(tiene('equipos'))for(const f of deTipo('preventivo'))if(f.fecha<=suma(h,15))pon('prev:'+f.id,15,'Mantenimientos que tocan',f.datos.cliente,f.datos.telefono,`${f.titulo} · ${fechaDia(f.fecha)}`,`Hola, ${f.datos.cliente}. ${T} El ${fechaDia(f.fecha)} le toca mantenimiento a su máquina: ${f.titulo}. ¿Le agendamos la visita? ${location.origin}/#visita`);
  for(const f of fichas){const g=REGLA[f.tipo];if(g?.x7.wa&&g.x7.aviso!=null&&f.estado==='activa'&&f.hasta&&f.hasta<=suma(h,g.x7.aviso)&&libroPuede(f.tipo))pon('libro:'+f.id,5,FICHA[f.tipo].otros,f.datos.cliente||f.titulo,f.datos.telefono,fechaDia(f.hasta),g.x7.wa(f,f.datos))}
  if(tiene('clientes')){const lim=suma(h,-diasSinVenir());for(const c of losClientesTodos().filter(c=>enBogota(c.ultimo)<lim&&!c.ordenes.some(enTaller)).slice(0,20))pon('volver:'+celular(c.telefono),120,'Clientes que no han vuelto',c.nombre,c.telefono,'Última vez: '+fechaDia(enBogota(c.ultimo)),`Hola, ${c.nombre}. Lo extrañamos en TODOHIDRAULICOS. Hace un tiempo no revisamos sus equipos. ¿Quiere que le agendemos un mantenimiento? ${location.origin}/#visita`)}
  return l;
}
// Lo más importante, en frases cortas que también se pueden escuchar
function loImportante(){
  const h=HOY(),l=[],n=(k,uno,varios)=>k&&l.push(`${k} ${k===1?uno:varios}`);
  n(ordenes.filter(o=>enTaller(o)&&o.prioridad==='emergencia').length,'emergencia en el taller','emergencias en el taller');
  n(ordenes.filter(atrasada).length,'equipo está atrasado','equipos están atrasados');n(ordenes.filter(o=>o.estado==='listo').length,'equipo está listo para entregar','equipos están listos para entregar');
  n(visitas.filter(v=>v.fecha===h&&viva(v)).length,'visita para hoy','visitas para hoy');n(visitas.filter(v=>v.estado==='solicitada').length,'visita sin confirmar','visitas sin confirmar');
  if(tiene('dinero')){const v=deudas().filter(x=>x.atraso);if(v.length)l.push(`Hay ${pesos(total(v,x=>x.saldo))} vencidos por cobrar`)}
  if(tiene('inventario'))n(pedido().length,'producto por pedir','productos por pedir');
  const s=fichas.filter(f=>REGLA[f.tipo]?.x7.aprueba&&f.estado==='activa').length;if(jefe())n(s,'solicitud del equipo espera su respuesta','solicitudes del equipo esperan su respuesta');
  return l;
}
function leerVoz(t){if(!window.speechSynthesis)return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t.replace(/\$ ?/g,'').replace(/\n/g,'. '));u.lang='es-CO';speechSynthesis.speak(u)}
function pintarAuto(){
  if(vista!=='automatico'||rol==='tecnico')return;
  const i=loImportante();
  $('#importante').replaceChildren(...i.length?[el('ul',{},...i.map(t=>el('li',{textContent:t}))),...window.speechSynthesis?[boton('Escuchar',()=>leerVoz('Esto es lo más importante de hoy. '+i.join('. ')))]:[]]:[el('p',{textContent:'Todo está al día.'})]);
  const l=mensajesListos(),por=new Map();for(const m of l)por.set(m.clase,[...por.get(m.clase)||[],m]);
  $('#cuantosmensajes').textContent=l.length?`${l.length} ${l.length===1?'mensaje listo':'mensajes listos'}. Toque «Enviar»: se abre WhatsApp con el texto escrito y usted confirma.`:'No hay mensajes por enviar.';
  $('#lmensajes').replaceChildren(...[...por].map(([c,x])=>el('details',{open:por.size<3||abiertas.has('msj:'+c),ontoggle:e=>{abiertas[e.target.open?'add':'delete']('msj:'+c)}},el('summary',{textContent:`${c} (${x.length})`}),el('div',{className:'lista'},...x.slice(0,40).map(m=>{
    const a=wa(m.tel,m.texto);a.textContent='Enviar';a.classList.add('fuerte');const listo=()=>intentar(()=>guardarFicha(null,{tipo:'enviado',titulo:m.k,fecha:HOY(),datos:{}}),'');a.addEventListener('click',()=>{listo()});
    return fichita(m.nombre,'',[m.porque,m.texto],a,boton('No enviar',()=>listo()))})))));
  $('#tareasauto').hidden=!jefe();if(!jefe())return;
  $('#ltareas').replaceChildren(...Object.entries(TAREA_AUTO).map(([k,[t,d]])=>{const off=apagadaAuto(k);const x=k==='extrano';return fichita(t,off?'Apagada':'Encendida',x?`Si pasan ${diasSinVenir()} días sin venir, el celular del cliente recibe un aviso, una sola vez. Llega a quien prendió los avisos en su cuenta en línea. Para los demás queda el mensaje de WhatsApp listo aquí arriba.`:d,...x?[boton('Cambiar los días',()=>formulario('Clientes que dejan de venir',[['dias','Avisarles después de cuántos días sin venir','numero',{req:true,min:30,max:730,paso:1,valor:diasSinVenir()}]],async v=>{const r=reglaDias(),datos={dias:Math.round(v.dias)};await guardarFicha(r||null,r?{datos}:{tipo:'regla',titulo:'extrano_dias',datos})}))]:[],boton(off?'Encender':'Apagar',()=>intentar(()=>off?guardarFicha(off,{estado:'cerrada'}):guardarFicha(null,{tipo:'regla',titulo:k,datos:{activa:false}}),off?'Quedó encendida.':'Quedó apagada.')))}));
  const b=porDias('automatico',fichas.filter(f=>f.tipo==='bitacora'),f=>f.fecha).slice(0,diasDe.automatico?60:8);
  $('#lbitacora').replaceChildren(...b.length?b.map(f=>fichita(fechaDia(f.fecha),'',[f.datos.gastos&&`Gastos anotados: ${f.datos.gastos}`,f.datos.compras&&`Productos pedidos: ${f.datos.compras}`,f.datos.extranos&&`Clientes a los que les dijo «lo extrañamos»: ${f.datos.extranos}`,...hizoArm(f.datos)])):[nadaPorDias('automatico','Todavía no ha hecho nada. Trabaja cada mañana a las 6.')]);
}
MODULOS.push([pintarAuto,[]]);
for(const [s,t] of [['#irgastofijo','gastofijo'],['#irplantillas','mensajewa']])$(s).addEventListener('click',()=>abrirLista(t));

// ---------- El asistente entiende órdenes: recordar, anotar gastos, buscar en las listas y sacar cuentas ----------
const DIAS_VOZ=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'],MESES_VOZ=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
// Devuelve [fecha, texto sin la fecha]
function fechaDicha(t){
  const h=HOY(),q=plano(t),quita=m=>t.slice(0,m.index)+t.slice(m.index+m[0].length);let m;
  if(m=q.match(/\bpasado manana\b/))return [suma(h,2),quita(m)];
  if((m=q.match(/\b(para )?manana\b/))&&!/(por|de|en) la $/.test(q.slice(0,m.index)))return [suma(h,1),quita(m)];
  if(m=q.match(/\b(para )?hoy\b/))return [h,quita(m)];
  if(m=q.match(/\b(?:en|dentro de) (\d{1,3}|un|una|dos|tres) (dia|semana|mes)(?:es|s)?\b/)){const n=+m[1]||{un:1,una:1,dos:2,tres:3}[m[1]];return [m[2]==='mes'?masMeses(h,n):suma(h,n*(m[2]==='semana'?7:1)),quita(m)]}
  if(m=q.match(/\b(?:para )?(?:el )?(\d{1,2}) de ([a-z]+)\b/)){const k=MESES_VOZ.indexOf(m[2]);if(k>=0&&+m[1]>=1&&+m[1]<=31){const f=a=>`${a}-${String(k+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`,a=+h.slice(0,4),d=f(a)<h?f(a+1):f(a);if(clave(new Date(d))===d)return [d,quita(m)]}}
  if(m=q.match(new RegExp(`\\b(?:para )?(?:el )?(?:proximo )?(${DIAS_VOZ.join('|')})\\b`))){const n=(DIAS_VOZ.indexOf(m[1])-new Date(h).getUTCDay()+7)%7||7;return [suma(h,n),quita(m)]}
  return ['',t];
}
function valorDicho(q){
  const m=q.match(/(\d[\d.,]*)\s*(millon(?:es)?|mil\b)?/);if(!m)return 0;
  const decimal=m[2]&&/^\d+[.,]\d{1,2}$/.test(m[1]),n=decimal?+m[1].replace(',','.'):+m[1].replace(/[.,]/g,'');return Math.round(n*(m[2]?.startsWith('millon')?1e6:m[2]?1e3:1));
}
const GASTO_VOZ=[['combustible',/gasolin|acpm|diesel|tanqu|combustib/],['peajes',/peaje|parque/],['viaticos',/almuerz|comida|desayun|hotel|viatic|cena/],['nomina',/nomina|sueldo|salario/],['arriendo',/arriend/],['servicios',/\bluz\b|agua|internet|energia|telefono/],['herramienta',/herramient|broca|llave/],['repuestos',/repuest|sello|empaque|filtro|aceite|tornill|material/]];
const cerrarA=()=>{if(A.open)A.close()};
function ordenHablada(texto){
  const q=plano(texto).trim(),ya=etapaHablada(texto)||armHablado(q);let m;if(ya)return ya;
  if(m=q.match(/^(?:por favor )?(recuerdame|recordarme|recordar|recuerda|hazme acordar|haceme acordar|ponme un recordatorio)\b/)){
    const [f,resto]=fechaDicha(texto.trim().slice(m[0].length)),t=mayus(resto.replace(/\s+/g,' ').trim().replace(/^(de|que|para)\s+/i,'').replace(/[\s,.]+$/,'')).slice(0,120);
    if(t.length<2)return ['¿Qué le recuerdo? Escriba, por ejemplo: «Recuérdame llamar a Juan mañana».'];
    const d=f||suma(HOY(),1);return [`Recordatorio para el ${largo(d).toLowerCase()}: ${t}`,boton('Guardar',e=>{const b=e.currentTarget;b.disabled=true;intentar(()=>guardarFicha(null,{tipo:'recordatorio',titulo:t,hasta:d,persona_id:miId,datos:{}}),'Recordatorio guardado.').then(ok=>{if(ok)b.textContent='Guardado ✓';else b.disabled=false})},'fuerte')];
  }
  if(tiene('gastos')&&!/cuanto|cuanta|\?/.test(q)&&/^(?:hoy |ayer )?(?:gaste|gastamos|pague|pagamos|compre|tanquee|anota(?:r)? (?:un )?gasto|registra(?:r)? (?:un )?gasto)\b/.test(q)){
    const v=valorDicho(q);if(!v)return ['No entendí el valor. Escriba, por ejemplo: «Gasté 50 mil en gasolina».'];
    const c=GASTO_VOZ.find(x=>x[1].test(q))?.[0]||'otro',f=/^ayer|\bayer\b/.test(q)?suma(HOY(),-1):HOY(),medio=/nequi/.test(q)?'nequi':/transfer/.test(q)?'transferencia':/tarjeta/.test(q)?'tarjeta':'efectivo';
    return [`Gasto de ${pesos(v)} en ${GASTO[c].toLowerCase()}. Revíselo antes de guardar.`,boton('Revisar y guardar',()=>{cerrarA();formulario('Anotar gasto',[['valor','Valor','numero',{req:true,min:1,valor:v}],['categoria','Categoría','lista',{de:GASTO,valor:c}],['medio','Cómo se pagó','lista',{de:MEDIOS,valor:medio}],['fecha','Fecha','fecha',{req:true,valor:f}],['nota','Nota','texto',{max:200,valor:texto.trim().slice(0,200)}]],async d=>{const [n]=await api('POST','/rest/v1/gastos',d);gastos.unshift(n);pintarModulos()})},'fuerte')];
  }
  if(tiene('gastos')&&/cuant.*gast/.test(q)){const l=gastos.filter(g=>!g.anulado_en&&g.fecha.slice(0,7)===HOY().slice(0,7)),h=l.filter(g=>g.fecha===HOY());return [`Gastos anotados. Hoy: ${pesos(total(h))}. Este mes: ${pesos(total(l))}.`]}
  return null;
}
const SINONIMO={utilidad:'gane gano ganancia utilidad',salud:'salud negocio',equilibrio:'debo vender perder',flujo:'flujo alcanza plata',pronostico:'pronostico proximo mes vender',ausentes:'clientes vuelven volvieron ausentes',nuevos:'clientes nuevos',abc:'productos importantes venden mas',alcanza:'dias alcanza inventario',prioridad:'arreglar primero prioridad reparar',tiempos:'demora demoran tardamos',maquinas:'maquinas atendemos atendidas',portecnico:'tecnico mejor rinde',promedio:'promedio arreglo cobro',hora:'horas venden vende',impuestos:'impuestos iva',conteo:'contar conteo',incompletos:'productos incompletos',repetidos:'repetidos duplicados',raros:'raros sospechosos'};
const VACIAS=new Set(['vende','vender','venden','client','produc','tecnic','equipo','maquin','negoci','mes','hoy','dia','dias','gastos','inventa','invent']);
function cuentaHablada(q){
  if(!jefe()||!tiene('cifras'))return null;
  const w=claves(q);if(!w.length)return null;
  const [k,n]=Object.entries(ANALISIS).map(([k,x])=>{const s=new Set(claves(x[0]+' '+(SINONIMO[k]||'')));return [k,w.reduce((a,p)=>a+(s.has(p)?VACIAS.has(p)?1:2:0),0)]}).sort((a,b)=>b[1]-a[1])[0];
  if(n<3&&!(n===2&&w.length===1))return null;
  const [t,,hacer]=ANALISIS[k];let r;try{r=hacer(tramo('mes',HOY()),HOY())}catch{return null}
  return [[t+(r.fijo?'.':' (este mes).'),...r.cifras.map(([v,d])=>`${d}: ${v}`),...r.cifras.length||r.lista.length?[]:[r.nada]].join('\n'),...r.lista.slice(0,3),boton('Ver completo',()=>{cerrarA();analisisDe=k;$('#periodoanalisis').value='mes';$('#fechaanalisis').value=HOY();ver('analisis')})];
}
function listaHablada(q){
  const w=claves(q).filter(p=>!/^(muestr|dime|abrir|abre|busca|buscar|lista|listas|ver)$/.test(p));if(!w.length)return null;
  const una=Object.keys(REGLA).filter(libroPuede).map(t=>[t,claves(FICHA[t].otros+' '+FICHA[t].uno)]).filter(([,s])=>w.every(p=>s.includes(p))).sort((a,b)=>a[1].length-b[1].length)[0]?.[0];
  if(una){const l=deTipo(una);return [`${FICHA[una].otros}: ${l.length?l.length+(l.length===1?' anotado.':' anotados.'):'no hay nada anotado.'}`,...l.slice(0,4).map(f=>{const [m,d]=verLibro(f);return fichita(f.titulo,m,d)}),boton('Abrir lista',()=>{cerrarA();abrirLista(una)})]}
  const l=fichas.filter(f=>REGLA[f.tipo]&&f.estado!=='anulada'&&libroPuede(f.tipo)&&(!REGLA[f.tipo].x7.mio||suyaLibro(f))).filter(f=>{const s=claves(FICHA[f.tipo].uno+' '+textoFicha(f));return w.every(p=>s.includes(p))});
  return l.length?['Esto encontré en las listas:',...l.slice(0,5).map(f=>{const [m,d]=verLibro(f);return fichita(`${FICHA[f.tipo].uno}: ${f.titulo}`,m,d,boton('Abrir lista',()=>{cerrarA();abrirLista(f.tipo)}))})]:null;
}
// Hablar con el asistente: se escucha una frase, se responde y se lee la respuesta
$('#hablar').hidden=!Voz;
$('#hablar').addEventListener('click',()=>{
  if(oyendo){oyendo.v.stop();return}
  const v=new Voz(),b=$('#hablar');let dicho='';v.lang='es-CO';
  v.onresult=r=>{dicho=r.results[0][0].transcript.trim()};v.onerror=x=>{if(!['no-speech','aborted'].includes(x.error))tostar(x.error==='not-allowed'?'No hay permiso para usar el micrófono.':'No se pudo escuchar. Intente de nuevo.')};
  v.onend=()=>{oyendo=null;b.textContent='Hablar';b.setAttribute('aria-pressed','false');if(!dicho||!A.open)return;preguntar(dicho.slice(0,200));leerVoz($('#charla').lastElementChild.querySelector('p').textContent)};
  try{v.start();oyendo={v,b};b.textContent='Escuchando…';b.setAttribute('aria-pressed','true')}catch{tostar('No se pudo usar el micrófono.')}
});
A.addEventListener('close',()=>window.speechSynthesis?.cancel());
;
// ===== panel/sedes.js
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
const alertaOrden=o=>{const l=alertasDe(o.nombre,o.telefono);$('#oalerta').textContent=l.length?'Atención con este cliente: '+l.join('. ')+'.':'';$('#oalerta').hidden=!l.length};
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
;
// ===== panel/recibir.js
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
  const c=await dibujar(archivo,1600),g=c.getContext('2d'),t=`${texto.slice(0,40)} · ${momento(new Date())}`,h=Math.max(16,Math.round(c.width/42));
  g.font=`600 ${h}px system-ui,sans-serif`;const w=Math.min(c.width,g.measureText(t).width+h);g.fillStyle='rgba(0,0,0,.6)';g.fillRect(c.width-w,c.height-h*1.8,w,h*1.8);g.fillStyle='#fff';g.fillText(t,c.width-w+h/2,c.height-h*.6,w-h);
  return reducir(await new Promise(s=>c.toBlob(s,'image/jpeg',.92)));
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
  const [campos,hacer,nota]=CALCULA[cual],s=el('select',{},...Object.keys(CALCULA).map(t=>el('option',{textContent:t,selected:t===cual}))),sale=el('dl');sale.setAttribute('aria-live','polite');
  const l=campos.map(c=>{const [k,t,o]=c.split(':'),e=o?el('select',{},...Object.keys(LISTA_CALC[o]).map(x=>el('option',{textContent:x}))):k==='T'?el('textarea',{rows:4,maxLength:2000}):el('input',{type:'number',inputMode:'decimal',min:'0',step:'any'});return {k,o,e,n:el('label',{},t,e)}});
  const calcula=()=>sale.replaceChildren(...hacer(Object.fromEntries(l.map(x=>[x.k,x.o||x.k==='T'?x.e.value:+x.e.value||0]))).map(([t,v])=>el('div',{},el('dt',{textContent:t}),el('dd',{textContent:v}))));
  for(const x of l)x.e.addEventListener('input',calcula);s.addEventListener('change',()=>calculadoras(s.value));
  detalle('Calculadoras del taller',[],[],el('div',{className:'lista'},el('label',{},'Qué va a calcular',s),...l.map(x=>x.n)),sale,...nota?[el('p',{className:'nota',textContent:nota})]:[]);calcula();
}
$('#calctaller').addEventListener('click',()=>calculadoras());
;
// ===== panel/ventas.js
// Ventas, cotizaciones y cuentas de dinero: devoluciones, saldo a favor, pago mixto, opciones de cotización, bancos y caja menor
let saldos=[];
// Si falla no avisa error: se llama después de guardar, y la persona podría creer que no se guardó y repetir el pago
async function traerSaldos(){try{saldos=await traer('/rest/v1/saldos?select=*&order=creado_en.desc,id')}catch{tostar('Quedó guardado, pero no se pudo actualizar el saldo. Recargue la página.')}}
const saldoDe=tel=>total(saldos.filter(s=>s.telefono===diez(tel)));
const OPCION={basica:'Básica',recomendada:'Recomendada',completa:'Completa'};

// ---------- El comprobante de una transferencia no se usa dos veces ----------
function sinRepetir(ref){
  const r=plano((ref||'').trim());if(!r)return true;
  const igual=x=>!x.anulado_en&&x.referencia&&plano(x.referencia)===r,p=pagos.find(igual),m=movimientos.find(igual),g=gastos.find(igual);
  const donde=p?`un pago de ${pesos(p.valor)} de ${ot(ordenes.find(o=>o.id===p.orden_id)||{numero:0})}`:m?`una venta de ${pesos(m.valor)} del ${fechaDia(enBogota(m.creado_en))}`:g?`un gasto de ${pesos(g.valor)} del ${fechaDia(g.fecha)}`:'';
  return !donde||confirm(`Ese número de comprobante ya se usó en ${donde}. ¿Guardar de todos modos?`);
}

// ---------- Devolver o cambiar algo que se vendió ----------
const devuelto=(m,k)=>total(retornos().filter(r=>r.venta_id===m.id),r=>r[k]);
const porDevolver=m=>m.tipo==='venta'&&!m.anulado_en?Math.round((m.cantidad-devuelto(m,'cantidad'))*100)/100:0;
const devueltoDe=l=>total(l,m=>devuelto(m,'valor'));
// Las ventas sin lo que el cliente devolvió: para saber qué y quién vende más
const vendidas=()=>ventas().map(m=>({...m,cantidad:porDevolver(m),valor:m.valor-devuelto(m,'valor')})).filter(m=>m.cantidad>0);
const medioDicho=l=>{const m=l[0];if(m.medio!=='mixto')return MEDIOS[m.medio];const s={};for(const x of l)for(const [k,v] of Object.entries(x.reparto||{}))s[k]=(s[k]||0)+v;return Object.entries(s).map(([k,v])=>`${MEDIOS[k]} ${pesos(v)}`).join(' + ')};
function devolverVenta(l){
  const con=l.filter(m=>porDevolver(m)>0),de=Object.fromEntries(con.map(m=>[m.id,`${producto(m.producto_id)?.nombre} (hasta ${numero(porDevolver(m))})`])),una=con[0];
  formulario('Devolver o cambiar',[['venta','Qué devuelve','lista',{de}],['cantidad','Cuánto devuelve','numero',{req:true,min:.01,paso:.01,valor:con.length===1?porDevolver(una):1}],['nota','Por qué lo devuelve','texto',{req:true,max:180,guia:'No era la medida'}],
    ['nuevo','Qué se lleva a cambio','texto',{lista:'lproductos'}],['cuantos','Cuánto se lleva','numero',{min:.01,paso:.01}],['medio','Cómo se le devuelve o cómo paga la diferencia','lista',{de:{...MEDIOS,saldo:MEDIOS.saldo}}],['telefono','Teléfono, si queda como saldo a favor','tel',{valor:una.telefono}]],async d=>{
    const m=con.find(x=>x.id===d.venta),queda=porDevolver(m),p=d.nuevo&&elegido(d.nuevo);
    if(d.cantidad>queda)throw noVale(`De ese producto se pueden devolver ${numero(queda)}.`);
    if(d.nota.length<3)throw noVale('Escriba por qué lo devuelve.');
    if(d.nuevo&&!p)throw noVale('Elija de la lista el producto que se lleva.');
    if(d.medio==='saldo'&&diez(d.telefono).length<7)throw noVale('Escriba el teléfono del cliente para guardarle el saldo.');
    const valor=d.cantidad===queda?m.valor-devuelto(m,'valor'):Math.floor(m.valor*d.cantidad/m.cantidad),n=d.cuantos||1,vale=p&&precioCant(p,m.cliente,n);
    if(!(valor>0))throw noVale('Esa cantidad no alcanza a tener valor.');
    if(p&&vale==null)throw noVale('Ese producto no tiene precio. Póngaselo primero en Inventario.');
    const comun={medio:d.medio,cliente:m.cliente,telefono:diez(d.telefono).length>6?diez(d.telefono):null},nueva=p?Math.round(vale*n):0,dif=nueva-valor;
    if(!confirm(p?`Devuelve ${pesos(valor)} y se lleva ${pesos(nueva)}. ${dif>0?'El cliente paga '+pesos(dif):dif<0?(d.medio==='saldo'?'Le quedan a favor ':'Se le devuelven ')+pesos(-dif):'No hay diferencia'}. ¿Guardar?`:`${d.medio==='saldo'?'Le quedan a favor':'Se le devuelven'} ${pesos(valor)}. ¿Guardar?`))throw noVale('No se guardó.');
    await api('POST','/rest/v1/movimientos',[{...comun,producto_id:m.producto_id,tipo:'retorno',cantidad:d.cantidad,valor,nota:d.nota,venta_id:m.id,grupo:null},...p?[{...comun,producto_id:p.id,tipo:'venta',cantidad:n,valor:nueva,nota:'Cambio de producto',venta_id:null,grupo:crypto.randomUUID()}]:[]]);
    await Promise.all([traerInventario().catch(()=>tostar('Quedó guardado. Recargue la página para ver el inventario al día.')),traerSaldos()]);if(G.open)fichaProducto(productoAbierto);
    tostar(p?'Cambio guardado. El inventario quedó al día.':'Devolución guardada. El producto volvió al inventario.');
  },{nota:'Lo que devuelve vuelve al inventario. Si llegó dañado, anótelo también en «Productos perdidos o dañados», en Listas.'});
}
function agruparVentas(l){const m=new Map();for(const x of l){const k=x.grupo||x.id;m.set(k,[...m.get(k)||[],x])}return [...m.values()]}
$('#buscarventa').addEventListener('click',()=>{
  const caja=el('div',{className:'lista'}),q=el('input',{type:'search',maxLength:80,autocomplete:'off'}),todas=agruparVentas(ventas());
  const pinta=()=>{const t=plano(q.value.trim()),l=todas.filter(v=>!t||plano([v[0].cliente,v[0].referencia,fechaDia(enBogota(v[0].creado_en)),...v.map(detalleVenta)].join(' ')).includes(t));
    caja.replaceChildren(...l.length?l.slice(0,30).map(v=>fichita(v[0].cliente||'Venta de mostrador',pesos(total(v)),[v.map(detalleVenta).join(' · '),`${momento(v[0].creado_en)} · ${medioDicho(v)}`,devueltoDe(v)&&'Devuelto: '+pesos(devueltoDe(v))],boton('Comprobante PDF',()=>{X.close();crearArchivo(()=>pdfVenta(v),$('#fallo'))}),...v.some(x=>porDevolver(x)>0)&&!v[0].porsubir?[boton('Devolver o cambiar',()=>{X.close();devolverVenta(v)})]:[])):[vacio('No hay ventas con esas palabras.')])};
  q.addEventListener('input',pinta);pinta();detalle('Ventas anteriores',[],[],el('label',{},'Cliente, producto, fecha o comprobante',q),caja);
});

// ---------- Descuento por cantidad: queda el mejor precio, no se suman ----------
const dtoCantidad=(p,c)=>Math.max(0,...deTipo('descuentocantidad').filter(f=>f.titulo===rotulo(p).slice(0,120)&&c>=f.datos.desde).map(f=>f.datos.porcentaje));
function precioCant(p,cliente,c){const base=precioHoy(p,cliente),v=preciosDe(p.id).precio,d=dtoCantidad(p,c);return base==null||!d?base:Math.min(base,Math.max(1,Math.round(v*(1-d/100))))}
for(const [caja,sumar,f] of [['#itemsv',()=>totalV(),$('#fventa')],['#itemsp',()=>totalP(),FP]]){
  // Si la persona escribió otro precio a mano, se respeta
  const ajusta=(r,nuevo)=>{const p=elegido(r.querySelector('.d').value),v=r.querySelector('.v'),q=p&&precioCant(p,f.cliente.value,+r.querySelector('.c').value||0);if(!p||q==null)return;if(nuevo||+v.value===+r.dataset.auto||+v.value===precioHoy(p,f.cliente.value)){v.value=q;r.dataset.auto=q}};
  $(caja).addEventListener('input',e=>{if(e.target.matches('.c')){ajusta(e.target.closest('.renglon'));sumar()}});
  $(caja).addEventListener('change',e=>{if(e.target.matches('.d')){ajusta(e.target.closest('.renglon'),true);sumar()}});
  f.cliente.addEventListener('change',()=>{[...$(caja).children].forEach(r=>ajusta(r));sumar()});
}

// ---------- Redondear ----------
for(const [donde,caja,sumar] of [['#redondeov','#itemsv',()=>totalV()],['#redondeop','#itemsp',()=>totalP()],['#redondeoz','#renglones',()=>totalZ()]])
  $(donde).append(...[100,1000].map(n=>boton('Redondear a '+numero(n),()=>{for(const i of $(caja).querySelectorAll('.v'))if(+i.value)i.value=Math.max(n,Math.round(i.value/n)*n);sumar()})));

// ---------- Vender más rápido: los más vendidos, repetir y dejar en espera ----------
function cargarVenta(l,cliente=''){
  const caja=$('#itemsv');FVR.cliente.value=cliente;caja.replaceChildren();let faltan=0;
  for(const i of l){const p=producto(i.p);if(!p?.activo){faltan++;continue}const r=otraV(),v=i.v??precioCant(p,cliente,i.c);r.querySelector('.d').value=rotulo(p);r.querySelector('.c').value=i.c;r.querySelector('.v').value=v??'';if(v===precioCant(p,cliente,i.c))r.dataset.auto=v}
  if(!caja.children.length)otraV();totalV();if(faltan)tostar(`${faltan} ${faltan===1?'producto ya no está':'productos ya no están'} en el inventario.`);
}
$('#repetirventa').addEventListener('click',()=>{
  const l=agruparVentas(ventas().filter(m=>!m.pedido_id))[0];if(!l){tostar('Todavía no hay ventas para repetir.');return}
  cargarVenta(l.map(m=>({p:m.producto_id,c:m.cantidad})),l[0].cliente||'');tostar('Copiada con los precios de hoy. Revise y guarde.');
});
$('#dejarespera').addEventListener('click',async()=>{
  const a=FVR.querySelector('.error'),l=itemsV().filter(i=>i.p);if(!l.length){a.textContent='Agregue un producto antes de dejarla en espera.';return}
  const cliente=FVR.cliente.value.trim();
  if(await intentar(()=>guardarFicha(null,{tipo:'ventaespera',titulo:cliente.length>1?cliente:'Venta de las '+hora(new Date()),datos:{items:l,cliente,sede:miSede()}}),'',a)){FVR.reset();a.textContent='';tostar('Quedó en espera. Ya puede atender a otra persona.')}
});
function pintarMostrador(){
  if(rol==='tecnico'||!tiene('inventario'))return;
  const d=suma(HOY(),-60),l=[...agrupar(vendidas().filter(m=>diaDe(m)>=d),m=>m.producto_id)].sort(mayorA).map(([id])=>producto(id)).filter(p=>p?.activo&&p.existencia>0).slice(0,6);
  $('#masvendidos').hidden=!l.length;
  $('#masvendidos').replaceChildren(...l.map(p=>boton(p.nombre,()=>{
    const filas=[...$('#itemsv').children],ya=filas.find(r=>elegido(r.querySelector('.d').value)?.id===p.id);
    if(ya)ya.querySelector('.c').value=+ya.querySelector('.c').value+1;
    else{const r=filas.find(r=>!r.querySelector('.d').value.trim())||(filas.length<30&&otraV());if(!r)return;r.querySelector('.d').value=rotulo(p);r.querySelector('.d').dispatchEvent(new Event('change',{bubbles:true}))}
    if(ya)ya.querySelector('.c').dispatchEvent(new Event('input',{bubbles:true}));totalV();
  })));
  const e=deTipo('ventaespera').filter(f=>enSede(f.datos)===miSede());$('#enespera').hidden=!e.length;
  const cerrar=(f,como)=>guardarFicha(f,{estado:'cerrada',datos:{...f.datos,como}});
  $('#lespera').replaceChildren(...e.map(f=>fichita(f.titulo,pesos(total(f.datos.items,i=>Math.round(i.c*i.v))),[f.datos.items.map(i=>producto(i.p)?.nombre).filter(Boolean).join(', '),`${momento(f.creado_en)} · ${nombreDe(f.creado_por)}`],
    boton('Seguir con esta venta',async()=>{if(itemsV().some(i=>i.p)&&!confirm('Hay otra venta empezada. ¿Cambiarla por esta?'))return;if(await intentar(()=>cerrar(f,'Retomada'),''))cargarVenta(f.datos.items,f.datos.cliente||'')},'fuerte'),boton('Quitar',()=>confirm('¿Quitar esta venta en espera?')&&intentar(()=>cerrar(f,'Quitada'),'Quitada.'),'peligro'))));
  const c=new Map();for(const s of saldos)c.set(s.telefono,{t:s.telefono,n:c.get(s.telefono)?.n||s.cliente,v:(c.get(s.telefono)?.v||0)+s.valor});
  const f=[...c.values()].filter(x=>x.v>0).sort((a,b)=>b.v-a.v);
  $('#lsaldos').replaceChildren(...f.length?f.map(x=>fichita(x.n||x.t,pesos(x.v),x.t,boton('Ver de dónde sale',()=>detalle('Saldo de '+(x.n||x.t),[['Saldo a favor',pesos(x.v)]],[],el('div',{className:'lista'},...saldos.filter(s=>s.telefono===x.t).map(s=>fichita(s.motivo,conSigno(s.valor),`${momento(s.creado_en)} · ${nombreDe(s.creado_por)}`))))))):[vacio('Nadie tiene saldo a favor.')]);
}
MODULOS.push([pintarMostrador,[]]);

// ---------- Cómo paga la venta: una parte y otra, o con saldo ----------
const VR=$('#fventa'),MEDIOS_MX=['efectivo','transferencia','nequi','tarjeta'];
$('#mixto').append(...MEDIOS_MX.map(k=>el('label',{},MEDIOS[k],el('input',{type:'number',inputMode:'numeric',min:0,max:999999999,step:1,name:'mx_'+k}))));
const leerMixto=()=>Object.fromEntries(MEDIOS_MX.map(k=>[k,+VR['mx_'+k].value||0]).filter(x=>x[1]>0));
function verMedio(){
  const m=VR.medio.value;$('#mixto').hidden=m!=='mixto';$('#dtelv').hidden=m!=='saldo';$('#drefv').hidden=m==='efectivo'||m==='saldo';
  if(m==='saldo'&&!VR.telefono.value){const c=buscarContacto('nombre',VR.cliente.value);if(c)VR.telefono.value=c.telefono}
  decirSaldo();totalV();
}
function decirSaldo(){$('#saldov').textContent=VR.medio.value==='saldo'&&diez(VR.telefono.value).length>6?`Saldo a favor: ${pesos(saldoDe(VR.telefono.value))}`:''}
VR.telefono.addEventListener('input',decirSaldo);
function faltaMixto(t){if(VR.medio.value!=='mixto')return;const f=t-total(Object.values(leerMixto()),v=>v);$('#saldov').textContent=!t||!f?'':f>0?`Faltan ${pesos(f)} por repartir.`:`Se pasa por ${pesos(-f)}.`}
// Lo que va en cada renglón de la venta además del producto. Devuelve null si la persona no confirma
function pagoVenta(t){
  const m=VR.medio.value,mas={},ref=VR.referencia.value.trim();
  if(m==='mixto'){const r=leerMixto();if(total(Object.values(r),v=>v)!==t)throw noVale('Las partes del pago deben sumar '+pesos(t)+'.');mas.reparto=r}
  if(m==='saldo'){const x=diez(VR.telefono.value);if(x.length<7)throw noVale('Escriba el teléfono del cliente.');if(saldoDe(x)<t)throw noVale(`Tiene ${pesos(saldoDe(x))} a favor: no alcanza. Use primero el saldo en una venta aparte.`);mas.telefono=x}
  if(ref&&!$('#drefv').hidden){if(!sinRepetir(ref))return null;mas.referencia=ref}
  return mas;
}
// Reparte el pago entre los renglones, sin decimales y sin que sobre nada
function repartir(valores,reparto){
  if(!reparto)return null;const quedan=Object.entries(reparto);
  return valores.map(v=>{const r={};while(v>0&&quedan.length){const q=quedan[0],x=Math.min(v,q[1]);r[q[0]]=(r[q[0]]||0)+x;v-=x;q[1]-=x;if(!q[1])quedan.shift()}return r});
}

// ---------- Pagos: saldo, descuento por pronto pago, varias órdenes y acuerdo ----------
const PG=$('#pagar');
const otrosDelPago=f=>({referencia:f.referencia.value.trim()||null,cuenta_id:f.medio.value!=='efectivo'&&f.medio.value!=='saldo'&&f.cuenta.value||null});
const debePor=tel=>ordenes.filter(o=>diez(o.telefono)===diez(tel)&&o.estado!=='anulado'&&o.valor>abonado(o.id)).map(o=>({o,saldo:o.valor-abonado(o.id)})).sort((a,b)=>a.o.numero-b.o.numero);
function pagarVarias(tel){
  const l=debePor(tel);if(!l.length){tostar('Este cliente no debe nada.');return}
  const debe=total(l,x=>x.saldo),s=saldoDe(tel);
  formulario('Recibir un pago',[['valor','Cuánto paga','numero',{req:true,min:1,max:debe,valor:debe}],['medio','Medio de pago','lista',{de:s>0?{...MEDIOS,saldo:`Saldo a favor (${pesos(s)})`}:MEDIOS}],['referencia','N.º del comprobante','texto',{max:60}],['nota','Nota','texto',{max:200}]],async d=>{
    if(!sinRepetir(d.referencia))throw noVale('No se guardó.');
    if(d.medio==='saldo'&&d.valor>s)throw noVale('El saldo a favor es de '+pesos(s)+'.');
    let queda=d.valor;const grupo=crypto.randomUUID(),filas=[];
    for(const x of l){const v=Math.min(queda,x.saldo);if(v>0)filas.push({orden_id:x.o.id,valor:v,medio:d.medio,nota:d.nota,referencia:d.referencia,grupo});queda-=v}
    if(queda)throw noVale('Está pagando más de lo que debe.');
    pagos.unshift(...await api('POST','/rest/v1/pagos',filas));if(d.medio==='saldo')await traerSaldos();
    if(T.open)pintarDinero();tostar(`Pago guardado en ${filas.map(f=>ot(ordenes.find(o=>o.id===f.orden_id))).join(', ')}.`);
  },{nota:`Debe ${pesos(debe)} en ${l.map(x=>ot(x.o)).join(', ')}. El pago cubre primero la orden más antigua.`});
}
const acuerdoDe=o=>firmaDe(suyas(o),'acuerdo');
// Cada cuota con lo que falta. Los pagos hechos después de firmar cubren primero las cuotas más viejas
function cuotasDe(o,a){
  const d=a.datos,base=Math.floor(d.valor/d.cuotas);let pago=total(suyosPagos(o.id).filter(p=>p.creado_en>a.creado_en));
  return Array.from({length:d.cuotas},(_,i)=>{const v=i===d.cuotas-1?d.valor-base*(d.cuotas-1):base,x=Math.min(pago,v);pago-=x;const f=masMeses(d.primera,i),dias=v>x?Math.max(0,diasEntre(f,HOY())):0;return {n:i+1,f,v,falta:v-x,dias,interes:Math.round((v-x)*d.tasa/100*dias/30)}});
}
function hacerAcuerdo(o){
  const debe=o.valor-abonado(o.id);
  formulario('Acuerdo de pago',[['nombre','Quién firma','texto',{req:true,valor:o.nombre}],['cuotas','En cuántas cuotas','lista',{de:Object.fromEntries([1,2,3,4,5,6,7,8,9,10,11,12,18,24].map(n=>[n,n===1?'1 cuota':n+' cuotas mensuales'])),valor:3}],['primera','Primera cuota','fecha',{req:true,valor:masMeses(HOY(),1)}],['tasa','Interés al mes si se atrasa (%)','numero',{req:true,min:0,max:2,paso:.1,valor:0}],['trazo','Me comprometo a pagar en estas fechas. Firme con el dedo','firma']],async d=>{
    if(d.primera<HOY())throw noVale('La primera cuota no puede ser en una fecha pasada.');
    await nuevaActa('acuerdo',o,null,{...d,cuotas:+d.cuotas,valor:debe});if(T.open)pintarDinero();tostar('Acuerdo firmado y guardado.');
  },{nota:`Debe ${pesos(debe)}. El interés solo se calcula si el cliente firma aquí, y no puede pasar de la tasa de usura del mes. Pregúntele a su contador antes de cobrarlo.`});
}
async function pdfAcuerdo(o,a){
  const d=a.datos,{P,H,fin}=await documento('Acuerdo de pago',ot(o),[...deOrden(o),['Fecha del acuerdo',momento(a.creado_en)],['Valor que se acuerda',pesos(d.valor)]]);
  H.parrafo(`${d.nombre} reconoce que debe ${pesos(d.valor)} a TODOHIDRAULICOS S.A.S. por el trabajo de la orden ${ot(o)} y se compromete a pagarlo así:`);
  H.titulo('Cuotas');H.tabla([{t:'Cuota',w:115},{t:'Fecha',w:200},{t:'Valor',w:200,a:'d',n:true}],[...cuotasDe(o,a).map(c=>[String(c.n),fechaDia(c.f),pesos(c.v)]),{total:['Total','',pesos(d.valor)]}]);
  H.parrafo(d.tasa?`Si una cuota se atrasa, se cobra un interés de ${numero(d.tasa)} % al mes sobre lo que falte de esa cuota, por los días de atraso, sin pasar de la tasa máxima que permite la ley.`:'Este acuerdo no cobra intereses.');
  firmas(P,H,['Firma del cliente','Por TODOHIDRAULICOS'],[a,suFirma(a.creado_por)]);return fin(`${ot(o)}-acuerdo-de-pago`);
}
function trasDinero(o,p){
  const s=saldoDe(o.telefono),op=PG.medio.querySelector('[value=saldo]'),l=[];op.hidden=op.disabled=s<=0;if(s<=0&&PG.medio.value==='saldo')PG.medio.value='efectivo';
  const cu=bancos();$('#dcuentapago').hidden=cu.length<2;opciones(PG.cuenta,Object.fromEntries(cu.map(f=>[f.id,f.titulo])),el('option',{value:'',textContent:'Según el medio de pago'}));
  const falta=o.valor==null?0:o.valor-p,viva=o.estado!=='anulado'&&falta>0;
  if(s>0)l.push(el('p',{textContent:`El cliente tiene ${pesos(s)} de saldo a favor. Escoja «Saldo a favor» como medio de pago para usarlo.`}));
  const c=cotizas.find(x=>x.orden_id===o.id&&x.estado==='aceptada'),dto=c?.condiciones?.dto;
  if(viva&&dto&&o.valor===c.total){
    const limite=suma(o.entregada_en?enBogota(o.entregada_en):HOY(),c.condiciones.dtodias),menos=Math.round(c.total*dto/100);
    if(limite>=HOY()&&menos<=falta)l.push(fichita('Descuento por pagar pronto','− '+pesos(menos),[`Si paga hoy todo, son ${pesos(falta-menos)}.`,o.entregada_en&&'Vale hasta el '+fechaDia(limite)],boton('Aplicar el descuento',()=>confirm(`¿Bajar el valor del trabajo a ${pesos(o.valor-menos)}? Hágalo solo cuando el cliente vaya a pagar todo.`)&&intentar(async()=>{const n=await cambiarFila('ordenes',o.id,{valor:o.valor-menos});ordenes=ordenes.map(x=>x.id===o.id?n:x);if(ordenAbierta===o.id){$('#ovalor').value=n.valor;pintarDinero()}},'Descuento aplicado.'))));
  }
  const a=acuerdoDe(o);
  if(a){
    const q=cuotasDe(o,a),v=q.filter(x=>x.dias),n=q.find(x=>x.falta),i=total(q,x=>x.interes);
    l.push(fichita('Acuerdo de pago',pesos(a.datos.valor),[`${a.datos.cuotas===1?'1 cuota':a.datos.cuotas+' cuotas'}. Firmó ${a.datos.nombre} el ${fechaDia(enBogota(a.creado_en))}`,n?`Sigue la cuota ${n.n}: ${pesos(n.falta)} el ${fechaDia(n.f)}`:'Pagado completo',v.length&&`${v.length} ${v.length===1?'cuota atrasada':'cuotas atrasadas'}`,i>0&&`Interés acordado hasta hoy: ${pesos(i)}. Si lo va a cobrar, súmelo al valor del trabajo`],boton('PDF del acuerdo',()=>crearArchivo(()=>pdfAcuerdo(o,a)))));
  }
  const b=[];if(viva&&!a)b.push(boton('Acuerdo de pago con firma',()=>hacerAcuerdo(o)));if(viva&&debePor(o.telefono).length>1)b.push(boton('Un pago para varias órdenes',()=>pagarVarias(o.telefono)));
  $('#masdinero').replaceChildren(...l,...b.length?[el('div',{className:'par ve-botones'},...b)]:[]);
}

// ---------- Cotizaciones: opciones, versiones, condiciones y fotos ----------
let fotosZ=[],deZ={};
const nombreCz=c=>[cz(c),c.nivel&&OPCION[c.nivel],c.version>1&&'versión '+c.version].filter(Boolean).join(' · ');
const vistaCz=c=>c.vistas?`El cliente la abrió ${c.vistas===1?'una vez':numero(c.vistas)+' veces'}. La primera, ${momento(c.vista_en)}`:c.estado==='enviada'&&c.creada_en>='2026-12-24'&&'El cliente no la ha abierto';
const condicionesDe=c=>{const d=c.condiciones||{};return [['Tiempo de entrega',d.plazo],['Garantía',d.garantia],['Forma de pago',d.pago],['Descuento por pagar pronto',d.dto&&`${numero(d.dto)} % si paga todo en los ${d.dtodias} días siguientes a la entrega`],['Preparada por',d.autores]].filter(x=>x[1])};
function abrirCotiza(base=null,como=''){
  const o=orden1(),c=base?.condiciones||{},guardadas=(()=>{try{return JSON.parse(localStorage.getItem('th-condiciones'))||{}}catch{return {}}})();
  FZ.reset();FZ.querySelector('.error').textContent='';$('#renglones').replaceChildren();fotosZ=[];deZ=como==='version'?{version_de:base.id,grupo:base.grupo}:como==='opcion'?{grupo:base.grupo}:{};
  for(const i of base?.items||[null]){const r=renglon();if(i){r.querySelector('.d').value=i.d;r.querySelector('.c').value=i.c;r.querySelector('.v').value=i.v}}
  if(base){FZ.iva.value=base.iva;FZ.dias.value=base.dias;FZ.nota.value=base.nota||''}
  for(const k of ['plazo','garantia','pago'])FZ[k].value=(base?c:guardadas)[k]||'';FZ.dto.value=c.dto||'';FZ.dtodias.value=c.dtodias||'';
  const otra=gente();delete otra[miId];opciones(FZ.autor,otra,el('option',{value:'',textContent:'Nadie más'}));FZ.autor.closest('label').hidden=!Object.keys(otra).length;
  const usados2=cotizas.filter(x=>base?.grupo&&x.grupo===base.grupo&&x.estado==='enviada').map(x=>x.nivel);FZ.nivel.value=como==='version'?base.nivel||'':como==='opcion'?Object.keys(OPCION).find(k=>!usados2.includes(k))||'':'';FZ.nivel.disabled=como==='version';
  $('#czmas').open=!!base;$('#cztitulo').textContent={version:'Nueva versión de '+(base&&cz(base)),opcion:'Otra opción para el cliente'}[como]||'Cotización';$('#czpara').textContent=`${o.nombre} · ${ot(o)} · ${o.equipo}`;pintarFotosZ();totalZ();Z.showModal();
  if(base)traerFotosCz(base).then(l=>{if(Z.open){fotosZ=l.map(f=>({renglon:f.renglon,texto:f.texto,imagen:f.imagen}));pintarFotosZ()}}).catch(()=>{});
}
const traerFotosCz=c=>api('GET',`/rest/v1/cotizaciones_fotos?select=*&cotizacion_id=eq.${c.id}&order=renglon.nullslast,creada_en`);
const bytesDe=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
async function fotoCotiza(archivo){
  for(const [ancho,q] of [[800,.7],[640,.6],[480,.5],[360,.4]]){const t=(await dibujar(archivo,ancho)).toDataURL('image/jpeg',q).split(',')[1];if(t.length<=120000)return t}
  throw noVale('Esa foto pesa mucho. Pruebe con otra.');
}
function pintarFotosZ(){
  $('#agregarfotocz').hidden=fotosZ.length>=4;
  $('#lfotoscz').replaceChildren(...fotosZ.map((f,i)=>{
    const c=el('canvas',{className:'ve-foto'}),s=el('select');c.setAttribute('role','img');c.setAttribute('aria-label','Foto '+(i+1));createImageBitmap(new Blob([bytesDe(f.imagen)],{type:'image/jpeg'})).then(b=>{c.width=b.width;c.height=b.height;c.getContext('2d').drawImage(b,0,0)}).catch(()=>{});
    opciones(s,Object.fromEntries(itemsZ().map((x,j)=>[j,`${j+1}. ${x.d||'Sin descripción'}`])),el('option',{value:'',textContent:'Todo el trabajo'}));s.value=f.renglon??'';s.addEventListener('change',()=>{f.renglon=s.value===''?null:+s.value});
    const t=el('input',{maxLength:120,autocomplete:'off',value:f.texto||''});t.addEventListener('input',()=>{f.texto=t.value.trim()||null});
    return el('div',{className:'fichita'},c,el('label',{},'De qué renglón es',s),el('label',{},'Qué muestra (opcional)',t),boton('Quitar foto',()=>{fotosZ.splice(i,1);pintarFotosZ()}));
  }));
}
$('#agregarfotocz').addEventListener('click',()=>$('#fotocz').click());
$('#renglones').addEventListener('change',e=>{if(e.target.matches('.d')&&fotosZ.length)pintarFotosZ()});
$('#fotocz').addEventListener('change',async e=>{
  const a=FZ.querySelector('.error'),l=[...e.target.files].slice(0,4-fotosZ.length);e.target.value='';a.textContent='';
  try{for(const f of l)fotosZ.push({renglon:null,texto:null,imagen:await fotoCotiza(f)})}catch(x){a.textContent=x.texto||'No se pudo abrir esa foto. Pruebe con otra.'}
  pintarFotosZ();
});
function guardarCotiza(o,items){
  const a=FZ.querySelector('.error'),t=k=>FZ[k].value.trim()||undefined,dto=+FZ.dto.value||0,dtodias=+FZ.dtodias.value||0,nivel=FZ.nivel.value||null;
  if(!!dto!==!!dtodias){$('#czmas').open=true;a.textContent='Para el descuento por pagar pronto escriba el porcentaje y los días.';return}
  const viva=cotizas.find(x=>x.orden_id===o.id&&x.estado==='enviada'&&x.nivel),grupo=nivel?deZ.grupo||viva?.grupo||crypto.randomUUID():null;
  if(nivel&&cotizas.some(x=>x.grupo===grupo&&x.estado==='enviada'&&x.nivel===nivel&&x.id!==deZ.version_de)){a.textContent=`Ya hay una opción «${OPCION[nivel]}» sin responder. Escoja otra o use «Nueva versión» en esa cotización.`;return}
  const otro=nombreDe(FZ.autor.value),condiciones=JSON.parse(JSON.stringify({plazo:t('plazo'),garantia:t('garantia'),pago:t('pago'),autores:otro?[nombreDe(miId)||miNombre,otro].filter(Boolean).join(' y ').slice(0,250):undefined,...dto?{dto,dtodias}:{}})),fotos=fotosZ.map(f=>({...f,renglon:f.renglon<items.length?f.renglon:null}));
  localStorage.setItem('th-condiciones',JSON.stringify({plazo:condiciones.plazo,garantia:condiciones.garantia,pago:condiciones.pago}));
  crear(FZ,'/rest/v1/cotizaciones',{orden_id:o.id,items,iva:+FZ.iva.value,dias:+FZ.dias.value,nota:FZ.nota.value.trim()||null,nivel,grupo,condiciones,...deZ.version_de?{version_de:deZ.version_de}:{}},async c=>{
    if(deZ.version_de)cotizas=cotizas.map(x=>x.id===deZ.version_de&&x.estado==='enviada'?{...x,estado:'reemplazada'}:x);
    cotizas.unshift(c);Z.close();pintarDinero();
    if(fotos.length)try{await api('POST','/rest/v1/cotizaciones_fotos',fotos.map(f=>({cotizacion_id:c.id,...f})))}catch{tostar('La cotización quedó guardada, pero las fotos no subieron. Haga una nueva versión para ponerlas.')}
    crearArchivo(()=>pdfCotizacion(c,o));
  });
}
function botonesCz(c,o){
  const abierta=c.estado==='enviada';
  return [...abierta||c.estado==='rechazada'?[boton('Nueva versión',()=>abrirCotiza(c,'version'))]:[],...abierta&&c.nivel&&cotizas.filter(x=>x.grupo===c.grupo&&x.estado==='enviada').length<3?[boton('Otra opción',()=>abrirCotiza(c,'opcion'))]:[],boton('Duplicar',()=>duplicarCotiza(c)),...tiene('pedidos')&&tiene('inventario')?[boton('Pasar a pedido',()=>aPedido(c,o))]:[]];
}
function duplicarCotiza(c){
  const l=ordenes.filter(o=>enTaller(o)||o.id===c.orden_id);
  formulario('Duplicar cotización',[['orden','Para qué orden','lista',{de:Object.fromEntries(l.map(o=>[o.id,`${ot(o)} · ${o.nombre} · ${o.equipo}`])),valor:c.orden_id}]],async d=>{setTimeout(()=>{if(ordenAbierta!==d.orden)fichaOrden(d.orden);abrirCotiza({...c,grupo:null,nivel:null})})},{boton:'Copiar',nota:'Se abre una copia para que la revise antes de guardarla.'});
}
function aPedido(c,o){
  const l=c.items.map(i=>[productos.find(p=>p.activo&&rotulo(p).slice(0,160)===i.d),i]),si=l.filter(x=>x[0]);
  if(!si.length){tostar('Ninguno de los renglones es un producto del inventario.');return}
  T.close();nuevoPedido({nombre:o.nombre,telefono:o.telefono});$('#itemsp').replaceChildren();
  for(const [p,i] of si){const r=filaP();r.querySelector('.d').value=rotulo(p);r.querySelector('.c').value=i.c;r.querySelector('.v').value=Math.round(i.v*(1+c.iva/100))}
  FP.nota.value='De la cotización '+cz(c);totalP();if(si.length<l.length)avisoP.textContent='No se pasaron, porque no son productos del inventario: '+l.filter(x=>!x[0]).map(x=>x[1].d).join(', ')+'.';
}
async function fotosEnPdf(P,H,c){
  const l=await traerFotosCz(c).catch(()=>[]);if(!l.length)return;
  H.titulo('Fotos del daño',230);
  const fotos=await Promise.all(l.map(async f=>{const datos=bytesDe(f.imagen),b=await createImageBitmap(new Blob([datos],{type:'image/jpeg'})),i=c.items[f.renglon];return {w:b.width,h:b.height,datos,t:[f.texto,i&&`${i.d}: ${pesos(Math.round(i.c*i.v))}`].filter(Boolean).join(' · ')}}));
  fotos.forEach((f,i)=>{if(i%2===0)H.cabe(196);const x=M+(i%2)*263,k=Math.min(252/f.w,170/f.h);P.caja(x,H.y,252,170,'#f3f1ea');P.imagen(f,x+(252-f.w*k)/2,H.y+(170-f.h*k)/2,f.w*k,f.h*k);if(f.t)P.texto(f.t,x,H.y+182,{t:8,c:GRIS,max:250});if(i%2||i===fotos.length-1)H.y+=196});
}

// ---------- Un pedido en varias entregas ----------
function enEntregas(p,n,dias){
  if(n<2)return p;
  return Array.from({length:n},(_,k)=>({...p,fecha:suma(p.fecha,k*dias),nota:[`Entrega ${k+1} de ${n}`,p.nota].filter(Boolean).join('. ').slice(0,300),items:p.items.map(i=>{const u=Number.isInteger(i.c)?1:.01,t=Math.round(i.c/u),b=Math.floor(t/n)+(k<t%n?1:0);return {...i,c:Math.round(b*u*100)/100}}).filter(i=>i.c>0)})).filter(x=>x.items.length);
}

// ---------- Gastos: categoría propia, soporte, vehículo y de qué cuenta salió ----------
const nombreGasto=g=>g.detalle||GASTO[g.categoria];
const SOPORTE={factura:'Factura',recibo:'Recibo',no:'Sin soporte'};
const masDelGasto=g=>[g.soporte&&SOPORTE[g.soporte]+(g.referencia?' '+g.referencia:''),g.vehiculo_id&&'Vehículo '+(fichas.find(f=>f.id===g.vehiculo_id)?.titulo||''),g.cuenta_id&&'De '+nombreCuenta(g.cuenta_id)].filter(Boolean).join(' · ');
function trasGastos(){
  opciones(FG2.categoria,{...GASTO,...Object.fromEntries(deTipo('categoriagasto').map(f=>[`${f.datos.grupo}|${f.titulo.slice(0,60)}`,f.titulo]))});
  const v=Object.fromEntries(deTipo('vehiculo').map(f=>[f.id,f.titulo])),c=Object.fromEntries(cuentasDinero().map(f=>[f.id,f.titulo]));
  $('#dvehiculo').hidden=!Object.keys(v).length;opciones(FG2.vehiculo,v,el('option',{value:'',textContent:'Ninguno'}));
  $('#dcuentagasto').hidden=!Object.keys(c).length;opciones(FG2.cuenta,c,el('option',{value:'',textContent:'Según el medio de pago'}));
}
const delGasto=f=>{const [categoria,...d]=f.categoria.value.split('|');return {categoria,detalle:d.join('|')||null,soporte:f.soporte.value,referencia:f.referencia.value.trim()||null,vehiculo_id:f.vehiculo.value||null,cuenta_id:f.cuenta.value||null}};

// ---------- Bancos y caja menor ----------
const cuentasDinero=()=>deTipo('cuentadinero').sort((a,b)=>a.titulo<b.titulo?-1:1),bancos=()=>cuentasDinero().filter(f=>f.datos.clase!=='menor');
const nombreCuenta=id=>id==='caja'?'la caja':fichas.find(f=>f.id===id)?.titulo||'otra cuenta';
const RECIBE=['transferencia','nequi','tarjeta','otro'];
FICHA.cuentadinero={uno:'Cuenta',otros:'Bancos y caja menor',nueva:'Agregar cuenta',campos:f=>[['clase','Qué es','lista',{de:{banco:'Banco, Nequi o Daviplata',menor:'Caja menor'},valor:f?.datos.clase}],['titulo','Nombre','texto',{req:true,max:60,guia:'Bancolombia ahorros',valor:f?.titulo}],['fecha','Contar desde','fecha',{req:true,valor:f?.fecha||HOY()}],['inicial','Cuánto tenía ese día, al empezar','numero',{req:true,max:999999999999,valor:f?.datos.inicial??0}],...RECIBE.map(k=>['m_'+k,'Aquí entra y sale lo pagado con: '+MEDIOS[k],'si',{valor:f?.datos['m_'+k]}]),['tope','Monto fijo, si es caja menor','numero',{valor:f?.datos.tope}]],
  arma:(d,f)=>{if(d.clase==='menor'){if(!d.tope)throw noVale('Escriba el monto fijo de la caja menor.');for(const k of RECIBE)d['m_'+k]=false}const otra=RECIBE.map(k=>[k,d['m_'+k]&&cuentasDinero().find(x=>x.id!==f?.id&&x.datos['m_'+k])]).find(x=>x[1]);if(otra)throw noVale(`«${MEDIOS[otra[0]]}» ya entra a la cuenta ${otra[1].titulo}. Déjelo en una sola.`);return d},ver:()=>['',[]]};
const cuentaDe=x=>x.cuenta_id||cuentasDinero().find(f=>f.datos['m_'+x.medio])?.id;
function movidoEn(f){
  const id=f.id,d=f.fecha,l=[...ingresos().filter(p=>enBogota(p.creado_en)>=d&&cuentaDe(p)===id).map(p=>({f:p.creado_en,v:p.valor,t:p.orden_id?ot(ordenes.find(o=>o.id===p.orden_id)||{numero:0}):p.nota,d:MEDIOS[p.medio]})),
    ...gastos.filter(g=>!g.anulado_en&&g.fecha>=d&&cuentaDe(g)===id).map(g=>({f:g.creado_en,v:-g.valor,t:nombreGasto(g),d:g.nota})),
    ...deTipo('trasladodinero').filter(x=>x.fecha>=d&&(x.datos.a===id||x.datos.de===id)).map(x=>({f:x.creado_en,v:x.datos.a===id?x.datos.valor:-x.datos.valor,t:x.datos.a===id?'Entró de '+nombreCuenta(x.datos.de):'Salió a '+nombreCuenta(x.datos.a),d:x.datos.soporte}))];
  return l.sort((a,b)=>a.f<b.f?1:-1);
}
const saldoCuenta=f=>f.datos.inicial+total(movidoEn(f),x=>x.v);
function pasarDinero(de='caja',a='',valor){
  const c={caja:'La caja (efectivo)',...Object.fromEntries(cuentasDinero().map(f=>[f.id,f.titulo]))};if(Object.keys(c).length<2){tostar('Primero agregue el banco o la caja menor.');return}
  formulario('Pasar dinero',[['de','Sale de','lista',{de:c,valor:de}],['a','Entra a','lista',{de:c,valor:a||Object.keys(c)[1]}],['valor','Cuánto','numero',{req:true,min:1,valor}],['fecha','Fecha','fecha',{req:true,valor:HOY()}],['soporte','N.º de la consignación o recibo','texto',{max:60}],['nota','Nota','texto',{max:200}]],async d=>{
    if(d.de===d.a)throw noVale('Escoja dos cuentas distintas.');if(d.fecha>HOY())throw noVale('La fecha no puede ser futura.');
    await guardarFicha(null,{tipo:'trasladodinero',titulo:`De ${nombreCuenta(d.de)} a ${nombreCuenta(d.a)}`.slice(0,120),fecha:d.fecha,datos:{de:d.de,a:d.a,valor:d.valor,soporte:d.soporte,nota:d.nota,sede:miSede()}});tostar('Listo. Quedó anotado.');
  },{nota:`Si sale de la caja, es la de ${SEDE[miSede()]}.`});
}
async function pdfTraslado(f){
  const {P,H,fin}=await documento('Comprobante de traslado de dinero',fechaDia(f.fecha),[['Sale de',mayus(nombreCuenta(f.datos.de))],['Entra a',mayus(nombreCuenta(f.datos.a))],['Valor',pesos(f.datos.valor)],['N.º de la consignación',f.datos.soporte],['Lo anotó',nombreDe(f.creado_por)]]);
  if(f.datos.nota){H.titulo('Nota');H.parrafo(f.datos.nota)}firmas(P,H,['Entrega','Recibe'],[suFirma(f.creado_por)]);return fin('Traslado-'+f.fecha);
}
function pintarCuentasDinero(){
  if(rol==='tecnico'||!tiene('gastos'))return;
  const l=cuentasDinero(),t=deTipo('trasladodinero').sort((a,b)=>a.creado_en<b.creado_en?1:-1);
  $('#nuevacuenta').hidden=!jefe();$('#notacuentas').textContent=jefe()?l.length?'El saldo sale de lo anotado aquí. Compárelo con el extracto del banco.':'Agregue sus bancos y la caja menor para ver cuánto hay en cada uno.':'El saldo solo lo ve la administración.';
  $('#lcuentasdinero').replaceChildren(...l.map(f=>{
    const menor=f.datos.clase==='menor',s=jefe()?saldoCuenta(f):null,falta=menor&&s!=null?f.datos.tope-s:0;
    return fichita(f.titulo,s==null?'':conSigno(s),[menor?`Caja menor de ${pesos(f.datos.tope)}`:RECIBE.filter(k=>f.datos['m_'+k]).map(k=>MEDIOS[k]).join(', ')||'Solo lo que se le asigne',falta>0&&`Se han gastado ${pesos(falta)}`],...jefe()?[boton('Ver movimientos',()=>{const m=movidoEn(f);detalle(f.titulo,[['Saldo',conSigno(s)],['Tenía al empezar',pesos(f.datos.inicial)],['Desde',fechaDia(f.fecha)]],[],el('div',{className:'lista'},...m.length?m.slice(0,100).map(x=>fichita(x.t,conSigno(x.v),[momento(x.f),x.d])):[vacio('Todavía no hay movimientos.')]))}),
      ...falta>0?[boton('Reembolsar',()=>pasarDinero('caja',f.id,falta),'fuerte')]:[],boton('Cambiar',()=>pedirFicha('cuentadinero',f)),boton('Quitar',()=>confirm(`¿Quitar «${f.titulo}»? No se borra: queda guardada como anulada.`)&&intentar(()=>guardarFicha(f,{estado:'anulada'}),'Quitada.'),'peligro')]:[]);
  }));
  $('#ltraslados').replaceChildren(...t.length?t.slice(0,30).map(f=>fichita(mayus(nombreCuenta(f.datos.de))+' → '+nombreCuenta(f.datos.a),pesos(f.datos.valor),[fechaDia(f.fecha)+' · '+nombreDe(f.creado_por),f.datos.soporte?'Soporte '+f.datos.soporte:'Sin número de soporte',f.datos.nota],boton('PDF',()=>crearArchivo(()=>pdfTraslado(f),$('#fallo'))),...jefe()?[boton('Anular',()=>confirm('¿Anular este traslado? No se borra: queda guardado como anulado.')&&intentar(()=>guardarFicha(f,{estado:'anulada'}),'Anulado.'),'peligro')]:[])):[vacio('Todavía no se ha pasado dinero.')]);
}
MODULOS.push([pintarCuentasDinero,[]]);
$('#pasardinero').addEventListener('click',()=>pasarDinero());$('#nuevacuenta').addEventListener('click',()=>pedirFicha('cuentadinero'));

// ---------- La firma de quien vende: es personal y solo sale en lo que esa persona hizo ----------
const miFirma=()=>deTipo('firmavendedor').find(f=>f.persona_id===miId);
// Sin fecha: la que tiene guardada es la del día en que dibujó la firma, no la del documento
const suFirma=quien=>{const f=quien===miId&&miFirma();return f?{datos:f.datos}:null};
function firmaPropia(P,H,quien,t){const f=suFirma(quien);if(f)firmas(P,H,[t],[f])}
// Si el trazo es muy largo se le quitan puntos: se ve igual y pesa menos
function trazoCorto(d){let t=d;while(t.length>6000){let i=0;t=t.replace(/L[^ML]*/g,x=>i++%2?x:'')}return t}
function pintarFirma(){
  const f=miFirma(),pide=()=>formulario('Su firma',[['nombre','Nombre como sale en los documentos','texto',{req:true,valor:f?.datos.nombre||nombreDe(miId)||miNombre}],['trazo','Firme con el dedo dentro del recuadro','firma']],d=>guardarFicha(f||null,{titulo:'Mi firma',datos:{nombre:d.nombre,trazo:trazoCorto(d.trazo)},...!f&&{tipo:'firmavendedor',persona_id:miId}}));
  $('#mifirma').replaceChildren(...f?[svg('svg',{class:'firma ve-firma',viewBox:'0 0 300 130',role:'img','aria-label':'Firma de '+f.datos.nombre},svg('path',{d:f.datos.trazo}))]:[],el('div',{className:'par'},boton(f?'Cambiar la firma':'Poner mi firma',pide),...f?[boton('No usarla más',()=>confirm('¿Dejar de usar su firma en los documentos?')&&intentar(()=>guardarFicha(f,{estado:'anulada'}),'Listo. Ya no sale.'))]:[]));
}
MODULOS.push([pintarFirma,[]]);

// ---------- Análisis ----------
Object.assign(ANALISIS,{
  sinsoporte:['Gastos sin soporte','Gastos que se marcaron sin factura ni recibo. Los gastos viejos no tienen ese dato y no salen aquí.',t=>{
    const g=gastosDe(t).filter(x=>x.soporte),l=g.filter(x=>x.soporte==='no').sort((a,b)=>b.valor-a.valor);
    return {cifras:[[l.length,'Sin soporte'],[corto(total(l)),'Suman'],[cienDe(total(l),total(g))+' %','De lo anotado']],lista:l.slice(0,60).map(x=>fichita(nombreGasto(x),pesos(x.valor),[`${fechaDia(x.fecha)} · ${nombreDe(x.creado_por)}`,x.nota])),nada:'Todo tiene soporte en este periodo.',tabla:[['Fecha','Gasto','Quién','Valor'],l.map(x=>[fechaDia(x.fecha),nombreGasto(x),nombreDe(x.creado_por),pesos(x.valor)])]};
  }],
  gastovehiculo:['Gastos por vehículo','Suma los gastos que se anotaron a cada vehículo.',t=>{
    const g=gastosDe(t).filter(x=>x.vehiculo_id),n=id=>fichas.find(f=>f.id===id)?.titulo||'Vehículo retirado',l=[...agrupar(g,x=>n(x.vehiculo_id),x=>x.valor)].sort(mayorA).map(([k,v])=>[k,v,pesos(v),[[...agrupar(g.filter(x=>n(x.vehiculo_id)===k),nombreGasto,x=>x.valor)].sort(mayorA).map(([c,q])=>`${c} ${pesos(q)}`).join(' · ')]]);
    return {cifras:[[l.length,l.length===1?'Vehículo':'Vehículos'],[corto(total(g)),'En total']],...enBarras(l,'Al anotar un gasto, escoja el vehículo.'),tabla:[['Vehículo','Gastos'],paresDe(l)]};
  }],
  devueltas:['Devoluciones de clientes','Lo que devolvieron y por qué.',t=>{
    const l=retornos().filter(m=>enTramo(diaDe(m),t));
    return {cifras:[[l.length,'Devoluciones'],[corto(total(l)),'Valor'],[corto(total(l.filter(m=>m.medio==='saldo'))),'Quedó como saldo']],lista:l.slice(0,60).map(m=>fichita(producto(m.producto_id)?.nombre||'Producto',pesos(m.valor),[m.nota,[m.cliente,MEDIOS[m.medio],momento(m.creado_en)].filter(Boolean).join(' · ')])),nada:'No hubo devoluciones en este periodo.',tabla:[['Fecha','Producto','Motivo','Valor'],l.map(m=>[fechaDia(diaDe(m)),producto(m.producto_id)?.nombre||'',m.nota,pesos(m.valor)])]};
  }]
});
TEMAS_ANALISIS.Dinero.push('sinsoporte','gastovehiculo');TEMAS_ANALISIS['Ventas y clientes'].push('devueltas');temasAnalisis();
;
// ===== panel/web.js
// Lo que el panel publica en la página: solicitudes, preguntas, máquinas usadas, equipo, constancias, códigos y el QR
const DATOPQR={cuando:'Hora',empresa:'Empresa',frecuencia:'Compra',recoge:'Pasa por él',sede:'Lo recoge en',nit:'NIT',maquinas:'Máquinas que tiene',ciudad:'Ciudad',trato:'Qué quiere',equipo:'Máquina',marca:'Marca y modelo',ano:'Año',municipio:'Municipio',precio:'Precio',cuantos:'Personas',producto:'Producto',hora:'Llega a las',ayuda:'Necesita grúa o montacargas',ordenv:'Orden',texto:'Texto que sale en la página'};
const datosPqr=q=>[...q.clase==='capacitacion'?['Curso: '+(fichas.find(f=>f.id===q.datos?.curso)?.titulo||'ya no está en la lista')]:[],...Object.entries(q.portal_id?{}:q.datos||{}).filter(([k,v])=>DATOPQR[k]&&v).map(([k,v])=>`${DATOPQR[k]}: ${String(v).slice(0,300)}`),...datosPortal(q)];
const inscritos=id=>pqr.reduce((n,q)=>n+(q.clase==='capacitacion'&&q.datos?.curso===id?+q.datos.cuantos||0:0),0);
const cambiarPqr=async(q,d)=>{const n=await cambiarFila('pqr',q.id,d);pqr=pqr.map(y=>y.id===n.id?n:y);pintarServicio()};
function botonesPqr(q){
  const l=[],d=q.datos||{};
  if(q.clase==='pregunta'||q.clase==='maquina'){
    if(q.publicado)l.push(boton('Quitar de la página',()=>intentar(()=>cambiarPqr(q,{publicado:false}),'Ya no sale en la página.')));
    else if(q.clase==='pregunta'&&q.estado==='cerrada')l.push(boton('Publicar en la página',()=>confirm('¿Publicar esta pregunta con su respuesta? Sale sin el nombre ni el teléfono. Revise que el texto no tenga datos personales.')&&intentar(()=>cambiarPqr(q,{publicado:true}),'Ya sale en «La empresa».')));
    // La base de datos guarda lo que escribió la persona; lo que sale es el texto que se revisa aquí
    else if(q.clase==='maquina'&&q.estado!=='cerrada')l.push(boton('Revisar y publicar',()=>formulario('Publicar máquina',[['equipo','Máquina','texto',{req:true,max:80,valor:d.equipo}],['texto','Texto que ve la gente, sin teléfonos ni nombres','largo',{max:400,valor:d.texto||q.mensaje.slice(0,400)}]],r=>cambiarPqr(q,{datos:{...d,equipo:r.equipo,texto:r.texto},publicado:true}),{nota:'Sale en la bolsa de máquinas durante 90 días desde que llegó la solicitud. Los interesados le escriben a la empresa.'})));
  }
  if(q.clase==='proveedor'&&escribe('proveedor'))l.push(boton('Pasar a proveedores',()=>intentar(async()=>{if(deTipo('proveedor').some(f=>plano(f.titulo)===plano(d.empresa||q.nombre)))throw noVale('Ya está en la lista de proveedores.');await guardarFicha(null,{tipo:'proveedor',titulo:(d.empresa||q.nombre).slice(0,120),datos:{telefono:q.telefono,vende:q.mensaje.slice(0,200)}})},'Quedó en Proveedores.')));
  if(q.clase==='llamada')l.unshift(ir('Llamar','tel:'+q.telefono.replace(/[^\d+]/g,'')));
  if(q.clase==='capacitacion'&&escribe('constancia'))l.push(boton('Hacer constancia',()=>{const c=fichas.find(f=>f.id===d.curso);formulario('Constancia de capacitación',[['titulo','Nombre de quien asistió','texto',{req:true,valor:q.nombre}],['curso','Curso','texto',{req:true,valor:c?.titulo}],['horas','Cuántas horas','numero',{paso:.5}],['fecha','Fecha del curso','fecha',{req:true,valor:c?.hasta||HOY()}]],r=>guardarFicha(null,{tipo:'constancia',titulo:r.titulo,fecha:r.fecha,datos:{curso:r.curso,horas:r.horas}}),{nota:'Queda en Listas, en «Constancias de capacitación». Allá se descarga en PDF.'})}));
  return [...botonesPortal(q),...l];
}
// La foto se achica en el celular antes de subirla
function fotoPersona(f){
  const i=el('input',{type:'file',accept:'image/*'});i.addEventListener('change',()=>i.files[0]&&intentar(async()=>{const n=crypto.randomUUID()+'.jpg';await api('POST','/storage/v1/object/trabajos/'+n,await reducir(i.files[0]));await guardarFicha(f,{datos:{...f.datos,foto:n}})},'La foto ya sale en la página.'));i.click();
}
// Código para confirmar un documento en la página: la letra dice qué es y lo demás sale de su registro
const codigoDoc=(l,id)=>`${l}-${id.replace(/-/g,'').slice(0,10).toUpperCase()}`;
const pieCodigo=(H,l,id)=>H.parrafo(`Código para verificar este documento: ${codigoDoc(l,id)}. Confírmelo en ${location.host}/verificar`,{t:8.5,c:GRIS});
const cuadrosQR=(P,texto,x,y,t)=>{const q=codigoQR(texto),m=t*4;P.caja(x-m,y-m,q.length*t+m*2,q.length*t+m*2,'#ffffff');q.forEach((f,i)=>f.forEach((v,j)=>v&&P.caja(x+j*t,y+i*t,t+.05,t+.05,'#000000')));return q.length*t};
async function pdfConstancia(f){
  const d=f.datos,{P,H,fin}=await documento('Constancia',codigoDoc('K',f.id),[]);
  let y=240;P.texto('CONSTANCIA DE CAPACITACIÓN',297.5,y,{t:22,n:true,a:'c'});P.texto('TODOHIDRAULICOS S.A.S. hace constar que',297.5,y+=50,{t:13,a:'c'});P.texto(f.titulo,297.5,y+=44,{t:f.titulo.length>38?16:26,n:true,a:'c'});P.texto('asistió a la capacitación',297.5,y+=38,{t:13,a:'c'});P.texto(d.curso,297.5,y+=34,{t:d.curso.length>50?12:18,n:true,a:'c'});
  P.texto([fechaDia(f.fecha),d.horas&&`${numero(d.horas)} ${+d.horas===1?'hora':'horas'}`,LUGAR].filter(Boolean).join(' · '),297.5,y+=32,{t:12,a:'c'});H.y=y+30;firmas(P,H,['Firma del instructor','Por TODOHIDRAULICOS']);
  const t=cuadrosQR(P,`https://todohidraulicos.vercel.app/verificar?c=${codigoDoc('K',f.id)}`,258,H.y+30,2.4);P.texto('Lea el código para confirmar que esta constancia es verdadera.',297.5,H.y+30+t+24,{t:9,c:GRIS,a:'c'});
  return fin(`Constancia-${plano(f.titulo).replace(/\W+/g,'-')}-TODOHIDRAULICOS`);
}
$('#qrpagina').addEventListener('click',()=>crearArchivo(async()=>{
  const {P,fin}=await documento('Código QR','Página web',[]);P.texto('Visite nuestra página',297.5,190,{t:30,n:true,a:'c'});
  const n=33*9,t=cuadrosQR(P,'https://todohidraulicos.vercel.app',297.5-n/2,250,9);P.texto('todohidraulicos.vercel.app',297.5,250+t+72,{t:24,n:true,a:'c'});P.texto('Cotice, agende una visita y vea cómo va su equipo.',297.5,250+t+100,{t:13,a:'c'});P.texto('WhatsApp 315 854 0467',297.5,250+t+124,{t:16,n:true,a:'c'});
  return fin('QR-pagina-TODOHIDRAULICOS');
},$('#fallo')));
;
// ===== panel/mipagina.js
// Mi página: administración cambia los textos y las fotos de la página principal. Lo original se lee de la página misma
const PARTESWEB={portada:'Portada',sistemas:'Sistemas de trabajo',nosotros:'Nosotros',servicios:'Servicios',repuestos:'Repuestos y taller',portafolio:'Portafolio',calidad:'Calidad',trabajos:'Trabajos',ayuda:'Ayuda',sedes:'Sedes',visita:'Agendar visita',preguntas:'Preguntas',contacto:'Contacto'};
let piezasWeb=null,bajandoWeb=false,abiertasWeb=new Set(['portada']);
const limpioWeb=t=>t.replace(/\s+/g,' ').trim();
async function traerPiezasWeb(){
  const r=await fetch('/todohidraulicos/index.html',{cache:'no-cache',signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error('pagina');
  const d=new DOMParser().parseFromString(await r.text(),'text/html'),l=[];
  for(const e of d.querySelectorAll('[data-pt],[data-pf]')){
    const foto=e.dataset.pf,k=foto||e.dataset.pt,s=!foto&&/^H/.test(e.tagName)&&e.querySelector('span'),p={k,foto:!!foto,parte:k.split('-')[0],nombre:e.dataset.n};
    if(foto)p.src=e.getAttribute('src');else{p.dorado=s?limpioWeb(s.textContent):null;s&&s.remove();p.texto=limpioWeb(e.textContent)}
    l.push(p);
  }
  if(!l.length)throw new Error('pagina');return l;
}
const puestoWeb=p=>fichas.find(f=>f.tipo===(p.foto?'fotoweb':'textoweb')&&f.titulo===p.k);
const activoWeb=p=>{const f=puestoWeb(p);return f?.estado==='activa'?f:null};
const guardarWeb=(p,datos)=>{const f=puestoWeb(p);return f?guardarFicha(f,{datos,estado:'activa'}):guardarFicha(null,{tipo:p.foto?'fotoweb':'textoweb',titulo:p.k,datos})};
const volverWeb=p=>boton('Volver a lo original',()=>confirm(`¿Quitar el cambio de «${p.nombre}» y mostrar otra vez lo original?`)&&intentar(()=>guardarFicha(activoWeb(p),{estado:'anulada'}),'La página muestra otra vez lo original.'));
function cambiarTextoWeb(p){
  const a=activoWeb(p)?.datos,largo=p.texto.length>70,titulo=p.dorado!=null;
  formulario('Cambiar: '+p.nombre,[['texto',titulo?'Primera parte, en blanco':'Texto',largo?'largo':'texto',{req:true,max:largo?Math.min(900,Math.max(300,p.texto.length*2)):120,valor:a?.texto??p.texto}],...titulo?[['dorado','Segunda parte, en amarillo','texto',{max:80,valor:a?a.dorado:p.dorado}]]:[]],
    async d=>{if(d.texto.length<2)throw noVale('Escriba el texto.');await guardarWeb(p,titulo?{texto:d.texto,dorado:d.dorado}:{texto:d.texto});tostar('Publicado. Ya sale en la página.')},{boton:'Publicar en la página',nota:'Lo ve todo el mundo. No escriba datos de clientes.'});
}
// La foto se achica en el celular para que la página siga rápida
async function achicarWeb(archivo){
  const b=await createImageBitmap(archivo),k=Math.min(1,1400/Math.max(b.width,b.height)),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)});c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();
  let j;for(const q of [.8,.65,.5,.35]){j=await new Promise(s=>c.toBlob(s,'image/jpeg',q));if(j&&j.size<=350000)break}
  if(!j||j.size>2097152)throw noVale('Esa foto pesa mucho. Escoja otra.');return [j,c];
}
function cambiarFotoWeb(p){
  const i=el('input',{type:'file',accept:'image/*'});
  i.addEventListener('change',async()=>{
    if(!i.files[0])return;let j,c;try{[j,c]=await achicarWeb(i.files[0])}catch(x){tostar(x.texto||'Ese archivo no se pudo abrir como foto. Escoja otra.');return}
    const que=el('input',{maxLength:120,autocomplete:'off',placeholder:'Ejemplo: técnico reparando una bomba'}),aviso=el('p',{className:'error'});aviso.setAttribute('role','status');c.setAttribute('role','img');c.setAttribute('aria-label','Así se ve la foto nueva');
    let subida=null;
    const pub=boton('Publicar en la página',async()=>{
      pub.disabled=true;
      const bien=await intentar(async()=>{if(!subida){const n=crypto.randomUUID()+'.jpg';await api('POST','/storage/v1/object/trabajos/'+n,j);subida=n}await guardarWeb(p,{foto:subida,que:que.value.trim()||null})},'Publicada. Ya sale en la página.',aviso);
      if(bien){X.close();tostar('Publicada. Ya sale en la página.')}else pub.disabled=false;
    },'fuerte');
    detalle('Foto nueva: '+p.nombre,[],[pub,boton('Cancelar',()=>X.close())],el('div',{className:'fotonueva'},c),el('label',{},'Qué se ve en la foto (opcional)',que),el('p',{className:'nota',textContent:'La página la recorta para que quepa. Si salen personas, pídales permiso antes.'}),aviso);
  });i.click();
}
function filaWeb(p){
  const a=activoWeb(p),cuerpo=p.foto?el('img',{src:a?'/todohidraulicos/foto-web/'+a.datos.foto:p.src,alt:a?.datos.que||'',loading:'lazy'}):el('p',{},a?.datos.texto??p.texto,...(a?a.datos.dorado:p.dorado)?[' ',el('b',{textContent:a?a.datos.dorado:p.dorado})]:[]);
  return el('article',{className:'pieza'+(p.foto?' confoto':'')},el('div',{className:'cabeza'},el('b',{textContent:(p.foto?'Foto: ':'')+p.nombre}),a?el('span',{className:'etiqueta',textContent:'Cambiado'}):''),cuerpo,
    el('div',{className:'par'},(b=>{b.setAttribute('aria-label',(p.foto?'Cambiar foto: ':'Cambiar texto: ')+p.nombre);return b})(boton(p.foto?'Cambiar foto':'Cambiar texto',()=>p.foto?cambiarFotoWeb(p):cambiarTextoWeb(p))),...a?[volverWeb(p)]:[]));
}
function pintarMiPagina(){
  if(vista!=='mipagina'||!jefe())return;
  const caja=$('#partespagina');
  if(!piezasWeb){
    if(bajandoWeb)return;bajandoWeb=true;$('#fallopagina').textContent='Leyendo la página…';
    traerPiezasWeb().then(l=>{piezasWeb=l;$('#fallopagina').textContent=''},()=>{$('#fallopagina').textContent='No se pudo leer la página. Revise el internet y vuelva a entrar aquí.'}).finally(()=>{bajandoWeb=false;if(piezasWeb)pintarMiPagina()});return;
  }
  const q=plano($('#buscarpagina').value.trim()),l=piezasWeb.filter(p=>!q||plano([p.nombre,PARTESWEB[p.parte],p.texto,p.dorado,activoWeb(p)?.datos.texto].join(' ')).includes(q));
  $('#fallopagina').textContent=l.length?'':'No hay nada con ese nombre.';
  caja.replaceChildren(...Object.entries(PARTESWEB).map(([k,t])=>{
    const suyas=l.filter(p=>p.parte===k);if(!suyas.length)return null;
    const n=suyas.filter(activoWeb).length,d=el('details',{className:'caja',open:!!q||abiertasWeb.has(k)},el('summary',{textContent:`${t} · ${suyas.length}${n?` · ${n} con cambios`:''}`}),el('div',{className:'piezas'},...suyas.map(filaWeb)));
    d.addEventListener('toggle',()=>{if(q)return;d.open?abiertasWeb.add(k):abiertasWeb.delete(k)});return d;
  }).filter(Boolean));
}
$('#buscarpagina').addEventListener('input',pintarMiPagina);
MODULOS.push([pintarMiPagina,[]]);
;
// ===== panel/portal.js
// Lo que los clientes piden desde su cuenta en línea y lo que cada persona de la empresa puede aprobar
const PUEDE={aprueba:'Aprobar cotizaciones',revisa:'Solo dar la primera aprobación',nada:'Ver, sin aprobar'};
const textoPuede=x=>x.puede==='aprueba'?'Puede aprobar'+(x.tope?' hasta '+pesos(x.tope):' cualquier valor'):x.puede==='revisa'?'Solo da la primera aprobación':'No aprueba';
const CAMPOSPUEDE=(x={})=>[['puede','Qué puede hacer con las cotizaciones','lista',{de:PUEDE,valor:x.puede||'aprueba'}],['tope','Hasta qué valor aprueba. Vacío es sin tope','numero',{min:1,valor:x.tope}]];
const cambiarPuede=(x,luego)=>formulario('Qué puede aprobar '+x.nombre,CAMPOSPUEDE(x),async d=>{const n=await cambiarFila('portales',x.id,{puede:d.puede,tope:d.puede==='aprueba'&&d.tope?d.tope:null});portales=portales.map(y=>y.id===n.id?n:y);setTimeout(luego)},{nota:'Con un tope o un permiso distinto, la empresa solo puede responder desde su cuenta en línea: el enlace suelto de la cotización ya no sirve para aprobar.'});

// Lo que el cliente anotó: cómo avisarle, dónde facturar y sus máquinas
async function verPortal(t){
  let c,m;try{[[c],m]=await Promise.all([api('GET','/rest/v1/portal_cuentas?select=*&telefono=eq.'+t),api('GET','/rest/v1/portal_maquinas?select=telefono,clave,datos&telefono=eq.'+t)])}catch{return}
  if(!X.open||!X.querySelector('.personas'))return;
  const a=c?.datos||{},s=v=>String(v??'').slice(0,200),l=[['Avisarle',{whatsapp:'Por WhatsApp',llamada:'Con una llamada',correo:'Por correo'}[a.avisar]],['No molestar',a.desde&&`De ${s(a.desde)} a ${s(a.hasta)}`],['Facturar a',[a.factnombre,a.factnit,a.factcorreo,a.factdir].filter(Boolean).map(s).join(' · ')],['Aprueban dos personas',c?.dos_pasos&&'Sí'],['Responderle en',c?.respuesta_horas&&`${c.respuesta_horas} ${c.respuesta_horas===1?'hora':'horas'}`]].filter(x=>x[1]);
  $('#dcuerpo').append(el('div',{className:'personas'},el('h3',{textContent:'Lo que anotó el cliente'}),...l.length?l.map(([k,v])=>el('p',{textContent:`${k}: ${v}`})):[vacio('Todavía no ha puesto sus preferencias.')],
    ...m.map(x=>{const d=x.datos||{},h=Array.isArray(d.lecturas)?d.lecturas.at(-1):null;return el('p',{textContent:[s(d.apodo)||x.clave.toUpperCase(),{trabajando:'Trabajando',parada:'Parada'}[d.uso],h&&`${numero(+h.h)} horas`,Array.isArray(d.lugares)&&d.lugares.length&&s(d.lugares.at(-1).obra)].filter(Boolean).join(' · ')})}),
    boton('Tiempo acordado para responderle',()=>formulario('Tiempo de respuesta',[['horas','En cuántas horas se comprometen a responderle','numero',{req:true,min:1,max:240,valor:c?.respuesta_horas}]],async d=>{const h=Math.round(d.horas);if(c)await api('PATCH','/rest/v1/portal_cuentas?telefono=eq.'+t,{respuesta_horas:h});else await api('POST','/rest/v1/portal_cuentas',{telefono:t,respuesta_horas:h});X.close();tostar('Guardado. El cliente ve si se le cumple.')},{nota:'El cliente ve en su cuenta cuántas veces se le cumplió.'}))));
}

// ---------- En el buzón ----------
function datosPortal(q){
  if(!q.portal_id)return [];const d=q.datos||{},s=v=>String(v).slice(0,200),o=q.clave&&ordenes.find(x=>(plano(x.serie)||plano([x.equipo,x.marca,x.modelo].filter(Boolean).join(' '))).replace(/[^a-z0-9]/g,'')===plano(q.clave).replace(/[^a-z0-9]/g,''));
  return [q.clave&&'Máquina: '+(o?[o.equipo,o.marca,o.modelo,o.serie&&'serie '+o.serie].filter(Boolean).join(' '):q.clave),d.fecha&&`Para el ${fechaDia(d.fecha)}${d.hora?' a las '+s(d.hora):''}`,d.direccion&&'Dirección: '+s(d.direccion),d.contacto&&'Entrega: '+s(d.contacto),d.valor&&`Pide ${pesos(+d.valor)} a ${s(d.plazo)} días`,d.nombre&&`${q.clase==='traspaso'?'Nuevo dueño':'Persona'}: ${s(d.nombre)} · ${s(d.telefono)}`,d.puntos&&`${s(d.puntos)} puntos, que son ${pesos(+d.descuento||0)} de descuento`,d.pedido&&'Pedido PD-'+s(d.pedido).padStart(4,'0'),d.visita&&`Visita ${s(d.visita)}: ${s(d.estrellas)} de 5 estrellas`,d.parada&&'La máquina está parada',d.aprobado&&(d.aprobado==='si'?'Aprobado':'No aprobado')].filter(Boolean);
}
async function fotosPortal(q){
  await intentar(async()=>{
    const l=await api('GET','/rest/v1/portal_fotos?select=imagen&pqr_id=eq.'+q.id);
    if(!l.length)throw noVale(q.clase==='credito'&&!tiene('dinero')?'Los documentos del crédito solo los abre quien maneja dinero.':'No envió fotos.');
    const c=await Promise.all(l.map(async(f,i)=>{const x=await dibujar(new Blob([Uint8Array.from(atob(f.imagen),y=>y.charCodeAt(0))],{type:'image/jpeg'}),1100);x.setAttribute('role','img');x.setAttribute('aria-label',`Foto ${i+1}`);x.className='fotoportal';return x}));
    detalle(`${CLASEPQR[q.clase]} número ${q.numero}`,[['Cliente',q.nombre]],[],...c);
  },'');
}
const decidir=(q,si,respuesta)=>cambiarPqr(q,{estado:'cerrada',respuesta,datos:{...q.datos,aprobado:si?'si':'no'}});
function botonesPortal(q){
  if(!q.portal_id)return [];const l=[],d=q.datos||{};
  if(['recogida','garantia','credito','falla'].includes(q.clase))l.push(boton('Ver fotos',()=>fotosPortal(q)));
  if((q.clase==='traspaso'||q.clase==='canje')&&!d.aprobado){
    l.push(boton('Aprobar',()=>confirm(q.clase==='traspaso'?`¿Pasar el historial de esta máquina a ${d.nombre}, teléfono ${d.telefono}? Confirme antes con las dos personas. El nuevo dueño ve los trabajos, sin valores.`:`¿Aprobar el descuento de ${pesos(+d.descuento||0)}? Aplíquelo en el próximo trabajo del cliente.`)&&intentar(()=>decidir(q,true,q.clase==='traspaso'?'Listo. El nuevo dueño ya puede ver los trabajos de esta máquina en su cuenta.':`Aprobado. Tiene ${pesos(+d.descuento||0)} de descuento en su próximo trabajo.`),'Aprobado. Ya se le avisó en su cuenta.'),'fuerte'),
      boton('No aprobar',()=>formulario('No aprobar',[['motivo','Qué le decimos al cliente','largo',{req:true,max:600}]],r=>decidir(q,false,r.motivo))));
    if(q.clase==='traspaso')l.push(boton('Cuenta del nuevo dueño',()=>portalDe(d.nombre,d.telefono)));
  }
  return l;
}

// ---------- En la orden ----------
function portalOrden(){
  const o=orden1();if(!o)return;const t=o.telefono.replace(/\D/g,'').slice(-10),n=pqr.filter(q=>q.portal_id&&q.orden===ot(o)),b=$('#opreguntas');
  $('#ocodigo').hidden=o.estado!=='listo'||!portales.some(p=>p.telefono===t&&!p.nombre&&p.activo);b.hidden=!n.length;b.textContent=`Preguntas del cliente (${n.length})`;
}
$('#ocodigo').addEventListener('click',()=>{const o=orden1();formulario('Código para recoger',[['codigo','Código que muestra quien recoge','texto',{req:true,max:12}]],async d=>{if(await api('POST','/rest/v1/rpc/revisar_codigo',{p_orden:o.id,p_codigo:d.codigo})!==true)throw noVale('Ese código no es de esta orden. No entregue el equipo hasta confirmar con el cliente.');setTimeout(()=>tostar('Código correcto. Puede entregar el equipo.'))},{boton:'Comprobar',nota:'El cliente lo ve en su cuenta en línea.'})});
$('#opreguntas').addEventListener('click',()=>{const o=orden1();detalle('Preguntas de '+ot(o),[['Cliente',o.nombre]],[],...pqr.filter(q=>q.portal_id&&q.orden===ot(o)).map(q=>fichita(CLASEPQR[q.clase],ESTADOPQR[q.estado],[momento(q.creada_en),q.mensaje,q.respuesta&&'Respuesta: '+q.respuesta],boton(q.respuesta?'Cambiar respuesta':'Responder',()=>{X.close();responderPqr(q)}))))});
;
// ===== panel/agenda.js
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
;
// ===== panel/ayudas.js
// Ayudas: una sola pantalla con todas las herramientas nuevas, y lo que comparten (lecturas, archivos y dibujos)
let lecturas=[],lecturasDe='';
const AYUDAS=[];// [área, título, explicación, abrir, ¿quién la ve?]
const oficina=()=>rol!=='tecnico',conInv=()=>oficina()&&tiene('inventario'),conPlata=()=>oficina()&&tiene('dinero');
async function traerLecturas(){
  if(!rol||!miId||lecturasDe===miId)return;const yo=lecturasDe=miId;
  try{const l=await traer('/rest/v1/lecturas?select=*&order=en.desc,id');if(yo===miId){lecturas=l;pintarListas();pintarCartelera()}}catch{if(yo===miId)lecturas=[]}
}
const leyo=(f,quien=miId)=>lecturas.find(l=>l.ficha_id===f.id&&l.persona_id===quien);
const anotarLectura=(f,d={})=>intentar(async()=>{const [n]=await api('POST','/rest/v1/lecturas',{ficha_id:f.id,...d});lecturas.unshift(n);pintar()},'Guardado.');
function verLecturas(f){
  const l=lecturas.filter(x=>x.ficha_id===f.id),faltan1=equipo.filter(e=>e.id&&e.activo&&!l.some(x=>x.persona_id===e.id));
  detalle(f.titulo,[['Lo hicieron',String(l.length)],['Falta',f.persona_id?'':faltan1.map(e=>e.nombre||e.correo).join(', ')||'Nadie']],[],el('div',{className:'lista'},...l.length?l.map(x=>fichita(nombreDe(x.persona_id)||'Usuario',x.puntos!=null?`${x.puntos} de 3`:'',[momento(x.en),x.nota])):[vacio('Todavía nadie.')]));
}
function botonesLeer(f,x){
  const y=leyo(f),mio=!f.persona_id||f.persona_id===miId,l=[];
  if(mio&&!y)l.push(boton(x.lee,()=>x.pideNota?formulario('Su respuesta',[['nota','Qué quiere responder','largo',{req:true,max:480}]],async d=>{const [n]=await api('POST','/rest/v1/lecturas',{ficha_id:f.id,nota:d.nota});lecturas.unshift(n)},{nota:'Se responde una sola vez y no se puede cambiar.'}):anotarLectura(f),'fuerte'));
  else if(mio)l.push(el('small',{textContent:`✓ ${x.lee} · ${momento(y.en)}`}));
  if(jefe())l.push(boton(`Quién respondió (${lecturas.filter(z=>z.ficha_id===f.id).length})`,()=>verLecturas(f)));
  return l;
}
function botonesCurso(f){
  const y=leyo(f),l=y?[el('small',{textContent:`✓ Lo presentó: ${y.puntos} de 3`})]:[boton('Presentar',()=>presentarCurso(f),'fuerte')];
  if(jefe())l.push(boton('Resultados',()=>verLecturas(f)));return l;
}
const revolver=l=>l.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
function presentarCurso(f){
  const d=f.datos,r=k=>String(d[k]).split(';').map(x=>x.trim()).filter(Boolean);
  formulario(f.titulo,[1,2,3].map(i=>['r'+i,d['p'+i],'lista',{de:Object.fromEntries(revolver(r('r'+i)).map(x=>[x,x])),vacio:'Escoja la respuesta',valor:''}]),async e=>{
    if([1,2,3].some(i=>!e['r'+i]))throw noVale('Responda las tres preguntas.');
    const puntos=[1,2,3].filter(i=>e['r'+i]===r('r'+i)[0]).length,[n]=await api('POST','/rest/v1/lecturas',{ficha_id:f.id,puntos});lecturas.unshift(n);tostar(`Respondió bien ${puntos} de 3.`);
  },{boton:'Terminar',nota:'Vea primero el video. Se presenta una sola vez.'});
}

// ---------- Archivos de cada renglón: fotos y PDF, privados ----------
const rutaAdjunto=(f,ext)=>`/storage/v1/object/adjuntos/${f.id}/${crypto.randomUUID()}.${ext}`;
const elegirArchivo=(acepta,listo,varios=false)=>{const i=el('input',{type:'file',accept:acepta,multiple:varios,hidden:true});i.addEventListener('change',()=>{i.remove();if(i.files.length)listo([...i.files])});document.body.append(i);i.click()};
async function subirAdjunto(f,a){
  if(a.type==='application/pdf'){if(a.size>5242880)throw noVale('El PDF pesa más de 5 MB.');await api('POST',rutaAdjunto(f,'pdf'),new Blob([a],{type:'application/pdf'}))}
  else{const b=await reducir(a).catch(()=>{throw noVale('No se pudo leer ese archivo. Use una foto o un PDF.')});await api('POST',rutaAdjunto(f,'jpg'),b)}
}
const botonesAdjunto=f=>[boton('Fotos y archivos',()=>verAdjuntos(f))];
async function verAdjuntos(f){
  const caja=el('div',{className:'ay-fotos'},el('p',{textContent:'Cargando…'})),puede=escribe(f.tipo)||f.creado_por===miId;
  detalle(f.titulo,[],puede?[boton('Agregar foto o PDF',()=>elegirArchivo('image/*,application/pdf',l=>intentar(async()=>{for(const a of l.slice(0,10))await subirAdjunto(f,a);verAdjuntos(f)},'Archivo guardado.'),true),'fuerte')]:[],caja);
  try{
    const l=await api('POST','/storage/v1/object/list/adjuntos',{prefix:f.id+'/',limit:40,sortBy:{column:'created_at',order:'asc'}});
    caja.replaceChildren(...l.length?await Promise.all(l.map(async(a,i)=>{
      const ruta=`/storage/v1/object/authenticated/adjuntos/${f.id}/${a.name}`;
      if(a.name.endsWith('.pdf'))return boton('Abrir PDF '+(i+1),()=>crearArchivo(async()=>new File([await api('GET',ruta)],`${plano(f.titulo).replace(/\W+/g,'-')}-${i+1}.pdf`,{type:'application/pdf'}),$('#fallo')));
      const c=await dibujar(await api('GET',ruta),1000),b=el('button',{type:'button',onclick:()=>b.classList.toggle('grande')},c);b.setAttribute('aria-label','Ampliar foto '+(i+1));return b;
    })):[vacio('No tiene archivos todavía.')]);
  }catch(e){caja.replaceChildren(vacio('No se pudieron cargar los archivos.'))}
}
function pedirTrazo(f,titulo,guia,quien){
  formulario(titulo,[...quien?[['recibe','Nombre de quien firma','texto',{req:true,max:120,valor:f.datos.recibe}]]:[],['trazo',guia,'firma']],d=>guardarFicha(f,{datos:{...f.datos,...quien?{recibe:d.recibe}:{},trazo:trazoCorto(d.trazo),firmado:new Date().toISOString()}}));
}
const verTrazo=f=>f.datos.trazo?[svg('svg',{class:'firma ve-firma',viewBox:'0 0 300 130',role:'img','aria-label':'Dibujo o firma'},svg('path',{d:f.datos.trazo}))]:[];
for(const t of ['fabricada','bloquehidraulico','explicacion','remision','piezascambiadas','domicilio'])FICHA[t].dibuja=verTrazo;
// La persona firma en el celular cuando recibe las piezas viejas o el domicilio
for(const t of ['piezascambiadas','domicilio']){const antes=FICHA[t].mas;FICHA[t].mas=f=>[...antes?.(f)||[],...f.estado!=='anulada'&&(escribe(t)||f.creado_por===miId)?[boton(f.datos.trazo?'Firmar de nuevo':'Firma de quien recibe',()=>pedirTrazo(f,t==='domicilio'?'Prueba de recibido':'Piezas cambiadas','Firme con el dedo',true))]:[]]}

// ---------- Tomar una foto aquí mismo ----------
async function camaraEn(titulo,{fantasma=null,boton:b1='Tomar foto',nota=''}={},tomar){
  let c;try{c=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1600}}})}catch{tostar('No hay permiso para usar la cámara.');return}
  const v=el('video',{srcObject:c,autoplay:true,muted:true,playsInline:true}),caja=el('div',{className:'ay-camara'},v,...fantasma?[fantasma]:[]),apaga=()=>c.getTracks().forEach(t=>t.stop());
  detalle(titulo,[],[boton(b1,async()=>{const k=el('canvas',{width:v.videoWidth,height:v.videoHeight});k.getContext('2d').drawImage(v,0,0);const f=await new Promise(s=>k.toBlob(s,'image/jpeg',.9));X.close();if(f)tomar(f);else tostar('No se pudo tomar la foto.')},'fuerte')],caja,...nota?[el('p',{className:'nota',textContent:nota})]:[]);
  X.addEventListener('close',apaga,{once:true});return {v,apaga};
}
async function lectorCodigos(titulo,cuerpo,alLeer){
  if(!('BarcodeDetector' in window)||!navigator.mediaDevices){tostar('Este celular no puede leer códigos aquí. Escriba el código en el buscador.');return}
  let c;try{c=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch{tostar('No hay permiso para usar la cámara.');return}
  const v=el('video',{srcObject:c,autoplay:true,muted:true,playsInline:true}),d=new BarcodeDetector();let sigue=true,antes='',cuando1=0;
  detalle(titulo,[],[],v,...cuerpo);X.addEventListener('close',()=>{sigue=false;c.getTracks().forEach(t=>t.stop())},{once:true});
  while(sigue){await new Promise(s=>setTimeout(s,250));const [h]=await d.detect(v).catch(()=>[]);if(!h||!sigue||h.rawValue===antes&&Date.now()-cuando1<2500)continue;antes=h.rawValue;cuando1=Date.now();navigator.vibrate?.(80);alLeer(h.rawValue)}
}

// ---------- La pantalla ----------
const buscaA=$('#buscarayuda');
function verAyudas1(){
  if(!rol||vista!=='ayudas')return;
  const q=plano(buscaA.value.trim()),l=AYUDAS.filter(a=>(!a[4]||a[4]())&&q.split(/\s+/).every(w=>plano(a[0]+' '+a[1]+' '+a[2]).includes(w))),areas=[...new Set(l.map(a=>a[0]))];
  $('#temasayudas').replaceChildren(...areas.length?areas.map(a=>el('details',{className:'li-tema',open:!!q||abiertas.has('ay:'+a),ontoggle:e=>{if(!buscaA.value.trim())abiertas[e.target.open?'add':'delete']('ay:'+a)}},el('summary',{textContent:`${a} (${l.filter(x=>x[0]===a).length})`}),el('div',{className:'ay-lista'},...l.filter(x=>x[0]===a).map(x=>el('button',{type:'button',onclick:x[3]},el('b',{textContent:x[1]}),el('small',{textContent:x[2]})))))):[vacio('No hay herramientas con ese nombre.')]);
}
buscaA.addEventListener('input',verAyudas1);abiertas.add('ay:Taller');
MODULOS.push([()=>{traerLecturas();verAyudas1();pintarCartelera()},[]]);
// Lo que falta por leer sale en el inicio de cada persona
function pintarCartelera(){
  const c=$('#porleer');if(!c||!rol)return;const l=lecturasDe===miId?fichas.filter(f=>['cartelera','reglamento','llamado','cursocorto'].includes(f.tipo)&&f.estado==='activa'&&(!f.persona_id||f.persona_id===miId)&&!leyo(f)).slice(0,3):[];
  c.replaceChildren(...l.map(f=>fichita(`${FICHA[f.tipo].uno}: ${f.titulo}`,'',[f.datos.texto||f.datos.detalle],boton('Abrir',()=>abrirLista(f.tipo)))));c.hidden=!l.length;
}
const deLista=(area,t,d)=>AYUDAS.push([area,FICHA[t].otros,d,()=>abrirLista(t),()=>libroPuede(t)]);
// Escoger una orden y seguir
function conOrden(titulo,hacer,cuales=o=>o.estado!=='anulado'){
  if(ordenAbierta&&T.open){hacer(orden1());return}
  const caja=el('div',{className:'lista'}),q=el('input',{type:'search',maxLength:80,autocomplete:'off'}),pinta=()=>{const t=plano(q.value.trim()),l=ordenes.filter(o=>cuales(o)&&(!t||plano([ot(o),o.nombre,o.equipo,o.marca,o.serie].join(' ')).includes(t))).slice(0,20);caja.replaceChildren(...l.length?l.map(o=>fichita(`${ot(o)} · ${o.equipo}`,TALLER[o.estado],[o.nombre],boton('Escoger',()=>{X.close();hacer(o)}))):[vacio('No hay órdenes con esos datos.')])};
  q.addEventListener('input',pinta);pinta();detalle(titulo,[],[],el('label',{},'Orden, cliente o equipo',q),caja);
}
function conProducto(titulo,hacer){
  const caja=el('div',{className:'lista'}),q=el('input',{type:'search',maxLength:80,autocomplete:'off'}),pinta=()=>{const t=plano(q.value.trim()),l=productos.filter(p=>p.activo&&(!t||plano(rotulo(p)).includes(t))).slice(0,20);caja.replaceChildren(...l.length?l.map(p=>fichita(p.nombre,cuanto(p.existencia,p),[[p.marca,p.codigo].filter(Boolean).join(' · ')],boton('Escoger',()=>{X.close();hacer(p)}))):[vacio('No hay productos con ese nombre.')])};
  q.addEventListener('input',pinta);pinta();detalle(titulo,[],[],el('label',{},'Nombre, marca o código',q),caja);
}
const tablita=(cols,filas)=>el('div',{className:'ay-tabla',tabIndex:0,role:'region','aria-label':'Tabla'},el('table',{},el('thead',{},el('tr',{},...cols.map(c=>el('th',{scope:'col',textContent:c})))),el('tbody',{},...filas.map(f=>el('tr',{},...f.map(c=>el('td',{textContent:c})))))));
const cuadro=(titulo,campos,hacer,nota='',botones=[])=>{ // Cuadro que calcula mientras se escribe
  const sale=el('div',{className:'lista'}),lee=()=>Object.fromEntries(l.map(([k,e])=>[k,e.type==='number'?+e.value||0:e.value])),l=campos.map(([k,t,x={}])=>[k,x.de?el('select',{},...Object.entries(x.de).map(([v,n])=>el('option',{value:v,textContent:n,selected:v===String(x.valor)}))):el('input',{type:x.tipo||'number',inputMode:x.tipo?undefined:'decimal',min:x.tipo?undefined:'0',step:x.tipo?undefined:'any',value:x.valor??'',autocomplete:'off'}),t]);
  for(const [k,e,t] of l){const z=campos.find(c=>c[0]===k)[2];if(z?.lista)e.setAttribute('list',z.lista)}
  const pinta=()=>{const r=hacer(lee());sale.replaceChildren(...(Array.isArray(r)?r:[r]).map(y=>Array.isArray(y)?fichita(y[0],y[1],y[2]||[]):typeof y==='string'?vacio(y):y))};
  for(const [,e] of l)e.addEventListener('input',pinta);
  detalle(titulo,[],botones.map(([t,f])=>boton(t,()=>f(lee()))),el('div',{className:'lista'},...l.map(([,e,t])=>el('label',{},t,e))),sale,...nota?[el('p',{className:'nota',textContent:nota})]:[]);pinta();
};
;
// ===== panel/oficio.js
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
const fotoOrden=(o,texto)=>elegirArchivo('image/*',async l=>{const f=await sellarFoto(l[0],texto).catch(()=>null);if(f)subirFotos(o.id,[...(faltan.get(o.id)||[]),{foto:f,lado:9}]);else tostar('No se pudo leer esa foto.')});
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
  pon('Buscar la falla paso a paso',x=>verArbol(x));pon('Reparaciones parecidas',verBiblioteca);pon('Pedir repuesto a almacén',x=>nuevaDe('pidealmacen',x));pon('Prueba de presión con tiempo',pruebaPresion);pon('Grabar el ruido',grabarSonido);pon('Foto igual a la de antes',fotoIgual);
  pon('Pedir segunda opinión',x=>nuevaDe('segundaopinion',x));pon('Dejar relevo',x=>nuevaDe('relevo',x));pon('Pieza por cambiar después',x=>pedirFicha('vidautil',null,{titulo:'',datos:{orden:x.id,cliente:x.nombre,telefono:x.telefono,maquina:[x.equipo,x.marca,x.modelo].filter(Boolean).join(' ')}}));
  pon('Sello de probado',x=>nuevaDe('probado',x));pon('Foto del empaque',x=>fotoOrden(x,'Empaque '+ot(x)));pon('Revisión antes de despachar',x=>pedirFicha('despacho',null,{titulo:x.equipo,datos:{orden:x.id}}));pon('Explicación al cliente',x=>pedirFicha('explicacion',null,{titulo:x.nombre,datos:{orden:x.id}}));
  pon('Video de la entrega',x=>grabar(a=>videoEnOrden(x.id,a)),o.estado==='entregado'||o.estado==='listo');pon('Bodegaje',verBodegaje,oficina()&&o.estado==='listo');pon('Pedir reseña en Google',pedirResena,oficina()&&o.estado==='entregado');pon('Paz y salvo',x=>crearArchivo(()=>pdfPazSalvo(x)),oficina()&&tiene('dinero')&&o.estado!=='anulado');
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
;
// ===== panel/almacen.js
// Ayudas de inventario y compras
// ---------- Mínimo por temporada, consejos, presentaciones y reemplazos ----------
let tempFichas=null,temporadas1=[];const temporadas=()=>tempFichas===fichas?temporadas1:(tempFichas=fichas,temporadas1=deTipo('temporada'));
const minimoDe=p=>{if(!temporadas().length)return p.minimo;const m=+HOY().slice(5,7),r=rotulo(p).slice(0,120);return Math.max(p.minimo,...temporadas().filter(f=>{const a=parseInt(f.datos.desde),b=parseInt(f.datos.hastames);return f.titulo===r&&(a<=b?m>=a&&m<=b:m>=a||m<=b)}).map(f=>+f.datos.minimo||0))};
const deProducto=(t,p)=>deTipo(t).filter(f=>f.titulo===rotulo(p).slice(0,120));
const quedaTambor=d=>Math.max(0,Math.round((d.capacidad-total(d.usos||[],u=>u.c))*100)/100);
const usarTambor=f=>formulario('Usar aceite de '+f.titulo,[['c','Litros','numero',{req:true,min:.01,max:99999,paso:.01}],['orden','Para qué orden','lista',{de:ordenesLibro(),vacio:'Ninguna',valor:''}]],async d=>{
  if(d.c>quedaTambor(f.datos))throw noVale(`Solo quedan ${numero(quedaTambor(f.datos))} litros.`);const v=f.datos.usos||[];if(v.length>=90)throw noVale('Ese tambor ya tiene muchos usos anotados. Ciérrelo y abra otro.');
  await guardarFicha(f,{datos:{...f.datos,usos:[...v,{c:d.c,o:d.orden||undefined,f:HOY()}]}});
});
FICHA.tamborabierto.dibuja=f=>[barraDe(quedaTambor(f.datos)/(+f.datos.capacidad||1)),...(f.datos.usos||[]).slice(-3).reverse().map(u=>el('small',{textContent:`${fechaDia(u.f)}: ${numero(u.c)} litros${u.o?' · '+(ordenes.find(o=>o.id===u.o)?ot(ordenes.find(o=>o.id===u.o)):'otra orden'):''}`}))];
// Lo que se agrega dentro de cada producto
function masDeProducto(p){
  const c=$('#ayudaproducto');c.replaceChildren();if(!p)return;const r=rotulo(p).slice(0,120),x=preciosDe(p.id);
  const maq=deTipo('compatible').filter(f=>plano(f.datos.producto)===plano(rotulo(p))),re=deProducto('descontinuado',p),pr=deProducto('presentacion',p),lug=cambios.filter(k=>k.tabla==='productos'&&k.despues&&'ubicacion' in k.despues&&k.cual?.includes(p.nombre)).slice(0,6);
  c.replaceChildren(...re.map(f=>{const n=elegido(f.datos.nuevo);return fichita('Descontinuado','',['Lo reemplaza: '+f.datos.nuevo,n&&'Hay '+cuanto(n.existencia,n),f.datos.nota],...n?[boton('Abrir el reemplazo',()=>fichaProducto(n.id))]:[])}),
    ...deProducto('notaproducto',p).map(f=>fichita('Consejo de instalación','',[f.datos.texto])),
    ...maq.length?[fichita('Le sirve a','',[maq.map(f=>f.titulo).join(', ')])]:[],...pr.map(f=>fichita(f.datos.nombre,f.datos.precio?pesos(f.datos.precio):'',[`Trae ${cuanto(+f.datos.trae,p)}`])),
    ...lug.length?[fichita('Dónde ha estado','',lug.map(k=>`${momento(k.en)}: de «${k.antes?.ubicacion||'sin lugar'}» a «${k.despues.ubicacion||'sin lugar'}»`))]:[],
    el('div',{className:'par ajusta'},boton('Kárdex PDF',()=>pedirKardex(p)),...oficina()?[boton('Crear uno parecido',()=>duplicar(p)),boton('Etiqueta de estante',()=>crearArchivo(()=>pdfEstante([p]),avisoG)),boton('Dice a qué máquina le sirve',()=>pedirFicha('compatible',null,{titulo:'',datos:{producto:rotulo(p)}})),
      ...['notaproducto','presentacion','descontinuado','temporada'].map(t=>boton(FICHA[t].uno,()=>pedirFicha(t,null,{titulo:r,datos:{}}))),...x.precio?[boton('Precio en dólares',()=>verDolar(p))]:[]]:[]));
}
function duplicar(p){const x=preciosDe(p.id);fichaProducto();for(const k of ['tipo','marca','ubicacion','unidad','minimo'])FG[k].value=p[k]??'';FG.nombre.value=p.nombre+' (copia)';FG.codigo.value='';FG.costo.value=x.costo??'';FG.precio.value=x.precio??'';FG.nombre.focus();FG.nombre.select();avisoG.textContent='Cambie el nombre y lo que sea distinto. Todavía no se ha guardado.'}
const PREFIJO={repuesto:'REP',aceite:'ACE',filtro:'FIL',otro:'OTR'};
function codigoNuevo(tipo,usados1=[]){const k=PREFIJO[tipo]||'OTR',n=Math.max(0,...[...productos.map(p=>p.codigo),...usados1].map(c=>+(String(c||'').match(new RegExp(`^${k}-(\\d+)$`))||[])[1]||0));return `${k}-${String(n+1).padStart(4,'0')}`}
$('#ponercodigo').addEventListener('click',()=>{if(FG.codigo.value.trim()&&!confirm('Ya tiene un código. ¿Cambiarlo?'))return;FG.codigo.value=codigoNuevo(FG.tipo.value)});
function codigosFaltantes(){
  const l=productos.filter(p=>p.activo&&!p.codigo);if(!l.length){tostar('Todos los productos tienen código.');return}
  detalle('Poner código a los que no tienen',[['Productos sin código',String(l.length)]],[boton(`Poner ${Math.min(l.length,100)} códigos`,async e=>{const b=e.currentTarget;b.disabled=true;const hechos=[];await intentar(async()=>{try{for(const p of l.slice(0,100)){const c=codigoNuevo(p.tipo,hechos);await api('POST','/rest/v1/rpc/guardar_producto',{p:{...p,codigo:c,costo:preciosDe(p.id).costo??null,precio:preciosDe(p.id).precio??null}});hechos.push(c);b.textContent=`${hechos.length} de ${Math.min(l.length,100)}…`}}finally{await traerInventario()}},'Códigos guardados.');X.close()},'fuerte')],el('p',{className:'nota',textContent:'Quedan como REP-0001, ACE-0001 y FIL-0001. No cambia los que ya tienen código.'}));
}
// ---------- Kárdex: entradas, salidas y saldo ----------
const pedirKardex=p=>formulario('Kárdex de '+p.nombre,[['desde','Desde','fecha',{req:true,valor:suma(HOY(),-90)}],['hastaf','Hasta','fecha',{req:true,valor:HOY()}]],async d=>{if(d.hastaf<d.desde)throw noVale('Revise las fechas.');setTimeout(()=>crearArchivo(()=>pdfKardex(p,d.desde,d.hastaf),avisoG),0)},{boton:'Crear PDF'});
async function pdfKardex(p,i,z){
  const l=movimientos.filter(m=>m.producto_id===p.id&&enBogota(m.creado_en)>=i&&enBogota(m.creado_en)<=z).reverse(),{H,fin}=await documento('Kárdex',p.codigo||p.nombre.slice(0,30),[['Producto',rotulo(p)],['Periodo',`${fechaDia(i)} al ${fechaDia(z)}`],['Existencia hoy',cuanto(p.existencia,p)]]);
  const entra=m=>['entrada','devolucion','retorno'].includes(m.tipo);H.titulo('Movimientos');
  if(!l.length)H.parrafo('No hubo movimientos en ese periodo.');else H.tabla([{t:'Fecha',w:95},{t:'Movimiento',w:195},{t:'Entra',w:70,a:'d'},{t:'Sale',w:70,a:'d'},{t:'Saldo',w:85,a:'d',n:true}],l.map(m=>{const o=ordenes.find(x=>x.id===m.orden_id);return [momento(m.creado_en),[MUEVE[m.tipo]+(m.anulado_en?' (anulada)':''),o&&ot(o),m.cliente,m.nota].filter(Boolean).join(' · ').slice(0,90),entra(m)?numero(m.cantidad):'',['salida','venta'].includes(m.tipo)?numero(m.cantidad):'',m.queda!=null?numero(m.queda):'']}));
  H.parrafo('«Conteo» deja el saldo en la cantidad que se contó. Una venta anulada devuelve la cantidad al inventario el día en que se anula.',{t:8.5,c:GRIS});return fin(`Kardex-${plano(p.codigo||p.nombre).replace(/\W+/g,'-')}-${HOY()}`);
}
async function pdfEstante(l){
  const P=lapiz();l.forEach((p,n)=>{const k=n%4;if(!k)P.nueva();const y=30+k*198;P.caja(30,y,535,182,'#11151b');P.caja(34,y+4,527,174,'#ffffff');P.caja(34,y+4,14,174,'#ffc400');P.texto(p.nombre,60,y+50,{t:26,n:true,max:480});P.texto([p.marca,CLASES[p.tipo]].filter(Boolean).join(' · '),60,y+75,{t:13,max:480});P.texto(p.ubicacion||'',60,y+150,{t:44,n:true,max:300});
    if(p.codigo){const q=codigoQR(p.codigo),t=88/q.length;q.forEach((f,i)=>f.forEach((v,j)=>v&&P.caja(455+j*t,y+72+i*t,t+.05,t+.05,'#000000')));P.texto(p.codigo,499,y+173,{t:10,a:'c',max:110})}});
  return archivoPdf(P,'Etiquetas de estante TODOHIDRAULICOS',`Etiquetas-estante-${HOY()}`);
}
const elegirVarios=(titulo,l,texto,hacer,bot)=>{const c=el('div',{className:'lista elegibles'},...l.slice(0,300).map(p=>el('label',{className:'permiso'},el('input',{type:'checkbox',value:p.id}),el('span',{textContent:texto(p)}))));detalle(titulo,[],[boton('Marcar todos',()=>c.querySelectorAll('input').forEach(x=>{x.checked=true})),boton(bot,()=>{const e=[...c.querySelectorAll(':checked')].map(x=>l.find(p=>p.id===x.value));if(!e.length){tostar('Marque al menos uno.');return}hacer(e)},'fuerte')],c)};
// ---------- Sacar varios con el lector ----------
function lectorVarios(o){
  const l=[],caja=el('div',{className:'lista'}),aviso=el('p',{className:'nota'});aviso.setAttribute('role','status');
  const pinta=()=>caja.replaceChildren(...l.map(x=>fichita(x.p.nombre,cuanto(x.c,x.p),['Hay '+cuanto(x.p.existencia,x.p)],boton('+1',()=>{x.c++;pinta()}),boton('−1',()=>{if(--x.c<=0)l.splice(l.indexOf(x),1);pinta()}))));
  const pone=c=>{const p=productos.find(y=>y.activo&&plano(y.codigo)===plano(c));if(!p){aviso.textContent=`Código ${c}: no hay un producto con ese código.`;return}const x=l.find(y=>y.p.id===p.id);if(x)x.c++;else l.push({p,c:1});aviso.textContent=p.nombre+' agregado.';pinta()};
  lectorCodigos(o?'Sacar para '+ot(o):'Pasar a la venta',[aviso,caja,el('div',{className:'par'},boton(o?'Sacar todo para la orden':'Pasar a la venta',async()=>{
    if(!l.length){aviso.textContent='Lea al menos un producto.';return}
    if(!o){X.close();ver('venta');cargarVenta(l.map(x=>({p:x.p.id,c:x.c})));return}
    const mal=l.find(x=>x.c>x.p.existencia);if(mal){aviso.textContent=`De ${mal.p.nombre} solo hay ${cuanto(mal.p.existencia,mal.p)}.`;return}
    const n=l.length;if(await intentar(async()=>{while(l.length){await mover({producto_id:l[0].p.id,orden_id:o.id,tipo:'salida',cantidad:l[0].c});l.shift();pinta()}},`${n} ${n===1?'producto descontado':'productos descontados'} del inventario.`)){pintar();X.close();if(ordenAbierta===o.id)pintarUsados(o)}
  },'fuerte'))],pone);
}
// ---------- Pedir precio a varios proveedores ----------
function preciosAVarios(){
  const l=pedido(),pr=deTipo('proveedor').filter(f=>f.datos.telefono);if(!pr.length){tostar('Primero anote proveedores con su teléfono.');return}
  const t=el('textarea',{rows:8,maxLength:3000,value:'Hola. Le escribimos de TODOHIDRAULICOS. ¿Nos cotiza estos productos, con precio y entrega?\n'+l.slice(0,40).map(p=>`• ${rotulo(p)}: ${cuanto(Math.max(1,Math.ceil(minimoDe(p)*2-p.existencia)),p)}`).join('\n')}),c=el('div',{className:'lista'}),pinta=()=>c.replaceChildren(...pr.map(f=>fichita(f.titulo,'',[f.datos.telefono],wa(f.datos.telefono,t.value))));
  t.addEventListener('input',pinta);pinta();detalle('Pedir precio a varios proveedores',[],[],el('label',{},'Mensaje para todos (lo puede cambiar)',t),c,el('p',{className:'nota',textContent:'Toque cada proveedor: se abre WhatsApp con el mismo mensaje.'}));
}
// ---------- Recibir una compra por partes, con diferencias ----------
function recibirPartes(f){
  const filas=f.datos.items.map(i=>({i,p:producto(i.p),c:el('input',{type:'number',min:'0',max:'99999',step:'0.01',value:i.c,inputMode:'decimal'}),v:el('input',{type:'number',min:'0',max:'999999999',step:'1',value:i.v,inputMode:'numeric'})})),falta=el('select',{},el('option',{value:'espera',textContent:'Lo que falta llega después'}),el('option',{value:'no',textContent:'Lo que falta ya no llega'})),aviso=el('p',{className:'error'});aviso.setAttribute('role','status');
  const b=boton('Recibir esto',async()=>{
    const l=filas.map(x=>({...x.i,c:+x.c.value,v:Math.round(+x.v.value)})),llego=l.filter(x=>x.c>0),resto=filas.map(x=>({...x.i,c:Math.round((x.i.c-x.c.value)*100)/100})).filter(x=>x.c>0);
    if(!llego.length){aviso.textContent='Escriba cuánto llegó.';return}if(l.some(x=>!(x.c>=0)||!(x.v>=0))){aviso.textContent='Revise las cantidades.';return}
    const dif=filas.filter(x=>+x.c.value!==x.i.c||+x.v.value!==x.i.v).map(x=>({p:x.i.p,pedida:x.i.c,llego:+x.c.value,antes:x.i.v,cobro:Math.round(+x.v.value)}));b.disabled=true;
    const ok=await intentar(async()=>{const nueva={tipo:'compra',titulo:f.titulo,fecha:f.fecha,datos:{...f.datos,aprobada:undefined,items:resto,nota:('Falta de la compra del '+fechaDia(enBogota(f.creado_en))+'. '+(f.datos.nota||'')).slice(0,300)}};await guardarFicha(f,{estado:'cerrada',datos:{...f.datos,items:llego,...dif.length?{diferencias:dif}:{}}});if(resto.length&&falta.value==='espera')await guardarFicha(null,nueva).catch(()=>{throw noVale('Se recibió, pero no se pudo anotar lo que falta. Haga otra compra con lo pendiente.')});await traerInventario()},resto.length?(falta.value==='espera'?'Recibido. Lo que falta quedó en otra compra.':'Recibido. Las diferencias quedaron anotadas.'):'Compra recibida.');
    b.disabled=false;if(ok)X.close();
  },'fuerte');
  detalle('¿Qué llegó? · '+f.titulo,[],[b],el('div',{className:'lista'},...filas.map(x=>el('div',{className:'fichita'},el('b',{textContent:rotulo(x.p||{nombre:'Producto'})}),el('small',{textContent:`Se pidieron ${numero(x.i.c)} a ${pesos(x.i.v)}`}),el('div',{className:'fila'},el('label',{},'Llegaron',x.c),el('label',{},'Costo de cada uno',x.v))))),el('label',{},'Si falta algo',falta),aviso);
}
const limiteCompra=()=>Math.min(Infinity,...deTipo('limitecompra').map(f=>+f.datos.valor||Infinity)),valorCompra=f=>total(f.datos.items||[],i=>i.c*i.v),porAprobar=f=>f.tipo==='compra'&&f.estado==='activa'&&!f.datos.aprobada&&valorCompra(f)>limiteCompra();
{const antes=FICHA.compra.mas;FICHA.compra.mas=f=>[...porAprobar(f)?jefe()?[boton('Aprobar la compra',()=>confirm(`¿Aprobar la compra a ${f.titulo} por ${pesos(valorCompra(f))}?`)&&intentar(()=>guardarFicha(f,{datos:{...f.datos,aprobada:true}}),'Compra aprobada. Ya se puede recibir.'),'fuerte')]:[el('small',{textContent:'Es una compra grande: falta que la administración la apruebe.'})]:[],...antes(f).filter(b=>!porAprobar(f)||jefe()||b.textContent!=='Ya llegó'),...!porAprobar(f)||jefe()?[boton('Llegó una parte',()=>recibirPartes(f))]:[],...botonesAdjunto(f)]}
function verDiferencias(){
  const l=fichas.filter(f=>f.tipo==='compra'&&f.datos.diferencias?.length&&f.estado!=='anulada').slice(0,60),t=x=>x.llego*(x.cobro-x.antes);
  detalle('Diferencias al recibir',[['Compras con diferencias',String(l.length)],['Se pagó de más',pesos(Math.max(0,Math.round(total(l.flatMap(f=>f.datos.diferencias),t))))]],[],el('div',{className:'lista'},...l.length?l.map(f=>fichita(f.titulo,fechaDia(enBogota(f.creado_en)),f.datos.diferencias.map(d=>{const p=producto(d.p);return [p?rotulo(p):'Producto',d.llego!==d.pedida&&`pedidas ${numero(d.pedida)}, llegaron ${numero(d.llego)}`,d.cobro!==d.antes&&`costo de ${pesos(d.antes)} a ${pesos(d.cobro)}`].filter(Boolean).join(': ')}))):[vacio('No hay diferencias anotadas.')]));
}
// ---------- Plano de estantes ----------
function verEstantes(){
  const caja=el('div',{className:'lista'}),q=el('input',{type:'search',maxLength:60,autocomplete:'off'}),pinta=()=>{
    const t=plano(q.value.trim()),m=new Map();for(const p of productos)if(p.activo&&(!t||plano(rotulo(p)+' '+(p.ubicacion||'')).includes(t))){const k=(p.ubicacion||'Sin lugar').trim();m.set(k,[...m.get(k)||[],p])}
    const l=[...m].sort((a,b)=>a[0]==='Sin lugar'?1:b[0]==='Sin lugar'?-1:a[0].localeCompare(b[0],'es',{numeric:true}));
    caja.replaceChildren(...l.length?l.slice(0,120).map(([k,x])=>{const d=el('details',{className:'li-tema',open:!!t},el('summary',{textContent:`${k} (${x.length})`}),...x.slice(0,60).map(p=>oficina()?boton(`${p.nombre} · ${cuanto(p.existencia,p)}`,()=>{X.close();fichaProducto(p.id)}):el('small',{textContent:`${p.nombre} · ${cuanto(p.existencia,p)}`})));return d}):[vacio('No se encontró.')])};
  q.addEventListener('input',pinta);pinta();detalle('Dónde está cada cosa',[],[boton('Etiquetas de estante',()=>elegirVarios('Etiquetas de estante',productos.filter(p=>p.activo),p=>rotulo(p),e=>crearArchivo(()=>pdfEstante(e),$('#fallo')),'Crear PDF'))],el('label',{},'Producto o estante',q),caja);
}
// ---------- Cambiar precios en grupo ----------
const cambiarPrecios=()=>{const marcas=[...new Set(productos.filter(p=>p.activo&&p.marca).map(p=>p.marca))].sort();formulario('Cambiar precios en grupo',[['clase','Clase','lista',{de:{'':'Todas',...CLASES},valor:''}],['marca','Marca','lista',{de:Object.fromEntries(marcas.map(m=>[m,m])),vacio:'Todas',valor:''}],['porcentaje','Porcentaje (use menos para bajar)','numero',{req:true,min:-90,max:300,paso:.1}],['redondeo','Redondear a','lista',{de:{1:'Sin redondear',100:'$ 100',500:'$ 500',1000:'$ 1.000'},valor:'100'}]],async d=>{
  if(!d.porcentaje)throw noVale('Escriba el porcentaje.');const r=+d.redondeo,l=productos.filter(p=>p.activo&&preciosDe(p.id).precio>0&&(!d.clase||p.tipo===d.clase)&&(!d.marca||p.marca===d.marca)).map(p=>({id:p.id,p,a:preciosDe(p.id).precio})).map(x=>({...x,n:Math.max(1,Math.round(x.a*(1+d.porcentaje/100)/r)*r)})).filter(x=>x.n!==x.a);
  if(!l.length)throw noVale('Ningún producto cambia con esos datos.');
  setTimeout(()=>elegirVarios(`Así quedan ${l.length} ${l.length===1?'precio':'precios'}`,l,x=>`${rotulo(x.p)}: de ${pesos(x.a)} a ${pesos(x.n)}${preciosDe(x.p.id).costo>=x.n?' · ¡queda por debajo del costo!':''}`,async e=>{if(!confirm(`¿Cambiar el precio de ${e.length} ${e.length===1?'producto':'productos'}? Los precios anteriores quedan en el historial de cambios.`))return;let k=0;await intentar(async()=>{try{for(const x of e){await api('POST','/rest/v1/rpc/guardar_producto',{p:{...x.p,costo:preciosDe(x.p.id).costo??null,precio:x.n}});k++}}catch(q){throw noVale(`Se cambiaron ${k} de ${e.length}. ${mensaje(q)}`)}finally{await traerInventario()}},'Precios cambiados.');X.close()},'Cambiar los marcados'),0);
},{boton:'Ver cómo quedan',nota:'Primero se muestra cómo quedan. No cambia nada hasta que usted confirme.'})};
// ---------- Lista de precios por marca ----------
const listaPrecios=()=>{const marcas=[...new Set(productos.filter(p=>p.activo&&p.marca).map(p=>p.marca))].sort();formulario('Lista de precios',[['marca','Marca','lista',{de:Object.fromEntries(marcas.map(m=>[m,m])),vacio:'Todas',valor:''}],['hay','Solo lo que hay','si',{}]],async d=>{const l=productos.filter(p=>p.activo&&preciosDe(p.id).precio>0&&(!d.marca||p.marca===d.marca)&&(!d.hay||p.existencia>0));if(!l.length)throw noVale('No hay productos con precio.');setTimeout(()=>crearArchivo(async()=>{const {H,fin}=await documento('Lista de precios',d.marca||'Todas las marcas',[['Fecha',fechaDia(HOY())],['Productos',String(l.length)]]);H.titulo(d.marca||'Productos');H.tabla([{t:'Producto',w:245},{t:'Marca',w:85},{t:'Código',w:90},{t:'Precio',w:95,a:'d',n:true}],l.map(p=>[p.nombre,p.marca||'',p.codigo||'',pesos(precioHoy(p))]));H.parrafo('Precios sujetos a cambio sin aviso y a la existencia del producto.',{t:8.5,c:GRIS});return fin(`Precios-${plano(d.marca||'todas').replace(/\W+/g,'-')}-${HOY()}`)},$('#fallo')),0)},{boton:'Crear PDF'})};
// ---------- Lista de compra del día ----------
function compraDelDia(){
  const a=deTipo('pidealmacen').map(f=>[`${f.titulo} (${numero(+f.datos.cantidad||1)})`,'Lo pide el taller'+(f.datos.orden&&ordenes.find(o=>o.id===f.datos.orden)?' para '+ot(ordenes.find(o=>o.id===f.datos.orden)):'')]),s=fichas.filter(f=>f.tipo==='pidecompra'&&f.estado==='activa').map(f=>[f.titulo,'Solicitud de compra']),b=pedido().map(p=>[`${rotulo(p)} (${cuanto(Math.max(1,Math.ceil(minimoDe(p)*2-p.existencia)),p)})`,p.existencia?'Queda poco':'Agotado']),v=new Set(),l=[...a,...s,...b].filter(x=>!v.has(plano(x[0]))&&v.add(plano(x[0]))),t='Lista de compra '+fechaDia(HOY())+':\n'+l.map(x=>'☐ '+x[0]).join('\n');
  detalle('Lista de compra del día',[['Cosas por traer',String(l.length)]],l.length?[ir('Enviar por WhatsApp','https://wa.me/?text='+encodeURIComponent(t)),boton('PDF',()=>crearArchivo(()=>sacarPdf({titulo:'Lista de compra del día',cols:[['Qué traer',340],['Por qué',175]],filas:l}),$('#fallo')))]:[],el('div',{className:'lista elegibles'},...l.length?l.map(x=>el('label',{className:'permiso'},el('input',{type:'checkbox'}),el('span',{textContent:x.join(' · ')}))):[vacio('No hay nada por comprar hoy.')]));
}
// ---------- Vender por caja o galón ----------
function venderPresentacion(){
  const l=deTipo('presentacion').map(f=>[f,elegido(f.titulo)]).filter(x=>x[1]);if(!l.length){tostar('Primero cree una en «Cajas, galones y otras unidades».');return}
  formulario('Vender por caja o galón',[['cual','Presentación','lista',{de:Object.fromEntries(l.map(([f,p])=>[f.id,`${f.datos.nombre} de ${p.nombre} (${numero(+f.datos.trae)})`]))}],['n','Cuántas','numero',{req:true,min:1,max:999,valor:1}]],d=>{const [f,p]=l.find(x=>x[0].id===d.cual),c=Math.round(d.n*f.datos.trae*100)/100;if(c>p.existencia)throw noVale(`Solo hay ${cuanto(p.existencia,p)}.`);cargarVenta([...itemsV().filter(i=>i.p).map(i=>({...i})),{p:p.id,c,...f.datos.precio?{v:Math.round(f.datos.precio/f.datos.trae)}:{}}],FVR.cliente.value);ver('venta')},{boton:'Agregar a la venta'});
}
$('#ventacaja').addEventListener('click',venderPresentacion);$('#ventalector').addEventListener('click',()=>lectorVarios());
// Cuando el inventario dice que no hay, se cuenta y se corrige ahí mismo
function ofrecerConteo(l){
  const f=l.map(i=>[producto(i.p),total(l.filter(x=>x.p===i.p),x=>x.c)]).filter(([p,c])=>p&&c>p.existencia).filter((x,i,a)=>a.findIndex(y=>y[0].id===x[0].id)===i);if(!f.length)return;
  detalle('El inventario no alcanza',[],[],el('p',{textContent:'Según el panel no hay suficiente. Si usted sí lo tiene en la mano, cuente lo que hay y corrija.'}),el('div',{className:'lista'},...f.map(([p,c])=>fichita(p.nombre,'Hay '+cuanto(p.existencia,p),['Se necesitan '+cuanto(c,p)],boton('Contar y corregir',()=>formulario('Conteo de '+p.nombre,[['cantidad','Cuánto hay de verdad','numero',{req:true,min:0,max:99999,paso:.01}]],async d=>{await mover({producto_id:p.id,tipo:'conteo',cantidad:d.cantidad,nota:'Corrección al vender'});X.close()}))))));
}
// ---------- Fotos rápidas desde el estante ----------
function fotosEstante(){
  const l=productos.filter(p=>p.activo&&!p.foto);if(!l.length){tostar('Todos los productos tienen foto.');return}let i=0;
  const sigue=()=>{const p=l[i];if(!p){X.close();tostar('Listo. No quedan más por tomar.');return}detalle(`Foto ${i+1} de ${l.length}`,[['Producto',rotulo(p)],['Está en',p.ubicacion]],[boton('Tomar foto',()=>{const e=el('input',{type:'file',accept:'image/*',hidden:true});e.setAttribute('capture','environment');e.addEventListener('change',async()=>{e.remove();const a=e.files[0];if(a&&await intentar(async()=>{const j=await fotoChica(a),n=crypto.randomUUID()+'.jpg';await api('POST','/storage/v1/object/productos/'+n,j);await cambiarFoto(p,n)},'Foto guardada.')){i++;sigue()}});document.body.append(e);e.click()},'fuerte'),boton('Saltar',()=>{i++;sigue()}),boton('Terminar',()=>X.close())])};sigue();
}
// ---------- Precio en dólares, con la tasa oficial del día ----------
let dolar=null;
async function tasaDolar(){
  if(dolar?.dia===HOY())return dolar;
  const r=await fetch('https://www.datos.gov.co/resource/32sa-8pi3.json?$order=vigenciahasta%20DESC&$limit=1',{signal:AbortSignal.timeout(8000)}),[x]=await r.json(),v=+x?.valor;if(!(v>500&&v<20000))throw new Error('tasa');return dolar={dia:HOY(),v,hasta:x.vigenciahasta.slice(0,10)};
}
async function verDolar(p){
  let t=null;try{t=await tasaDolar()}catch{/* se escribe a mano */}
  const v=p&&precioHoy(p);cuadro(p?'Precio en dólares: '+p.nombre:'Precio en dólares',[['v','Valor en pesos',{valor:v||''}],['u','Valor en dólares, si va al revés'],['t','Tasa del día (pesos por dólar)',{valor:t?t.v:''}]],x=>x.t?[...x.v?[[`US$ ${(x.v/x.t).toLocaleString('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2})}`,'',[pesos(x.v)]]]:[],...x.u?[[pesos(Math.round(x.u*x.t)),'',[`US$ ${numero(x.u)}`]]]:[],...!x.v&&!x.u?['Escriba un valor.']:[]]:'Escriba la tasa del día.',t?`TRM oficial, vigente hasta el ${fechaDia(t.hasta)}. Fuente: datos.gov.co. La puede cambiar.`:'No se pudo consultar la tasa. Escríbala a mano.');
}
// ---------- Valor del inventario, mes a mes ----------
ANALISIS.valormes=['Valor del inventario por mes','Cuánto valía a costo al final de cada mes. Usa el costo de hoy de cada producto.',()=>{
  const m0=HOY().slice(0,8)+'01',meses=[5,4,3,2,1,0].map(n=>n?suma(masMeses(m0,1-n),-1):HOY()),hist=new Map();for(const m of movimientos)if(m.queda!=null)hist.set(m.producto_id,[...hist.get(m.producto_id)||[],m]);
  // Sin el movimiento de anular guardado, el saldo de ese día se calcula desde el siguiente movimiento
  const v=meses.map(d=>total(productos,p=>{const c=preciosDe(p.id).costo||0;if(!c||enBogota(p.creado_en)>d)return 0;if(d===HOY())return p.existencia*c;const u=(hist.get(p.id)||[]).find(m=>enBogota(m.creado_en)<=d);return (u?u.queda:0)*c})),max=Math.max(1,...v),n=d=>mayus(fecha(new Date(d),{month:'long',year:'numeric'}));
  return {cifras:[[corto(v[5]),'Vale hoy'],[v[4]?Math.round((v[5]/v[4]-1)*100)+' %':'—','Contra el mes pasado']],lista:meses.map((d,i)=>{const f=fichita(n(d),pesos(Math.round(v[i])),[]);f.append(barraDe(v[i]/max));return f}).reverse(),tabla:[['Mes','Valor a costo'],meses.map((d,i)=>[n(d),pesos(Math.round(v[i]))])],nada:'Todavía no hay productos con costo.',fijo:true};
}];
(TEMAS_ANALISIS['Inventario']??=[]).push('valormes');temasAnalisis();
// ---------- Nada sale sin orden ----------
const soloConOrden=()=>deTipo('ajuste').find(x=>x.titulo==='soloconorden');
$('#soloconorden').addEventListener('change',async e=>{const c=e.target,f=soloConOrden();if(!await intentar(()=>guardarFicha(f||null,{...!f&&{tipo:'ajuste',titulo:'soloconorden'},datos:{activa:c.checked}}),c.checked?'Encendido. Los empleados solo pueden sacar productos para una orden.':'Apagado.'))c.checked=!c.checked});
MODULOS.push([()=>{const c=$('#soloconorden');c.checked=!!soloConOrden()?.datos.activa;c.closest('label').hidden=!jefe()},[]]);
AYUDAS.push(
  ['Inventario','Sacar varios con el lector','Lea un código tras otro y descuéntelos juntos.',()=>conOrden('¿Para cuál orden?',lectorVarios,enTaller),()=>tiene('inventario')&&tiene('equipos')],
  ['Inventario','Dónde está cada cosa','Los estantes, con búsqueda.',verEstantes,()=>tiene('inventario')],
  ['Inventario','Fotos rápidas del estante','Tome la foto de los productos que no tienen, uno tras otro.',fotosEstante,conInv],
  ['Inventario','Poner código a los que no tienen','REP-0001, ACE-0001 y así.',codigosFaltantes,conInv],
  ['Inventario','Cambiar precios en grupo','Suba o baje un porcentaje a una marca o clase.',cambiarPrecios,()=>jefe()&&tiene('inventario')],
  ['Inventario','Lista de precios en PDF','Por marca, para enviarla al cliente.',listaPrecios,conInv],
  ['Inventario','Kárdex de un producto','Entradas, salidas y saldo.',()=>conProducto('¿De cuál producto?',pedirKardex),()=>tiene('inventario')],
  ['Inventario','Precio en dólares','Con la tasa oficial del día.',()=>verDolar(),oficina],
  ['Compras','Lista de compra del día','Todo lo que hay que traer en un viaje.',compraDelDia,()=>tiene('inventario')],
  ['Compras','Pedir precio a varios proveedores','El mismo mensaje para todos.',preciosAVarios,conInv],
  ['Compras','Diferencias al recibir','Faltantes y precios distintos.',verDiferencias,conInv]);
for(const [a,t,d] of [['Inventario','medidasello','Medidas para encontrar un sello.'],['Inventario','tamborabierto','Descuenta los litros que se usan.'],['Inventario','presentacion','Vender por caja, galón o unidad.'],['Inventario','recuperado','Separados de los nuevos.'],['Inventario','temporada','Más repuestos en los meses fuertes.'],['Inventario','descontinuado','Y con cuál se reemplazan.'],['Inventario','notaproducto','Consejos de instalación.'],['Compras','facturaprov','Con la foto o el PDF.'],['Compras','compraurgente','Cuánto costaron de más.'],['Compras','compraobra','Lo que se compró para cada obra.'],['Compras','limitecompra','Las compras grandes pasan primero por usted.']])deLista(a,t,d);
;
// ===== panel/gente.js
// Ayudas de empleados: calendario, hoja de vida, certificados, encuestas y acceso por horas
const netoDe=d=>['sueldo','extras','transporte','otros'].reduce((a,k)=>a+(+d[k]||0),0)-['salud','pension','anticipo'].reduce((a,k)=>a+(+d[k]||0),0);
async function pdfDesprendible(f){
  const d=f.datos,g=gente(),{P,H,fin}=await documento('Desprendible de pago',f.titulo.slice(0,40),[['Empleado',nombreDe(f.persona_id)||miNombre||g[f.persona_id]],['Periodo',f.titulo]]),filas=l=>l.filter(([k])=>+d[k]).map(([k,t])=>[t,pesos(+d[k])]),a=filas([['sueldo','Sueldo del periodo'],['extras','Horas extra y recargos'],['transporte','Auxilio de transporte'],['otros','Otros pagos']]),b=filas([['salud','Salud'],['pension','Pensión'],['anticipo','Anticipos y otros descuentos']]),c=[{t:'Concepto',w:360},{t:'Valor',w:155,a:'d',n:true}];
  H.titulo('Pagos');H.tabla(c,a);if(b.length){H.titulo('Descuentos');H.tabla(c,b)}H.titulo('Neto a pagar: '+pesos(netoDe(d)));firmas(P,H,['Por TODOHIDRAULICOS','Recibí']);return fin(`Desprendible-${plano(f.titulo).replace(/\W+/g,'-')}`);
}
// ---------- Quién trabaja, descansa o está de viaje ----------
const estadoDia=(id,d)=>{const t=deTipo('turno').find(f=>f.persona_id===id&&f.fecha<=d&&(f.hasta||f.fecha)>=d&&f.datos.clase!=='turno'),s=fichas.find(f=>f.tipo==='solicitud'&&f.persona_id===id&&f.estado==='cerrada'&&f.datos.como==='Aprobado'&&f.fecha<=d&&f.hasta>=d),v=visitas.filter(x=>x.responsable_id===id&&x.fecha===d&&viva(x)).length,w=deTipo('turno').find(f=>f.persona_id===id&&f.fecha<=d&&(f.hasta||f.fecha)>=d&&f.datos.clase==='turno');
  return t?TURNO[t.datos.clase]:s?s.titulo:v?`${v} ${v===1?'visita':'visitas'}`:w?[w.datos.entra,w.datos.sale].filter(Boolean).join('-')||'Turno':new Date(d).getUTCDay()?'Trabaja':'Descansa'};
function verCalendario(desde=lunesDe(HOY())){
  const dias=[0,1,2,3,4,5,6].map(i=>suma(desde,i)),l=equipo.filter(e=>e.id&&e.activo);
  detalle('Calendario del personal',[['Semana',`${fechaDia(dias[0])} al ${fechaDia(dias[6])}`]],[boton('← Semana anterior',()=>verCalendario(suma(desde,-7))),boton('Semana siguiente →',()=>verCalendario(suma(desde,7)))],tablita(['Persona',...dias.map(d=>fecha(new Date(d),{weekday:'short',day:'numeric'}))],l.map(e=>[(e.nombre||e.correo).split('@')[0],...dias.map(d=>estadoDia(e.id,d))])),el('p',{className:'nota',textContent:'Sale de los turnos, los permisos aprobados y las visitas asignadas.'}));
}
function miSemana(){
  const l=[...visitas.filter(v=>v.responsable_id===miId&&viva(v)&&v.fecha>=HOY()&&v.fecha<=suma(HOY(),7)).map(v=>[v.fecha,`${HORAS[v.hora]} · Visita a ${v.nombre}`,v.equipo]),...deTipo('tarea').filter(f=>f.persona_id===miId&&f.hasta<=suma(HOY(),7)).map(f=>[f.hasta,'Tarea: '+f.titulo,f.datos.nota]),...ordenes.filter(o=>enTaller(o)&&o.tecnico_id===miId&&o.estado!=='listo').map(o=>[o.prometida||'9',`${ot(o)} · ${o.equipo}`,TALLER[o.estado]]),...deTipo('turno').filter(f=>f.persona_id===miId&&(f.hasta||f.fecha)>=HOY()&&f.fecha<=suma(HOY(),7)).map(f=>[f.fecha<HOY()?HOY():f.fecha,TURNO[f.datos.clase],[f.datos.entra,f.datos.sale].filter(Boolean).join(' a ')]),...deTipo('recordatorio').filter(f=>f.persona_id===miId&&f.hasta<=suma(HOY(),7)).map(f=>[f.hasta,'Recordatorio: '+f.titulo,f.datos.entra])].sort((a,b)=>a[0]<b[0]?-1:1);
  detalle('Mi semana',[['Cosas por hacer',String(l.length)]],[],el('div',{className:'lista'},...l.length?l.map(([f,t,d])=>fichita(t,f==='9'?'Sin fecha':f<HOY()?'Atrasado · '+fechaDia(f):largo(f),[d])):[vacio('No tiene nada anotado para esta semana.')]));
}
// ---------- Hoja de vida ----------
const escogerPersona=(titulo,hacer)=>{const g=gente();if(!Object.keys(g).length){tostar('Primero cree los perfiles en Equipo.');return}detalle(titulo,[],[],el('div',{className:'lista'},...Object.entries(g).map(([id,n])=>boton(n,()=>hacer(id)))))};
function verHoja(id){
  const e=equipo.find(x=>x.id===id),t=['papelempleado','evaluacion','llamado','desprendible','dotacion','turno','primerdia','retiro'],l=fichas.filter(f=>f.persona_id===id&&t.includes(f.tipo)&&f.estado!=='anulada'),h=deTipo('herramienta').filter(f=>plano(f.datos.tiene||'')===plano(e.nombre||'')&&e.nombre);
  detalle(e.nombre||e.correo,[['Cargo',CARGOS[e.rol]],['Correo',e.correo],['Sede',SEDE[enSede(e)]],['Tiene de herramienta',h.map(f=>f.titulo).join(', ')]],[boton('Agregar documento',()=>pedirFicha('papelempleado',null,{titulo:'',persona_id:id,datos:{}}),'fuerte'),boton('Certificado laboral',()=>pedirCertificado(id)),boton('Desprendible de pago',()=>pedirFicha('desprendible',null,{titulo:'',persona_id:id,datos:{}}))],...t.map(k=>[k,l.filter(f=>f.tipo===k)]).filter(x=>x[1].length).flatMap(([k,x])=>[el('h3',{textContent:FICHA[k].otros}),el('div',{className:'lista'},...x.slice(0,20).map(filaFicha))]),...l.length?[]:[vacio('Todavía no tiene documentos.')]);
}
const pedirCertificado=id=>{const e=equipo.find(x=>x.id===id);formulario('Certificado laboral',[['nombre','Nombre completo','texto',{req:true,max:120,valor:e.nombre}],['cedula','Cédula','texto',{req:true,max:20}],['cargo1','Cargo','texto',{req:true,max:80,valor:CARGOS[e.rol]}],['desde','Trabaja desde','fecha',{req:true}],['hasta','Trabajó hasta (vacío si sigue)','fecha',{}],['contrato','Tipo de contrato','texto',{req:true,max:80,guia:'A término indefinido'}],['sueldo','Sueldo mensual (vacío si no quiere que salga)','numero',{}],['para','Dirigido a','texto',{max:120,valor:'A quien interese'}]],d=>{setTimeout(()=>crearArchivo(async()=>{
  const {P,H,fin}=await documento('Certificado laboral',fechaDia(HOY()),[]);H.y+=20;H.titulo(d.para||'A quien interese');
  H.parrafo(`TODOHIDRAULICOS certifica que ${d.nombre}, con cédula ${d.cedula}, ${d.hasta?'trabajó':'trabaja'} en la empresa como ${d.cargo1}, desde el ${largo(d.desde).toLowerCase()} de ${d.desde.slice(0,4)}${d.hasta?` hasta el ${largo(d.hasta).toLowerCase()} de ${d.hasta.slice(0,4)}`:''}, con contrato ${d.contrato.toLowerCase()}${d.sueldo?`, y un sueldo mensual de ${pesos(d.sueldo)}`:''}.`,{t:11.5});H.parrafo(`Se firma en Neiva el ${largo(HOY()).toLowerCase()} de ${HOY().slice(0,4)}.`,{t:11.5});H.y+=20;firmas(P,H,['Por TODOHIDRAULICOS'],[miFirma()]);
  return fin(`Certificado-laboral-${plano(d.nombre).replace(/\W+/g,'-')}`)},$('#fallo')),0)},{boton:'Crear PDF',nota:'La cédula y el sueldo no se guardan en el panel: solo salen en el documento.'})};
// ---------- Análisis del equipo ----------
ANALISIS.mejor=['Empleado del mes','Puntos por entregas a tiempo, calificaciones de clientes y trabajos sin repetir. Es una ayuda: usted decide.',([i,z])=>{
  const m=new Map(),de=id=>{if(!m.has(id))m.set(id,{n:0,ok:0,con:0,e:[],rep:0});return m.get(id)};
  for(const o of ordenes)if(o.estado==='entregado'&&o.tecnico_id&&o.entregada_en&&enBogota(o.entregada_en)>=i&&enBogota(o.entregada_en)<=z){const x=de(o.tecnico_id);x.n++;if(o.prometida){x.con++;if(enBogota(o.entregada_en)<=o.prometida)x.ok++}const c=calificaciones.find(y=>y.orden_id===o.id);if(c)x.e.push(c.estrellas);const s=plano(o.serie);if(s&&ordenes.some(y=>y.id!==o.id&&plano(y.serie)===s&&y.creada_en>o.entregada_en&&diasEntre(enBogota(o.entregada_en),enBogota(y.creada_en))<=60))x.rep++}
  const l=[...m].map(([k,x])=>({k,x,p:Math.round(x.n*5+(x.con?x.ok/x.con*40:20)+(x.e.length?total(x.e,v=>v)/x.e.length*8:20)-x.rep*15)})).sort((a,b)=>b.p-a.p),max=Math.max(1,l[0]?.p||1);
  return {cifras:[[l[0]?nombreDe(l[0].k)||'Usuario':'Sin datos','Va de primero']],lista:l.map(({k,x,p},n)=>{const f=fichita(`${n+1}. ${nombreDe(k)||'Usuario'}`,p+' puntos',[`${x.n} ${x.n===1?'equipo entregado':'equipos entregados'}`,x.con&&`${x.ok} de ${x.con} a tiempo`,x.e.length&&`Clientes: ${dec(total(x.e,v=>v)/x.e.length,1)} de 5`,x.rep&&`${x.rep} ${x.rep===1?'volvió':'volvieron'} antes de 60 días`]);f.append(barraDe(p/max));return f}),tabla:[['Persona','Entregados','Puntos'],l.map(({k,x,p})=>[nombreDe(k)||'Usuario',String(x.n),String(p)])],nada:'No hay equipos entregados con técnico en este periodo.'};
}];
ANALISIS.tardes=['Llegadas tarde','Compara la entrada marcada con el turno de cada persona. Sin turno se usa las 8:00 a. m.',([i,z])=>{
  const m=new Map();for(const f of jornadas())if(f.fecha>=i&&f.fecha<=z&&f.datos.entra){const t=deTipo('turno').find(x=>x.persona_id===f.persona_id&&x.datos.clase==='turno'&&x.fecha<=f.fecha&&(x.hasta||x.fecha)>=f.fecha)?.datos.entra||'08:00',h=new Date(f.datos.entra).toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour12:false,hour:'2-digit',minute:'2-digit'}),min=x=>{const [a,b]=x.split(':').map(Number);return a%24*60+b},d=min(h)-min(t);if(d>5&&d<300){const x=m.get(f.persona_id)||[];x.push([f.fecha,d]);m.set(f.persona_id,x)}}
  const l=[...m].sort((a,b)=>b[1].length-a[1].length);return {cifras:[[total(l,x=>x[1].length),'Llegadas tarde'],[l.length,'Personas']],lista:l.map(([k,x])=>fichita(nombreDe(k)||'Usuario',`${x.length} ${x.length===1?'vez':'veces'}`,[`${total(x,y=>y[1])} minutos en total`,x.slice(0,6).map(([f,d])=>`${fechaDia(f)}: ${d} min`).join(' · ')])),tabla:[['Persona','Veces','Minutos'],l.map(([k,x])=>[nombreDe(k)||'Usuario',String(x.length),String(total(x,y=>y[1]))])],nada:'Nadie llegó tarde en este periodo.'};
}];
ANALISIS.animos=['Ambiente de trabajo','Promedio de la encuesta mensual. Con menos de 3 respuestas no se muestra, para cuidar que sea sin nombres.',()=>{
  const m=new Map();for(const f of deTipo('animo')){const k=(f.fecha||enBogota(f.creado_en)).slice(0,7);m.set(k,[...m.get(k)||[],f])}const l=[...m].sort((a,b)=>a[0]<b[0]?1:-1).slice(0,12);
  return {cifras:[[l[0]?.[1].length>=3?dec(total(l[0][1],f=>+f.datos.nota5)/l[0][1].length,1)+' de 5':'—','Último mes']],lista:l.map(([k,x])=>{if(x.length<3)return fichita(k.split('-').reverse().join('/'),`${x.length} ${x.length===1?'respuesta':'respuestas'}`,['Faltan respuestas para mostrar el promedio.']);const p=total(x,f=>+f.datos.nota5)/x.length,f=fichita(k.split('-').reverse().join('/'),dec(p,1)+' de 5',[`${x.length} respuestas`,...x.map(y=>y.datos.detalle&&'«'+y.datos.detalle+'»')]);f.append(barraDe(p/5));return f}),tabla:[['Mes','Respuestas','Promedio'],l.filter(x=>x[1].length>2).map(([k,x])=>[k,String(x.length),dec(total(x,f=>+f.datos.nota5)/x.length,1)])],nada:'Todavía nadie ha respondido.',fijo:true};
}];
TEMAS_ANALISIS.Equipo=['mejor','tardes','animos'];temasAnalisis();
FICHA.animo.ver=f=>['',['Las respuestas se leen en Análisis, «Ambiente de trabajo», cuando hay al menos 3.']];
function sinAccidentes(){
  const l=deTipo('accidente').filter(f=>f.datos.clase!=='riesgo').map(f=>f.fecha||enBogota(f.creado_en)).sort(),u=l.at(-1),d=u?diasEntre(u,HOY()):null;
  detalle('Días sin accidentes',[['Último accidente anotado',u?fechaDia(u):'Ninguno']],[jefe()?boton('Ver reportes',()=>{X.close();ver('personal')}):boton('Reportar uno',()=>{X.close();pedirFicha('accidente')})],el('p',{className:'ay-reloj',textContent:d==null?'Sin accidentes anotados':`${d} ${d===1?'día':'días'}`}));
}
// ---------- Sin nombre ----------
const avisarRiesgo=()=>formulario('Avisar un riesgo sin nombre',[['titulo','Qué pasa','texto',{req:true,max:120,guia:'Hay un cable pelado'}],['donde','Dónde','texto',{max:120}],['detalle','Detalle','largo',{max:600}]],async d=>{await api('POST','/rest/v1/rpc/decir_sin_nombre',{p_clase:'riesgoavisa',p_titulo:d.titulo,p_datos:{donde:d.donde||undefined,detalle:d.detalle||undefined}});tostar('Gracias. Le llegó a la administración sin su nombre.')},{boton:'Enviar sin nombre',nota:'No se guarda quién lo escribió ni la hora. Si hay peligro ahora mismo, avise en persona o llame al 123. Para mandar foto use «Reportar un accidente o riesgo», que sí lleva su nombre.'});
const encuestaAnimo=()=>formulario('Cómo se siente en el trabajo',[['nota5','De 1 (mal) a 5 (muy bien)','lista',{de:{5:'5 · Muy bien',4:'4 · Bien',3:'3 · Regular',2:'2 · Mal',1:'1 · Muy mal'},vacio:'Escoja',valor:''}],['detalle','Qué mejoraría','largo',{max:500}]],async d=>{if(!d.nota5)throw noVale('Escoja un número.');await api('POST','/rest/v1/rpc/decir_sin_nombre',{p_clase:'animo',p_titulo:'Ambiente de trabajo',p_datos:{nota5:+d.nota5,detalle:d.detalle||undefined}});tostar('Gracias por responder.')},{boton:'Enviar sin nombre',nota:'Se responde una vez al mes. No se guarda cuál respuesta es la suya. No escriba datos que lo identifiquen.'});
// ---------- Acceso por horas y permisos que se vencen ----------
const DIA_CORTO=['','lun','mar','mié','jue','vie','sáb','dom'];
const textoHorario=h=>h.vence&&new Date(h.vence)<=new Date()?`Su permiso de entrada venció el ${momento(h.vence)}. Pídale a la administración que lo renueve.`:h.dias?`Puede entrar ${h.dias.map(n=>DIA_CORTO[n]).join(', ')}, de ${h.desde.slice(0,5)} a ${h.hasta.slice(0,5)}.`:'Ahora no tiene permiso para entrar.';
async function verAccesos1(){
  let l;try{l=await api('POST','/rest/v1/rpc/ver_accesos',{})}catch(e){tostar(mensaje(e));return}
  const p=equipo.filter(e=>e.rol!=='administrador');detalle('Horario y permisos por horas',[],[],el('div',{className:'lista'},...p.length?p.map(e=>{const a=l.find(x=>x.correo===e.correo),q=(d,t)=>intentar(async()=>{await api('POST','/rest/v1/rpc/poner_acceso',{p_correo:e.correo,p_vence:null,p_dias:null,p_desde:null,p_hasta:null,...d});verAccesos1()},t);
    return fichita(e.nombre||e.correo,!a||!a.vence&&!a.dias?'Entra a cualquier hora':a.vence&&new Date(a.vence)<=new Date()?'Permiso vencido':'Con límite',[a?.dias&&`${a.dias.map(n=>DIA_CORTO[n]).join(', ')} de ${a.desde.slice(0,5)} a ${a.hasta.slice(0,5)}`,a?.vence&&'Se vence: '+momento(a.vence)],
      boton('Poner horario',()=>formulario('Horario de '+(e.nombre||e.correo),[['desde','Puede entrar desde','hora',{req:true,valor:a?.desde?.slice(0,5)||'07:00'}],['hastah','Hasta','hora',{req:true,valor:a?.hasta?.slice(0,5)||'19:00'}],...[1,2,3,4,5,6,7].map(n=>['d'+n,mayus(['','lunes','martes','miércoles','jueves','viernes','sábado','domingo'][n]),'si',{valor:a?.dias?a.dias.includes(n):n<7}])],async d=>{if(d.hastah<=d.desde)throw noVale('La hora final debe ser después de la inicial.');const dias=[1,2,3,4,5,6,7].filter(n=>d['d'+n]);if(!dias.length)throw noVale('Marque al menos un día.');await api('POST','/rest/v1/rpc/poner_acceso',{p_correo:e.correo,p_vence:a?.vence||null,p_dias:dias,p_desde:d.desde,p_hasta:d.hastah});setTimeout(verAccesos1,0)})),
      boton('Permiso por horas',()=>formulario('Acceso que se vence solo',[['horas','Cuántas horas puede entrar','numero',{req:true,min:1,max:720,valor:8}]],async d=>{await api('POST','/rest/v1/rpc/poner_acceso',{p_correo:e.correo,p_vence:new Date(Date.now()+d.horas*36e5).toISOString(),p_dias:a?.dias||null,p_desde:a?.desde||null,p_hasta:a?.hasta||null});setTimeout(verAccesos1,0)},{nota:'Al cumplirse, deja de ver los datos aunque tenga el panel abierto.'})),
      ...a&&(a.vence||a.dias)?[boton('Quitar límites',()=>q({},'Listo. Puede entrar a cualquier hora.'))]:[])}):[vacio('Todavía no hay más empleados.')]),el('p',{className:'nota',textContent:'Lo controla la base de datos, no el celular. El perfil de administrador nunca se bloquea.'}));
}
// ---------- Recordatorios con hora: avisa mientras el panel está abierto ----------
setInterval(()=>{
  if(!rol||viendoComo||practica)return;const h=new Date().toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour12:false,hour:'2-digit',minute:'2-digit'});
  const ya=JSON.parse(sessionStorage.getItem('th-recordados')||'[]');for(const f of deTipo('recordatorio'))if(f.persona_id===miId&&f.hasta===HOY()&&f.datos.entra&&f.datos.entra<=h&&!ya.includes(f.id)){sessionStorage.setItem('th-recordados',JSON.stringify([...ya,f.id]));navigator.vibrate?.([200,100,200]);leerVoz('Recordatorio. '+f.titulo);if(!$('dialog[open]'))detalle('Recordatorio de las '+f.datos.entra,[['Qué',f.titulo],['Nota',f.datos.nota]],[boton('Ya lo hice',()=>intentar(()=>guardarFicha(f,{estado:'cerrada',datos:{...f.datos,como:'Ya lo hice',cuando:HOY()}}),'Listo.').then(()=>X.close()),'fuerte'),boton('Más tarde',()=>X.close())]);else tostar('Recordatorio: '+f.titulo);break}
},20000);
AYUDAS.push(
  ['Empleados','Mi semana','Sus visitas, tareas, turnos y recordatorios.',miSemana],
  ['Empleados','Avisar un riesgo sin nombre','Le llega a la administración sin decir quién fue.',avisarRiesgo],
  ['Empleados','Cómo se siente en el trabajo','Encuesta de un minuto, sin nombres.',encuestaAnimo],
  ['Empleados','Días sin accidentes','El contador del taller.',sinAccidentes],
  ['Empleados','Calendario del personal','Quién trabaja, descansa o está de viaje.',()=>verCalendario(),oficina],
  ['Empleados','Hoja de vida del empleado','Contrato, documentos, evaluaciones y herramienta.',()=>escogerPersona('Hoja de vida',verHoja),jefe],
  ['Empleados','Certificado laboral','En PDF, con su firma.',()=>escogerPersona('Certificado laboral',pedirCertificado),jefe],
  ['Empleados','Horario y permisos por horas','A qué horas puede entrar cada empleado.',verAccesos1,()=>cargo==='administrador'&&!viendoComo]);
for(const [t,d] of [['cartelera','Noticias, con confirmación de lectura.'],['cursocorto','Un video y tres preguntas.'],['reglamento','Leído y aceptado por cada uno.'],['directorio','Teléfono y cargo de cada persona.'],['llamado','Privados, con respuesta del empleado.'],['desprendible','Cada empleado ve solo los suyos.'],['papelempleado','Contratos y certificados.'],['primerdia','Lo que se le entrega y se le enseña.'],['retiro','Lo que debe devolver.'],['riesgoavisa','Los que llegaron sin nombre.'],['evacuacion','Por dónde salir y dónde encontrarse.']])deLista('Empleados',t,d);
;
// ===== panel/negocio2.js
// Ayudas de dinero, clientes, viajes y control
// ---------- Presupuesto y metas ----------
const gastoMes=(c,f=HOY())=>total(gastosDe(tramo('mes',f)).filter(g=>g.categoria===c));
function avancePresupuesto(d){if(!tiene('gastos'))return '';const g=gastoMes(d.categoria),p=Math.round(g/(+d.valor||1)*100);return `Este mes van ${pesos(g)} (${p} %)${p>100?'. ¡Se pasó!':p>=80?'. Cerca del límite':''}`}
FICHA.presupuesto.dibuja=f=>[barraDe(Math.min(1,gastoMes(f.datos.categoria)/(+f.datos.valor||1)))];
function avanceVendedor(d,f){const t=tramo('mes',f.fecha||HOY()),v=total(vendidas().filter(m=>m.creado_por===f.persona_id&&enTramo(diaDe(m),t))),n=visitas.filter(x=>x.responsable_id===f.persona_id&&x.estado==='terminada'&&x.fecha>=t[0]&&x.fecha<=t[1]).length;return [d.ventas&&`Vendió ${pesos(v)} (${Math.round(v/d.ventas*100)} %)`,d.visitas&&`Hizo ${n} de ${numero(d.visitas)} visitas`].filter(Boolean).join(' · ')}
// Lo que se avisa en «Pendientes»
function masPorVencer(pon,h){
  if(jefe()&&tiene('gastos'))for(const f of deTipo('presupuesto')){const g=gastoMes(f.datos.categoria);if(g>=f.datos.valor*.8)pon(h,`${g>f.datos.valor?'Se pasó el presupuesto':'Cerca del límite'}: ${f.titulo}`,avancePresupuesto(f.datos),boton('Ver gastos',()=>ver('gastos')))}
  if(jefe())for(const f of deTipo('compra').filter(porAprobar))pon(h,`Compra por aprobar: ${f.titulo}`,pesos(valorCompra(f)),...FICHA.compra.mas(f).slice(0,1));
  for(const q of pqr.filter(x=>x.clase==='avisame'&&x.estado!=='cerrada')){const p=productos.find(y=>y.activo&&y.existencia>0&&(plano(q.datos?.producto||q.mensaje).includes(plano(y.nombre))||y.codigo&&plano(q.datos?.producto||'').includes(plano(y.codigo))));if(p)pon(h,`Ya llegó lo que esperaba ${q.nombre}`,rotulo(p),wa(q.telefono,`Hola, ${q.nombre}. Le escribimos de TODOHIDRAULICOS. Ya nos llegó ${rotulo(p)}. ¿Se lo separamos?`),boton('Ya le avisé',()=>intentar(()=>cambiarPqr(q,{estado:'cerrada',respuesta:'Ya llegó el producto. Le escribimos por WhatsApp.'}),'Anotado.')))}
  for(const q of pqr.filter(x=>x.clase==='llegada'&&x.estado!=='cerrada'&&enBogota(x.creada_en)>=suma(h,-1)))pon(h,`Viene en camino: ${q.nombre}`,[q.datos?.hora&&'Llega a las '+q.datos.hora,q.datos?.sede,q.mensaje,q.datos?.ayuda==='Sí'&&'Necesita grúa o montacargas'].filter(Boolean).join(' · ').slice(0,220),wa(q.telefono,`Hola, ${q.nombre}. Lo esperamos en TODOHIDRAULICOS.`),boton('Ya llegó',()=>intentar(()=>cambiarPqr(q,{estado:'cerrada',respuesta:'El equipo llegó al taller.'}),'Anotado.')));
  if(jefe()&&copiaVieja())pon(h,'Guarde la copia del mes en Google Drive','Es la copia que queda en sus manos.',boton('Guardar copia',copiaDrive,'fuerte'));
}
// ---------- Copia mensual: usted la guarda en su Drive ----------
const copiaVieja=()=>cargo==='administrador'&&!permisos&&(localStorage.getItem('th-copia-drive')||'').slice(0,7)!==HOY().slice(0,7);
function copiaDrive(){detalle('Copia mensual en Google Drive',[],[boton('Preparar la copia',()=>crearArchivo(async()=>{const l=await api('POST','/rest/v1/rpc/respaldos',{});if(!l.length)throw noVale('Todavía no hay copias automáticas.');const r=l[0],f=new File([JSON.stringify({empresa:'TODOHIDRAULICOS',fecha:r.en,datos:await api('POST','/rest/v1/rpc/respaldo',{p_id:r.id})})],`TODOHIDRAULICOS-copia-${enBogota(r.en)}.json`,{type:'application/json'});localStorage.setItem('th-copia-drive',HOY());return f},$('#fallo')),'fuerte')],el('ol',{},...['Toque «Preparar la copia».','Toque «Compartir» y escoja Google Drive. En el computador, descárguela y súbala a Drive.','Guárdela en una carpeta privada: tiene datos de clientes.'].map(t=>el('li',{textContent:t}))),el('p',{className:'nota',textContent:'El panel le recuerda una vez al mes. No se conecta a su Drive: así nadie más puede entrar a él desde aquí.'}))}
// ---------- Paquete para el contador ----------
const paqueteContador=()=>formulario('Paquete para el contador',[['mesd','Cualquier día del mes','fecha',{req:true,valor:masMeses(HOY().slice(0,8)+'01',-1)}]],d=>{setTimeout(()=>crearArchivo(async()=>{
  const t=tramo('mes',d.mesd),k=d.mesd.slice(0,7),$n=x=>x||'',hoja=(titulo,cols,filas)=>sacarExcel({titulo,cols,filas}),en=x=>x>=t[0]&&x<=t[1];
  const l=[['1-ingresos.xlsx',hoja('Ingresos',[['Fecha',70],['Concepto',220],['Cliente',150],['Medio',90],['Comprobante',90],['Valor',90,'$']],ingresosDe(t).map(p=>{const o=ordenes.find(x=>x.id===p.orden_id);return [fechaDia(diaDe(p)),o?`${ot(o)} ${o.equipo}`:$n(p.nota),$n(o?.nombre||p.cliente),MEDIOS[p.medio]||$n(p.medio),$n(p.referencia),p.valor]}))],['2-gastos.xlsx',hoja('Gastos',[['Fecha',70],['Categoría',120],['Nota',220],['Medio',90],['Comprobante',90],['Valor',90,'$']],gastosDe(t).map(g=>[fechaDia(g.fecha),nombreGasto(g),$n(g.nota),MEDIOS[g.medio]||'',$n(g.referencia),g.valor]))],
    ['3-facturas-de-proveedores.xlsx',hoja('Facturas de proveedores',[['Fecha',70],['Proveedor',200],['Número',100],['Valor',90,'$']],deTipo('facturaprov').filter(f=>en(f.fecha)).map(f=>[fechaDia(f.fecha),f.titulo,$n(f.datos.numero),+f.datos.valor]))],['4-facturas-de-venta.xlsx',hoja('Facturas de venta',[['Factura',100],['Orden',70],['Cliente',200],['Entregado',80],['Valor',90,'$']],ordenes.filter(o=>o.factura&&en(enBogota(o.entregada_en||o.creada_en))).map(o=>[o.factura,ot(o),o.nombre,o.entregada_en?fechaDia(enBogota(o.entregada_en)):'',o.valor||0]))],
    ['5-cartera.xlsx',hoja('Cartera de hoy',[['Cliente',200],['Teléfono',100],['Orden',70],['Vence',80],['Debe',90,'$']],deudas().map(x=>[x.o.nombre,x.o.telefono,ot(x.o),fechaDia(x.vence),x.saldo]))],['6-inventario.xlsx',hoja('Inventario de hoy',[['Producto',230],['Código',90],['Hay',60,'n'],['Costo',90,'$'],['Total',100,'$']],productos.filter(p=>p.activo).map(p=>{const c=preciosDe(p.id).costo||0;return [rotulo(p),$n(p.codigo),p.existencia,c,Math.round(c*p.existencia)]}))]];
  return new File(comprimir(await Promise.all(l.map(async([n,f])=>[n,new Uint8Array(await(await f).arrayBuffer())]))),`TODOHIDRAULICOS-contador-${k}.zip`,{type:'application/zip'})},$('#fallo')),0)},{boton:'Crear el paquete',nota:'Un solo archivo con ingresos, gastos, facturas, cartera e inventario en Excel.'});
// ---------- Leer el valor y la fecha de una factura con la cámara ----------
const leerFactura=()=>elegirArchivo('image/*',async([a])=>{
  tostar('Leyendo la factura… puede tardar un poco.');let t='';try{const {crudo}=await leerPlaca(a);t=crudo}catch{tostar('No se pudo leer. Escriba los datos a mano.')}
  const n=[...t.matchAll(/\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d{4,9}/g)].map(m=>+m[0].replace(/[.,]\d{2}$/,'').replace(/\D/g,'')).filter(v=>v>=500&&v<1e9),tt=t.toUpperCase().split('\n').filter(r=>/TOTAL/.test(r)&&!/SUB/.test(r)).flatMap(r=>(r.match(/\d[\d.,]{3,}/g)||[]).map(x=>+x.replace(/[.,]\d{2}$/,'').replace(/\D/g,''))).filter(v=>v>=500&&v<1e9),m=t.match(/\b(\d{2})[/.-](\d{2})[/.-](20\d{2})\b/)||[],f=m[1]&&+m[2]<=12&&+m[1]<=31?`${m[3]}-${m[2]}-${m[1]}`:'';
  formulario('Gasto de la factura',[['valor','Valor','numero',{req:true,min:1,valor:tt.length?Math.max(...tt):n.length?Math.max(...n.filter(v=>v<5e7)):''}],['fecha','Fecha','fecha',{req:true,valor:f&&f<=HOY()?f:HOY()}],['categoria','Categoría','lista',{de:GASTO,valor:'repuestos'}],['medio','Cómo se pagó','lista',{de:MEDIOS,valor:'efectivo'}],['nota','Nota','texto',{max:200}]],async d=>{const [g]=await api('POST','/rest/v1/gastos',{...d,nota:d.nota||null});gastos.unshift(g);if(oficina()&&tiene('inventario')){try{const x=await guardarFicha(null,{tipo:'facturaprov',titulo:(d.nota||'Factura del '+fechaDia(d.fecha)).slice(0,120).padEnd(2,'.'),fecha:d.fecha,datos:{numero:'Foto',valor:d.valor}});await subirAdjunto(x,a)}catch{tostar('El gasto quedó guardado, pero la foto no se pudo subir.')}}},{nota:'Compare los datos con la factura antes de guardar: el lector se puede equivocar.'});
});
// ---------- Meta en grande y presentación ----------
let girando=0;
const enGrande=(titulo,nodos,cada=9)=>{const p=$('#grande');let i=0;const pinta=()=>{$('#grcuerpo').replaceChildren(el('h2',{textContent:nodos[i]().t}),...nodos[i]().n);i=(i+1)%nodos.length};$('#grtitulo').textContent=titulo;p.showModal();p.requestFullscreen?.().catch(()=>{});pinta();clearInterval(girando);girando=setInterval(pinta,cada*1000)};
$('#grande').addEventListener('close',()=>{clearInterval(girando);if(document.fullscreenElement)document.exitFullscreen()});
const barraGrande=k=>{const s=svg('svg',{class:'ay-barra',viewBox:'0 0 100 6',preserveAspectRatio:'none',role:'img','aria-label':Math.round(k*100)+' por ciento'},svg('rect',{class:'fondo',width:100,height:6}),svg('rect',{width:Math.max(.5,Math.min(1,k)*100),height:6}));return s};
function metaGrande(){
  const t=()=>tramo('mes',HOY()),e=()=>total(ingresosDe(t())),m=deTipo('meta').filter(f=>(f.fecha||HOY()).slice(0,7)===HOY().slice(0,7)).map(f=>+f.datos.valor||0),meta=Math.max(0,...m);
  enGrande('Meta del mes',[()=>({t:mayus(fecha(new Date(HOY()),{month:'long',year:'numeric'})),n:[el('b',{className:'ay-enorme',textContent:pesos(e())}),...meta?[barraGrande(e()/meta),el('p',{textContent:`${Math.round(e()/meta*100)} % de ${pesos(meta)}. ${e()>=meta?'¡Meta cumplida!':'Faltan '+pesos(meta-e())}`})]:[el('p',{textContent:'Ponga una meta en «Metas» para ver el avance.'})]]})],30);
}
function presentacion(){
  const t=tramo('mes',HOY()),l=['ganancia','porcliente','etapas','portecnico','maquinas','abc','nuevos'].filter(k=>ANALISIS[k]).map(k=>()=>{let r;try{r=ANALISIS[k][2](t,HOY())}catch{r={cifras:[],lista:[],nada:'Sin datos'}}return {t:ANALISIS[k][0],n:[el('div',{className:'cifras cuatro'},...r.cifras.slice(0,4).map(([n,d])=>el('div',{},el('b',{textContent:n}),d))),el('div',{className:'lista'},...r.lista.length?r.lista.slice(0,5).map(x=>{x.querySelectorAll('button,a').forEach(b=>b.remove());return x}):[vacio(r.nada||'Sin datos')])]}});
  enGrande('Resumen para la reunión',[()=>({t:'Dinero del mes',n:[el('b',{className:'ay-enorme',textContent:pesos(total(ingresosDe(t)))}),el('p',{textContent:`Gastos: ${pesos(total(gastosDe(t)))}`})]}),...l],12);
}
// ---------- Simulador de precios y costo de la hora ----------
const simulador=()=>cuadro('Simulador de precios',[['s','Cambio en el precio (%)',{tipo:'number',valor:5}],['c','Clientes que podría perder (%)',{valor:0}]],v=>{
  const M=mesesAntes(3),n=Math.max(1,M.filter(m=>ingresosDe(m).length).length),e=total(M.flatMap(ingresosDe))/n,g=total(M.flatMap(gastosDe))/n,va=total(M.flatMap(m=>gastosDe(m).filter(x=>!gastoFijo(x))))/n+total(M.map(m=>costoVendido(ingresosDe(m).filter(x=>x.producto_id))),x=>x)/n,fi=total(M.flatMap(m=>gastosDe(m).filter(gastoFijo)))/n,q=1-v.c/100,ne=e*(1+v.s/100)*q,a=e-fi-va,b=ne-fi-va*q;
  return [['Hoy entra al mes, en promedio',pesos(Math.round(e))],['Entraría',pesos(Math.round(ne)),[conSigno(Math.round(ne-e))]],['Hoy queda',conSigno(Math.round(a))],['Quedaría',conSigno(Math.round(b)),[b>=a?`Gana ${pesos(Math.round(b-a))} más al mes`:`Gana ${pesos(Math.round(a-b))} menos al mes`]]];
},'Usa el promedio de los últimos 3 meses. Es una cuenta aproximada para decidir mejor.');
const costoHora=()=>{const M=mesesAntes(3).filter(m=>gastosDe(m).length),fijo=M.length?Math.round(total(M.flatMap(m=>gastosDe(m).filter(gastoFijo)))/M.length):0,tec=equipo.filter(e=>e.activo&&repara(e)).length||1;cuadro('Costo de la hora del taller',[['f','Sueldos, arriendo, luz y agua al mes',{valor:fijo||''}],['t','Técnicos que trabajan',{valor:tec}],['h','Horas al mes de cada uno',{valor:182}],['r','Qué parte del tiempo se puede cobrar (%)',{valor:65}],['g','Ganancia que quiere (%)',{valor:30}]],v=>{const h=v.t*v.h*v.r/100,c=h?v.f/h:0;return c?[['Le cuesta cada hora',pesos(Math.round(c))],['Debería cobrar por hora',pesos(Math.round(c*(1+v.g/100)/100)*100)]]:'Complete los datos.'},'El primer dato sale de los gastos anotados en los últimos 3 meses. Si faltan sueldos o arriendo, escríbalo a mano.')};
// ---------- Paz y salvo ----------
async function pdfPazSalvo(o){
  const c=deudas().filter(x=>quien(x.o)===quien(o)),s=total(c,x=>x.saldo),pend=ordenes.filter(x=>quien(x)===quien(o)&&x.estado!=='anulado'&&x.estado!=='entregado'&&(x.valor||0)>abonado(x.id));if(s>0)throw noVale(`${o.nombre} todavía debe ${pesos(s)}. No se puede dar paz y salvo.`);
  const {P,H,fin}=await documento('Paz y salvo',fechaDia(HOY()),[['Cliente',o.nombre],['Teléfono',o.telefono]]);H.y+=12;H.titulo('Paz y salvo');H.parrafo(`TODOHIDRAULICOS certifica que, a la fecha, ${o.nombre} está al día y no tiene saldos vencidos ni pendientes por los equipos que ya se le entregaron.`,{t:11.5});if(pend.length)H.parrafo(`No incluye trabajos que siguen en el taller: ${pend.map(ot).join(', ')}.`);H.parrafo(`Se firma en Neiva el ${largo(HOY()).toLowerCase()} de ${HOY().slice(0,4)}.`,{t:11.5});H.y+=16;firmas(P,H,['Por TODOHIDRAULICOS'],[miFirma()]);return fin(`Paz-y-salvo-${plano(o.nombre).replace(/\W+/g,'-')}`);
}
// ---------- Comparar dos fechas, notas de las gráficas y filtros ----------
const compararFechas=()=>cuadro('Comparar dos fechas',[['a1','Primer periodo, desde',{tipo:'date',valor:tramo('mes',masMeses(HOY().slice(0,8)+'01',-1))[0]}],['a2','Hasta',{tipo:'date',valor:tramo('mes',masMeses(HOY().slice(0,8)+'01',-1))[1]}],['b1','Segundo periodo, desde',{tipo:'date',valor:HOY().slice(0,8)+'01'}],['b2','Hasta',{tipo:'date',valor:HOY()}]],v=>{
  if(!v.a1||!v.a2||!v.b1||!v.b2||v.a2<v.a1||v.b2<v.b1)return 'Revise las fechas.';const A=[v.a1,v.a2],B=[v.b1,v.b2],n=(l,t,f)=>l.filter(x=>{const d=f(x);return d&&d>=t[0]&&d<=t[1]}).length,F=[['Dinero recibido',t=>total(ingresosDe(t)),1],['Gastos',t=>total(gastosDe(t)),1],['Queda',t=>total(ingresosDe(t))-total(gastosDe(t)),1],['Equipos recibidos',t=>n(ordenes.filter(o=>o.estado!=='anulado'),t,o=>enBogota(o.creada_en))],['Equipos entregados',t=>n(ordenes,t,o=>o.entregada_en&&enBogota(o.entregada_en))],['Visitas',t=>n(visitas.filter(x=>x.estado!=='cancelada'),t,x=>x.fecha)]];
  return tablita(['Dato','Primero','Segundo','Cambio'],F.map(([t,f,p])=>{const a=f(A),b=f(B);return [t,p?conSigno(a):String(a),p?conSigno(b):String(b),a>0?`${b>=a?'+':'−'}${Math.abs(Math.round((b/a-1)*100))} %`:'—']}));
},'');
function pintarNotasGrafica(){const c=$('#notasgrafica');if(!c||vista!=='tablero')return;const p=tab.mes<0?String(tab.anio):`${tab.anio}-${String(+tab.mes+1).padStart(2,'0')}`,l=deTipo('notagrafica').filter(f=>f.fecha?.startsWith(p)).sort((a,b)=>a.fecha<b.fecha?-1:1);c.replaceChildren(...l.map(f=>el('p',{className:'nota',textContent:`📌 ${fechaDia(f.fecha)}: ${f.titulo}`})),...libroCrea('notagrafica')?[boton('Agregar una nota a las gráficas',()=>pedirFicha('notagrafica'))]:[])}
const FILTROS={taller:['#buscarorden','#estadoorden','#sedetaller'],inventario:['#buscarinv','#claseinv','#estadoinv'],listas:['#buscarlista','#estadolista']};
function filtrosGuardados(){
  const v=FILTROS[vista]?vista:'taller',todos=APARATO.filtros||[];detalle('Filtros favoritos',[],[boton('Guardar el de '+({taller:'Equipos en taller',inventario:'Inventario',listas:'Controles y listas'})[v],()=>formulario('Guardar filtro',[['nombre','Nombre','texto',{req:true,max:40}]],d=>{guardarGusto({filtros:[...todos.filter(f=>f.n!==d.nombre),{n:d.nombre,v,d:FILTROS[v].map(s=>$(s).value),l:v==='listas'?listaDe:undefined}].slice(-12)});setTimeout(filtrosGuardados,0)},{nota:'Guarda lo que tiene escrito y escogido en esa pantalla. Queda en este aparato.'}),'fuerte')],el('div',{className:'lista'},...todos.length?todos.map(f=>fichita(f.n,'',[f.d.filter(Boolean).join(' · ')||'Sin filtros'],boton('Usar',()=>{X.close();if(f.v==='listas'&&f.l)listaDe=f.l;ver(f.v);FILTROS[f.v].forEach((s,i)=>{$(s).value=f.d[i]??'';$(s).dispatchEvent(new Event(s.startsWith('#buscar')?'input':'change'))})}),boton('Quitar',()=>{guardarGusto({filtros:todos.filter(x=>x!==f)});filtrosGuardados()}))):[vacio('Todavía no ha guardado filtros.')]));
}
// ---------- Papelera: lo que se quitó se puede devolver ----------
function papelera(){
  const l=fichas.filter(f=>f.estado==='anulada'&&FICHA[f.tipo]&&escribe(f.tipo)&&!['jornada','textoweb','fotoweb'].includes(f.tipo)).sort((a,b)=>(a.actualizada_en||a.creado_en)<(b.actualizada_en||b.creado_en)?1:-1),r=productos.filter(p=>!p.activo),o=ordenes.filter(x=>x.estado==='anulado');
  detalle('Papelera',[['Cosas quitadas',String(l.length+r.length+o.length)]],[],el('div',{className:'lista'},...l.slice(0,60).map(f=>fichita(f.titulo,FICHA[f.tipo].uno,[momento(f.creado_en)],...f.tipo==='dotacion'?[]:[boton('Devolver',()=>intentar(()=>guardarFicha(f,{estado:'activa'}),'Devuelto a su lista.').then(papelera))])),...conInv()?r.slice(0,40).map(p=>fichita(rotulo(p),'Producto retirado',[],boton('Abrir',()=>{X.close();fichaProducto(p.id)}))):[],...oficina()?o.slice(0,40).map(x=>fichita(`${ot(x)} · ${x.nombre}`,'Orden anulada',[x.equipo],abrirOrden(x))):[],...l.length+r.length+o.length?[]:[vacio('No hay nada quitado.')]),el('p',{className:'nota',textContent:'En este panel nada se borra: lo que se quita queda aquí. Los pagos y ventas anulados se ven en el historial de cambios.'}));
}
// ---------- Clave corta para acciones delicadas ----------
const pinHash=async p=>[...new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode('th-pin:'+miId),iterations:210000},await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveBits']),256))].map(b=>b.toString(16).padStart(2,'0')).join('');
let pinHasta=0,pinFallos=0;const llavePin=()=>'th-pin-'+miId;
const DELICADO=[[/^\/rest\/v1\/(pagos|gastos|movimientos)\?/,d=>'anulado_en' in d],[/^\/rest\/v1\/ordenes\?/,d=>d.estado==='anulado'],[/\/rpc\/guardar_producto$/,(d)=>{const p=d.p,x=p?.id&&preciosDe(p.id);return !!x&&x.precio!=null&&p.precio!==x.precio}],[/\/rpc\/(guardar_empleado|poner_acceso)$/,()=>true]];
const pideCortaPara=(metodo,ruta,d)=>metodo!=='GET'&&!!localStorage.getItem(llavePin())&&Date.now()>pinHasta&&DELICADO.some(([r,f])=>r.test(ruta)&&f(d||{}));
async function pasarPin(){
  const p=$('#pin'),i=$('#pinclave'),a=p.querySelector('.error');if(pinFallos>=5)throw noVale('Se equivocó 5 veces. Salga del panel y entre de nuevo con su contraseña.');
  i.value='';a.textContent='';p.showModal();i.focus();
  await new Promise((si,no)=>{const f=$('#fpin');f.onsubmit=async e=>{e.preventDefault();if(await pinHash(i.value)===localStorage.getItem(llavePin())){pinHasta=Date.now()+12e4;pinFallos=0;p.onclose=null;p.close();si()}else{a.textContent=++pinFallos>=5?'Se equivocó 5 veces.':'Esa no es la clave.';i.value='';if(pinFallos>=5){p.close()}}};p.onclose=()=>no(noVale('No se guardó: falta la clave corta.'))});
}
function ponerPin(){const hay=localStorage.getItem(llavePin());formulario(hay?'Cambiar o quitar la clave corta':'Clave corta',[...hay?[['vieja','Clave corta de ahora','tel',{req:true,max:8}]]:[],['pin1','Clave nueva: 4 a 8 números'+(hay?' (vacía para quitarla)':''),'tel',{req:!hay,max:8}]],async d=>{if(hay&&await pinHash(d.vieja)!==hay)throw noVale('Esa no es la clave corta de ahora.');if(!d.pin1&&hay){localStorage.removeItem(llavePin());tostar('Clave corta apagada.');return}if(!/^\d{4,8}$/.test(d.pin1||''))throw noVale('Use solo números, de 4 a 8.');localStorage.setItem(llavePin(),await pinHash(d.pin1));tostar('Listo. La pedirá para lo delicado.')},{nota:'La pide en este aparato antes de anular pagos, ventas, gastos u órdenes, cambiar precios o cambiar empleados. No reemplaza su contraseña.'})}
const TILDES={garzon:'Garzón',yaguara:'Yaguará',iquira:'Íquira',timana:'Timaná','san agustin':'San Agustín',nataga:'Nátaga',oporapa:'Oporapa',isnos:'Isnos',elias:'Elías',paicol:'Paicol',santamaria:'Santa María',bogota:'Bogotá',ibague:'Ibagué'};
const lugarBonito=k=>TILDES[k]||k.replace(/\b[a-z]/g,x=>x.toUpperCase());
// ---------- Clientes: mapa, camino y cómo llegaron ----------
function clientesConLugar(){const m=new Map();for(const v of visitas){const s=sitioDe(v);if(!s||v.estado==='cancelada')continue;const k=celular(v.telefono),x=m.get(k);if(!x||x.v.fecha<v.fecha)m.set(k,{v,s,exacto:v.latitud!=null})}return [...m.values()]}
const puntosMapa=(l,abre)=>{const xs=l.map(p=>p.s.longitud*.998),ys=l.map(p=>-p.s.latitud),x0=Math.min(...xs),y0=Math.min(...ys),t=Math.max(Math.max(...xs)-x0,(Math.max(...ys)-y0)*1.4,.02);return svg('svg',{class:'mapa ay-mapa',viewBox:'0 0 400 300',role:'group','aria-label':`${l.length} clientes en el mapa`},...l.map((p,i)=>{const c=svg('circle',{class:'sale',cx:20+(xs[i]-x0)/t*360,cy:20+(ys[i]-y0)/t*360,r:7,tabindex:0,role:'button','aria-label':p.v.nombre});c.addEventListener('click',()=>abre(p));c.addEventListener('keydown',e=>{if(e.key==='Enter')abre(p)});return c}))};
function mapaClientes(){
  const l=clientesConLugar(),sale=el('div',{className:'lista'}),abre=p=>sale.replaceChildren(fichita(p.v.nombre,'',[p.v.lugar||'Ubicación GPS',p.exacto?'Lugar exacto':'Aproximado: centro del municipio'],comoLlegar(p.exacto?`${p.s.latitud},${p.s.longitud}`:p.v.lugar)));
  const por=[...agrupar(l,p=>municipioDe(p.v)||'Otro lugar')].sort((a,b)=>b[1]-a[1]);
  detalle('Mapa de clientes',[['Clientes con lugar',String(l.length)]],[],...l.length?[puntosMapa(l,abre),el('p',{className:'nota',textContent:'Toque un punto para ver quién es.'}),sale,el('h3',{textContent:'Por municipio'}),...por.slice(0,15).map(([k,n])=>fichita(k,String(n),[]))]:[vacio('Los clientes salen aquí cuando tienen una visita con ubicación o municipio.')]);
}
const municipioDe=v=>{const t=' '+plano(v.lugar||'').replace(/[^a-z]+/g,' ')+' ',k=Object.keys(CENTRO).filter(c=>t.includes(` ${c} `)).sort((a,b)=>(a==='neiva')-(b==='neiva'))[0];return k&&lugarBonito(k)};
function enCamino(){
  const D=Object.fromEntries(Object.keys(CENTRO).sort().map(k=>[k,lugarBonito(k)]));cuadro('Clientes en el camino',[['a','A dónde va',{de:D,valor:'garzon'}],['k','A cuántos kilómetros del camino',{valor:8}]],v=>{
    const A=TALLERPUNTO,B={latitud:CENTRO[v.a][0],longitud:CENTRO[v.a][1]},L=metros(A,B)||1,l=clientesConLugar().map(p=>{const x=metros(A,p.s),y=metros(p.s,B),t=Math.max(0,Math.min(1,(x*x-y*y+L*L)/(2*L*L))),d=metros(p.s,{latitud:A.latitud+(B.latitud-A.latitud)*t,longitud:A.longitud+(B.longitud-A.longitud)*t});return {p,d,t}}).filter(x=>x.d<=v.k*1000).sort((a,b)=>a.t-b.t);
    return l.length?l.slice(0,30).map(({p,d})=>fichita(p.v.nombre,`${dec(d/1000,1)} km del camino`,[p.v.lugar,'Última visita: '+fechaDia(p.v.fecha),p.v.equipo],wa(p.v.telefono,`Hola, ${p.v.nombre}. Le escribimos de TODOHIDRAULICOS. Vamos a estar cerca de usted. ¿Aprovechamos y le revisamos la máquina?`))):'No hay clientes anotados cerca de ese camino.';
  },'Usa la línea recta entre Neiva y el municipio. La carretera puede pasar un poco más lejos.');
}
ANALISIS.municipios=['Ventas por municipio','Valor de las órdenes según el municipio de la visita del cliente.',([i,z])=>{
  const de=new Map(visitas.map(v=>[celular(v.telefono),municipioDe(v)]).filter(x=>x[1])),m=new Map();for(const o of ordenes)if(o.estado!=='anulado'&&enBogota(o.creada_en)>=i&&enBogota(o.creada_en)<=z){const k=de.get(celular(o.telefono))||'Sin municipio',x=m.get(k)||[0,0];x[0]+=o.valor||0;x[1]++;m.set(k,x)}
  const l=[...m].sort((a,b)=>b[1][0]-a[1][0]),max=Math.max(1,...l.map(x=>x[1][0]));return {cifras:[[l.filter(x=>x[0]!=='Sin municipio').length,'Municipios']],lista:l.map(([k,[v,n]])=>{const f=fichita(k,pesos(v),[`${n} ${n===1?'orden':'órdenes'}`]);f.append(barraDe(v/max));return f}),tabla:[['Municipio','Órdenes','Valor'],l.map(([k,[v,n]])=>[k,String(n),pesos(v)])],nada:'No hay órdenes en este periodo.'};
}];
ANALISIS.conocio=['Cómo nos conocieron','Según lo que se anotó en «Más datos» de cada orden.',([i,z])=>{
  const s=ordenes.filter(o=>o.datos?.conocio&&enBogota(o.creada_en)>=i&&enBogota(o.creada_en)<=z),l=[...agrupar(s,o=>CONOCIO[o.datos.conocio]||'Otro')].sort((a,b)=>b[1]-a[1]),max=l[0]?.[1]||1;return {cifras:[[s.length,'Con dato'],[l[0]?.[0]||'Sin datos','Lo que más trae']],lista:l.map(([k,n])=>{const f=fichita(k,String(n),[pesos(total(s.filter(o=>(CONOCIO[o.datos.conocio]||'Otro')===k),o=>o.valor||0))]);f.append(barraDe(n/max));return f}),tabla:[['Cómo','Órdenes'],l.map(([k,n])=>[k,String(n)])],nada:'Pregúntele al cliente y anótelo en «Más datos» de la orden.'};
}];
TEMAS_ANALISIS['Ventas y clientes'].push('municipios','conocio');temasAnalisis();
async function visitasPagina(){
  let l;try{l=await api('POST','/rest/v1/rpc/visitas_de_pagina',{})}catch(e){tostar(mensaje(e));return}
  const d=(n,r)=>total(l.filter(x=>x.dia>suma(HOY(),-n)&&(!r||x.ruta===r)),x=>x.veces),R=[...new Set(l.map(x=>x.ruta))].filter(r=>!r.startsWith('/c-')).map(r=>[r,d(30,r)]).sort((a,b)=>b[1]-a[1]),pag=n=>total(l.filter(x=>x.dia>suma(HOY(),-n)&&!x.ruta.startsWith('/c-')),x=>x.veces),dias=Array.from({length:14},(_,i)=>suma(HOY(),i-13)).map(f=>[f,total(l.filter(x=>x.dia===f&&!x.ruta.startsWith('/c-')),x=>x.veces)]),max=Math.max(1,...dias.map(x=>x[1]));
  detalle('Visitas de la página',[['Hoy',numero(pag(1))],['Últimos 7 días',numero(pag(7))],['Últimos 30 días',numero(pag(30))]],[],...l.length?[el('h3',{textContent:'Últimas dos semanas'}),...dias.map(([f,n])=>{const x=fichita(largo(f),numero(n),[]);x.append(barraDe(n/max));return x}).reverse(),el('h3',{textContent:'Lo que más miran'}),...R.slice(0,12).map(([r,n])=>fichita(r==='/'?'Portada':r,numero(n),[])),el('h3',{textContent:'Gente que trajo cada campaña'}),...deTipo('campanaweb').length?deTipo('campanaweb').map(f=>{const n=d(60,'/c-'+f.datos.codigo.toLowerCase());return fichita(f.titulo,`${numero(n)} ${n===1?'visita':'visitas'}`,[f.datos.red,f.datos.costo&&n&&'Cada visita costó '+pesos(Math.round(f.datos.costo/n))])}):[vacio('Cree una en «Campañas y anuncios».')]]:[vacio('Todavía no hay visitas contadas.')],el('p',{className:'nota',textContent:'Solo se cuenta cuántas veces se abre cada pantalla. No se guarda quién entra.'}));
}
// ---------- Cupones en la venta ----------
const usarCupon=()=>formulario('Usar cupón',[['codigo','Código','texto',{req:true,max:30}]],async d=>{
  const f=deTipo('cupon').find(x=>plano(x.titulo)===plano(d.codigo));if(!f)throw noVale('Ese cupón no existe o ya se terminó.');if(f.hasta<HOY())throw noVale(`Ese cupón venció el ${fechaDia(f.hasta)}.`);if(f.datos.usos&&(f.datos.usado||0)>=f.datos.usos)throw noVale('Ese cupón ya se usó todas las veces.');
  const r=[...$('#itemsv').querySelectorAll('.v')].filter(i=>+i.value);if(!r.length)throw noVale('Primero agregue los productos.');if($('#itemsv').dataset.cupon)throw noVale('Esta venta ya tiene un cupón.');
  await guardarFicha(f,{datos:{...f.datos,usado:(f.datos.usado||0)+1}});for(const i of r)i.value=Math.max(1,Math.round(i.value*(1-f.datos.porcentaje/100)));$('#itemsv').dataset.cupon=f.titulo;totalV();tostar(`Cupón aplicado: ${numero(f.datos.porcentaje)} % menos.`);
},{boton:'Aplicar'});
$('#ventacupon').addEventListener('click',usarCupon);$('#fventa').addEventListener('reset',()=>{delete $('#itemsv').dataset.cupon});
// ---------- Remisión, propuestas y brochure ----------
async function pdfRemision(f){
  const d=f.datos,{P,H,fin}=await documento('Remisión',fechaDia(f.fecha),[['Cliente',f.titulo],['Teléfono',d.telefono],['Se entrega en',d.direccion],['Lo lleva',d.lleva]]);H.titulo('Lo que se entrega');H.tabla([{t:'N.º',w:45},{t:'Descripción',w:470}],String(d.que).split('\n').filter(x=>x.trim()).map((x,i)=>[String(i+1),x.trim()]));H.parrafo('Este documento no es una factura. Revise que todo llegue completo antes de firmar.',{t:8.5,c:GRIS});firmas(P,H,['Entregó','Recibió'],[miFirma(),d.trazo&&{datos:{trazo:d.trazo,nombre:d.recibe},creado_en:d.firmado}]);return fin(`Remision-${plano(f.titulo).replace(/\W+/g,'-')}-${f.fecha}`);
}
const SECTOR={Construcción:['Retroexcavadoras, volquetas, grúas y montacargas','Una máquina parada detiene la obra. Atendemos en el taller y en el sitio.'],Petróleo:['Gatos, unidades de potencia, mangueras y bombas','Trabajos con lista de seguridad, prueba de presión y registro de cada paso.'],Agro:['Tractores, cosechadoras, combinadas y sistemas de riego','Reparamos antes de la cosecha y guardamos el historial de cada máquina.'],Minería:['Cargadores, perforadoras, bombas y cilindros grandes','Rectificamos, cromamos y fabricamos piezas a la medida.']};
const SERVICIOS1=['Reparación de cilindros hidráulicos','Reparación de bombas y motores hidráulicos','Mandos, válvulas y bloques hidráulicos','Mangueras a la medida','Torno, soldadura y piezas fabricadas','Mantenimiento de maquinaria pesada y estacionaria','Visitas técnicas en el sitio'];
async function cuerpoEmpresa(P,H){H.titulo('Lo que hacemos');for(const s of SERVICIOS1)H.parrafo('• '+s);const n=ordenes.filter(o=>o.estado==='entregado').length;H.titulo('Cómo trabajamos');H.parrafo('Cada equipo se recibe con fotos, tiene una orden con su número y el cliente puede ver cómo va desde el celular. Al entregar se firma y queda la garantía por escrito.');if(n>=50)H.parrafo(`En nuestro sistema hay ${numero(n)} equipos entregados.`)}
const brochure=()=>formulario('Brochure por sector',[['sector','Sector','lista',{de:Object.fromEntries(Object.keys(SECTOR).map(k=>[k,k]))}]],d=>{setTimeout(()=>crearArchivo(async()=>{const [m,t]=SECTOR[d.sector],{P,H,fin}=await documento('Soluciones hidráulicas',d.sector,[]);H.y+=10;H.titulo(`Para el sector de ${d.sector.toLowerCase()}`);H.parrafo(t,{t:12});H.titulo('Máquinas y equipos');H.parrafo(m+'.');await cuerpoEmpresa(P,H);H.titulo('Hablemos');H.parrafo('WhatsApp 315 854 0467 · todohidraulicos.vercel.app · gerencia@todohidraulicos.com');H.parrafo('Calle 2 No. 3-06 Esquina, Neiva · Sede Sur: Calle 4 Sur N.º 3A-07');return fin(`Brochure-${plano(d.sector)}-TODOHIDRAULICOS`)},$('#fallo')),0)},{boton:'Crear PDF'});
const propuesta=()=>formulario('Propuesta para una empresa',[['cliente','Empresa','texto',{req:true,max:120,lista:'lnombres'}],['persona','A quién va dirigida','texto',{max:120}],['objeto','Qué se le propone','largo',{req:true,max:1500,guia:'Mantenimiento preventivo mensual de 4 retroexcavadoras'}],['incluye','Qué incluye (un renglón por punto)','largo',{max:1500}],['valor','Valor','numero',{}],['cada','El valor es','lista',{de:{total:'Por todo el trabajo',mes:'Cada mes'},valor:'mes'}],['dias','Días que vale la propuesta','numero',{req:true,min:1,max:180,valor:30}]],d=>{setTimeout(()=>crearArchivo(async()=>{
  const {P,H,fin}=await documento('Propuesta comercial',fechaDia(HOY()),[]);P.caja(M,150,W,190,NEGRO);P.caja(M,340,W,5,ORO);P.texto('Propuesta para',M+24,200,{t:14,c:'#ffd257'});P.texto(d.cliente,M+24,240,{t:28,n:true,c:'#ffffff',max:W-48});if(d.persona)P.texto('Atención: '+d.persona,M+24,272,{t:13,c:'#ffffff',max:W-48});P.texto(`${EMPRESA} · ${LUGAR}`,M+24,312,{t:11,c:'#ffffff'});H.y=375;
  H.titulo('Qué proponemos');H.parrafo(d.objeto,{t:11});if(d.incluye){H.titulo('Incluye');for(const x of d.incluye.split('\n').filter(y=>y.trim()))H.parrafo('• '+x.trim())}if(d.valor){H.titulo('Valor');H.parrafo(`${pesos(d.valor)} ${d.cada==='mes'?'cada mes':'por todo el trabajo'}. El IVA se define según el tipo de factura.`,{t:12})}await cuerpoEmpresa(P,H);H.parrafo(`Esta propuesta vale hasta el ${fechaDia(suma(HOY(),d.dias))}.`);firmas(P,H,['Por TODOHIDRAULICOS','Acepta por la empresa'],[miFirma()]);return fin(`Propuesta-${plano(d.cliente).replace(/\W+/g,'-')}`)},$('#fallo')),0)},{boton:'Crear PDF'});
// ---------- Imagen para redes, con el logo ----------
const imagenRedes=()=>elegirArchivo('image/*',([a])=>formulario('Imagen para redes',[['texto','Texto de la imagen','texto',{req:true,max:60,guia:'Cilindro reparado y probado'}],['forma','Tamaño','lista',{de:{cuadro:'Cuadrada (Instagram y Facebook)',historia:'Vertical (historias y estados)'}}]],d=>{setTimeout(()=>crearArchivo(async()=>{
  const b=await createImageBitmap(a),w=1080,h=d.forma==='historia'?1920:1080,c=el('canvas',{width:w,height:h}),g=c.getContext('2d'),k=Math.max(w/b.width,h/b.height);g.drawImage(b,(w-b.width*k)/2,(h-b.height*k)/2,b.width*k,b.height*k);b.close();
  const gr=g.createLinearGradient(0,h-420,0,h);gr.addColorStop(0,'rgba(17,21,27,0)');gr.addColorStop(.55,'rgba(17,21,27,.9)');g.fillStyle=gr;g.fillRect(0,h-420,w,420);g.fillStyle='#ffc400';g.fillRect(0,h-14,w,14);
  const l=await createImageBitmap(await(await fetch('/todohidraulicos/img/logo.webp')).blob()),lh=130*l.height/l.width*2.2;g.fillStyle='rgba(17,21,27,.82)';g.fillRect(40,40,326,lh+40);g.drawImage(l,60,60,286,lh);
  g.fillStyle='#fff';let t=64;do g.font=`800 ${t}px system-ui,sans-serif`;while(g.measureText(d.texto).width>w-100&&(t-=3)>30);g.fillText(d.texto,50,h-130);g.font='600 34px system-ui,sans-serif';g.fillStyle='#ffd257';g.fillText('WhatsApp 315 854 0467 · Neiva, Huila',50,h-64);
  return new File([await new Promise(s=>c.toBlob(s,'image/jpeg',.9))],`TODOHIDRAULICOS-redes-${Date.now()}.jpg`,{type:'image/jpeg'})},$('#fallo')),0)},{boton:'Crear imagen',nota:'No publique placas, caras ni datos de clientes sin permiso.'}));
// ---------- Viajes ----------
function tarifaEmergencia(){
  const l=deTipo('tarifaemergencia');if(!l.length){tostar('Primero cree una en «Tarifas de emergencia».');if(libroCrea('tarifaemergencia'))abrirLista('tarifaemergencia');return}
  const ahora=new Date(Date.now()-5*36e5);cuadro('Cuánto cobrar por una emergencia',[['t','Tarifa',{de:Object.fromEntries(l.map(f=>[f.id,f.titulo])),valor:l[0].id}],['d','Día',{tipo:'date',valor:HOY()}],['h','Hora',{tipo:'time',valor:ahora.toISOString().slice(11,16)}],['k','Kilómetros (solo ida)']],v=>{
    const f=l.find(x=>x.id===v.t).datos,no=v.h<'06:00'||v.h>='18:00',fe=v.d&&(new Date(v.d).getUTCDay()===0||festivos(+v.d.slice(0,4)).has(v.d)),b=+f.base,r=(no?+f.noche||0:0)+(fe?+f.festivo||0:0),km=v.k*2*(+f.km||0),s=Math.round(b*(1+r/100)+km);return [['Cobrar',pesos(s),[`Salida ${pesos(b)}`,no&&`Noche +${f.noche||0} %`,fe&&`Domingo o festivo +${f.festivo||0} %`,km&&`Kilómetros, ida y vuelta: ${pesos(km)}`]]];
  },'Diga el valor antes de salir y espere a que el cliente acepte.');
}
async function tecnicoCerca(v){
  const s=v?sitioDe(v):null,punto=s||await leerGps().catch(()=>null);if(!punto){tostar(SINGPS);return}
  const r=recorridos.filter(x=>!x.fin),l=[];for(const x of r){try{const [u]=await api('GET',`/rest/v1/ubicaciones?select=*&recorrido_id=eq.${x.id}&order=tomada_en.desc&limit=1`);if(u)l.push([x,u,metros(punto,u)])}catch{/* sin ese dato */}}
  l.sort((a,b)=>a[2]-b[2]);detalle('Técnico más cercano',[['Desde',v?v.nombre:'Donde está usted']],[],el('div',{className:'lista'},...l.length?l.map(([x,u,m])=>fichita(nombreDe(x.persona_id)||'Usuario',`${dec(m/1000,1)} km`,['Visto: '+momento(u.tomada_en),ordenes.some(o=>o.tecnico_id===x.persona_id&&o.prioridad==='emergencia'&&enTaller(o))?'Tiene una emergencia':visitas.some(y=>y.responsable_id===x.persona_id&&y.fecha===HOY()&&viva(y))?'Tiene visitas hoy':'Sin visitas hoy'],comoLlegar(`${u.latitud},${u.longitud}`))):[vacio('Nadie está compartiendo su recorrido ahora.')]));
}
const CLIMA=c=>c<1?'Despejado':c<4?'Algo nublado':c<50?'Neblina':c<58?'Llovizna':c<68?'Lluvia':c<80?'Frío con lluvia':c<83?'Aguaceros':'Tormenta';
async function verClima(){
  const D=Object.fromEntries(Object.keys(CENTRO).sort().map(k=>[k,lugarBonito(k)])),s=el('select',{},...Object.entries(D).map(([v,t])=>el('option',{value:v,textContent:t,selected:v==='neiva'}))),caja=el('div',{className:'lista'});
  const pinta=async()=>{caja.replaceChildren(vacio('Consultando…'));const k=s.value,[a,o]=CENTRO[k];try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${a}&longitude=${o}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FBogota&forecast_days=4`,{signal:AbortSignal.timeout(8000)}),d=(await r.json()).daily;if(s.value!==k)return;caja.replaceChildren(...d.time.map((t,i)=>fichita(i?largo(t):'Hoy',CLIMA(d.weather_code[i]),[`De ${Math.round(d.temperature_2m_min[i])} a ${Math.round(d.temperature_2m_max[i])} °C`,`Probabilidad de lluvia: ${d.precipitation_probability_max[i]} %`])))}catch{caja.replaceChildren(vacio('No se pudo consultar el clima. Revise internet.'))}};
  s.addEventListener('change',pinta);detalle('Clima del lugar',[],[],el('label',{},'Municipio',s),caja,el('p',{className:'nota',textContent:'Datos de Open-Meteo. Solo se consulta el centro del municipio.'}));pinta();
}
const compraMaquina=()=>cuadro('¿Compro esta máquina?',[['p','Precio de la máquina'],['i','Cuánto más entraría al mes'],['g','Cuánto más gastaría al mes (operario, luz, combustible)'],['m','Mantenimiento al año'],['v','Años que piensa usarla',{valor:5}],['r','En cuánto la vendería al final']],v=>{const n=v.i-v.g-v.m/12;if(!v.p||!v.i)return 'Escriba el precio y lo que entraría.';if(n<=0)return [['No se paga sola',conSigno(Math.round(n)),['Cada mes le costaría dinero.']]];const m=Math.ceil(v.p/n),t=Math.round(n*12*v.v+v.r-v.p);return [['Se paga en',m<24?`${m} ${m===1?'mes':'meses'}`:`${dec(m/12,1)} años`],[`En ${numero(v.v)} años`,conSigno(t),[t>0?'Le deja ganancia.':'No alcanza a pagarse en ese tiempo.']]]},'No incluye intereses ni impuestos. Si la compra es a crédito, sume la cuota en los gastos.');
// ---------- Modo de práctica: datos de mentira, nada se guarda ----------
let practica=null,practicaId=1;
function entrarPractica(){
  const hoy=HOY(),id=()=>`00000000-0000-4000-8000-${String(practicaId++).padStart(12,'0')}`,ayer=new Date(Date.now()-864e5).toISOString();
  practica={datos:[visitas,ordenes,pagos,cotizas,fichas,productos,precios,movimientos,pedidos,gastos,recorridos,actas,cambios,calificaciones,pqr,saldos]};
  const base=(n,nombre,equipo1,estado)=>({id:id(),numero:n,nombre,telefono:'3000000000',equipo:equipo1,marca:'De práctica',modelo:'',serie:'',falla:'Pierde fuerza',estado,prioridad:'normal',creada_en:ayer,datos:{},tecnico_id:null,valor:350000,sede:'neiva'});
  ordenes=[base(9001,'Cliente de práctica','Cilindro hidráulico','recibido'),base(9002,'Empresa de práctica','Bomba hidráulica','reparacion'),base(9003,'Cliente de práctica','Mando','listo')];
  productos=[['Sello de práctica','repuesto','unidad',12,3],['Aceite de práctica','aceite','galon',4,5]].map(([nombre,tipo,unidad,existencia,minimo],i)=>({id:id(),nombre,tipo,unidad,existencia,minimo,marca:'Práctica',codigo:'PRA-'+(i+1),activo:true,creado_en:ayer,ubicacion:'A1'}));precios=productos.map((p,i)=>({producto_id:p.id,costo:[8000,60000][i],precio:[15000,95000][i]}));
  visitas=[{id:id(),codigo:'V-PRACTICA',nombre:'Cliente de práctica',telefono:'3000000000',equipo:'Retroexcavadora',falla:'Bota aceite',lugar:'Neiva',fecha:suma(hoy,1),hora:'08:00',estado:'solicitada',creada_en:ayer}];pagos=[];cotizas=[];movimientos=[];pedidos=[];gastos=[];recorridos=[];actas=[];cambios=[];calificaciones=[];pqr=[];saldos=[];fichas=[];
  $('#cinta').hidden=false;$('#cinta').replaceChildren(el('span',{textContent:'Modo de práctica: los datos son de mentira y nada se guarda.'}),boton('Salir de la práctica',salirPractica,'fuerte'));fotosDe=null;pintar();ver(menuDe()[0]);tostar('Practique tranquilo. Nada de esto se guarda.');
}
async function salirPractica(){const d=practica?.datos;practica=null;quitarDeshacer();if(d)[visitas,ordenes,pagos,cotizas,fichas,productos,precios,movimientos,pedidos,gastos,recorridos,actas,cambios,calificaciones,pqr,saldos]=d;document.querySelectorAll('dialog[open]').forEach(x=>x.close());$('#cinta').hidden=true;pintar();ver(vista);cargar().catch(()=>{})}
// Contesta como lo haría la base, pero solo en este celular
function responderPractica(metodo,ruta,datos){
  const T1=()=>({ordenes,visitas,pagos,cotizaciones:cotizas,fichas,movimientos,gastos,pedidos,actas,recorridos}),m=ruta.match(/^\/rest\/v1\/(\w+)/),t=m?.[1],ahora=new Date().toISOString();
  if(ruta.startsWith('/storage/')){if(ruta.includes('/list/'))return [];if(metodo==='GET')throw Object.assign(new Error('practica'),{texto:'En práctica no hay fotos.'});return {Key:'practica'}}
  if(metodo==='GET'||metodo==='HEAD')return [];
  if(t==='rpc'){const f=ruta.split('/rpc/')[1];if(f==='guardar_producto'){const p=datos.p;let x=productos.find(y=>y.id===p.id);if(!x){x={id:`00000000-0000-4000-8000-${String(practicaId++).padStart(12,'0')}`,activo:true,creado_en:ahora,existencia:p.cantidad||0,minimo:0};productos.push(x)}Object.assign(x,{nombre:p.nombre,tipo:p.tipo,codigo:p.codigo,marca:p.marca,ubicacion:p.ubicacion,unidad:p.unidad||'unidad',minimo:p.minimo||0,activo:p.activo??true});precios=[...precios.filter(y=>y.producto_id!==x.id),{producto_id:x.id,costo:p.costo,precio:p.precio}];return x.id}return null}
  if(!T1()[t])throw Object.assign(new Error('practica'),{texto:'Eso no se puede hacer en el modo de práctica.'});
  const hacer=d=>{const x={id:`00000000-0000-4000-8000-${String(practicaId++).padStart(12,'0')}`,creado_en:ahora,creada_en:ahora,creado_por:miId,estado:{ordenes:'recibido',visitas:'confirmada',fichas:'activa',cotizaciones:'enviada',pedidos:'pendiente'}[t],...t==='ordenes'?{numero:9000+practicaId,prioridad:'normal',datos:{}}:{},...d};if(t==='movimientos'){const p=productos.find(y=>y.id===d.producto_id),q=p?.existencia||0;x.queda=d.tipo==='conteo'?d.cantidad:['salida','venta'].includes(d.tipo)?q-d.cantidad:q+d.cantidad;if(x.queda<0)throw Object.assign(new Error('sin_existencia'),{estado:400});if(p)p.existencia=x.queda}return x};
  if(metodo==='POST')return (Array.isArray(datos)?datos:[datos]).map(hacer);
  const k=ruta.match(/[?&]id=eq\.([^&]+)/)?.[1],x=T1()[t].find(y=>y.id===k);if(!x)throw Object.assign(new Error('sin_permiso'),{estado:403});return [{...x,...datos}];
}
// ---------- Ayuda de cada pantalla ----------
const PASOSDE={recepcion:['Escriba el nombre, el teléfono y el equipo.','Tome las 5 fotos.','Escriba la falla con las palabras del cliente.','Toque «Guardar» y envíele el recibo por WhatsApp.'],taller:['Busque por orden, cliente o equipo.','Toque «Abrir».','Cambie la etapa con el botón amarillo.','Lo demás está en los renglones que se abren.'],venta:['Escriba el producto y elíjalo de la lista.','Revise la cantidad y el valor.','Escoja el medio de pago.','Toque «Guardar venta»: el inventario se descuenta solo.'],inventario:['Toque «Nuevo producto» para agregar uno.','Ponga el mínimo para que avise cuándo pedir.','Las cantidades se cambian con Entrada, Salida o Conteo.'],agenda:['Toque un día del calendario.','Confirme las visitas que llegaron de la página.','Asigne quién va.'],gastos:['Escoja la categoría y escriba el valor.','Guarde la ubicación si fue en un viaje.','La factura con foto está en Ayudas.'],cartera:['Aquí salen los equipos entregados que faltan por pagar.','Toque «Cobrar por WhatsApp».','Cuando pague, toque «Recibir un pago».'],listas:['Escoja una lista.','Toque «Agregar».','Lo que tiene fecha avisa solo en Pendientes.'],clientes:['Busque por nombre o teléfono.','Abra para ver todo su historial.'],caja:['Escoja el día.','Cuente los billetes.','Toque «Cerrar la caja».'],jornada:['Toque «Marcar entrada» al llegar.','Toque «Marcar salida» al irse.','Sus tareas salen debajo.'],empleados:['Toque «Nuevo empleado».','Escoja el cargo: ya trae los permisos.','Entréguele la contraseña temporal.'],pedidos:['Toque «Nuevo pedido».','Agregue los productos.','Al entregar, cámbiele el estado.'],recorridos:['Toque «Empezar recorrido» al salir.','Deje la pantalla encendida.','Toque «Terminar recorrido» al llegar.'],compras:['Toque «Nueva compra» y elija los productos.','Envíela al proveedor.','Al llegar, toque «Ya llegó» o «Llegó una parte».'],analisis:['Escoja la pregunta.','Escoja el periodo.','Descargue el PDF si lo necesita.'],ayudas:['Escriba lo que necesita en el buscador.','Toque la herramienta.']};
function ayudaPantalla(){const p=PASOSDE[vista]||['Escoja una pantalla en el menú.','Use el buscador si no encuentra algo.','Si algo falla, repórtelo en Ajustes.'];detalle('Cómo se usa: '+(nombreVista(vista)||'esta pantalla'),[],[ir('Ver los videos de ayuda','/ayuda'),...practica?[]:[boton('Practicar con datos de mentira',()=>{X.close();entrarPractica()})]],el('ol',{},...p.map(t=>el('li',{textContent:t}))))}
$('#ayudapantalla').addEventListener('click',ayudaPantalla);
MODULOS.push([pintarNotasGrafica,[]]);
AYUDAS.push(
  ['Dinero','Paquete para el contador','Todo el mes en una sola descarga.',paqueteContador,()=>jefe()&&conPlata()],
  ['Dinero','Factura con foto','Lee el valor y la fecha, y crea el gasto.',leerFactura,()=>tiene('gastos')],
  ['Dinero','Meta en grande','Para poner en un televisor.',metaGrande,()=>jefe()&&tiene('cifras')],
  ['Dinero','Presentación para reuniones','Pasa las gráficas solas.',presentacion,()=>jefe()&&tiene('cifras')],
  ['Dinero','Simulador de precios','Qué pasa si sube o baja un porcentaje.',simulador,()=>jefe()&&conPlata()],
  ['Dinero','Costo de la hora del taller','Con sueldos, luz y arriendo.',costoHora,jefe],
  ['Dinero','Comparar dos fechas','Dinero, equipos y visitas de dos periodos.',compararFechas,()=>jefe()&&tiene('cifras')],
  ['Dinero','¿Compro esta máquina?','En cuánto tiempo se paga sola.',compraMaquina,oficina],
  ['Dinero','Paz y salvo','Para el cliente que está al día.',()=>conOrden('¿De cuál cliente?',o=>crearArchivo(()=>pdfPazSalvo(o),$('#fallo'))),conPlata],
  ['Clientes','Visitas de la página','Cuánta gente entra, qué mira y qué campaña la trajo.',visitasPagina,jefe],
  ['Clientes','Mapa de clientes','Todos en un solo mapa.',mapaClientes,()=>oficina()&&tiene('visitas')],
  ['Clientes','Clientes en el camino','A quién visitar aprovechando el viaje.',enCamino,()=>oficina()&&tiene('visitas')],
  ['Clientes','Imagen para redes','Su foto con el logo, lista para publicar.',imagenRedes,oficina],
  ['Clientes','Brochure por sector','Construcción, petróleo, agro y minería.',brochure,oficina],
  ['Clientes','Propuesta para una empresa','Documento con portada.',propuesta,oficina],
  ['Viajes','Cuánto cobrar por una emergencia','Según la hora, el día y la distancia.',tarifaEmergencia,oficina],
  ['Viajes','Técnico más cercano','Quién está más cerca para enviarlo primero.',()=>tecnicoCerca(),()=>oficina()&&tiene('visitas')],
  ['Viajes','Clima del lugar','Antes de salir.',verClima],
  ['Control','Papelera','Devuelva algo que quitó por error.',papelera],
  ['Control','Filtros favoritos','Guarde las búsquedas que más usa.',filtrosGuardados],
  ['Control','Clave corta','La pide antes de anular o cambiar precios.',ponerPin,()=>!viendoComo],
  ['Control','Modo de práctica','Datos de mentira para aprender sin miedo.',entrarPractica,()=>!viendoComo&&!practica&&!desconectado],
  ['Control','Copia mensual en Google Drive','Guarde usted mismo una copia de todo.',copiaDrive,()=>cargo==='administrador'&&!permisos]);
for(const [a,t,d] of [['Dinero','presupuesto','Avisa cuando se está pasando.'],['Dinero','notagrafica','Para recordar qué pasó ese mes.'],['Clientes','cupon','Descuento con código y fecha.'],['Clientes','pidedescuento','Usted los acepta desde el celular.'],['Clientes','campanaweb','Para saber qué anuncio trae clientes.'],['Clientes','metavendedor','Ventas y visitas de cada persona.'],['Clientes','remision','Documento firmado al entregar.'],['Clientes','domicilio','Quién lo lleva y quién recibió.'],['Clientes','googleresena','Para pedir reseñas al entregar.'],['Viajes','tarifaemergencia','Base, recargos y kilómetros.'],['Viajes','parqueoobra','Por dónde entrar a cada obra.'],['Viajes','revisacarro','Lista antes de salir.'],['Viajes','bitacoraviaje','Notas y fotos de cada día.'],['Control','campopropio','Un dato nuevo en las órdenes, sin programar.']])deLista(a,t,d);
;
// ===== panel/comodo.js
// Comodidad: deshacer, guardar mientras escribe, gestos, atajos, favoritos, avisos a su gusto, cambios a varias órdenes, ver como otro cargo y estado del sistema
const APARATO=(()=>{try{return JSON.parse(leeLocal('th-gusto'))||{}}catch{return {}}})();
const guardarGusto=d=>{Object.assign(APARATO,d);guardaLocal('th-gusto',JSON.stringify(APARATO))};
const vibrar=n=>{if(!APARATO.quieto&&navigator.userActivation?.hasBeenActive!==false)navigator.vibrate?.(n)};

// ---------- Deshacer lo último: se guarda cómo estaba cada fila antes de cambiarla ----------
const SIN_DESHACER=['jornada','accidente','gastofijo','fallaapp','turno'],BANDEJA_FILAS={ordenes:()=>ordenes,visitas:()=>visitas,fichas:()=>fichas};
let ultimoCambio=null,deshaciendo=false,relojDeshacer=0;
const CD=el('div',{id:'deshacer',hidden:true},el('span',{textContent:'Cambio guardado'}),boton('Deshacer',()=>deshacer()));
document.body.append(CD);
function guardarPrevio(metodo,ruta,datos){
  if(metodo!=='PATCH'||deshaciendo||navigator.userActivation&&!navigator.userActivation.isActive)return null;
  const m=ruta.match(/^\/rest\/v1\/(ordenes|visitas|fichas)\?id=(?:eq\.([\w-]+)|in\.\(([\w,-]+)\))$/);if(!m)return null;
  const ids=(m[2]||m[3]).split(','),antes=BANDEJA_FILAS[m[1]]().filter(x=>ids.includes(x.id)&&!SIN_DESHACER.includes(x.tipo)).map(x=>({id:x.id,d:Object.fromEntries(Object.keys(datos).map(k=>[k,structuredClone(x[k]??null)]))})).filter(x=>JSON.stringify(x.d)!==JSON.stringify(datos));
  return antes.length?{tabla:m[1],antes}:null;
}
function alGuardar(metodo,ruta,previo){
  if(metodo==='GET'||!/^\/rest\/v1\/(?!rpc)/.test(ruta))return;
  if(!navigator.userActivation||navigator.userActivation.hasBeenActive)vibrar(25);
  if(!previo)return;
  ultimoCambio=previo;(document.querySelector('dialog[open]:last-of-type')||[...document.querySelectorAll('dialog[open]')].at(-1)||document.body).append(CD);
  CD.hidden=false;clearTimeout(relojDeshacer);relojDeshacer=setTimeout(quitarDeshacer,9000);
}
function quitarDeshacer(){clearTimeout(relojDeshacer);CD.hidden=true;document.body.append(CD);ultimoCambio=null}
for(const d of document.querySelectorAll('dialog'))d.addEventListener('close',()=>{if(d.contains(CD))document.body.append(CD)});
async function deshacer(){
  const u=ultimoCambio;if(!u||deshaciendo)return;
  quitarDeshacer();deshaciendo=true;
  try{
    for(const {id,d} of u.antes){
      const n=await cambiarFila(u.tabla,id,d),pone=l=>l.map(x=>x.id===id?n:x);
      if(u.tabla==='ordenes')ordenes=pone(ordenes);else if(u.tabla==='visitas')visitas=pone(visitas);else fichas=pone(fichas);
    }
    tostar('Listo: quedó como estaba antes.');
  }catch(x){tostar('No se pudo deshacer. '+mensaje(x))}
  deshaciendo=false;pintar();
  if(T.open&&ordenAbierta)fichaOrden(ordenAbierta,'Quedó como estaba antes.');if(F.open&&abierta)ficha(abierta,'Quedó como estaba antes.');
}

// ---------- Guardar mientras escribe: queda cifrado en este celular con la contraseña de la persona ----------
const formasLargas=[...document.querySelectorAll('form.alta')],claveForma=f=>f.id||f.closest('[id]').id,vezDe=new Map();
let escritos=[],guardaEscrito=0;
const llenoDe=f=>Object.fromEntries([...new FormData(f)].filter(([k,v])=>typeof v==='string'&&v.trim()&&k!=='autorizo'&&f.elements[k]?.type!=='password').map(([k,v])=>[k,v.slice(0,2000)]));
async function guardarEscritos(){if(boveda)try{await ponerEn('datos',{de:boveda.de+':escrito',...await sellarJson(boveda.llave,escritos)})}catch{/* sin espacio: no se guarda */}}
async function leerEscritos(){
  if(!boveda)return;
  try{const s=await leerDe('datos',boveda.de+':escrito');escritos=s?(await romperJson(boveda.llave,s)).filter(x=>Date.now()-x.en<7*DIA):[]}catch{escritos=[]}
  formasLargas.forEach(pintarEscrito);
}
for(const f of formasLargas){
  f.prepend(el('div',{className:'escrito',hidden:true}));vezDe.set(f,crypto.randomUUID());
  f.addEventListener('input',e=>{
    if(!e.isTrusted||e.target.type==='file')return;
    clearTimeout(guardaEscrito);guardaEscrito=setTimeout(()=>{
      const id=vezDe.get(f),campos=llenoDe(f),resto=escritos.filter(x=>x.id!==id),k=claveForma(f);
      escritos=[{id,k,en:Date.now(),campos},...resto.filter(x=>x.k!==k),...resto.filter(x=>x.k===k).slice(0,2)];if(['nombre','telefono','equipo','falla'].some(n=>campos[n]?.length>2))guardarEscritos();else escritos=resto;
    },900);
  });
  f.addEventListener('reset',()=>{clearTimeout(guardaEscrito);vezDe.set(f,crypto.randomUUID());setTimeout(()=>pintarEscrito(f))});
}
// Lo llama «crear» cuando el registro sí quedó guardado
function yaGuardado(f){clearTimeout(guardaEscrito);const id=vezDe.get(f);escritos=escritos.filter(x=>x.id!==id);guardarEscritos()}
function pintarEscrito(f){
  const c=f.querySelector('.escrito'),x=escritos.find(y=>y.k===claveForma(f)&&y.id!==vezDe.get(f));c.hidden=!x;if(!x){c.replaceChildren();return}
  c.replaceChildren(el('p',{},el('b',{textContent:'Quedó algo sin guardar'}),el('br'),[x.campos.nombre,x.campos.equipo].filter(Boolean).join(' · ')||'Sin nombre',' · '+momento(x.en)),el('div',{className:'par'},
    boton('Seguir con este',()=>{vezDe.set(f,x.id);for(const [k,v] of Object.entries(x.campos)){const e=f.elements[k];if(e&&'value' in e){e.value=v;if(k==='fecha')horasLibres(x.campos.hora)}}f.telefono?.dispatchEvent(new Event('input'));pintarEscrito(f);tostar('Datos puestos. Falta marcar la autorización del cliente.')},'fuerte'),
    boton('No lo necesito',()=>{escritos=escritos.filter(y=>y.id!==x.id);guardarEscritos();pintarEscrito(f)})));
}

// ---------- Buscar dentro de una orden ----------
const BO=$('#enorden');
function buscarEnOrden(){
  const q=plano(BO.value.trim()),valores=x=>plano(x.textContent+' '+[...x.querySelectorAll('input:not([type=checkbox]):not([type=file]),textarea,select')].map(i=>i.selectedOptions?i.selectedOptions[0]?.textContent:i.value).join(' '));let n=0;
  T.querySelectorAll('.noesta').forEach(x=>x.classList.remove('noesta'));
  if(q.length<2){$('#enordenn').textContent='';if(BO.dataset.uso){T.querySelectorAll('details').forEach(d=>{d.open=false});delete BO.dataset.uso}return}
  BO.dataset.uso='1';
  for(const x of T.querySelectorAll(':scope>dl>div,details .fichita,details dl>div'))if(valores(x).includes(q))n++;else x.classList.add('noesta');
  for(const d of T.querySelectorAll('details')){const si=valores(d).includes(q);d.open=si;d.classList.toggle('noesta',!si);if(si&&!d.querySelector('.fichita:not(.noesta),dl>div:not(.noesta)'))n++}
  $('#enordenn').textContent=n?`${n} ${n===1?'resultado':'resultados'}`:'No hay nada con esas palabras en esta orden.';
}
BO.addEventListener('input',buscarEnOrden);T.addEventListener('close',()=>{if(T.open)return;BO.value='';buscarEnOrden();if(document.body.classList.contains('allado'))alLado(false)});

// ---------- Dejar oprimida una tarjeta: opciones rápidas. Deslizarla: llamar o escribir ----------
const tarjetaDe=e=>{const t=e.target.closest?.('.tarjeta[data-orden],.tarjeta[data-cita]');if(!t)return null;const o=ordenes.find(x=>x.id===t.dataset.orden),v=visitas.find(x=>x.id===t.dataset.cita);return o||v?{t,o,v,x:o||v}:null};
function opcionesRapidas({o,v,x}){
  const cerrar=f=>()=>{X.close();f()},copiar=()=>navigator.clipboard.writeText(o?ot(o):v.codigo).then(()=>tostar('Número copiado.'),()=>tostar('No se pudo copiar.')),i=o?PASOS.indexOf(o.estado):-1,tec=rol==='tecnico';
  const pasa=e=>cerrar(()=>intentar(async()=>{const n=await cambiarFila('ordenes',o.id,{estado:e});ordenes=ordenes.map(y=>y.id===n.id?n:y)},`${ot(o)} pasó a: ${TALLER[e]}.`));
  detalle(o?`${ot(o)} · ${o.nombre}`:v.nombre,[],[boton('Abrir',cerrar(()=>o?fichaOrden(o.id):ficha(v.id)),'fuerte'),ir('Llamar','tel:+'+celular(x.telefono)),ir('Escribir por WhatsApp',o?avisarOrden(o):avisar(v)),
    ...o&&i>=0&&i<3?[boton('Pasar a: '+TALLER[PASOS[i+1]],pasa(PASOS[i+1]))]:[],...o&&!tec&&enTaller(o)?[boton(o.datos?.fijada?'Quitar de primera':'Fijar de primera',cerrar(()=>ponerDatos(o,{fijada:o.datos?.fijada?null:true}))),boton('Escoger varias',cerrar(()=>escogerVarias(true,o.id)))]:[],
    boton('Copiar número',copiar)],el('p',{className:'nota',textContent:o?o.equipo:v.equipo}));
}
let toqueT=null,noClic=-1e4;
// Al soltar el dedo el celular manda un clic: se ignora para que la tarjeta no se abra sola
for(const e of ['pointerup','pointercancel'])addEventListener(e,()=>{if(noClic===Infinity)noClic=performance.now()},true);
function soltarTarjeta(){if(!toqueT)return;clearTimeout(toqueT.reloj);toqueT.d.t.classList.remove('desliza','aderecha','lista');toqueT.d.t.style.removeProperty('--dx');toqueT=null}
document.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'||e.button||eligiendo)return;const d=tarjetaDe(e);if(!d||d.t.closest('#semanario'))return;
  soltarTarjeta();toqueT={d,x:e.clientX,y:e.clientY,dx:0,id:e.pointerId,quieta:!!d.t.closest('#kanban')};toqueT.reloj=setTimeout(()=>{const y=toqueT?.d;soltarTarjeta();if(y){noClic=Infinity;vibrar(15);opcionesRapidas(y)}},550);
});
document.addEventListener('pointermove',e=>{
  const q=toqueT;if(!q||e.pointerId!==q.id)return;const dx=e.clientX-q.x,dy=e.clientY-q.y;
  if(Math.hypot(dx,dy)>10)clearTimeout(q.reloj);
  if(q.quieta||!q.va&&(Math.abs(dy)>12||Math.abs(dx)<14)){if(Math.abs(dy)>12&&!q.va)soltarTarjeta();return}
  q.va=true;q.dx=Math.max(-130,Math.min(130,dx));const t=q.d.t;t.classList.add('desliza');t.classList.toggle('aderecha',dx>0);t.classList.toggle('lista',Math.abs(q.dx)>=95);t.style.setProperty('--dx',q.dx+'px');
});
document.addEventListener('pointerup',e=>{
  const q=toqueT;if(!q||e.pointerId!==q.id)return;soltarTarjeta();if(!q.va)return;noClic=performance.now();
  if(Math.abs(q.dx)>=95)ir('',q.dx>0?'tel:+'+celular(q.d.x.telefono):q.d.o?avisarOrden(q.d.o):avisar(q.d.v)).click();
});
document.addEventListener('pointercancel',soltarTarjeta);
document.addEventListener('contextmenu',e=>{const d=tarjetaDe(e);if(!d||d.t.closest('#semanario'))return;e.preventDefault();if(e.pointerType==='mouse'&&!eligiendo)opcionesRapidas(d)});
document.addEventListener('click',e=>{
  if(e.target.closest?.('.tarjeta')&&performance.now()-noClic<600){e.preventDefault();e.stopPropagation();return}
  if(!eligiendo)return;const t=e.target.closest?.('#ordenes .tarjeta[data-orden]');if(!t)return;
  e.preventDefault();e.stopPropagation();const id=t.dataset.orden;elegidas[elegidas.has(id)?'delete':'add'](id);pintarElegidas();
},true);

// ---------- Cambiar varias órdenes a la vez ----------
let eligiendo=false;const elegidas=new Set();
function escogerVarias(si,id){eligiendo=si;elegidas.clear();if(id){elegidas.add(id);ver('taller')}pintarElegidas()}
function pintarElegidas(){
  const l=ordenes.filter(o=>elegidas.has(o.id));document.body.classList.toggle('eligiendo',eligiendo);$('#varias').hidden=!eligiendo;$('#escogervarias').hidden=rol==='tecnico'||eligiendo;$('#archivarviejo').hidden=rol==='tecnico'||eligiendo;
  document.querySelectorAll('#ordenes .tarjeta[data-orden]').forEach(t=>{if(eligiendo)t.setAttribute('aria-pressed',elegidas.has(t.dataset.orden));else t.removeAttribute('aria-pressed')});
  if(!eligiendo)return;
  const n=l.length,cambia=(titulo,campo,nota)=>formulario(titulo,[campo],d=>cambiarVarias(l,d),{boton:`Cambiar ${n}`,nota}),b=(t,f)=>{const x=boton(t,f);x.disabled=!n;return x};
  $('#varias').replaceChildren(el('b',{role:'status',textContent:n?`${n} ${n===1?'orden escogida':'órdenes escogidas'}`:'Toque las órdenes que quiere cambiar'}),el('div',{className:'par ajusta'},
    b('Etapa',()=>l.some(o=>!enTaller(o))?tostar('Hay órdenes entregadas o anuladas. Quítelas para cambiar la etapa.'):cambia('Cambiar la etapa',['estado','Nueva etapa','lista',{de:Object.fromEntries(PASOS.slice(0,4).map(p=>[p,TALLER[p]])),valor:l[0].estado}],'A los clientes que activaron los avisos les llega uno.')),
    b('Técnico',()=>cambia('Cambiar el técnico',['tecnico_id','Técnico responsable','lista',{de:gente(),vacio:'Sin asignar',valor:''}])),b('Prioridad',()=>cambia('Cambiar la prioridad',['prioridad','Prioridad','lista',{de:PRIORIDAD,valor:'normal'}])),
    b(l.some(o=>o.archivada)?'Sacar del archivo':'Archivar',()=>{const saca=l.some(o=>o.archivada);if(!saca&&l.some(enTaller))return tostar('Solo se archivan órdenes entregadas o anuladas.');intentar(()=>cambiarVarias(l,{archivada:!saca}),saca?'Volvieron a la lista.':'Archivadas. No se borró nada.')}),
    boton('Terminar',()=>escogerVarias(false))));
}
async function cambiarVarias(l,d){
  const van=l.filter(o=>Object.entries(d).some(([k,v])=>o[k]!==v));if(!van.length)throw noVale('Ya estaban así.');if(van.length>100)throw noVale('Escoja máximo 100 a la vez.');
  const r=await api('PATCH',`/rest/v1/ordenes?id=in.(${van.map(o=>o.id).join(',')})`,d);if(!r.length)throw Object.assign(new Error('sin_permiso'),{estado:403});
  const m=new Map(r.map(o=>[o.id,o]));ordenes=ordenes.map(o=>m.get(o.id)||o);elegidas.clear();tostar(`${r.length} ${r.length===1?'orden cambiada':'órdenes cambiadas'}.`);
}
$('#escogervarias').addEventListener('click',()=>escogerVarias(true));
$('#archivarviejo').addEventListener('click',()=>{
  const viejas=m=>ordenes.filter(o=>!enTaller(o)&&!o.archivada&&(o.entregada_en||o.creada_en)<masMeses(HOY(),-m));
  formulario('Archivar lo antiguo',[['meses','Órdenes cerradas hace más de','lista',{de:Object.fromEntries([3,6,12,24].map(m=>[m,`${m} meses (${viejas(m).length})`])),valor:12}]],async d=>{
    const l=viejas(+d.meses).filter(o=>!(o.valor>0&&o.estado!=='anulado'&&o.valor>abonado(o.id)));if(!l.length)throw noVale('No hay órdenes tan antiguas sin saldo pendiente.');
    let n=0;for(let i=0;i<l.length;i+=100){const s=l.slice(i,i+100),r=await api('PATCH',`/rest/v1/ordenes?id=in.(${s.map(o=>o.id).join(',')})`,{archivada:true}),m=new Map(r.map(o=>[o.id,o]));n+=r.length;ordenes=ordenes.map(o=>m.get(o.id)||o)}
    tostar(`${n} archivadas. Véalas en Estado: «Archivadas».`);
  },{boton:'Archivar',nota:'No se borra nada: salen de la lista y se ven escogiendo «Archivadas». Las que tienen saldo por cobrar no se archivan.'});
});

// ---------- Orden e inventario al lado, en pantallas anchas ----------
const cabeLado=matchMedia('(min-width:1100px)');
function alLado(si){
  const id=ordenAbierta;document.body.classList.toggle('allado',si);
  if(si){T.close();document.body.classList.add('allado');ver('inventario');scrollTo(0,0);fichaOrden(id)}
}
$('#allado').addEventListener('click',()=>document.body.classList.contains('allado')?T.close():alLado(true));
cabeLado.addEventListener('change',()=>{if(!cabeLado.matches&&document.body.classList.contains('allado'))T.close()});

// ---------- Atajos de teclado ----------
const ATAJOS=[['R','Recibir un equipo','recepcion'],['V','Vender','venta'],['T','Taller','taller'],['A','Agenda','agenda'],['I','Inventario','inventario'],['C','Clientes','clientes'],['P','Pendientes','porvencer']];
const buscadorDe=()=>document.querySelector(`#${vista} input[type=search]`);
function verAtajos(){detalle('Atajos de teclado',[...ATAJOS.filter(a=>menuDe().includes(a[2])).map(([k,t])=>['Alt + '+k,t]),['Alt + B','Buscar en esta pantalla'],['Ctrl + Z','Deshacer lo último'],['Esc','Cerrar una ventana'],['?','Ver esta lista']],[])}
addEventListener('keydown',e=>{
  if(!rol||$('#panel').hidden)return;const escribe1=e.target.closest?.('input,textarea,select');
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&!escribe1&&ultimoCambio){e.preventDefault();deshacer();return}
  if(document.querySelector('dialog:modal'))return;
  if(e.key==='?'&&!escribe1){e.preventDefault();verAtajos();return}
  if(!e.altKey||e.ctrlKey||e.metaKey)return;
  const k=e.code.replace('Key',''),a=ATAJOS.find(x=>x[0]===k);
  if(k==='B'){const b=buscadorDe();e.preventDefault();b?.focus();b?.select()}
  else if(a&&menuDe().includes(a[2])){e.preventDefault();ver(a[2]);scrollTo(0,0)}
});
// Accesos directos del icono: /panel?ir=recepcion
let destinoIcono=new URLSearchParams(location.search).get('ir');
function abrirDestino(){if(!destinoIcono||!rol)return;const v=destinoIcono;destinoIcono=null;history.replaceState(null,'',location.pathname+location.hash);if(v==='compartido'){abrirCompartido();return}if(menuDe().includes(v)&&!['asistente','hacerinforme'].includes(v)){vista=v;ver(v)}}

// ---------- Favoritos y su propio inicio ----------
const nombreVista=v=>document.querySelector(`nav details [data-vista="${v}"]`)?.textContent.trim(),vistasMias=()=>menuDe().filter(v=>nombreVista(v));
const FAV=el('div',{className:'favoritos',hidden:true});MN.querySelector('details').before(FAV);
function pintarFavoritos(){
  const l=(APARATO.favoritos||[]).filter(v=>menuDe().includes(v)&&nombreVista(v));FAV.hidden=!l.length;
  FAV.replaceChildren(...l.length?[el('p',{textContent:'Favoritos'}),...l.map(v=>{const b=document.querySelector(`nav details [data-vista="${v}"]`).cloneNode(true);b.removeAttribute('id');b.onclick=()=>{ver(v);if(MN.matches(':popover-open'))MN.hidePopover();scrollTo(0,0)};if(v===vista)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');return b})]:[]);
}
const TARJETAS={atender:'Por atender',cifrasinicio:'Cifras del periodo',recientesp:'Pedidos recientes',recientes:'Equipos recientes',pendientes:'Visitas por confirmar',dehoy:'Visitas de hoy'};
const cajaInicio=k=>['atender','cifrasinicio'].includes(k)?$('#'+k):$('#'+k).closest('.caja');
function pintarMiInicio(){for(const k in TARJETAS)cajaInicio(k).classList.toggle('escondida',(APARATO.oculta||[]).includes(k))}
const escogerDe=(titulo,l,marcadas,guardar,x)=>formulario(titulo,Object.entries(l).map(([k,t])=>[k,t,'si',{valor:marcadas.includes(k)}]),async d=>guardar(Object.keys(d).filter(k=>d[k])),x);

// ---------- Color de los botones ----------
const TINTE={'':'Amarillo TODOHIDRAULICOS',azul:'Azul',verde:'Verde',naranja:'Naranja',celeste:'Celeste'};
function pintarTinte(){for(const k in TINTE)if(k)document.documentElement.classList.toggle('tinte-'+k,APARATO.tinte===k)}
pintarTinte();pintarMiInicio();

// ---------- Avisos a su gusto ----------
const AVISA={visita:['Visitas nuevas por confirmar','todas'],pendientes:['Pendientes del día','porvencer'],informe:['Informe del mes','analisis'],actualizacion:['Versión nueva del panel','ajustes']};
async function misAvisos(){
  const s=await verPush();if(!s){detalle('Qué avisos recibir',[],[boton('Activar avisos',()=>{X.close();$('#avisos').click()},'fuerte')],el('p',{textContent:'Este celular no tiene los avisos activados.'}));return}
  let f;try{[f]=await api('GET','/rest/v1/suscripciones?select=*&destino=eq.'+encodeURIComponent(s.endpoint))}catch(x){tostar(mensaje(x));return}
  if(!f){tostar('Quite los avisos y actívelos de nuevo en este celular.');return}
  const callado=f.callado_hasta&&new Date(f.callado_hasta)>new Date(),ma=new Date(suma(HOY(),1)+'T07:00:00-05:00'),lu=new Date(suma(HOY(),(8-(new Date(HOY()).getUTCDay()||7))||7)+'T07:00:00-05:00');
  formulario('Qué avisos recibir',[...Object.entries(AVISA).filter(([k])=>k!=='informe'||jefe()).map(([k,[t]])=>[k,t,'si',{valor:!f.no_quiere.includes(k)}]),['noche','También de noche (9 p. m. a 6 a. m.)','si',{valor:f.de_noche}],
    ['calla','Silenciar todo','lista',{de:{'':callado?'Dejarlo como está':'No silenciar',...callado&&{ya:'Volver a recibirlos'},1:'Por 1 hora',4:'Por 4 horas',manana:'Hasta mañana a las 7',lunes:'Hasta el lunes a las 7'},valor:''}]],async d=>{
    const no=Object.keys(AVISA).filter(k=>k in d&&!d[k]),h={ya:null,1:new Date(Date.now()+36e5),4:new Date(Date.now()+4*36e5),manana:ma,lunes:lu}[d.calla];
    const n=await api('PATCH','/rest/v1/suscripciones?id=eq.'+f.id,{no_quiere:no,de_noche:d.noche,...h!==undefined&&{callado_hasta:h}});if(!n.length)throw Object.assign(new Error('sin_permiso'),{estado:403});tostar('Avisos guardados en este celular.');
  },{todos:true,nota:callado?`Está en silencio hasta ${momento(f.callado_hasta)}.`:'Solo cambia los avisos de este celular.'});
}
async function avisosViejos(){
  try{const l=await api('GET','/rest/v1/avisos_enviados?select=*&order=id.desc&limit=60');
    detalle('Avisos anteriores',[],[],el('div',{className:'lista'},...l.length?l.map(a=>fichita(AVISA[a.clase][0],'',momento(a.en),...menuDe().includes(AVISA[a.clase][1])?[boton('Ver',()=>{X.close();ver(AVISA[a.clase][1]);scrollTo(0,0)})]:[])):[vacio('Todavía no hay avisos.')]));
  }catch(x){tostar(mensaje(x))}
}

// ---------- Pasar los pendientes de una persona a otra ----------
function pasarPendientes(){
  const g=gente(),suyos=id=>({ordenes:ordenes.filter(o=>enTaller(o)&&o.tecnico_id===id),visitas:visitas.filter(v=>viva(v)&&v.fecha>=HOY()&&v.responsable_id===id),fichas:fichas.filter(f=>['tarea','subtrabajo','torno'].includes(f.tipo)&&f.estado==='activa'&&f.persona_id===id)}),n=id=>{const s=suyos(id);return s.ordenes.length+s.visitas.length+s.fichas.length};
  const con=Object.fromEntries(Object.entries(g).filter(([id])=>n(id)).map(([id,t])=>[id,`${t} (${n(id)})`]));
  if(!Object.keys(con).length){tostar('Nadie tiene pendientes asignados.');return}
  formulario('Pasar pendientes',[['de','De quién','lista',{de:con}],['a','A quién','lista',{de:g}],['ordenes','Equipos del taller','si',{valor:true}],['visitas','Visitas que faltan','si',{valor:true}],['fichas','Tareas','si',{valor:true}]],async d=>{
    if(d.de===d.a)throw noVale('Escoja dos personas distintas.');const s=suyos(d.de);let k=0;
    for(const [t,c] of [['ordenes','tecnico_id'],['visitas','responsable_id'],['fichas','persona_id']]){if(!d[t])continue;for(let i=0;i<s[t].length;i+=100){const r=await api('PATCH',`/rest/v1/${t}?id=in.(${s[t].slice(i,i+100).map(x=>x.id).join(',')})`,{[c]:d.a});k+=r.length}}
    if(!k)throw noVale('No había nada para pasar.');quitarDeshacer();await cargar();tostar(`${k} ${k===1?'pendiente pasó':'pendientes pasaron'} a ${g[d.a]}.`);
  },{boton:'Pasar',nota:'Para vacaciones o incapacidades. Lo que ya se terminó no cambia. Para devolverlos, haga lo mismo al revés.'});
}

// ---------- Ver como otro cargo: solo para mirar, no deja guardar ----------
let viendoComo=null;
function verComo(){
  formulario('Ver como otra persona',[['quien','Empleado','lista',{de:Object.fromEntries(equipo.filter(e=>e.id&&e.activo&&e.id!==miId).map(e=>[e.id,`${e.nombre||e.correo} · ${CARGOS[e.rol]||e.rol}`]))}]],async d=>{
    const e=equipo.find(x=>x.id===d.quien);if(!e)throw noVale('Todavía no hay más empleados.');
    viendoComo={cargo,rol,permisos,miId,miNombre,datos:[visitas,ordenes,pagos,cotizas,fichas,vista]};cargo=e.rol;rol=e.nivel||nivelDe(e.rol);permisos=e.permisos||null;miId=e.id;miNombre=e.nombre||'';
    if(rol==='tecnico'){ordenes=ordenes.filter(o=>o.tecnico_id===e.id);visitas=visitas.filter(v=>v.responsable_id===e.id);pagos=[];cotizas=[]}
    fichas=fichas.filter(f=>puedeVerla(f));$('#cinta').replaceChildren(el('span',{textContent:`Está viendo como ${e.nombre||e.correo} (${CARGOS[cargo]}). Aquí no se guarda nada.`}),boton('Volver a mi perfil',dejarDeVer,'fuerte'));vestirCargo();
  },{boton:'Ver',nota:'Muestra el menú y las listas que ve esa persona. Es solo para revisar: no se puede guardar nada.'});
}
const puedeVerla=f=>{const q=REGLA[f.tipo]?.quien;return rol==='administrador'?q!=='P'||f.persona_id===miId:q==='J'||q==='S'?false:q==='P'||q==='M'||q==='E'?f.persona_id===miId:rol==='recepcion'||q==='T'||q==='L'||['herramienta','compatible','plantilla','plano','kit','charla'].includes(f.tipo)||f.persona_id===miId};
function vestirCargo(){
  $('#cinta').hidden=!viendoComo;document.body.dataset.sin=Object.keys(PERMITE).filter(m=>!tiene(m)).join(' ');document.body.dataset.rol=rol;$('#rol').textContent=CARGOS[cargo];armarMenu();
  const l=menuDe();pintarNombre();pintar();ver(l.includes(vista)?vista:l.find(v=>!['asistente','hacerinforme'].includes(v)));scrollTo(0,0);
}
function dejarDeVer(){const y=viendoComo;if(!y)return;viendoComo=null;({cargo,rol,permisos,miId,miNombre}=y);[visitas,ordenes,pagos,cotizas,fichas,vista]=y.datos;vestirCargo();cargar().catch(()=>{})}

// ---------- Estado del sistema y espacio usado ----------
const pesoDe=b=>b<1048576?Math.ceil(b/1024)+' KB':b<1073741824?numero(Math.round(b/104857.6)/10)+' MB':numero(Math.round(b/1073741.824)/1000)+' GB';
async function estadoSistema(){
  const caja=el('div',{className:'lista'},vacio('Revisando…'));detalle('Estado del sistema',[],[boton('Revisar otra vez',estadoSistema)],caja);
  const mide=async(t,f)=>{const i=performance.now();try{const d=await f();return fichita(t,'Funciona',[d||`Respondió en ${numero(Math.round((performance.now()-i)/100)/10)} segundos`])}catch(x){const y=fichita(t,'Con falla',[x.texto||(x.estado?'Contestó con un error.':'No contestó.')]);y.classList.add('malo');return y}};
  const l=await Promise.all([mide('Internet y página',async()=>{const v=(await(await fetch('/todohidraulicos/panel/version.json',{cache:'no-store',signal:AbortSignal.timeout(8000)})).json()).version;return v===MIA?`Tiene la última versión: ${MIA}`:`Hay una versión nueva: ${v}. Se actualiza sola.`}),mide('Base de datos',()=>api('POST','/rest/v1/rpc/mi_nombre',{}).then(()=>'')),
    mide('Fotos y videos',()=>api('GET','/storage/v1/object/authenticated/equipos/00000000-0000-0000-0000-000000000000/1.jpg').catch(x=>{if(!(x.estado>=400&&x.estado<500))throw x})),mide('Avisos al celular',()=>api('GET','/functions/v1/avisos').then(()=>conPush?'Activados en este celular':'Funcionan, pero no están activados en este celular')),
    mide('Trabajo sin internet',async()=>{if(!boveda)throw noVale('Salga y entre de nuevo para prepararlo.');return porSubir.length?`Hay ${porSubir.length} registros por subir`:'Listo. No hay nada por subir.'})]);
  if(jefe()&&!permisos)try{
    const s=await api('POST','/rest/v1/rpc/espacio_usado',{}),a=Object.values(s.archivos),b=a.reduce((n,x)=>n+x.bytes,0),TB={equipos:'Fotos de equipos',videos:'Videos',trabajos:'Antes y después',productos:'Fotos de productos',fallas:'Capturas de fallas'};
    const barra=(t,n,max,d)=>{const m=el('meter',{min:0,max,high:max*.8,value:Math.min(n,max)});m.setAttribute('aria-label',t);const f=fichita(t,`${pesoDe(n)} de ${pesoDe(max)}`,d);f.append(m);return f};
    l.push(barra('Datos',s.base,524288000,'Órdenes, clientes, ventas y copias automáticas'),barra('Archivos',b,1073741824,Object.entries(s.archivos).map(([k,x])=>`${TB[k]||k}: ${x.n} (${pesoDe(x.bytes)})`)),el('p',{className:'nota',textContent:'Los límites son los del plan gratis de Supabase. Al pasar del 80 % conviene revisar.'}));
  }catch{/* sin este dato igual se muestra lo demás */}
  caja.replaceChildren(...l);
}

// ---------- Reportar una falla de la aplicación ----------
function reportarFalla(){
  const foto=el('input',{type:'file',accept:'image/*'});
  formulario('Reportar una falla',[['titulo','Qué pasó','texto',{req:true,guia:'No me deja guardar una venta'}],['detalle','Qué estaba haciendo','largo',{max:600}]],async d=>{
    let ruta=null;if(foto.files[0]){ruta=`${miId}/${crypto.randomUUID()}.jpg`;let j;try{j=await reducir(foto.files[0])}catch{throw noVale('No se pudo abrir esa imagen. Pruebe con otra.')}await api('POST','/storage/v1/object/fallas/'+ruta,j)}
    await guardarFicha(null,{tipo:'fallaapp',titulo:d.titulo.padEnd(2,'.'),persona_id:miId,datos:{detalle:d.detalle,foto:ruta,pantalla:nombreVista(vista)||vista,version:MIA,aparato:`${innerWidth}×${innerHeight} · ${/Android/.test(navigator.userAgent)?'Android':/iPhone|iPad/.test(navigator.userAgent)?'iPhone':'Computador'}`}});
    tostar('Reporte enviado a administración. Gracias.');
  },{boton:'Enviar reporte',nota:'Tome una captura de la pantalla y agréguela aquí. Si se ven datos de clientes, tápelos antes.'});
  $('#campos').append(el('label',{},'Captura de pantalla (opcional)',foto));
}
async function verCaptura(ruta){
  try{const c=await dibujar(await api('GET','/storage/v1/object/authenticated/fallas/'+ruta),1000);c.setAttribute('role','img');c.setAttribute('aria-label','Captura de la falla');c.className='captura-falla';detalle('Captura de la falla',[],[],c)}catch(x){tostar(mensaje(x))}
}

// ---------- Todo esto se maneja desde Ajustes ----------
function pintarComodo(){
  if(!rol)return;pintarFavoritos();pintarMiInicio();pintarElegidas();$('#allado').hidden=!cabeLado.matches||!menuDe().includes('inventario');
  if(vista!=='ajustes')return;
  const o=(t,d,f)=>{const b=el('button',{type:'button',onclick:f},el('span',{},el('b',{textContent:t}),el('small',{textContent:d})));return b},caja=(t,...l)=>[el('h2',{textContent:t}),el('div',{className:'caja filas sinicono'},...l.filter(Boolean))];
  const nf=(APARATO.favoritos||[]).length,no=(APARATO.oculta||[]).length;
  $('#comodo').replaceChildren(...caja('A su gusto',
    o('Favoritos del menú',nf?`Tiene ${nf}. Salen de primeros en el menú`:'Las cinco pantallas que más usa, de primeras',()=>escogerDe('Favoritos del menú',Object.fromEntries(vistasMias().map(v=>[v,nombreVista(v)])),APARATO.favoritos||[],l=>{if(l.length>5)throw noVale('Escoja máximo 5.');guardarGusto({favoritos:l});tostar('Favoritos guardados.')},{nota:'Escoja máximo 5. Se guardan en este aparato.'})),
    menuDe().includes('resumen')&&o('Armar mi inicio',no?`Tiene ${no} ${no===1?'tarjeta escondida':'tarjetas escondidas'}`:'Escoja qué tarjetas ver en Resumen',()=>escogerDe('Armar mi inicio',TARJETAS,Object.keys(TARJETAS).filter(k=>!(APARATO.oculta||[]).includes(k)),l=>{guardarGusto({oculta:Object.keys(TARJETAS).filter(k=>!l.includes(k))});tostar('Listo.')},{nota:'Encienda lo que quiere ver. Se guarda en este aparato.',todos:true})),
    o('Color de los botones',TINTE[APARATO.tinte||''],()=>formulario('Color de los botones',[['tinte','Color','lista',{de:TINTE,valor:APARATO.tinte||''}]],async d=>{guardarGusto({tinte:d.tinte||''});pintarTinte()})),
    'vibrate' in navigator&&(()=>{const di=()=>APARATO.quieto?'Apagado':'Encendido',b=o('Vibrar al guardar',di(),()=>{guardarGusto({quieto:!APARATO.quieto});vibrar(40);b.setAttribute('aria-checked',!APARATO.quieto);b.querySelector('small').textContent=di()});b.setAttribute('role','switch');b.setAttribute('aria-checked',!APARATO.quieto);b.append(el('span',{className:'sw','aria-hidden':'true'}));return b})(),
    o('Atajos de teclado','Para trabajar más rápido en el computador',verAtajos)),
    ...caja('Avisos',o('Qué avisos recibir','Escoja cuáles y silencie por horas',misAvisos),o('Avisos anteriores','Los últimos que mandó el sistema',avisosViejos),APP>=4&&o('Tarjeta del celular','Vea el taller sin abrir la aplicación',ajustesTarjeta)),
    ...caja('Control',jefe()&&o('Pasar pendientes','De una persona a otra, por vacaciones o incapacidad',pasarPendientes),cargo==='administrador'&&!viendoComo&&o('Ver como otra persona','Revise qué puede mirar cada empleado',verComo),
      o('Estado del sistema','Mire si todo está funcionando y cuánto espacio queda',estadoSistema),o('Reportar una falla','Algo no funciona: cuéntelo con una captura',reportarFalla),jefe()&&deTipo('fallaapp').length>0&&o('Fallas reportadas',`${deTipo('fallaapp').length} por responder`,()=>abrirLista('fallaapp'))));
}
MODULOS.push([pintarComodo,[]]);
;
// ===== panel/charlas.js
// Chat de la página: los clientes que esperan, contestarles y ver cómo califican al asistente
let charlasP=[],notasP={},charlaAbierta=null,relojCharla=null,avisadas=new Set(),vuelta=0;
const atiendeChat=()=>!!sesion&&!viendoComo&&!desconectado&&rol!=='tecnico'&&menuDe().includes('buzon'),disponible=()=>APARATO.chat!==false;
const hace=t=>{const m=Math.floor((Date.now()-new Date(t))/6e4);return m<1?'hace un momento':m<60?`hace ${m} min`:momento(t)};
function sonarChat(){try{sonido??=new AudioContext();for(const [f,d] of [[660,0],[880,.16]]){const o=sonido.createOscillator(),g=sonido.createGain();o.frequency.value=f;g.gain.setValueAtTime(.12,sonido.currentTime+d);g.gain.exponentialRampToValueAtTime(.001,sonido.currentTime+d+.3);o.connect(g).connect(sonido.destination);o.start(sonido.currentTime+d);o.stop(sonido.currentTime+d+.3)}}catch{/* sin sonido en este aparato */}vibrar([80,60,80])}
async function traerCharlas(){
  clearTimeout(relojCharla);const mia=++vuelta;
  if(atiendeChat()&&!$('#panel').hidden)try{
    const r=await api('POST','/rest/v1/rpc/chat_panel',{p_disponible:disponible()});if(mia!==vuelta)return;
    charlasP=Array.isArray(r?.charlas)?r.charlas:[];notasP=r||{};
    const nuevas=charlasP.filter(c=>!c.cerrada_en&&!c.tomada_en&&!avisadas.has(c.id));nuevas.forEach(c=>avisadas.add(c.id));
    if(nuevas.length&&disponible()){sonarChat();tostar(`${nuevas[0].nombre} quiere hablar en el chat de la página.`)}
    pintarCharlas();if(charlaAbierta)await leerCharla();
  }catch{/* sin conexión: vuelve a intentar */}
  relojCharla=setTimeout(traerCharlas,charlaAbierta?4000:vista==='buzon'||charlasP.some(c=>!c.cerrada_en)?8000:25000);
}
function pintarCharlas(){
  const n=charlasP.filter(c=>!c.cerrada_en&&!c.tomada_en).length,b=document.querySelector('nav [data-vista=buzon]');let g=b.querySelector('.cuenta');if(!n)g?.remove();else{g??=b.appendChild(el('span',{className:'cuenta'}));g.textContent=n;g.setAttribute('aria-label',`${n} en el chat`)}
  if(vista!=='buzon')return;const caja=$('#charlas');caja.hidden=!atiendeChat();if(caja.hidden)return;
  const ab=charlasP.filter(c=>!c.cerrada_en).reverse(),ya=charlasP.filter(c=>c.cerrada_en),x=notasP.notas||{},u=notasP.util||{};
  const f=c=>fichita(c.nombre,c.cerrada_en?c.nota?c.nota+' de 5':'Terminada':c.tomada_en?'Hablando':'Esperando',[c.ultimo&&(c.ultimo.cliente?'':'Taller: ')+c.ultimo.texto,`${c.cerrada_en?'Terminó':'Llegó'} ${hace(c.cerrada_en||c.creada_en)}${c.atiende?' · '+nombreDe(c.atiende):''}${!c.cerrada_en&&!c.conectado?' · Ya no está en la página':''}`],boton(c.cerrada_en?'Leer':c.tomada_en?'Seguir la charla':'Atender',()=>abrirCharla(c.id),c.cerrada_en||c.tomada_en?'':'fuerte'));
  caja.replaceChildren(el('h2',{textContent:'Chat de la página'}),conInterruptor(el('input',{type:'checkbox',className:'destello',checked:disponible(),onchange:e=>{guardarGusto({chat:e.target.checked});tostar(e.target.checked?'Los clientes ya pueden hablar con usted.':'Los clientes no le pueden escribir por el chat.');traerCharlas()}}),'Puedo atender el chat mientras tenga el panel abierto'),
    el('div',{className:'lista'},...ab.length?ab.map(f):[vacio('Nadie está esperando en el chat.')]),
    el('p',{className:'nota',textContent:[x.n?`Nota del chat: ${numero(+x.promedio)} de 5, con ${x.n} ${+x.n===1?'calificación':'calificaciones'}`:'Todavía nadie ha calificado el chat',(+u.si||+u.no)&&`Al ${Math.round(100*u.si/(+u.si+ +u.no))} % le sirvió la respuesta del asistente`,`La IA respondió ${notasP.ia_hoy||0} preguntas en las últimas 24 horas`].filter(Boolean).join('. ')+'.'}),
    ...ya.length?[el('details',{},el('summary',{textContent:`Charlas terminadas esta semana (${ya.length})`}),el('div',{className:'lista'},...ya.slice(0,30).map(f)))]:[]);
}
function abrirCharla(id){
  const c=charlasP.find(x=>x.id===id);if(!c)return;
  const l=el('div',{className:'hilo',role:'log','aria-label':'Conversación con '+c.nombre,tabIndex:0}),t=el('textarea',{rows:2,maxLength:600,id:'respuestachat'}),err=el('p',{className:'error',role:'alert'}),viva=!c.cerrada_en;
  const manda=async(texto,cerrar=false)=>{err.textContent='';try{await api('POST','/rest/v1/rpc/chat_responder',{p_id:id,p_texto:texto||null,p_cerrar:cerrar});if(texto)t.value='';if(cerrar){X.close();tostar('Charla terminada.')}await traerCharlas()}catch(e){err.textContent={otra_persona:'Otra persona ya la está atendiendo.',cerrada:'El cliente ya terminó la charla.'}[e.message]||{otra_persona:'Otra persona ya la está atendiendo.',cerrada:'El cliente ya terminó la charla.'}[e.codigo]||mensaje(e)}};
  const envia=el('form',{className:'responde',onsubmit:e=>{e.preventDefault();const v=t.value.trim();if(v)manda(v)}},el('label',{},'Su respuesta',t),el('div',{className:'par'},...['¡Hola! Ya le ayudo.','¿Me envía una foto por WhatsApp al 315 854 0467?'].map(x=>boton(x,()=>{t.value=x;t.focus()}))),el('button',{type:'submit',className:'fuerte',textContent:'Enviar'}));
  t.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&matchMedia('(pointer:fine)').matches){e.preventDefault();envia.requestSubmit()}});
  detalle(c.nombre,[],viva?[boton('Terminar la charla',()=>manda('',true))]:[],l,...viva?[envia,err]:[]);charlaAbierta={id,ultimo:0,l};if(viva&&!c.tomada_en)manda('');else traerCharlas();if(viva)t.focus();
}
async function leerCharla(){
  const a=charlaAbierta;if(!a||!X.open||!a.l.isConnected){charlaAbierta=null;return}
  const m=await api('POST','/rest/v1/rpc/chat_leer',{p_id:a.id,p_desde:a.ultimo});if(charlaAbierta!==a||!Array.isArray(m))return;const suena=a.ultimo&&m.some(x=>x.cliente);
  for(const x of m){if(x.id<=a.ultimo)continue;a.ultimo=x.id;a.l.append(el('div',{className:x.cliente?'suyo':'mio'},el('p',{textContent:x.texto}),el('small',{textContent:`${x.cliente?'Cliente':nombreDe(x.autor)||'Taller'} · ${hace(x.en)}`})))}
  if(m.length)a.l.scrollTop=a.l.scrollHeight;if(suena)sonarChat();
  const c=charlasP.find(x=>x.id===a.id);if(c?.cerrada_en&&!a.fin){a.fin=true;const r=X.querySelector('.responde');if(r){r.remove();X.querySelector('.par').replaceChildren();a.l.append(vacio('La charla terminó.'))}}
}
X.addEventListener('close',()=>{charlaAbierta=null});
MODULOS.push([pintarCharlas,[]]);relojCharla=setTimeout(traerCharlas,4000);
;
// ===== panel/aplicacion.js
// Lo que solo tiene la aplicación instalada: fotos que llegan con «Compartir» y la tarjeta de la pantalla del celular

// ---------- Fotos que llegan desde la galería o WhatsApp ----------
// copia-sw.js las guarda en el celular por un momento; aquí se leen y se quitan de una vez
async function abrirCompartido(){
  let l=[];
  try{const c=await caches.open('th-compartido');for(const k of await c.keys()){const r=await c.match(k),b=await r.blob();l.push(new File([b],'foto',{type:r.headers.get('Content-Type')||b.type}));await c.delete(k)}}catch{/* este navegador no guarda copias */}
  if(!l.length){tostar('No llegó ninguna foto. Compártala otra vez.');return}
  const caja=el('div',{className:'fotos'}),puede=menuDe().includes('taller')||menuDe().includes('recepcion');
  const enOrden=()=>{X.close();setTimeout(()=>conOrden('¿En cuál orden la guarda?',async o=>{
    const f=(await Promise.all(l.map(x=>sellarFoto(x).catch(()=>null)))).filter(Boolean).map(foto=>({foto,lado:9}));
    if(!f.length){tostar('No se pudieron leer esas fotos. Use JPG o PNG.');return}
    tostar('Guardando…');await subirFotos(o.id,[...(faltan.get(o.id)||[]),...f]);tostar(faltan.get(o.id)?.length?'No subieron todas. Abra la orden y toque «Reintentar».':`Quedó en la orden ${ot(o)}.`);
  }),50)};
  const nuevo=()=>{X.close();ver('recepcion');scrollTo(0,0);recibirFotos(l)};
  if(!puede){tostar('Su perfil no guarda fotos en las órdenes.');return}
  detalle(l.length===1?'Llegó una foto':`Llegaron ${l.length} fotos`,[],[boton('Guardar en una orden',enOrden,'fuerte'),...menuDe().includes('recepcion')?[boton('Recibir un equipo nuevo',nuevo)]:[]],caja);
  for(const x of l)dibujar(x,500).then(c=>{c.setAttribute('role','img');c.setAttribute('aria-label','Foto compartida');caja.append(c)}).catch(()=>{});
}

// ---------- Tarjeta en la pantalla del celular ----------
// La aplicación 1.3 abre el panel con ?app=4. Se le mandan tres renglones como un aviso que ella no muestra: los escribe en la tarjeta
const APP=(()=>{try{const v=+new URLSearchParams(location.search).get('app');if(v>=4)sessionStorage.setItem('th-app',v);return +sessionStorage.getItem('th-app')||0}catch{return 0}})();
let tarjetaPuesta='',esperaTarjeta=0;
function renglonesTarjeta(){
  const l=[],h=HOY();
  if(menuDe().includes('taller')){const t=ordenes.filter(o=>!['entregado','anulado'].includes(o.estado));l.push(`Equipos en el taller: ${t.length}`,`Listos para entregar: ${t.filter(o=>o.estado==='listo').length}`)}
  if(menuDe().includes('agenda'))l.push(`Visitas de hoy: ${visitas.filter(v=>v.fecha===h&&v.estado==='confirmada').length}`);
  if(APARATO.tarjetaventas&&oficina())l.unshift(`Ventas de hoy: ${pesos(total(ventas().filter(v=>enBogota(v.creado_en)===h)))}`);
  return l.slice(0,4);
}
async function ponerTarjeta(l){
  if(APP<4||!('Notification' in window)||Notification.permission!=='granted')return;
  const t=l.join('\n');if(t===tarjetaPuesta)return;
  try{const r=await navigator.serviceWorker.getRegistration('/panel');if(!r?.active)return;tarjetaPuesta=t;await r.showNotification('Tarjeta',{body:t||'-',tag:'th-tarjeta',silent:true});for(const n of await r.getNotifications({tag:'th-tarjeta'}))n.close()}catch{tarjetaPuesta=''}
}
function pintarTarjeta(){if(APP<4||!rol||viendoComo||practica)return;clearTimeout(esperaTarjeta);esperaTarjeta=setTimeout(()=>rol&&ponerTarjeta(renglonesTarjeta()),1500)}
const borrarTarjeta=()=>{clearTimeout(esperaTarjeta);ponerTarjeta([])};
MODULOS.push([pintarTarjeta,[]]);
function ajustesTarjeta(){
  formulario('Tarjeta del celular',[...oficina()?[['ventas','Mostrar las ventas de hoy','si',{valor:!!APARATO.tarjetaventas}]]:[]],async d=>{
    if(await Notification.requestPermission()!=='granted')throw noVale('Dé permiso de avisos a la aplicación: sin eso no se puede escribir en la tarjeta.');
    guardarGusto({tarjetaventas:!!d.ventas});tarjetaPuesta='';pintarTarjeta();
  },{boton:'Usar la tarjeta',nota:'Para ponerla: deje el dedo en la pantalla de inicio del celular, toque «Widgets» y busque Todohidraulicos. Se actualiza cada vez que abre la aplicación. Cualquiera que vea su celular la puede leer.'});
}
;
// ===== panel/campana.js
// La campana: todo lo que pasó o espera respuesta, en una sola ventana. Sale de los datos ya cargados
const CM=$('#campana'),CV=$('#ventanavisos'),CLASEAVISO={todos:'Todos',accion:'Por atender',auto:'Automático'};
let claseAviso='todos',leidosDe='',leidos=new Set(),vistosAviso=null,avisosHoy=[],relojCampana=null;
// En el aparato solo queda un número por aviso leído, nunca el nombre del cliente
const numeroDe=t=>{let n=5381;for(let i=0;i<t.length;i++)n=(n*33^t.charCodeAt(i))>>>0;return n.toString(36)};
const irA1=v=>()=>{ver(v);scrollTo(0,0)};
function juntarAvisos(){
  const l=[],h=HOY(),semana=suma(h,-7),puede=menuDe(),de=(clase,icono,k,en,t,d,...b)=>l.push({clase,icono,k:numeroDe(k),en,t,d,b}),nuevo=t=>t&&enBogota(t)>=semana;
  if(tiene('visitas'))for(const v of visitas)if(rol==='tecnico'){if(v.estado==='confirmada'&&(v.fecha===h||proximoDia(h).includes(v.fecha)))de('novedad','agenda','mia'+v.id+v.fecha,v.fecha,`Visita ${v.fecha===h?'hoy':v.fecha===suma(h,1)?'mañana':'el lunes'}: ${v.nombre}`,`${HORAS[v.hora]} · ${v.lugar||v.equipo}`,boton('Ver la visita',()=>ficha(v.id)))}else if(v.estado==='solicitada'&&v.fecha>=h)de('accion','agenda','vis'+v.id,v.creada_en,`Visita por confirmar: ${v.nombre}`,`${largo(v.fecha)}, ${HORAS[v.hora]} · ${v.equipo}`,boton('Ver la visita',()=>ficha(v.id)));
  if(tiene('equipos'))for(const o of ordenes)if(enTaller(o)&&(rol!=='tecnico'||o.tecnico_id===miId)){
    const abre=()=>boton('Abrir '+ot(o),()=>fichaOrden(o.id));
    if(o.prioridad==='emergencia')de('accion','taller','eme'+o.id,o.creada_en,`Emergencia: ${o.equipo}`,`${ot(o)} · ${o.nombre}`,abre());
    else if(atrasada(o))de('accion','taller','atr'+o.id+o.prometida,o.prometida,`Entrega atrasada: ${o.equipo}`,`${o.nombre} · se prometió para el ${fechaDia(o.prometida)}`,abre());
    else if(o.creada_por!==miId&&nuevo(o.creada_en))de('novedad','recepcion','ent'+o.id,o.creada_en,`${rol==='tecnico'?'Equipo a su cargo':'Entró un equipo'}: ${o.equipo}`,`${ot(o)} · ${o.nombre}`,abre());
  }
  if(rol!=='tecnico'){
    if(puede.includes('buzon'))for(const q of pqr)if(q.estado==='nueva')de('accion','buzon','pqr'+q.id,q.creada_en,`${CLASEPQR[q.clase]}: ${q.nombre}`,q.mensaje,boton('Responder',()=>responderPqr(q)));
    for(const x of porVencer())if(x.f<=suma(h,3))de('accion','porvencer','ven'+x.t+x.f,x.f,x.t,[x.d,cuando(x.f)].filter(Boolean).join(' · '),...x.b.slice(0,2));
    if(tiene('dinero')){
      for(const c of cotizas)if(['aceptada','rechazada'].includes(c.estado)&&nuevo(c.respondida_en)){const o=ordenes.find(x=>x.id===c.orden_id);if(o)de('novedad','cartera','cot'+c.id+c.estado,c.respondida_en,`Cotización ${c.estado}: ${o.nombre}`,`${cz(c)} · ${pesos(c.total)}`,boton('Abrir '+ot(o),()=>fichaOrden(o.id)))}
      for(const p of pagos)if(!p.anulado_en&&p.creado_por!==miId&&nuevo(p.creado_en)){const o=ordenes.find(x=>x.id===p.orden_id);de('novedad','cartera','pag'+p.id,p.creado_en,`Entró un pago de ${pesos(p.valor)}`,[MEDIOS[p.medio],o&&`${ot(o)} · ${o.nombre}`].filter(Boolean).join(' · '),...o?[boton('Abrir '+ot(o),()=>fichaOrden(o.id))]:[])}
    }
    if(tiene('pedidos'))for(const p of pedidos)if(p.estado==='pendiente'&&p.creado_por!==miId&&nuevo(p.creado_en))de('novedad','pedidos','ped'+p.id,p.creado_en,`Pedido nuevo: ${p.cliente}`,`${pd(p)} · ${pesos(p.total)} · para el ${fechaDia(p.fecha)}`,boton('Ver pedidos',irA1('pedidos')));
    if(puede.includes('opiniones'))for(const c of calificaciones)if(nuevo(c.creado_en)){const o=ordenes.find(x=>x.id===c.orden_id);de(c.estrellas<4?'accion':'novedad','opiniones','cal'+c.id,c.creado_en,`${o?.nombre||'Un cliente'} calificó con ${c.estrellas} de 5`,c.comentario||'Sin comentario',boton('Ver opiniones',irA1('opiniones')))}
    if(puede.includes('arm'))for(const p of porLlamar().filter(p=>p.e!=='nuevo'&&p.interes!=='Bajo').slice(0,5))de('accion','arm','arm'+p.clave+p.para,h,`Toca hablarle a ${p.nombre}`,`${p.paso} · ${p.que||''}`,boton('Ver',irA1('arm')));
    if(puede.includes('automatico')){
      const m=mensajesListos().length;if(m)de('auto','automatico','msj'+h,h,`${m===1?'Un mensaje listo':m+' mensajes listos'} para clientes`,'Ya están escritos. Usted solo toca «Enviar».',boton('Ver mensajes',irA1('automatico')));
      for(const f of fichas)if(f.tipo==='bitacora'&&f.fecha>=semana)de('auto','automatico','bit'+f.id,f.creado_en,'Tareas hechas solas',[f.datos.gastos&&`Gastos anotados: ${f.datos.gastos}`,f.datos.compras&&`Productos pedidos: ${f.datos.compras}`,f.datos.extranos&&`Clientes a los que les dijo «lo extrañamos»: ${f.datos.extranos}`,...hizoArm(f.datos)].filter(Boolean).join(' · '),boton('Ver qué hizo',irA1('automatico')));
    }
    if(tiene('inventario')){const n=pedido().length;if(n)de('auto','inventario','inv'+h,h,`${n===1?'Un producto está':n+' productos están'} por acabarse`,pedido().slice(0,3).map(p=>p.nombre).join(', ')+(n>3?' y más':''),boton('Ver cuáles',()=>{$('#estadoinv').value='pedir';irA1('inventario')();pintarInventario()}))}
  }
  // Lo que todavía no llega se cuenta como de hoy; lo que tiene hora va antes de lo que solo tiene día
  const orden=x=>{const d=dias10(x.en);return (x.icono==='taller'&&x.t.startsWith('Emergencia:')?'9':'')+(d>=h?h+(x.en.length>10&&d===h?x.en:''):x.en)};
  return l.sort((a,b)=>orden(a)<orden(b)?1:-1);
}
function cargarLeidos(){
  if(leidosDe===miId)return;leidosDe=miId;vistosAviso=null;
  try{leidos=new Set(JSON.parse(localStorage.getItem('th-leidos:'+miId))||[])}catch{leidos=new Set()}
}
function guardarLeidos(){
  if(!miId||viendoComo||practica)return;
  const hay=new Set(avisosHoy.map(a=>a.k));try{localStorage.setItem('th-leidos:'+miId,JSON.stringify([...leidos].filter(k=>hay.has(k))))}catch{/* sin espacio, se marcan solo por ahora */}
}
function contarAvisos(){
  const n=avisosHoy.filter(a=>!leidos.has(a.k)).length,g=$('#cuantosavisos');
  g.hidden=!n;g.textContent=n>99?'99+':n;CM.setAttribute('aria-label',n?`Avisos: ${n} sin leer`:'Avisos');
  $('#sinleer').textContent=n>99?'99+':n;$('#sinleer').hidden=!n;$('#todoleido').disabled=!n;
}
function pintarCampana(){clearTimeout(relojCampana);relojCampana=setTimeout(()=>{
  if(!rol||!miId)return;
  cargarLeidos();avisosHoy=juntarAvisos();
  const antes=vistosAviso;vistosAviso=new Set(avisosHoy.map(a=>a.k));
  if(antes&&avisosHoy.some(a=>!antes.has(a.k)&&!leidos.has(a.k))&&!matchMedia('(prefers-reduced-motion:reduce)').matches)CM.querySelector('svg').animate([0,16,-13,9,-6,3,0].map(g=>({transform:`rotate(${g}deg)`})),{duration:900,easing:'ease-in-out'});
  contarAvisos();if(CV.matches(':popover-open')&&!CV.contains(document.activeElement))pintarVentana();
},120)}
function pintarVentana(){
  const h=HOY(),ayer=suma(h,-1),grupo=a=>{const d=dias10(a.en);return a.icono==='taller'&&a.t.startsWith('Emergencia:')?'Urgente':d>=h?'Hoy':d===ayer?'Ayer':'Antes'},caja=[];let va='';
  // Se muestran los más recientes de cada clase; el resto sigue en su sección
  const cuantos={},l=avisosHoy.filter(a=>(cuantos[a.clase]=(cuantos[a.clase]||0)+1)<=25);
  l.forEach((a,i)=>{
    const g=grupo(a);if(g!==va){va=g;caja.push(el('div',{className:'av-grupo'},el('div',{},el('h3',{textContent:g}))))}
    const nuevo=!leidos.has(a.k),dib=document.querySelector(`nav [data-vista=${a.icono}] svg`)?.cloneNode(true),d=dias10(a.en);
    const f=el('div',{className:`av av-${a.clase}${nuevo?' nuevo':''}`},el('article',{},el('span',{className:'av-dibujo'},...dib?[dib]:[]),el('div',{className:'av-texto'},el('b',{textContent:a.t}),el('small',{textContent:a.d}),a.en.length>10?el('small',{className:'av-hora',textContent:d===h?hace(a.en):momento(a.en)}):'',...a.b.length?[el('div',{className:'par'},...a.b)]:[]),el('i',{role:'img','aria-label':nuevo?'Sin leer':'Leído'})));
    f.dataset.k=a.k;f.dataset.clase=a.clase;f.style.setProperty('--i',Math.min(i,9));caja.push(f);
  });
  const mas=avisosHoy.length-l.length;if(mas)caja.push(el('p',{className:'nota av-mas',textContent:`Hay ${mas} más. Los encuentra en sus secciones.`}));
  $('#lavisos').replaceChildren(...caja);
  for(const b of $('#clasesaviso').children)b.lastChild.textContent=avisosHoy.filter(a=>b.dataset.clase==='todos'||a.clase===b.dataset.clase).length;
  escogerClase(claseAviso);contarAvisos();
}
// Lo que no es de esa pestaña se encoge y lo demás sube a ocupar su puesto
function escogerClase(c){
  claseAviso=c;let grupo=null,n=0;
  for(const b of $('#clasesaviso').children)b.setAttribute('aria-pressed',b.dataset.clase===c);
  $('#clasesaviso').style.setProperty('--p',Object.keys(CLASEAVISO).indexOf(c));
  for(const f of $('#lavisos').children){
    if(f.matches('.av-mas')){f.hidden=c!=='todos';continue}
    if(f.className.startsWith('av-grupo')){f.classList.add('fuera');grupo=f;continue}
    const si=c==='todos'||f.dataset.clase===c;f.classList.toggle('fuera',!si);if(si){n++;grupo.classList.remove('fuera')}
  }
  $('#sinavisos').hidden=!!n;
}
function leerAviso(k){leidos.add(k);const f=CV.querySelector(`[data-k="${k}"]`);f?.classList.remove('nuevo');f?.querySelector('i').setAttribute('aria-label','Leído');guardarLeidos();contarAvisos()}
function quitarCampana(){clearTimeout(relojCampana);if(CV.matches(':popover-open'))CV.hidePopover();avisosHoy=[];leidos=new Set();leidosDe='';vistosAviso=null;claseAviso='todos';contarAvisos()}
$('#clasesaviso').append(...Object.entries(CLASEAVISO).map(([k,t])=>{const b=boton('',()=>escogerClase(k));b.dataset.clase=k;b.append(t+' ',el('span'));return b}));
CV.addEventListener('beforetoggle',e=>{if(e.newState==='open'){cargarLeidos();avisosHoy=juntarAvisos();claseAviso='todos';CV.classList.add('entra');pintarVentana()}});
CV.addEventListener('toggle',e=>{if(e.newState==='open'){$('#lavisos').scrollTop=0;setTimeout(()=>CV.classList.remove('entra'),900)}});
// Tocar el botón de un aviso lo deja leído y cierra la ventana antes de abrir lo suyo
$('#lavisos').addEventListener('click',e=>{const f=e.target.closest('.av');if(!f)return;leerAviso(f.dataset.k);if(e.target.closest('button,a'))CV.hidePopover()},true);
$('#todoleido').addEventListener('click',()=>{for(const a of avisosHoy)leidos.add(a.k);CV.querySelectorAll('.nuevo').forEach(f=>{f.classList.remove('nuevo');f.querySelector('i').setAttribute('aria-label','Leído')});guardarLeidos();contarAvisos();$('#cerraravisos').focus()});
$('#ajustaravisos').addEventListener('click',()=>{CV.hidePopover();misAvisos()});
$('#cerraravisos').addEventListener('click',()=>CV.hidePopover());
MODULOS.push([pintarCampana,[]]);
;
// ===== panel/arm.js
// Agentes de venta (ARM): cada cliente queda en su etapa según lo último que pasó con él. Nadie mueve tarjetas ni escribe nada dos veces
const ETAPA={nuevo:'Nuevos',contacto:'Contactados',propuesta:'Con propuesta',ganado:'Ganados',perdido:'No se dio'};
const PQR_VENTA=['llamada','volumen','convenio','reserva','avisame','capacitacion','referido','credito','falla','recogida','video'];
const URGE=/urgent|emergencia|parad[ao]|varad[ao]|no prende|no arranca|hoy mismo|lo antes posible/;
const ETAPA_FICHA={Interesado:'contacto',Cotizado:'propuesta',Negociando:'propuesta',Ganada:'ganado',Perdida:'perdido'};
const marcaArm=(k,t)=>fichas.filter(f=>f.tipo==='enviado'&&f.estado==='activa'&&f.titulo===`${k}:${t}`).sort((a,b)=>a.creado_en<b.creado_en?1:-1)[0];
const habil=(f,n)=>{let d=f;while(n>0){d=suma(d,1);if(!cierraDia(d))n--}return d};
// Un producto pedido en la página se busca en el inventario
function hayDe(t){
  if(!tiene('inventario'))return '';
  const q=plano(t).trim();if(q.length<3)return '';
  const p=productos.find(x=>x.activo!==false&&(plano(rotulo(x))===q||x.codigo&&plano(x.codigo)===q))||productos.find(x=>x.activo!==false&&plano(rotulo(x)).includes(q));
  return p?p.existencia>0?`En inventario: ${cuanto(p.existencia,p)} de ${p.nombre}`:`Agotado: ${p.nombre}`:'';
}
function losProspectos(){
  const h=HOY(),m=new Map(),plata=tiene('dinero');
  const pon=(tel,nombre,s)=>{const t=celular(tel||'');if(t.length<7||!s.en)return;if(!m.has(t))m.set(t,{t,tel,nombre,s:[]});m.get(t).s.push({nombre,tel,...s})};
  for(const q of pqr)if(PQR_VENTA.includes(q.clase)){
    const d=q.datos||{},ref=q.clase==='referido'&&d.telefono;
    pon(ref?d.telefono:q.telefono,ref?d.nombre||'Recomendado':q.nombre,{e:q.estado==='nueva'?'nuevo':'contacto',en:q.creada_en,que:CLASEPQR[q.clase],mas:q.mensaje,grande:['volumen','convenio'].includes(q.clase),hay:d.producto&&hayDe(d.producto),paso:q.estado==='nueva'?'Responder':q.estado==='proceso'?'Terminar de responder':'Volver a preguntarle',para:q.estado==='nueva'?enBogota(q.creada_en):habil(enBogota(q.creada_en),2),abre:['Responder',()=>responderPqr(q)]});
  }
  if(tiene('visitas'))for(const v of visitas)if(v.estado!=='cancelada'&&(v.estado==='terminada'||v.fecha>=suma(h,-7)))pon(v.telefono,v.nombre,{e:v.estado==='solicitada'?'nuevo':'contacto',en:v.estado==='terminada'?v.fecha+'T17:00:00Z':v.creada_en,que:`Visita: ${v.equipo}`,mas:v.falla,paso:v.estado==='solicitada'?'Confirmar la visita':v.estado==='confirmada'?`Hacer la visita del ${fechaDia(v.fecha)}`:'Enviarle la cotización',para:v.estado==='solicitada'?enBogota(v.creada_en):v.estado==='confirmada'?v.fecha:habil(v.fecha,1),abre:['Ver la visita',()=>ficha(v.id)]});
  for(const o of ordenes){
    if(o.estado==='anulado')continue;
    const abre=['Abrir '+ot(o),()=>fichaOrden(o.id)],base={que:`${o.equipo} · ${ot(o)}`,mas:o.falla,abre,urge:o.prioridad!=='normal'&&!!o.prioridad};
    // De varias propuestas para la misma orden cuenta la que el cliente respondió; si no, la última
    const l=plata?cotizas.filter(c=>c.orden_id===o.id&&c.estado!=='reemplazada'):[],c=l.find(x=>x.estado==='aceptada')||l.sort((a,b)=>a.creada_en<b.creada_en?1:-1)[0];
    if(o.estado==='entregado')pon(o.telefono,o.nombre,{...base,e:c?.estado==='rechazada'?'perdido':'ganado',en:o.entregada_en||o.creada_en,valor:plata&&+o.valor||0});
    else if(!c)pon(o.telefono,o.nombre,{...base,e:'contacto',en:o.creada_en,paso:o.estado==='listo'?'Entregar el equipo':'Hacerle la cotización',para:habil(enBogota(o.creada_en),2)});
    else if(c.estado==='enviada'){const vence=suma(enBogota(c.creada_en),c.dias);pon(o.telefono,o.nombre,{...base,e:'propuesta',en:c.creada_en,valor:+c.total,vistas:c.vistas||0,cotiza:c,paso:vence<h?'Ya venció: hacerle otra':'Preguntarle qué decidió',para:vence<h?vence:habil(enBogota(c.creada_en),2)})}
    else pon(o.telefono,o.nombre,{...base,e:c.estado==='aceptada'?'ganado':'perdido',en:c.respondida_en||c.creada_en,valor:+c.total});
  }
  if(tiene('pedidos'))for(const p of pedidos)if(p.estado!=='anulado')pon(p.telefono,p.cliente,{e:'ganado',en:p.creado_en,que:pd(p),valor:+p.total||0,abre:['Ver pedidos',irA1('pedidos')]});
  for(const f of fichas)if(f.tipo==='oportunidad'&&f.estado!=='anulada'){const d=f.datos;pon(d.telefono,f.titulo,{e:ETAPA_FICHA[d.etapa]||(f.estado==='cerrada'?'perdido':'contacto'),en:f.creado_en,que:d.interes,valor:+d.valor||0,paso:d.paso||'Llamar',para:f.hasta||habil(enBogota(f.creado_en),2),abre:['Abrir lista',()=>abrirLista('oportunidad')]})}
  const antes=suma(h,-60),mes=suma(h,-30),r=[];
  for(const c of m.values()){
    c.s.sort((a,b)=>Date.parse(b.en)-Date.parse(a.en));
    // Manda lo último que pasó. Una solicitud sin responder va primero, aunque después haya comprado otra cosa
    const x=c.s.find(s=>s.e==='nuevo')||c.s[0],fin=x.e==='ganado'||x.e==='perdido';
    if(enBogota(x.en)<(fin?mes:antes))continue;
    const p={...x,clave:c.t,nombre:x.nombre,tel:x.tel,viene:c.s.filter(s=>s.e==='ganado').length,solo:true},toco=marcaArm('arm',c.t),no=marcaArm('armno',c.t);
    const tras=f=>f&&Date.parse(f.creado_en)>=Date.parse(x.en);
    if(!fin&&tras(no)){p.e='perdido';p.marca=no;p.en=no.creado_en;p.solo=false}
    else if(!fin&&tras(toco)){if(p.e==='nuevo')p.e='contacto';p.hablo=toco.creado_en;const d=habil(enBogota(toco.creado_en),2);if(!(p.para>d)){p.para=d;if(x.e==='nuevo')p.paso='Volver a escribirle'}}
    r.push(calificar(p,c));
  }
  return r;
}
// Qué tan cerca está de comprar. Son reglas a la vista, no una opinión: la tarjeta dice por qué
function calificar(p,c){
  let n=0;const por=[],mas=(k,t)=>{n+=k;por.push(t)},dias=diasEntre(enBogota(p.en),HOY());
  if(p.urge||URGE.test(plano(p.mas)))mas(2,'es urgente');
  if(p.grande)mas(2,'compra para empresa');
  if(p.valor>=5e6)mas(2,'valor alto');else if(p.valor>=1e6)mas(1,'buen valor');
  if(p.vistas>1)mas(2,`abrió la cotización ${p.vistas} veces`);else if(p.vistas)mas(1,'ya abrió la cotización');
  if(p.viene)mas(1,'ya ha comprado');
  if(c.s.filter(s=>diasEntre(enBogota(s.en),HOY())<=30).length>2)mas(1,'ha escrito varias veces');
  if(dias<=2)mas(1,'es reciente');else if(dias>20)mas(-1,'lleva más de 20 días');
  p.puntos=n;p.nivel=Math.max(1,Math.min(4,n+1));p.interes=p.nivel>=4?'Alto':p.nivel>=3?'Medio':'Bajo';p.por=por;return p;
}
const hizoArm=d=>[d.seguimientos&&`Cotizaciones recordadas al cliente: ${d.seguimientos}`,d.recordados&&`Clientes sin respuesta que le recordó al equipo: ${d.recordados}`];
const abierta1=p=>!['ganado','perdido'].includes(p.e),tocaYa=p=>abierta1(p)&&p.para<=HOY();
const porInteres=(a,b)=>b.puntos-a.puntos||(a.para<b.para?-1:1);
const porLlamar=(l=losProspectos())=>l.filter(tocaYa).sort((a,b)=>b.nivel-a.nivel||(b.e==='nuevo')-(a.e==='nuevo')||porInteres(a,b));
function textoArm(p){
  const T=`Hola, ${p.nombre}. Le escribimos de TODOHIDRAULICOS`;
  if(p.cotiza)return `${T}. ¿Pudo revisar la cotización ${cz(p.cotiza)} por ${pesos(p.valor)}? Si tiene alguna duda, se la resolvemos.`;
  return p.e==='nuevo'?`${T} por su solicitud. ¿Nos cuenta un poco más para ayudarle?`:`${T}. ¿En qué más le podemos ayudar con su equipo?`;
}
const anotarArm=(k,p)=>guardarFicha(null,{tipo:'enviado',titulo:`${k}:${p.clave}`,fecha:HOY(),datos:{}});
function tarjetaArm(p,corta){
  const b=[];
  if(abierta1(p)){
    const w=wa(p.tel,textoArm(p)),l=ir('Llamar','tel:+'+celular(p.tel));
    for(const x of [w,l])x.addEventListener('click',()=>{intentar(()=>anotarArm('arm',p),'Quedó anotado que ya le hablaron.')});
    w.classList.add('fuerte');b.push(w,l);
  }
  if(p.abre)b.push(boton(...p.abre));
  if(!corta&&abierta1(p))b.push(boton('Ya no le interesa',()=>intentar(()=>anotarArm('armno',p),'Pasó a «No se dio». Si vuelve a escribir, regresa solo.')));
  if(p.marca)b.push(boton('Volver a seguirlo',()=>intentar(()=>guardarFicha(p.marca,{estado:'cerrada'}),'Volvió a la lista.')));
  const f=fichita(p.nombre,p.valor&&tiene('dinero')?corto(p.valor):'',[p.que,p.hay,p.hablo&&`Le hablaron ${momento(p.hablo)}`],...b),nota=el('div',{className:'arm-interes'});
  if(abierta1(p)){
    const barras=el('i',{ariaHidden:'true'},...[1,2,3,4].map(k=>el('i',{className:k<=p.nivel?'si':''})));
    nota.append(el('span',{textContent:'Interés'}),barras,el('b',{textContent:p.interes}));
    f.querySelector('.cabeza').after(nota);
    const paso=el('p',{className:'arm-paso'+(p.para<HOY()?' tarde':'')},el('b',{textContent:p.paso}),el('span',{textContent:p.para<HOY()?`Debió ser el ${fechaDia(p.para)}`:p.para===HOY()?'Hoy':fechaDia(p.para)}));
    const donde=f.querySelector('.par');donde?donde.before(paso):f.append(paso);
    if(p.por.length)paso.before(el('small',{textContent:'Por qué: '+p.por.join(', ')+'.'}));
  }
  f.dataset.interes=p.interes;return f;
}
let verEtapa='nuevo',prospectosHoy=[];
function pintarArm(){
  if(vista!=='arm'||!rol||rol==='tecnico')return;
  const l=prospectosHoy=losProspectos(),h=HOY(),semana=suma(h,-7),abre=l.filter(abierta1),llamar=porLlamar(l),gan=l.filter(p=>p.e==='ganado'),per=l.filter(p=>p.e==='perdido');
  const valor=x=>total(x,p=>p.valor||0),plata=tiene('dinero'),cierra=gan.length+per.length?Math.round(gan.length/(gan.length+per.length)*100)+' %':'–';
  $('#cifrasarm').replaceChildren(...[[abre.length,'Oportunidades abiertas'],...plata?[[corto(valor(l.filter(p=>p.e==='propuesta'))),'En propuestas'],[corto(valor(gan)),'Ganado en 30 días']]:[[llamar.length,'Para hablarles hoy'],[gan.length,'Ganados en 30 días']],[cierra,'De los que decidieron, compraron']].map(([n,t])=>el('div',{},el('b',{textContent:n}),t)));
  $('#esc-crm').textContent=`${abre.length} ${abre.length===1?'cliente':'clientes'}`;
  $('#esc-arm').textContent=apagadaAuto('arm')?'En pausa':'Trabajando';
  $('#esc-erp').textContent=tiene('inventario')?`${numero(productos.filter(p=>p.activo!==false).length)} productos`:'Ventas';
  const bit=fichas.filter(f=>f.tipo==='bitacora'&&f.fecha>=semana),hizo=k=>total(bit,f=>+f.datos[k]||0),n=(k,u,v)=>`${numero(k)} ${k===1?u:v}`,va=v=>boton('Ver',irA1(v)),menu=menuDe();
  const llego=pqr.filter(q=>enBogota(q.creada_en)>=semana).length+(tiene('visitas')?visitas.filter(v=>v.creada_en&&enBogota(v.creada_en)>=semana).length:0),sin=pqr.filter(q=>q.estado==='nueva'&&q.clase!=='trabajo').length,msj=mensajesListos().length,bajos=tiene('inventario')?pedido().length:0;
  const agentes=[
    ['Atención','Recibe a los clientes en la página a toda hora, resuelve dudas y agenda citas.',`${n(llego,'solicitud','solicitudes')} esta semana. ${sin?n(sin,'espera','esperan')+' respuesta.':'Todo está respondido.'}`,menu.includes('buzon')&&va('buzon')],
    ['Calificación','Mira la urgencia, el valor y si abrió la cotización, y dice quién va primero.',`${n(abre.filter(p=>p.interes==='Alto').length,'cliente','clientes')} con interés alto.`,llamar.length&&boton('Ver',()=>$('#llamararm').scrollIntoView({block:'start'}))],
    ['Seguimiento','Le recuerda la cotización al cliente que prendió los avisos y le avisa al equipo si alguien no ha recibido respuesta.',apagadaAuto('arm')?'Está en pausa.':`${n(hizo('seguimientos'),'aviso enviado','avisos enviados')} esta semana. ${n(msj,'mensaje de WhatsApp listo','mensajes de WhatsApp listos')}.`,menu.includes('automatico')&&va('automatico')],
    ['Actualización','Mueve a cada cliente de etapa cuando agenda, recibe una cotización, la acepta o compra.',`${n(l.filter(p=>p.solo&&enBogota(p.en)>=semana).length,'cliente al día sin escribir nada','clientes al día sin escribir nada')} esta semana.`,boton('Ver',()=>$('#etapasarm').scrollIntoView({block:'start'}))],
    ...tiene('inventario')?[['Inventario','Pide solo lo que se está acabando y dice si hay lo que el cliente busca.',`${bajos===1?'1 producto por acabarse':numero(bajos)+' productos por acabarse'}. ${n(hizo('compras'),'pedido solo','pedidos solos')} esta semana.`,va('inventario')]]:[],
    ['Informes','Arma el informe de sus oportunidades con los datos de este momento.',`${n(l.length,'cliente','clientes')} en el informe.`,boton('Bajar PDF',()=>crearArchivo(()=>sacarPdf(SACA.arm()),$('#fallo')))]];
  $('#agentesarm').replaceChildren(...agentes.map(([t,d,x,b])=>{const pausa=t==='Seguimiento'&&apagadaAuto('arm');return el('article',{className:pausa?'pausa':''},el('div',{},el('h3',{textContent:t}),el('span',{textContent:pausa?'En pausa':'Trabajando'})),el('p',{textContent:d}),el('b',{textContent:x}),...b?[b]:[])}));
  const jefeB=$('#pausararm');jefeB.hidden=!jefe();jefeB.textContent=apagadaAuto('arm')?'Prender el seguimiento':'Pausar el seguimiento';
  $('#llamararm h2 span').textContent=llamar.length||'';
  $('#lllamar').replaceChildren(...llamar.length?llamar.slice(0,6).map(p=>tarjetaArm(p,true)):[vacio('No hay nadie esperando. Todo está al día.')]);
  $('#masllamar').textContent=llamar.length>6?`Hay ${llamar.length-6} más en las etapas de abajo.`:'';
  $('#filtroetapas').replaceChildren(...Object.entries(ETAPA).map(([k,t])=>{const b=boton(`${t} ${l.filter(p=>p.e===k).length}`,()=>{verEtapa=k;pintarArm();$('#filtroetapas [aria-pressed=true]').focus()});b.setAttribute('aria-pressed',k===verEtapa);return b}));
  const q=plano($('#buscararm').value.trim());
  $('#embudo').replaceChildren(...Object.entries(ETAPA).map(([k,t])=>{
    const x=l.filter(p=>p.e===k&&(!q||plano(`${p.nombre} ${p.que} ${p.tel}`).includes(q))).sort(abierta1({e:k})?porInteres:(a,b)=>Date.parse(b.en)-Date.parse(a.en)),v=plata?valor(x):0;
    return el('div',{'data-etapa':k,className:k===verEtapa?'viendo':''},el('h3',{},t,el('span',{textContent:x.length})),...v?[el('small',{textContent:pesos(v)})]:[],el('div',{className:'lista'},...x.length?x.slice(0,20).map(p=>tarjetaArm(p)):[vacio(q?'Nadie con esos datos.':'Nadie por ahora.')]),...x.length>20?[el('p',{className:'nota',textContent:`Hay ${x.length-20} más. Búsquelos por nombre.`})]:[]);
  }));
}
SACA.arm=()=>({titulo:'Oportunidades de venta',cols:[['Cliente',115],['Teléfono',75],['Etapa',72],['Interés',45],['Qué quiere',110],['Próximo paso',98]],filas:losProspectos().sort((a,b)=>Object.keys(ETAPA).indexOf(a.e)-Object.keys(ETAPA).indexOf(b.e)||porInteres(a,b)).map(p=>[p.nombre,p.tel,ETAPA[p.e],abierta1(p)?p.interes:'',[p.que,p.valor&&tiene('dinero')?pesos(p.valor):''].filter(Boolean).join(' · '),abierta1(p)?`${p.paso} (${fechaDia(p.para)})`:''])});
$('#excelarm').addEventListener('click',()=>crearArchivo(async()=>sacarExcel(SACA.arm()),$('#fallo')));
$('#pausararm').addEventListener('click',()=>{const f=apagadaAuto('arm');intentar(()=>f?guardarFicha(f,{estado:'cerrada'}):guardarFicha(null,{tipo:'regla',titulo:'arm',datos:{activa:false}}),f?'El seguimiento quedó prendido.':'El seguimiento quedó en pausa.')});
$('#nuevaarm').addEventListener('click',()=>{pedirFicha('oportunidad')});
MODULOS.push([pintarArm,[]]);$('#buscararm').addEventListener('input',pintarArm);
// Las tres preguntas de todos los días, también habladas: a quién llamar, quién pidió cotización y a quién hacerle seguimiento
function armHablado(q){
  if(rol==='tecnico'||!menuDe().includes('arm'))return null;
  const ver=boton('Ver todos',()=>{cerrarA();irA1('arm')()});
  if(/\b(quien|quienes|clientes?)\b.*\b(llamo|llamar|escribo|escribir|seguimiento)\b|oportunidades/.test(q)&&!/^recuerd/.test(q)){const l=porLlamar();return [l.length?`Hoy hay que hablarle a ${l.length===1?'un cliente':l.length+' clientes'}. ${l.slice(0,3).map(p=>`${p.nombre}: ${p.paso.toLowerCase()}`).join('. ')}.`:'No hay nadie esperando. Todo está al día.',...l.slice(0,3).map(p=>tarjetaArm(p,true)),ver]}
  if(tiene('dinero')&&/\bquien(es)?\b.*\bcotiza/.test(q)){const l=losProspectos().filter(p=>p.e==='propuesta').sort(porInteres);return [l.length?`${l.length===1?'Un cliente tiene':l.length+' clientes tienen'} una cotización por decidir, por ${pesos(total(l,p=>p.valor||0))}.`:'No hay cotizaciones por decidir.',...l.slice(0,3).map(p=>tarjetaArm(p,true)),ver]}
  return null;
}
;
// ===== panel/sinred.js
// Trabajar sin internet: recepción y ventas se guardan cifradas en este celular y se suben solas.
// La llave sale de la contraseña de la persona: sin ella nadie puede leer lo guardado
const SIN_RED=['recepcion','venta','inventario'],DIAS_COPIA=15;
let boveda=null,desconectado=false,porSubir=[],contactos=[],claveCorta=null,subiendo=false,volviendo=false,hayDatos=false;

const abrirBase=()=>new Promise((si,no)=>{const r=indexedDB.open('th-sin-red',1);r.onupgradeneeded=()=>{r.result.createObjectStore('llaves',{keyPath:'de'});r.result.createObjectStore('datos',{keyPath:'de'});r.result.createObjectStore('cola',{keyPath:'id'})};r.onsuccess=()=>si(r.result);r.onerror=()=>no(r.error)});
async function enBase(tienda,modo,hacer){
  const b=await abrirBase();
  try{return await new Promise((si,no)=>{const t=b.transaction(tienda,modo),r=hacer(t.objectStore(tienda));t.oncomplete=()=>si(r.result);t.onerror=t.onabort=()=>no(t.error)})}finally{b.close()}
}
const leerDe=(t,k)=>enBase(t,'readonly',s=>k?s.get(k):s.getAll()),ponerEn=(t,x)=>enBase(t,'readwrite',s=>s.put(x)),quitarDe=(t,k)=>enBase(t,'readwrite',s=>s.delete(k));
const huellaDe=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('th:'+t.trim().toLowerCase())))].map(b=>b.toString(16).padStart(2,'0')).join('');
async function llaveDe(clave,sal){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(clave),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:sal,iterations:600000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const sellar=async(llave,bytes)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,c:await crypto.subtle.encrypt({name:'AES-GCM',iv},llave,bytes)}};
const romper=(llave,s)=>crypto.subtle.decrypt({name:'AES-GCM',iv:s.iv},llave,s.c);
const sellarJson=(llave,x)=>sellar(llave,new TextEncoder().encode(JSON.stringify(x))),romperJson=async(llave,s)=>JSON.parse(new TextDecoder().decode(await romper(llave,s)));

// ---------- La llave ----------
async function fijarLlave(de,cruda){
  sessionStorage.setItem('th-llave',JSON.stringify({de,k:btoa(String.fromCharCode(...new Uint8Array(cruda)))}));
  boveda={de,llave:await crypto.subtle.importKey('raw',cruda,'AES-GCM',false,['encrypt','decrypt'])};
}
const llaveCruda=()=>{try{const x=JSON.parse(sessionStorage.getItem('th-llave'));return x&&{de:x.de,cruda:Uint8Array.from(atob(x.k),c=>c.charCodeAt(0))}}catch{return null}};
async function guardarLlave(de,cruda,clave){const sal=crypto.getRandomValues(new Uint8Array(16));await ponerEn('llaves',{de,sal,...await sellar(await llaveDe(clave,sal),cruda)})}
// Al entrar con internet: abre la llave de esta persona o crea una
async function prepararBoveda(correo,clave){
  const de=await huellaDe(correo),r=await leerDe('llaves',de);
  if(r)try{await fijarLlave(de,await romper(await llaveDe(clave,r.sal),r));return}catch{
    // Cambió la contraseña en otro equipo: lo que falte por subir se abre con la anterior
    if((await leerDe('cola')).some(x=>x.de===de)){pedirAnterior(de,r,clave);return}
  }
  const cruda=crypto.getRandomValues(new Uint8Array(32));await guardarLlave(de,cruda,clave);await fijarLlave(de,cruda);
}
function pedirAnterior(de,r,clave){
  formulario('Hay registros sin subir',[['anterior','Contraseña anterior','texto',{req:true}]],async d=>{
    let cruda;try{cruda=await romper(await llaveDe(d.anterior,r.sal),r)}catch{throw Object.assign(new Error('clave_respaldo'),{codigo:'clave_respaldo'})}
    await guardarLlave(de,cruda,clave);await fijarLlave(de,cruda);await leerCola();subirCola();
  },{boton:'Abrir y subir',nota:'Su contraseña cambió después de guardar registros sin internet en este celular. Escriba la que usaba antes para poder subirlos.'});
  taparClaves('off');
}
// Al cambiar la contraseña aquí, la misma llave queda guardada con la nueva
async function llaveNueva(clave){const x=llaveCruda();if(x)await guardarLlave(x.de,x.cruda,clave);else if(miCorreo)await prepararBoveda(miCorreo,clave)}

// ---------- La copia para trabajar sin internet: productos, precios y teléfonos de clientes ----------
const diez=t=>String(t||'').replace(/\D/g,'').slice(-10);
function juntarContactos(){
  const m=new Map();
  for(const x of [...ordenes,...visitas,...pedidos.map(p=>({nombre:p.cliente,telefono:p.telefono,creada_en:p.creado_en}))].sort((a,b)=>a.creada_en<b.creada_en?1:-1)){const k=diez(x.telefono),y=m.get(k);if(!y)m.set(k,{nombre:x.nombre,telefono:x.telefono,correo:x.correo||''});else if(!y.correo&&x.correo)y.correo=x.correo}
  return [...m.values()];
}
async function guardarCopia(){
  if(!boveda||!miId||!hayDatos||desconectado||practica)return;
  // La existencia va sin las ventas que faltan por subir: esas se descuentan al abrir
  const act=productos.filter(p=>p.activo).map(p=>({...p,existencia:p.existencia+pendienteDe(p.id)}));
  await ponerEn('datos',{de:boveda.de,...await sellarJson(boveda.llave,{en:Date.now(),cargo,rol,permisos,miId,miNombre,miCorreo,productos:act,precios,descuentos,contactos:menuDe().includes('recepcion')?contactos.slice(0,3000):[]})});
}
async function trasCargar(datos=false){
  hayDatos||=datos;if(desconectado||!hayDatos)return;
  contactos=juntarContactos();pintarSinRed();
  try{
    if(!boveda){const x=llaveCruda();if(x)await fijarLlave(x.de,x.cruda)}
    if(boveda&&!porSubir.length)await leerCola();if(boveda&&datos&&!escritos.length)await leerEscritos();
    await guardarCopia();
  }catch{/* sin espacio o navegación privada: el panel sigue igual */}
  await subirCola();
}
async function entrarConCopia(){
  if(!boveda){const x=llaveCruda();if(!x)return 'nada';await fijarLlave(x.de,x.cruda)}
  const s=await leerDe('datos',boveda.de);if(!s)return 'nada';
  const d=await romperJson(boveda.llave,s);if(Date.now()-d.en>DIAS_COPIA*DIA)return 'vieja';
  cargo=d.cargo;rol=d.rol;permisos=d.permisos;miId=d.miId;miNombre=d.miNombre;miCorreo=d.miCorreo;productos=d.productos;precios=d.precios;descuentos=d.descuentos;contactos=d.contactos;movimientos=[];
  desconectado=true;const puede=menuDe();if(!puede.length){desconectado=false;return 'nada'}
  $('#rol').textContent=CARGOS[cargo];document.body.dataset.rol=rol;document.body.dataset.sin=Object.keys(PERMITE).filter(m=>!tiene(m)).join(' ');document.body.classList.add('desconectado');
  if(!puede.includes(vista))vista=puede[0];
  await leerCola();porSubir.forEach(aplicarVenta);armarMenu();pintarNombre();pintar();
  $('#lnombres').replaceChildren(...contactos.map(c=>el('option',{value:c.nombre})));
  $('#fallo').textContent='';$('#entrada').hidden=true;$('#panel').hidden=false;ver(vista);pintarSinRed();return '';
}
// Entrar sin internet con el mismo correo y contraseña. Devuelve el motivo si no se puede
async function entrarSinRed(correo,clave){
  const de=await huellaDe(correo),r=await leerDe('llaves',de);
  if(!r)return 'No hay internet. Para poder trabajar sin internet, primero entre una vez con internet en este celular.';
  let cruda;try{cruda=await romper(await llaveDe(clave,r.sal),r)}catch{return 'No hay internet y la contraseña no es la última que usó en este celular.'}
  await fijarLlave(de,cruda);const no=await entrarConCopia();
  if(no){boveda=null;sessionStorage.removeItem('th-llave');return no==='vieja'?`Lleva más de ${DIAS_COPIA} días sin entrar con internet. Conéctese una vez para seguir.`:'No hay internet y este celular todavía no tiene la copia. Entre una vez con internet.'}
  claveCorta={correo,clave};return '';
}
const hayRed=()=>fetch('/todohidraulicos/panel/version.json',{cache:'no-store',signal:AbortSignal.timeout(5000)}).then(r=>r.ok,()=>false);
// Recargó la página estando sin internet: si sigue sin él, no se le pide la contraseña otra vez
const seguirSinRed=async()=>!!llaveCruda()&&!await hayRed()&&await entrarConCopia()==='';
function salirDeCopia(){desconectado=false;document.body.classList.remove('desconectado')}
async function volverAInternet(avisa=false){
  if(!desconectado||volviendo)return;
  volviendo=true;
  try{
    if(!sesion){
      if(!claveCorta){
        const hay=await hayRed();
        if(hay&&avisa)cerrarSesion('Volvió el internet. Entre de nuevo para subir lo que guardó.');else if(hay||avisa)tostar(hay?'Volvió el internet. Toque «Reintentar» para entrar y subir lo guardado.':'Todavía no hay internet.');
        return;
      }
      guardar(await pedir('POST','/auth/v1/token?grant_type=password',{email:claveCorta.correo.trim(),password:claveCorta.clave}));
    }
    salirDeCopia();await abrir();claveCorta=null;
    if(sesion&&rol)tostar('Volvió el internet.');
  }catch(x){
    if(x.estado===400){claveCorta=null;tostar('Su contraseña cambió. Salga y entre con la nueva para subir lo guardado.')}
    else if(avisa)tostar('Todavía no hay internet.');
    if(!$('#panel').hidden&&!desconectado)await entrarConCopia();
  }finally{volviendo=false;pintarSinRed()}
}
function limpiarSinRed(){boveda=claveCorta=null;porSubir=[];contactos=[];hayDatos=false;salirDeCopia();sessionStorage.removeItem('th-llave');pintarSinRed();contarGuardados()}
async function contarGuardados(){
  const p=$('#guardados');
  try{const n=(await leerDe('cola')).length;p.textContent=n?`En este celular hay ${n} ${n===1?'registro':'registros'} sin subir. Entre con la misma cuenta que los guardó.`:''}catch{p.textContent=''}
}

// ---------- La fila de lo que falta por subir ----------
const provisional=id=>'P-'+id.slice(0,4).toUpperCase();
async function leerCola(){
  const l=[];
  for(const x of await leerDe('cola'))if(x.de===boveda.de)try{l.push({...await romperJson(boveda.llave,x.dato),id:x.id,en:x.en,guardado:x.guardado,fallo:x.fallo,archivos:x.archivos.length})}catch{/* de otra llave */}
  porSubir=l.sort((a,b)=>a.en-b.en);pintarSinRed();
}
const cambiarCola=async(id,d)=>{const x=await leerDe('cola',id);if(x)await ponerEn('cola',{...x,...d})};
async function encolar(clase,filas,archivos=[]){
  if(practica)throw noVale('En el modo de práctica no se guarda nada.');
  if(!boveda){const x=llaveCruda();if(x)await fijarLlave(x.de,x.cruda);else throw new Error('sin_llave')}
  const id=clase==='orden'?filas[0].id:filas[0].grupo,en=Date.now(),sellos=[];
  for(const f of archivos){const b=f.video||f.foto;sellos.push({nombre:crypto.randomUUID(),lado:f.lado||0,tipo:b.type,...await sellar(boveda.llave,await b.arrayBuffer())})}
  await ponerEn('cola',{id,de:boveda.de,en,dato:await sellarJson(boveda.llave,{clase,filas}),archivos:sellos});
  navigator.storage?.persist?.().catch(()=>{});
  const n={id,en,clase,filas,archivos:sellos.length};porSubir.push(n);aplicarVenta(n);pintarSinRed();return n;
}
// Las ventas sin subir ya se ven y ya descuentan en este celular
const pendienteDe=p=>movimientos.filter(m=>m.porsubir&&m.producto_id===p).reduce((a,m)=>a+m.cantidad,0);
function aplicarVenta(x){
  if(x.clase!=='venta'||x.guardado)return;
  for(const f of x.filas){
    if(movimientos.some(m=>m.id===f.id))continue;
    const p=producto(f.producto_id),queda=(p?.existencia||0)-f.cantidad;
    productos=productos.map(y=>y.id===f.producto_id?{...y,existencia:queda}:y);
    movimientos.unshift({orden_id:null,pedido_id:null,nota:null,anulado_en:null,...f,queda,creado_en:new Date(x.en).toISOString(),creado_por:miId,porsubir:true});
  }
}
async function subirUno(x){
  const orden=x.clase==='orden',tabla=orden?'ordenes':'movimientos';let nueva=null;
  if(!x.guardado){
    // Si ya había subido y solo se perdió la respuesta, no se repite
    const ya=await api('GET',`/rest/v1/${tabla}?select=*&id=in.(${x.filas.map(f=>f.id).join()})`),en=new Date(x.en).toISOString();
    const n=ya.length?ya:await api('POST','/rest/v1/'+tabla,x.filas.map(f=>({...f,[orden?'creada_en':'creado_en']:en})));
    x.guardado=true;await cambiarCola(x.id,{guardado:true,fallo:null});
    if(orden){nueva=n[0];ordenes=[nueva,...ordenes.filter(o=>o.id!==nueva.id)]}
  }
  const r=await leerDe('cola',x.id);
  for(const a of r?.archivos||[]){
    const video=a.tipo.startsWith('video/'),b=new Blob([await romper(boveda.llave,a)],{type:a.tipo});
    try{await api('POST',video?`/storage/v1/object/videos/${x.id}/${a.nombre}.${FINES[a.tipo]}`:`/storage/v1/object/equipos/${x.id}/${a.lado}-${a.nombre}.jpg`,b)}catch(e){if(!/already exists/i.test(e.message))throw e}
    r.archivos=r.archivos.filter(y=>y.nombre!==a.nombre);await cambiarCola(x.id,{archivos:r.archivos});
  }
  await quitarDe('cola',x.id);return nueva;
}
async function subirCola(todos=false){
  if(practica||subiendo||desconectado||!sesion||!boveda||!porSubir.length)return;
  subiendo=true;pintarSinRed();const hechas=[];let n=0;
  const recorrer=async()=>{
    await leerCola();
    for(const x of [...porSubir]){
      if(x.fallo&&!todos)continue;
      try{const o=await subirUno(x);n++;if(o)hechas.push(`${provisional(o.id)} quedó como ${ot(o)}`)}
      catch(e){
        if(!e.estado||e.estado===401||e.estado===429||e.estado>=500)break;
        await cambiarCola(x.id,{fallo:e.message==='sin_existencia'?'El inventario ya no tiene esa cantidad. Corrija la existencia del producto (Entrada o Conteo) y reintente.':mensaje(e)});
      }
    }
  };
  try{
    if(navigator.locks)await navigator.locks.request('th-cola',{ifAvailable:true},l=>l&&recorrer());else await recorrer();
    if(sesion){await leerCola();if(n){await traerInventario();pintar();guardarCopia().catch(()=>{});tostar(hechas.length?`Subido. ${hechas.join('. ')}.`:n===1?'Se subió 1 registro.':`Se subieron ${n} registros.`)}}
  }catch{/* se intenta en un minuto */}
  subiendo=false;pintarSinRed();
}
function verCola(){
  const cual=x=>x.clase==='orden'?`${provisional(x.id)} · ${x.filas[0].equipo}`:'Venta · '+pesos(total(x.filas));
  detalle('Guardado en este celular',[],porSubir.length&&!desconectado?[boton('Subir ahora',()=>{X.close();subirCola(true)},'fuerte')]:[],el('div',{className:'lista'},...porSubir.length?porSubir.map(x=>fichita(cual(x),x.fallo?'Revisar':'Por subir',[
    x.clase==='orden'?x.filas[0].nombre+' · '+x.filas[0].telefono:x.filas.map(f=>producto(f.producto_id)&&`${cuanto(f.cantidad,producto(f.producto_id))} de ${producto(f.producto_id).nombre}`).filter(Boolean).join(', '),
    momento(x.en),x.archivos&&`${x.archivos} ${x.archivos===1?'foto o video':'fotos o videos'}`,x.fallo],
    ...x.fallo?[boton('Quitar',()=>confirm('¿Quitar este registro de este celular? No se sube y no se puede recuperar.')&&descartar(x),'peligro')]:[])):[vacio('Todo está subido.')]));
}
async function descartar(x){await quitarDe('cola',x.id);await leerCola();X.close();try{await traerInventario()}catch{/* se corrige al volver internet */}pintar();tostar('Quitado de este celular.')}
function pintarSinRed(){
  const c=$('#sinred'),n=porSubir.length,mal=porSubir.filter(x=>x.fallo).length;c.hidden=!desconectado&&!n;if(c.hidden){c.replaceChildren();return}
  c.replaceChildren(el('p',{},el('b',{textContent:desconectado?'Sin internet. ':subiendo?'Subiendo… ':''}),[desconectado&&'Puede recibir equipos y vender. Todo queda en este celular y se sube solo.',n&&`${n} ${n===1?'registro':'registros'} por subir${mal?`, ${mal} por revisar`:''}.`].filter(Boolean).join(' ')),
    el('div',{className:'par'},...n?[boton('Ver',verCola)]:[],...desconectado?[boton('Reintentar',()=>volverAInternet(true))]:subiendo?[]:[boton('Subir ahora',()=>subirCola(true))]));
}
addEventListener('online',()=>{if(desconectado)volverAInternet();else if(sesion&&rol)cargar().catch(()=>{})});
setInterval(()=>{if(desconectado&&navigator.onLine)volverAInternet()},30000);

// ---------- Recepción sin internet ----------
async function recibirSinRed(fila,archivos){
  const x=await encolar('orden',[fila],archivos);
  detalle('Equipo guardado en este celular',[['Código provisional',provisional(x.id)],['Cliente',fila.nombre],['Equipo',fila.equipo],['Qué sigue','Escriba este código en el equipo. Cuando vuelva el internet se sube solo, con sus fotos, y sale el número de orden.']],[]);
}
// Cliente frecuente: con el teléfono o el nombre se llena lo demás
const buscarContacto=(k,v)=>contactos.find(c=>k==='telefono'?diez(v).length>6&&diez(c.telefono)===diez(v):plano(c.nombre)===plano(v.trim()));
for(const k of ['telefono','nombre'])FA[k].addEventListener('change',()=>{
  const c=buscarContacto(k,FA[k].value),a=$('#frecuente');a.textContent='';if(!c)return;
  for(const y of ['nombre','telefono','correo'])if(!FA[y].value.trim())FA[y].value=c[y];
  a.textContent='Cliente frecuente: '+c.nombre+'. Revise que los datos estén bien.';
});
FA.addEventListener('reset',()=>{$('#frecuente').textContent=''});

// ---------- Venta rápida de mostrador ----------
const FVR=$('#fventa');opciones(FVR.medio,{...MEDIOS,mixto:MEDIOS.mixto,saldo:MEDIOS.saldo});
async function registrarVenta(l,medio,cliente,mas={}){
  const grupo=crypto.randomUUID(),partes=repartir(l.map(i=>i.v),mas.reparto),filas=l.map((i,k)=>({id:crypto.randomUUID(),producto_id:i.p,sede:miSede(),tipo:'venta',cantidad:i.c,valor:i.v,medio,cliente,grupo,...mas,...partes&&{reparto:partes[k]}}));
  try{
    const n=await api('POST','/rest/v1/movimientos',filas);
    for(const m of n){movimientos.unshift(m);productos=productos.map(p=>p.id===m.producto_id?{...p,existencia:m.queda}:p)}
    guardarCopia().catch(()=>{});return {filas:n,subida:true};
  }catch(e){
    if(e.estado)throw e;
    if(medio==='saldo')throw noVale('Sin internet no se puede usar el saldo a favor.');
    for(const p of new Set(l.map(i=>i.p)))if(total(l.filter(i=>i.p===p),i=>i.c)>producto(p).existencia)throw Object.assign(new Error('sin_existencia'),{estado:400});
    const x=await encolar('venta',filas);return {filas:movimientos.filter(m=>m.grupo===x.id),subida:false};
  }
}
const itemsV=()=>itemsP($('#itemsv')),valorV=()=>total(itemsV(),i=>Math.round(i.c*i.v));
function totalV(){const t=valorV(),p=+FVR.paga.value;faltaMixto(t);$('#totalv').textContent='Total: '+pesos(t);$('#cambio').textContent=!p||!t?'':p>=t?'Cambio: '+pesos(p-t):'Faltan '+pesos(t-p)}
const otraV=()=>filaP($('#itemsv'),totalV);
$('#otrov').addEventListener('click',()=>{if($('#itemsv').children.length<30)otraV().querySelector('input').focus()});
FVR.addEventListener('input',totalV);
FVR.medio.addEventListener('change',()=>{const e=FVR.medio.value==='efectivo';FVR.paga.closest('label').hidden=!e;if(!e)FVR.paga.value='';verMedio()});
FVR.addEventListener('reset',()=>setTimeout(()=>{$('#itemsv').replaceChildren();otraV();FVR.paga.closest('label').hidden=false;verMedio();FVR.querySelector('.error').textContent='';totalV()}));
FVR.addEventListener('submit',async e=>{
  e.preventDefault();
  const l=itemsV(),b=FVR.querySelector('.fuerte'),a=FVR.querySelector('.error');if(b.disabled)return;
  if(l.some(i=>!i.p)){a.textContent='Elija cada producto de la lista.';return}
  let mas;try{mas=pagoVenta(valorV())}catch(x){a.textContent=mensaje(x);return}
  if(!mas)return;
  b.disabled=true;a.textContent='Guardando…';
  try{
    const r=await registrarVenta(l.map(i=>({p:i.p,c:i.c,v:Math.round(i.c*i.v)})),FVR.medio.value,FVR.cliente.value.trim()||null,mas);
    if(mas.telefono)await traerSaldos();
    FVR.reset();a.textContent='';pintar();tostar(r.subida?'Venta guardada.':'Venta guardada en este celular. Se sube sola cuando vuelva el internet.');
  }catch(x){a.textContent=x.message==='sin_llave'?SIN_LLAVE:mensaje(x);if(x.message==='sin_existencia'&&conInv()&&!desconectado)ofrecerConteo(l)}
  b.disabled=false;
});
const SIN_LLAVE='No hay internet. Para guardar sin internet, salga y entre una vez con internet en este celular.';
function pintarVentas(){
  if(rol==='tecnico')return;
  const m=new Map(),r=diasDe.venta;$('#titulolventas').textContent=r?'Ventas':'Ventas de hoy';
  for(const x of porDias('venta',ventas().filter(x=>!x.pedido_id),x=>x.creado_en))if(r||enBogota(x.creado_en)===HOY()){const k=x.grupo||x.id;m.set(k,[...m.get(k)||[],x])}
  const l=[...m.values()];$('#totalhoy').textContent=l.length?`${l.length} ${l.length===1?'venta':'ventas'} · ${pesos(total(l.flat()))}`:'';
  $('#lventas').replaceChildren(...l.length?l.slice(0,100).map(v=>fichita(v[0].cliente||'Venta de mostrador',pesos(total(v)),[v.map(detalleVenta).filter(Boolean).join(' · '),`${momento(v[0].creado_en)} · ${medioDicho(v)}`,devueltoDe(v)&&'Devuelto: '+pesos(devueltoDe(v)),v[0].porsubir&&'Por subir: está guardada en este celular'],boton('Comprobante PDF',()=>crearArchivo(()=>pdfVenta(v),$('#fallo'))),...v[0].porsubir||!v.some(x=>porDevolver(x)>0)?[]:[boton('Devolver o cambiar',()=>devolverVenta(v))],...rol==='administrador'&&!v[0].porsubir&&!devueltoDe(v)?[boton('Anular venta',()=>anularTodaVenta(v))]:[])):[nadaPorDias('venta','Hoy no hay ventas de mostrador.')]);
}
MODULOS.push([pintarVentas,[]]);otraV();totalV();

// La copia de las pantallas. Solo en la dirección publicada
if('serviceWorker' in navigator&&/^\/panel\/?$/.test(location.pathname))navigator.serviceWorker.register('/todohidraulicos/panel/copia-sw.js',{scope:'/panel'}).then(()=>navigator.serviceWorker.ready).then(r=>{if(navigator.onLine)r.active.postMessage({copiar:MIA})}).catch(()=>{});
contarGuardados();
;
