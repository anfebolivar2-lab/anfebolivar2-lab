// El proveedor ve sus pedidos abiertos con su enlace privado y confirma la fecha
'use strict';
(()=>{
  const {$,nodo,bd,dia}=TH,k=location.hash.slice(1),D=$('#dice'),hoy=(n=0)=>new Date(Date.now()-5*36e5+n*864e5).toISOString().slice(0,10),U={unidad:'unidades',juego:'juegos',metro:'metros',litro:'litros',cuarto:'cuartos',galon:'galones',balde:'baldes',tambor:'tambores',kilo:'kilos'};
  const MAL={enlace_invalido:'Este pedido ya no está abierto. Actualice la página.',fecha:'Escoja una fecha entre hoy y seis meses.',muchos_cambios:'Ya cambió la fecha muchas veces. Escríbanos por WhatsApp.'};
  function tarjeta(p,i){
    const f=nodo('form',null,'bloque form'),t=nodo('h2','Pedido del '+dia(p.pedida)),e=nodo('p',p.confirma?`Confirmado para el ${dia(p.confirma.fecha)}${p.confirma.nota?'. '+p.confirma.nota:''}`:p.fecha?`Lo esperamos el ${dia(p.fecha)}. Falta que usted confirme.`:'Falta que usted confirme la fecha.'),r=nodo('p');r.setAttribute('role','status');
    const fe=nodo('input'),no=nodo('input'),b=nodo('button',p.confirma?'Cambiar la fecha':'Confirmar la fecha','btn primary');Object.assign(fe,{type:'date',required:true,min:hoy(),max:hoy(180),value:p.confirma?.fecha||p.fecha||''});Object.assign(no,{type:'text',maxLength:200,autocomplete:'off'});
    if(fe.value<hoy())fe.value='';f.method='post';f.action='#';f.append(t,nodo('ul',null,'',...(p.items||[]).map(x=>nodo('li',`${Number(x.c).toLocaleString('es-CO')} ${+x.c===1?x.u:U[x.u]||x.u} · ${x.n}${x.m?', '+x.m:''}${x.r?' · Ref. '+x.r:''}`))),e,nodo('label',null,'','Cuándo llega',fe),nodo('label',null,'','Nota (opcional)',no),b,r);
    f.addEventListener('submit',async s=>{s.preventDefault();b.disabled=true;r.textContent='Guardando…';try{await bd('confirmar_compra',{p_enlace:k,p_compra:p.id,p_fecha:fe.value,p_nota:no.value.trim()});r.textContent='Listo. Ya le avisamos al almacén.';e.textContent=`Confirmado para el ${dia(fe.value)}${no.value.trim()?'. '+no.value.trim():''}`;b.textContent='Cambiar la fecha'}catch(x){r.textContent=MAL[x.message]||'No se pudo guardar. Revise su internet e intente otra vez.'}b.disabled=false});
    return f;
  }
  (async()=>{
    if(!/^[0-9a-f-]{36}$/i.test(k)){D.textContent='Abra el enlace completo que le mandamos por WhatsApp.';return}
    try{const x=await bd('ver_proveedor',{p_enlace:k});if(!x){D.textContent='Este enlace ya no está activo. Pídanos uno nuevo por WhatsApp.';return}
      D.textContent=x.pedidos.length?`${x.proveedor}: tiene ${x.pedidos.length} ${x.pedidos.length===1?'pedido abierto':'pedidos abiertos'}.`:`${x.proveedor}: no tiene pedidos abiertos en este momento.`;$('#pedidos').replaceChildren(...x.pedidos.map(tarjeta))}
    catch{D.textContent='No se pudieron cargar los pedidos. Revise su internet y actualice la página.'}
  })();
})();
