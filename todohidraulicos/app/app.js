// Avisa que la descarga empezó. Sin este archivo el botón descarga igual
const b=document.querySelector('#bajar'),e=document.querySelector('#estado');
if(/iPhone|iPad/.test(navigator.userAgent))e.textContent='Este archivo es para Android. En iPhone abra el panel en Safari, toque Compartir y elija «Agregar a inicio».';
b.addEventListener('click',()=>{b.textContent='Descargando… revise las notificaciones';e.textContent='Cuando termine, abra el archivo TODOHIDRAULICOS.apk y toque Instalar.';setTimeout(()=>{b.textContent='Descargar otra vez'},15000)});
