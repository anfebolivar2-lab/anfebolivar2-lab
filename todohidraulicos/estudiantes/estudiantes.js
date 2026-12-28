// Material que publica la empresa y solicitud de visita de un colegio
'use strict';
(()=>{
  const {$,nodo,enlace,bd}=TH,F=$('#colegio'),A=F.querySelector('.aviso');
  F.fecha.min=clave(new Date(+hoy+DIA));F.fecha.max=clave(new Date(+hoy+120*DIA));
  F.addEventListener('submit',async e=>{
    e.preventDefault();const b=F.querySelector('button');if(b.disabled)return;const f=new Date(F.fecha.value);
    if(!f.getUTCDay()||festivos(f.getUTCFullYear()).has(clave(f))){A.textContent='Ese día el taller no abre. Escoja otro.';return}
    b.disabled=true;A.textContent='Enviando…';
    try{const n=await bd('enviar_solicitud',{p_clase:'colegio',p_nombre:F.nombre.value,p_telefono:F.telefono.value,p_correo:F.correo.value,p_mensaje:F.mensaje.value,p_datos:{colegio:F.colegio.value.trim(),cuantos:F.cuantos.value,fecha:F.fecha.value},p_autorizo:F.autorizo.checked});F.reset();A.textContent=`Recibida. Es la solicitud número ${n}. Lo llamamos para confirmar el día.`}
    catch(x){A.textContent=x.message==='demasiadas_solicitudes'?'Ya envió varias solicitudes. Intente en una hora.':x.message==='datos_invalidos'?'Revise los datos: el teléfono lleva solo números.':'No se pudo enviar. Revise internet e intente de nuevo.'}
    b.disabled=false;
  });
  bd('taller_vivo').then(t=>{if(!t.estudio.length)return;$('#material .contenido').replaceChildren(...t.estudio.map(x=>nodo('article',null,'bloque',nodo('h3',x.t),nodo('p',x.x),x.u?enlace('Abrir',x.u):null)));$('#material').hidden=false;$('.saltos a[href="#material"]').hidden=false}).catch(()=>{});
})();
