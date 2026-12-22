'use strict';
document.documentElement.classList.add('js');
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
  lines.push(`Asunto: ${data.get('asunto')}`,'',data.get('mensaje'));
  window.open(`https://wa.me/573158540467?text=${encodeURIComponent(lines.join('\n'))}`,'_blank','noopener');
});
document.querySelector('#contact-form button').disabled=false;

