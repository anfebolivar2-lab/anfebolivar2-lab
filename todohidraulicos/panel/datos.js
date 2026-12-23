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
  Gastos:()=>[['Fecha','Tipo','Quién','Medio','Nota','Valor','Anulado'],...gastos.map(g=>[g.fecha,GASTO[g.categoria],nombreDe(g.creado_por),MEDIOS[g.medio],g.nota,g.valor,g.anulado_en?'Sí':'No'])]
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
