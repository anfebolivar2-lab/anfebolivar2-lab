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
  // Cada hoja lleva el nombre de quien la sacó
  if(miNombre)P.paginas.forEach((_,i)=>{P.en(i);P.texto(`Descargado por ${miNombre} · ${momento(new Date().toISOString())}`,297.5,835,{t:6.5,c:'#59636f',a:'c'})});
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
