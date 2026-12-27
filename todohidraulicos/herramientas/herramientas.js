// Calculadoras, diccionario, prueba y listas para imprimir
'use strict';
(()=>{
  const {$,nodo,wa,plano}=TH,num=(n,d=1)=>n.toLocaleString('es-CO',{maximumFractionDigits:d});
  // Cada calculadora responde mientras se escribe, sin botón
  function calcula(id,f){const F=$(id),o=F.querySelector('output'),v=k=>+F.elements[k].value,ver=()=>{const mal=[...F.querySelectorAll('input[required]')].some(i=>!i.value||!i.checkValidity());o.textContent=mal?'Llene los datos y aquí sale la respuesta.':f(v,k=>F.elements[k].value)};F.addEventListener('input',ver);F.addEventListener('submit',e=>e.preventDefault());ver()}
  calcula('#cparada',v=>{const d=v('hora')*v('horas')*v('dias'),g=v('fijo')*v('dias');return `Con la máquina quieta deja de recibir ${TH.plata(d+g)}.\nCada día le cuesta ${TH.plata((d+g)/v('dias'))}.`});
  // Área en cm²; caudal en litros por minuto
  calcula('#ccaudal',(v,t)=>{const D=v('diametro')*(t('u')==='in'?2.54:1),d=v('vastago')*(t('u')==='in'?2.54:1),L=v('carrera')*(t('u')==='in'?2.54:1),q=v('caudal')*(t('uq')==='gpm'?3.785:1);if(d>=D)return 'El vástago debe ser más delgado que el cilindro.';
    const A=Math.PI*D*D/4,a=A-Math.PI*d*d/4,vs=q*1000/60/A,vr=q*1000/60/a;return `Sale a ${num(vs)} cm por segundo: ${num(L/vs)} segundos en todo el recorrido.\nEntra a ${num(vr)} cm por segundo: ${num(L/vr)} segundos.\nAceite que necesita para salir: ${num(A*L/1000)} litros.`});
  calcula('#cpotencia',(v,t)=>{const q=v('caudal')*(t('uq')==='gpm'?3.785:1),p=v('presion')*(t('up')==='psi'?.0689476:1),kw=q*p/600/(v('ef')/100);return `Necesita un motor de ${num(kw/.7457)} HP (${num(kw)} kW).\nEscoja el tamaño comercial que sigue hacia arriba.`});
  // Diccionario. La empresa puede poner la foto de la pieza real de cada palabra; se baja al tocar «Ver la pieza»
  let conFoto=[];const fotoDe=t=>{const x=conFoto.find(y=>plano(y.p)===plano(t));if(!x)return null;const s=nodo('span',null,'junto'),b=boton('Ver la pieza',async()=>{b.disabled=true;try{const c=await TH.foto('trabajos',x.f,'Foto de '+t,700);s.replaceChildren(nodo('span',null,'fotopalabra',c),...x.t?[nodo('small',x.t)]:[])}catch{b.disabled=false;b.textContent='No cargó. Reintentar'}});s.append(' ',b);return s};
  const Q=$('#buscapalabra'),L=$('#palabras'),pinta=()=>{const q=plano(Q.value.trim()),l=PALABRAS.filter(p=>plano(p.join(' ')).includes(q));L.replaceChildren(...l.flatMap(([t,d])=>[nodo('dt',t),nodo('dd',d,'',fotoDe(t))]));$('#nohay').hidden=!!l.length};
  const pide=new URLSearchParams(location.search).get('palabra');if(pide)Q.value=pide.slice(0,40);Q.addEventListener('input',pinta);pinta();TH.bd('taller_vivo').then(t=>{conFoto=t.glosario;for(const x of conFoto)if(!PALABRAS.some(p=>plano(p[0])===plano(x.p)))PALABRAS.push([x.p,x.t||'']);PALABRAS.sort((a,b)=>a[0].localeCompare(b[0]));pinta()}).catch(()=>{});
  // Prueba: el orden de las respuestas cambia cada vez
  const PRUEBA=[
    ['El aceite del tanque se ve lechoso. ¿Qué puede ser?','Le entró agua o aire','Está recién cambiado','Le falta color',"El aceite sano se ve claro. Lechoso quiere decir agua o burbujas de aire."],
    ['La bomba suena como si tuviera piedras. ¿Qué hace primero?','Apagar y revisar nivel y filtro de entrada','Acelerar para que se limpie','Subir la presión','Ese ruido es falta de aceite en la entrada. Seguir trabajando daña la bomba.'],
    ['¿Cómo se busca una fuga en una manguera con presión?','Con un cartón, sin acercar la mano','Pasando el dedo','Apretando la manguera con el equipo encendido','El chorro es tan fino que corta y entra en la piel. Si le pasa, vaya a urgencias de inmediato.'],
    ['El cilindro levanta bien, pero se baja solo. ¿Qué revisa?','Sellos del pistón y válvula','El color de la pintura','La batería','El aceite se está pasando por dentro del cilindro o de la válvula.'],
    ['¿Qué decide qué tan rápido se mueve un cilindro?','El caudal','La presión','El color del aceite','El caudal da velocidad. La presión da fuerza.'],
    ['Antes de trabajar debajo de un balde o platón levantado, ¿qué hace?','Lo asegura con un soporte firme','Confía en la palanca','Le pide a alguien que mire','Una manguera reventada lo deja caer de golpe. Siempre va asegurado.'],
    ['¿Se pueden mezclar aceites hidráulicos distintos?','No, sin consultar antes','Sí, siempre','Solo de noche','Hay aditivos que no se llevan. Consulte el manual o al taller.'],
    ['El vástago tiene un rayón hondo. ¿Qué pasa si sigue así?','Rompe los sellos y bota aceite','Nada','Levanta más','El rayón corta el sello cada vez que entra. Se rectifica y se croma.']];
  const J=$('#prueba');let i=0,bien=0;
  function pregunta(){
    if(i>=PRUEBA.length){J.replaceChildren(nodo('h3',`Acertó ${bien} de ${PRUEBA.length}.`),nodo('p',bien===PRUEBA.length?'Muy bien: cuida la máquina como debe ser.':'Repase las explicaciones y vuelva a intentarlo.'),boton('Empezar otra vez',()=>{i=bien=0;pregunta()}));J.querySelector('h3').tabIndex=-1;J.querySelector('h3').focus();return}
    const [t,si,a,b,por]=PRUEBA[i],o=[si,a,b].map(x=>[Math.random(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]),r=nodo('p',null,'explica');r.setAttribute('role','status');
    const l=o.map(x=>boton(x,()=>{const ok=x===si;if(ok)bien++;i++;l.forEach(y=>{y.disabled=true;if(y.textContent===si)y.classList.add('buena')});r.textContent=(ok?'Correcto. ':'La respuesta es: '+si+'. ')+por;const s=boton(i<PRUEBA.length?'Siguiente':'Ver resultado',pregunta);s.classList.add('primary');J.append(s);s.focus()}));
    J.replaceChildren(nodo('small',`Pregunta ${i+1} de ${PRUEBA.length}`),nodo('h3',t),nodo('div',null,'respuestas',...l),r);
  }
  function boton(t,hacer){const b=nodo('button',t,'btn');b.type='button';b.addEventListener('click',hacer);return b}
  pregunta();
  // Listas para imprimir
  const COMUN=['Nivel de aceite de motor','Nivel de aceite hidráulico','Refrigerante','Fugas debajo de la máquina','Mangueras sin cortes ni bultos','Vástagos limpios y sin rayones','Luces, pito y alarma de reversa','Frenos','Extintor y cinturón','Horómetro anotado'];
  const LISTA={'Retroexcavadora':[...COMUN,'Pasadores y bujes engrasados','Dientes del balde','Estabilizadores','Llantas y tuercas'],'Excavadora':[...COMUN,'Orugas tensionadas','Rodillos sin fugas','Pasadores y bujes engrasados','Dientes del balde','Giro sin ruido'],'Volqueta':[...COMUN,'Cilindro del volco','Toma de fuerza desconectada al rodar','Seguro del platón','Compuerta','Llantas y tuercas'],'Montacargas':[...COMUN,'Cadenas parejas y engrasadas','Horquillas sin grietas','Mástil sin golpes','Llantas'],'Grúa':[...COMUN,'Cable sin hilos rotos','Gancho con seguro','Estabilizadores','Tabla de cargas a la vista'],'Tractor':[...COMUN,'Toma de fuerza con protector','Enganche de tres puntos','Llantas y tuercas']};
  const S=$('#quemaquina'),T=$('#listaimprime');for(const k in LISTA)S.append(nodo('option',k));
  const lista=()=>{T.replaceChildren(nodo('h3',`Revisión diaria: ${S.value}`),nodo('p','Máquina: ______________   Fecha: ______________   Operador: ______________'),nodo('ul',null,'casillas',...LISTA[S.value].map(x=>nodo('li',x))),nodo('p','Novedades: ____________________________________________________________'),nodo('p','TODOHIDRAULICOS · Neiva, Huila · WhatsApp 315 854 0467'))};
  S.addEventListener('input',lista);lista();$('#imprimir').addEventListener('click',()=>{document.body.classList.add('soloimprime');print();document.body.classList.remove('soloimprime')});
  // Consejo del mes: las lluvias del Huila vienen por lo general de marzo a mayo y de octubre a diciembre
  const m=hoy.getUTCMonth()+1,agua=[3,4,5,10,11,12].includes(m),C=$('#temporada');
  C.append(nodo('h3',agua?'Época de lluvias':'Época seca'),nodo('ul',null,'',...(agua?['Drene el agua del tanque hidráulico y del filtro de combustible.','Limpie y proteja los vástagos: el óxido daña los sellos.','Engrase más seguido: el barro saca la grasa.','Revise la tapa y el respiradero del tanque.','No trabaje en taludes ni bordes flojos después de un aguacero.']:['Limpie el radiador y el enfriador: el polvo los tapa.','Cambie a tiempo los filtros de aire.','Mire la temperatura del aceite en las horas de más sol.','Revise mangueras resecas o cuarteadas.','Antes de la cosecha, haga revisar el equipo: después no hay tiempo para parar.']).map(x=>nodo('li',x))),wa('Pedir una revisión',`Hola, TODOHIDRAULICOS. Quiero una revisión de mi máquina antes de ${agua?'que las lluvias la afecten':'la cosecha'}.`));
})();
