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
function horario(ahora=Date.now()){
  const t=new Date(ahora-5*36e5),h=t.getUTCHours()+t.getUTCMinutes()/60,cierra=f=>{const d=f.getUTCDay();return !d||festivos(f.getUTCFullYear()).has(clave(f))?0:d===6?13:18};
  const c=cierra(t);if(c&&h>=8&&h<c)return {abierto:true,texto:`Abierto ahora. Cierra a la${c===13?' 1':'s 6'} p. m.`};
  let n=0,f=t;if(!(c&&h<8))do{n++;f=new Date(+t+n*DIA)}while(!cierra(f));
  return {abierto:false,texto:`Cerrado ahora. Abre ${n===0?'hoy':n===1?'mañana':'el '+fecha(f,{weekday:'long'})} a las 8 a. m.`};
}
