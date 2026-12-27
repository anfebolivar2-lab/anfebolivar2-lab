// Une los programas del panel de TODOHIDRAULICOS en un solo archivo, para que abra con pocas descargas.
// Después de cambiar cualquier .js del panel:  node scripts/unir-panel.mjs
// Para revisar que esté al día sin escribir:   node scripts/unir-panel.mjs --revisa
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const RAIZ=new URL('../todohidraulicos/',import.meta.url),SALE=new URL('panel/todo.js',RAIZ);
// El orden importa: cada archivo usa lo de los anteriores, y sinred.js va de último
const ARCHIVOS=['comun.js','qr.js',...'tablero robot panel calendario recepcion exportar gestion inventario inicio modulos asistente actas videos fichas extras datos analisis negocio proteccion grupos servicio calculos orden bodegas listasmas listasnuevas listas automatico sedes recibir ventas web mipagina portal agenda ayudas oficio almacen gente negocio2 comodo charlas aplicacion campana arm motorlistas tallermas decidir gerencia flotas recibos cuentamas almacenmas equipomas appmas chatmas sinred'.split(' ').map(n=>`panel/${n}.js`)];
const todo='// Archivo armado por scripts/unir-panel.mjs. No lo cambie a mano: cambie los originales\n'+ARCHIVOS.map(a=>`// ===== ${a}\n${readFileSync(new URL(a,RAIZ),'utf8').trimEnd()}\n;`).join('\n')+'\n';
// Dos archivos no pueden usar el mismo nombre: el último taparía al primero sin avisar
const de=new Map();
for(const a of ARCHIVOS)for(const [,n] of readFileSync(new URL(a,RAIZ),'utf8').matchAll(/^(?:(?:async )?function\*?|const|let|class) ?([\w$]+)/gm)){
  if(de.has(n)){console.error(`Nombre repetido: ${n} está en ${de.get(n)} y en ${a}`);process.exit(1)}
  de.set(n,a);
}
if(process.argv.includes('--revisa')){
  const bien=existsSync(SALE)&&readFileSync(SALE,'utf8')===todo;
  console.log(bien?'Al día':'Falta unir: node scripts/unir-panel.mjs');process.exit(bien?0:1);
}
writeFileSync(SALE,todo);console.log(`${ARCHIVOS.length} archivos unidos, ${Math.round(todo.length/1024)} KB`);
