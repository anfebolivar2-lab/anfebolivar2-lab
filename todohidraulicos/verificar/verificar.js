// Confirma si un documento salió de la empresa. No muestra nombres ni teléfonos de clientes
'use strict';
(()=>{
  const {$,bd,plata}=TH,F=$('#verifica'),R=$('.respuesta'),A=F.querySelector('.aviso');
  F.addEventListener('submit',async e=>{
    e.preventDefault();const b=F.querySelector('button');if(b.disabled)return;b.disabled=true;R.hidden=true;A.textContent='Buscando…';
    try{const d=await bd('verificar_documento',{p_codigo:F.codigo.value});A.textContent='';R.hidden=false;R.classList.toggle('mala',!d?.vale);
      R.textContent=!d?'No encontramos ese código. Revise que esté bien escrito. Si sigue sin salir, llámenos antes de confiar en el documento.':[d.vale?'Sí es un documento de TODOHIDRAULICOS.':'Este documento lo hicimos nosotros, pero ya no está vigente.',d.clase+(d.numero?` número ${String(d.numero).padStart(4,'0')}`:''),d.nombre&&'A nombre de '+d.nombre,d.curso&&'Curso: '+d.curso,d.horas&&`Duración: ${d.horas} horas`,d.equipo&&'Equipo: '+d.equipo,d.fecha&&'Fecha: '+TH.dia(d.fecha.length>10?new Date(+new Date(d.fecha)-5*36e5).toISOString():d.fecha),d.valor!=null&&'Valor: '+plata(d.valor),'','Compare estos datos con los del papel. Si no son iguales, el papel fue cambiado.'].filter(x=>x!=null&&x!==false).join('\n');
    }catch(x){A.textContent=x.message==='demasiadas_consultas'?'Hizo muchas consultas. Intente en una hora.':'No pudimos consultar ahora. Llámenos y lo revisamos.'}
    b.disabled=false;
  });
  const c=new URLSearchParams(location.search).get('c');if(c){F.codigo.value=c.slice(0,14);F.requestSubmit()}
})();
