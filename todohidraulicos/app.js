'use strict';
document.documentElement.classList.add('js');

// Portada: la animación arranca cuando las fotos ya están listas (máximo 6 s de espera)
const root=document.documentElement;
root.classList.add('espera');
const empezar=()=>root.classList.remove('espera');
Promise.all([...document.querySelectorAll('.hero img')].map(img=>img.decode().catch(()=>{}))).then(empezar);
setTimeout(empezar,6000);
// Si el visitante baja, toca o escribe antes de que termine, se muestra todo de una vez
['wheel','touchmove','click','keydown'].forEach(tipo=>window.addEventListener(tipo,()=>root.classList.add('ya'),{once:true,passive:true}));

// Menú: marca la sección que se está viendo
if('IntersectionObserver' in window){
const activa=new IntersectionObserver(vistas=>vistas.forEach(v=>{if(!v.isIntersecting)return;document.querySelectorAll('.links a').forEach(a=>{if(!a.classList.contains('cotizar')&&a.hash==='#'+v.target.id)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')})}),{rootMargin:'-45% 0px -50% 0px'});
document.querySelectorAll('main section[id]').forEach(s=>activa.observe(s));
}
const menuButton=document.querySelector('.toggle');
const menu=document.querySelector('.links');
menuButton.addEventListener('click',()=>{const open=menu.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(open));menuButton.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú')});
menu.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{menu.classList.remove('open');menuButton.setAttribute('aria-expanded','false')}));
if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('show');observer.unobserve(entry.target)}}),{threshold:.12});document.querySelectorAll('.reveal').forEach(el=>observer.observe(el))}else document.querySelectorAll('.reveal').forEach(el=>el.classList.add('show'));
document.querySelector('#contact-form').addEventListener('submit',event=>{
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  const lines=['Hola, TODOHIDRAULICOS. Escribo desde la página web.','',`Nombre: ${data.get('nombre')}`,`Correo: ${data.get('correo')}`];
  if(data.get('telefono'))lines.push(`Teléfono: ${data.get('telefono')}`);
  if(data.get('ciudad'))lines.push(`Ciudad: ${data.get('ciudad')}`);
  lines.push(`Equipo: ${data.get('equipo')}`,`Servicio: ${data.get('servicio')}`,'',data.get('mensaje'));
  window.open(`https://wa.me/573158540467?text=${encodeURIComponent(lines.join('\n'))}`,'_blank','noopener');
});
document.querySelector('#contact-form button').disabled=false;

// Botón fijo de WhatsApp: sale al pasar la portada y se aparta cuando el formulario está a la vista
const fijo=document.querySelector('.wa-fijo');
if('IntersectionObserver' in window){
const tapado=new Set();
const vigia=new IntersectionObserver(vistas=>{vistas.forEach(v=>v.isIntersecting?tapado.add(v.target):tapado.delete(v.target));fijo.classList.toggle('visible',!tapado.size)});
vigia.observe(document.querySelector('#inicio'));
vigia.observe(document.querySelector('#contact-form'));
}else fijo.classList.add('visible');

// Galería: abre la foto en grande
const visor=document.querySelector('.visor');
const marco=visor.querySelector('figure');
document.querySelectorAll('.obra').forEach(obra=>obra.addEventListener('click',()=>{
  const pie=obra.querySelector('span').textContent;
  const foto=new Image();
  foto.src=obra.dataset.grande;
  foto.alt=pie;
  marco.querySelector('img')?.remove();
  marco.prepend(foto);
  marco.querySelector('figcaption').textContent=pie;
  visor.showModal();
}));
visor.addEventListener('click',e=>{if(e.target===visor||e.target.closest('.cerrar'))visor.close()});
