'use strict';
document.documentElement.classList.add('js');
const menuButton=document.querySelector('.toggle');
const menu=document.querySelector('.links');
menuButton.addEventListener('click',()=>{const open=menu.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(open));menuButton.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú')});
menu.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{menu.classList.remove('open');menuButton.setAttribute('aria-expanded','false')}));
if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('show');observer.unobserve(entry.target)}}),{threshold:.12});document.querySelectorAll('.reveal').forEach(el=>observer.observe(el))}else document.querySelectorAll('.reveal').forEach(el=>el.classList.add('show'));
document.querySelector('#contact-form').addEventListener('submit',event=>{event.preventDefault();const data=new FormData(event.currentTarget);const subject=`${data.get('asunto')} · ${data.get('nombre')}`;const body=`Nombre: ${data.get('nombre')}\nCorreo: ${data.get('correo')}\nTeléfono: ${data.get('telefono')}\nAsunto: ${data.get('asunto')}\n\nMensaje:\n${data.get('mensaje')}`;window.location.href=`mailto:gerencia@todohidraulicos.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`});
document.querySelector('#contact-form button').disabled=false;

