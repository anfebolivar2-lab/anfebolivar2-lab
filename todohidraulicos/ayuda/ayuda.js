// Ayuda técnica: cotizador por pasos, fallas, calculadoras y convertidor. Todo se calcula en el celular; no se guarda nada
'use strict';
const $=s=>document.querySelector(s),estado=horario(),ahora=$('.estahora');
ahora.textContent=estado.texto;ahora.classList.toggle('si',estado.abierto);ahora.hidden=false;
const n2=(x,d=1)=>x.toLocaleString('es-CO',{maximumFractionDigits:d});

// Cotizador
const cot=$('.pasoscot'),pasos=[...cot.querySelectorAll('fieldset')],atras=$('#atras'),sigue=$('#sigue'),avisoCot=cot.querySelector('.aviso');let paso=0;
function verPaso(n,enfoca=true){
  paso=n;pasos.forEach((p,i)=>{p.hidden=i!==n;p.disabled=i>n});
  atras.hidden=!n;sigue.textContent=n===pasos.length-1?'Enviar por WhatsApp':'Siguiente';avisoCot.textContent='';
  $('.cuenta-pasos').textContent=`Paso ${n+1} de ${pasos.length}`;if(enfoca)pasos[n].focus({preventScroll:true});
}
verPaso(0,false);
atras.addEventListener('click',()=>verPaso(paso-1));
cot.addEventListener('submit',e=>{
  e.preventDefault();if(paso<pasos.length-1){verPaso(paso+1);return}
  const d=new FormData(cot),v=k=>(d.get(k)||'').trim(),t=[v('urgencia')==='Está parada'?'URGENTE. Hola, TODOHIDRAULICOS. Mi máquina está parada.':'Hola, TODOHIDRAULICOS. Quiero una cotización.','',`Equipo: ${v('maquina')}${v('modelo')?', '+v('modelo'):''}`,`Necesito: ${v('necesita')}`,`Urgencia: ${v('urgencia')}`,`Nombre: ${v('nombre')}`,`Ciudad: ${v('ciudad')}`,'',v('detalle')].join('\n');
  window.open('https://wa.me/573158540467?text='+encodeURIComponent(t),'_blank','noopener');avisoCot.textContent='Se abrió WhatsApp. Envíe el mensaje allá y, si tiene fotos, mándelas en el mismo chat.';
});
document.querySelectorAll('[data-falla]').forEach(b=>b.addEventListener('click',()=>{
  const t=cot.elements.detalle;t.value=b.dataset.falla+'. '+t.value.replace(/^[^.]*\. /,'');cot.querySelector('[name=necesita][value="Reparación"]').checked=true;verPaso(0,false);$('#cotizador').scrollIntoView();pasos[0].focus({preventScroll:true});
}));

// Fuerza = presión × área. Al recoger se descuenta el área del vástago
const cil=$('#cilindro'),sale=$('[for=cilindro]');
function cilindro(){
  const e=cil.elements,k=e.medida.value==='in'?25.4:1,D=e.piston.value*k,d=e.vastago.value*k,P=e.presion.value*(e.unidad.value==='psi'?.006894757:.1);
  if(!cil.checkValidity()||!(D>0)||!(P>0)){sale.textContent='Complete las medidas.';return}
  if(d>=D){sale.textContent='El vástago debe ser más delgado que el pistón.';return}
  const f=a=>{const N=P*Math.PI/4*a;return `${n2(N/9806.65,2)} toneladas (${n2(N/1000)} kN)`};
  sale.textContent=`Empuja: ${f(D*D)}\nRecoge: ${f(D*D-d*d)}`;
}
cil.addEventListener('input',cilindro);cil.addEventListener('submit',e=>e.preventDefault());cilindro();

// Cada unidad dice cuánto vale en la unidad base de su grupo
const UNI={presion:{psi:['PSI',6.894757],bar:['bar',100],mpa:['MPa',1000],kg:['kg/cm²',98.0665]},largo:{in:['pulgadas',25.4],mm:['milímetros',1],cm:['centímetros',10]},caudal:{gpm:['galones por minuto',3.785412],lpm:['litros por minuto',1]},torque:{lbft:['libra-pie',1.355818],nm:['newton-metro',1],kgm:['kilogramo-metro',9.80665]},volumen:{gal:['galones',3.785412],l:['litros',1],qt:['cuartos',.946353]},temperatura:{f:['°F'],c:['°C']}};
const con=$('#convertidor'),da=$('[for=convertidor]'),E=con.elements;
function unidades(){const l=Object.entries(UNI[E.que.value]);for(const [s,i] of [[E.de,0],[E.a,1]]){s.replaceChildren(...l.map(([k,[t]])=>{const o=document.createElement('option');o.value=k;o.textContent=t;return o}));s.value=l[i][0]}}
function convertir(){
  const u=UNI[E.que.value],a=u[E.de.value],b=u[E.a.value],v=+E.valor.value;if(E.valor.value===''||!isFinite(v)){da.textContent='Escriba un valor.';return}
  const r=E.que.value==='temperatura'?E.de.value===E.a.value?v:E.de.value==='f'?(v-32)*5/9:v*9/5+32:v*a[1]/b[1];
  da.textContent=`${n2(v,4)} ${a[0]} = ${n2(r,Math.abs(r)<10?4:2)} ${b[0]}`;
}
con.addEventListener('input',e=>{if(e.target===E.que)unidades();convertir()});con.addEventListener('submit',e=>e.preventDefault());unidades();convertir();
// La pregunta de la semana la escoge la empresa en el panel
TH.bd('taller_vivo').then(({semana:q})=>{if(!q?.r)return;$('.semana').replaceChildren(TH.nodo('h3',q.p),TH.nodo('p',q.r),TH.nodo('small',[q.q&&'Responde '+q.q,TH.dia(q.f)].filter(Boolean).join(' · ')));$('#semana').hidden=false}).catch(()=>{});
