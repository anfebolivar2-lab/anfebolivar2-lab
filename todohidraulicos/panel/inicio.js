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
