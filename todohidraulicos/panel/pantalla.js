// Celular con «Sitio para computador» encendido en Chrome (la aplicación de Android hereda ese ajuste):
// Chrome arma la página a 980 puntos de ancho y todo sale diminuto. Aquí se agranda hasta el tamaño real del celular.
(()=>{
  const raiz=document.documentElement,reglas=[],medidas=[];let puesta=1;
  function leer(lista){
    for(const r of lista){
      if(r.media&&/width/.test(r.media.mediaText))reglas.push([r.media,r.media.mediaText]);
      if(r.style)for(const p of r.style){const v=r.style.getPropertyValue(p);if(/\d(d?vh|vw)\b/.test(v))medidas.push([r.style,p,v,r.style.getPropertyPriority(p)])}
      if(r.cssRules)leer(r.cssRules);
    }
  }
  function poner(z){
    if(z===puesta)return;
    if(!reglas.length)for(const h of document.styleSheets)leer(h.cssRules);
    puesta=z;raiz.style.zoom=z===1?'':z;
    for(const [m,t] of reglas)m.mediaText=t.replace(/([\d.]+)px/g,(_,n)=>n*z+'px');
    for(const [s,p,v,i] of medidas)s.setProperty(p,v.replace(/([\d.]+)(d?vh|vw)\b/g,(_,n,u)=>n/z+u),i);
  }
  function medir(){
    const w=screen.width,ancho=raiz.clientWidth,celular=navigator.maxTouchPoints>0&&Math.min(w,screen.height)<700;
    // En pantallas de computador grandes también se agranda, para que no quede pequeño ni con un hueco a la derecha
    const z=celular?ancho/w:Math.min(1.75,w/1440,ancho/1100);
    poner(z>(celular?1.25:1.04)?Math.round(z*1000)/1000:1);
  }
  medir();
  addEventListener('resize',medir);
  addEventListener('beforeprint',()=>poner(1));addEventListener('afterprint',medir);
})();
// Si un programa no alcanza a bajar, la pantalla quedaría sin funcionar: se intenta otra vez sola y, si no, se avisa
addEventListener('error',e=>{
  if(e.target.localName!=='script'||!e.target.src.startsWith(location.origin))return;
  let antes=0;try{antes=+sessionStorage.getItem('th-reintento');sessionStorage.setItem('th-reintento',Date.now())}catch{antes=Date.now()}
  if(Date.now()-antes>60000){setTimeout(()=>location.reload(),1500);return}
  const avisa=()=>{
    const c=document.createElement('div'),t=document.createElement('p'),b=document.createElement('button');
    c.className='nocargo';c.setAttribute('role','alert');t.textContent='El panel no alcanzó a cargar completo. Revise el internet e intente de nuevo.';
    b.className='fuerte';b.textContent='Intentar de nuevo';b.onclick=()=>location.reload();c.append(t,b);document.body.prepend(c);
  };
  if(document.body)avisa();else addEventListener('DOMContentLoaded',avisa);
},true);
