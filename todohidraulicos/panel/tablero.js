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
