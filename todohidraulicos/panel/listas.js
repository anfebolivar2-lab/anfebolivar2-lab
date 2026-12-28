// Controles y listas: cada renglón de LIBRO es una libreta completa. Todas usan la tabla de fichas.
// [clase, quién la usa, módulo, uno, otros, preguntas, opciones]
// Quién: J solo administración · O oficina · L escribe la oficina y leen todos · T escriben y leen todos · M cada empleado pide lo suyo y administración responde · P personal, solo la ve su dueño · E la escribe administración y la ve ese empleado
// Preguntas: clave:Pregunta:tipo, separadas por |. Con * es obligatoria. Tipos: T texto largo, n número, $ dinero, f fecha, h hora, s sí o no, p empleado, o orden, c cliente, P producto, r proveedor, e enlace, [a,b,c] lista
const libro=(d,...k)=>k.every(x=>d[x]!=null),entre=(a,b)=>b?a/b:0;
const LIBRO={
'Taller':[
  ['subtrabajo','T','equipos','Parte de un trabajo','Partes de los trabajos','orden:Orden:o*|titulo:Qué hay que hacer*|persona_id:Quién lo hace:p',{fin:'Ya quedó'}],
  ['tiemponormal','L','equipos','Tiempo normal','Tiempos normales','titulo:Equipo (cilindro, bomba, motor)*|tarea:Tarea:[Desarmar,Rectificar,Armar,Probar,Lavar,Otra tarea,Todo el trabajo]|horas:Horas normales*:n',{nota:'La orden avisa cuando una tarea pasa de este tiempo. Se compara con el cronómetro de la orden.'}],
  ['guiapasos','L','equipos','Guía paso a paso','Guías paso a paso','titulo:Para qué trabajo o equipo*|pasos:Escriba un paso en cada renglón*:T',{nota:'En la orden, con «Seguir una guía», cada paso se marca y puede llevar foto.'}],
  ['fuerahorario','T','equipos','Equipo recibido fuera de horario','Equipos recibidos fuera de horario','titulo:Qué dejaron*|cliente:Quién lo dejó*:c|telefono:Teléfono|placa:Placa del vehículo|fecha:Fecha:f*|entra:Hora:h|nota:Cómo llegó:T',{fin:'Ya tiene orden',llama:1}],
  ['entregaparcial','O','equipos','Entrega parcial','Entregas parciales','orden:Orden:o*|titulo:Qué se llevó*|recibe:Quién lo recibió*|queda:Qué queda en el taller*|fecha:Fecha:f*',{fin:'Ya se llevó todo'}],
  ['piezascambiadas','T','equipos','Piezas cambiadas','Piezas cambiadas','orden:Orden:o*|titulo:Qué piezas*|como2:Qué decidió el cliente:[Se las lleva,Las deja en el taller,Falta preguntarle]|recibe:Quién las recibió|fecha:Fecha:f*'],
  ['abandonado','O','equipos','Equipo abandonado','Equipos abandonados','orden:Orden:o*|titulo:Equipo*|fecha:Primer aviso:f*|hasta:Próximo aviso:f*|avisos:Avisos enviados y por dónde:T',{aviso:3,fin:'Ya lo recogió',nota:'Guarde aquí cada aviso y su fecha. Antes de vender o botar un equipo, consulte con su abogado.'}],
  ['trasladosede','T','equipos','Traslado entre sedes','Traslados entre sedes','orden:Orden:o*|titulo:Equipo o pieza*|desde:Sale de:[Calle 2,Sede Sur]|llega:Llega a:[Sede Sur,Calle 2]|lleva:Quién lo lleva*|fecha:Salió el:f*',{fin:'Ya lo recibieron',pide:'recibe:Quién lo recibió*'}],
  ['equipotaller','O','equipos','Máquina del taller','Máquinas del taller','titulo:Máquina (torno, prensa, compresor)*|serie:Serie|trabajo:Qué se le hace:T|hasta:Próximo mantenimiento:f*|cada:Se repite:cada',{aviso:7,vuelve:1}],
  ['codigofalla','T','equipos','Código de falla','Códigos de falla','titulo:Código*|marca:Marca*|modelo:Modelo|significa:Qué significa*:T|solucion:Qué revisar:T'],
  ['temperatura','T','equipos','Temperatura del aceite','Temperaturas del aceite','orden:Orden:o|titulo:Equipo*|antes:Antes (°C)*:n|despues:Después (°C):n|fecha:Fecha:f*',{x:d=>libro(d,'antes','despues')&&`${d.despues<=d.antes?'Bajó':'Subió'} ${numero(Math.abs(d.antes-d.despues))} °C`}],
  ['analisisaceite','T','equipos','Análisis de aceite','Análisis de aceite','titulo:Máquina*|cliente:Cliente:c|codigo:Limpieza ISO 4406 (18/16/13)|meta:Limpieza que necesita (18/16/13)|agua:Agua (ppm):n|estado:Resultado:[Bueno,Vigilar,Cambiar]|fecha:Fecha:f*|nota:Nota:T',{x:d=>{const a=(d.codigo||'').split('/').map(Number),b=(d.meta||'').split('/').map(Number);return a.length===3&&b.length===3&&[...a,...b].every(n=>n>0)&&(a.every((n,i)=>n<=b[i])?'Cumple la limpieza':'No cumple la limpieza')}}],
  ['caudal','T','equipos','Prueba de caudal','Pruebas de caudal','orden:Orden:o|titulo:Bomba*|medido:Caudal medido (L/min)*:n|esperado:Caudal esperado (L/min)*:n|presion:Presión de la prueba (psi):n|fecha:Fecha:f*',{x:d=>{const p=Math.round(entre(d.medido,d.esperado)*100);return `Entrega ${p} % de lo esperado`}}],
  ['causafalla','T','equipos','Causa de una falla','Causas de las fallas','orden:Orden:o*|titulo:Qué se dañó*|causa:Causa principal:[Suciedad en el aceite,Desgaste normal,Mal uso,Falta de mantenimiento,Golpe,Repuesto defectuoso,Mal montaje,Otra]|consejo:Recomendación al operador:T',{cuenta:'causa'}],
  ['retrabajo','T','equipos','Trabajo repetido','Trabajos repetidos','orden:Orden:o*|titulo:Qué hubo que repetir*|motivo:Por qué*:T|horas:Horas perdidas:n|valor:Costo aproximado:$|fecha:Fecha:f*'],
  ['soldadura','T','equipos','Soldadura','Control de soldadura','orden:Orden:o|titulo:Pieza*|persona_id:Quién soldó:p|material:Electrodo o alambre|revision:Revisión:[Pendiente,Aprobada,Se debe repetir]|fecha:Fecha:f*',{cuenta:'revision'}],
  ['cromado','T','equipos','Cromado','Control de cromado','orden:Orden:o|titulo:Pieza*|antes:Medida antes (mm):n|despues:Medida después (mm):n|rugosidad:Rugosidad Ra (µm):n|limite:Rugosidad máxima (µm):n|fecha:Fecha:f*',{x:d=>[libro(d,'antes','despues')&&`Diferencia: ${numero(Math.round((d.despues-d.antes)*1000)/1000)} mm`,libro(d,'rugosidad','limite')&&(d.rugosidad<=d.limite?'Rugosidad dentro del límite':'Rugosidad por encima del límite')].filter(Boolean).join(' · ')}],
  ['manguera','T','equipos','Manguera a la medida','Mangueras a la medida','titulo:Cliente:c*|maquina:Máquina y lugar*|diametro:Diámetro*|largo:Largo (cm)*:n|acople1:Acople de un lado*|acople2:Acople del otro lado*|presion:Presión de trabajo (psi):n|fecha:Fecha:f*'],
  ['consumible','T','equipos','Consumible usado','Consumibles por trabajo','orden:Orden:o*|titulo:Material (soldadura, discos, lijas)*|cantidad:Cantidad*:n|valor:Costo:$'],
  ['prestamoequipo','O','equipos','Equipo prestado','Equipos prestados a clientes','titulo:Equipo que se presta*|cliente:Cliente*:c|telefono:Teléfono*|fecha:Entregado el:f*|hasta:Debe devolverlo el:f*|estado:Cómo va:T',{aviso:1,fin:'Ya lo devolvió',wa:(f,d)=>`Hola, ${d.cliente}. Le escribimos de TODOHIDRAULICOS para recordarle la devolución de: ${f.titulo}, el ${fechaDia(f.hasta)}.`}],
  ['lavado','T','equipos','Lavado de piezas','Lavado de piezas','orden:Orden:o|titulo:Piezas*|persona_id:Responsable:p|fecha:Entraron el:f*|entra:Hora de entrada:h',{fin:'Ya salieron'}],
  ['secado','T','equipos','Secado o curado','Secado y curado','orden:Orden:o|titulo:Qué se está secando*|fecha:Empezó el:f*|entra:Hora en que empezó:h*|horas:Horas que necesita*:n',{fin:'Ya está listo',x:(d,f)=>{const m=Date.parse(`${f.fecha}T${d.entra}:00-05:00`)+d.horas*36e5;return m<=Date.now()?'Ya debe estar listo':'Queda listo: '+momento(m)}}],
  ['pintura','T','equipos','Pintura usada','Pintura usada','orden:Orden:o|titulo:Equipo*|color:Color*|codigo:Código|marca:Marca|cantidad:Cantidad'],
  ['sobrante','T','equipos','Sobrante de material','Sobrantes de material','titulo:Material*|medidas:Medidas*|donde:Dónde está*',{fin:'Ya se usó'}],
  ['izaje','T','equipos','Planilla de izaje','Planillas de izaje','titulo:Qué se va a levantar*|peso:Peso (kg)*:n|capacidad:Capacidad del equipo (kg)*:n|equipo:Grúa o polipasto*|eslingas:Eslingas y ángulo*|persona_id:Responsable:p|fecha:Fecha:f*',{x:d=>{const p=Math.round(entre(d.peso,d.capacidad)*100);return p>100?`No se puede: pesa ${p} % de la capacidad`:`Usa ${p} % de la capacidad`}}],
  ['reserva','T','equipos','Reserva de grúa o puesto','Reservas de grúa y puestos','titulo:Qué se reserva:[Grúa,Montacargas,Torno,Prensa,Banco de pruebas]|fecha:Día:f*|entra:Desde:h*|sale:Hasta:h*|persona_id:Para quién:p|nota:Para qué',{revisa:(d,yo)=>{if(d.sale<=d.entra)return 'La hora final debe ser después de la inicial.';const x=deTipo('reserva').find(f=>f.id!==yo?.id&&f.titulo===d.titulo&&f.fecha===d.fecha&&f.datos.entra<d.sale&&f.datos.sale>d.entra);return x&&`${d.titulo} ya está reservado de ${x.datos.entra} a ${x.datos.sale}.`},fin:'Ya terminó'}],
  ['limpieza','T',null,'Limpieza del puesto','Limpieza de los puestos','titulo:Puesto o área*|piso:Piso limpio y seco:s|herramienta:Herramienta guardada:s|residuos:Trapos y aceite en su lugar:s|apagado:Máquinas apagadas:s|persona_id:Quién revisó:p|fecha:Fecha:f*']],
'Calidad':[
  ['calibracion','O','equipos','Instrumento','Calibración de instrumentos','titulo:Manómetro, micrómetro u otro*|serie:Serie|empresa:Quién lo calibra|fecha:Última calibración:f|hasta:Próxima calibración:f*|cada:Se repite:cada',{aviso:30,vuelve:1}],
  ['noconforme','T','equipos','Producto no conforme','Productos no conformes','orden:Orden:o|titulo:Qué salió mal*|accion:Qué se hizo*:T|persona_id:Responsable:p|fecha:Fecha:f*',{fin:'Ya se corrigió'}],
  ['mejora','O',null,'Acción de mejora','Acciones de mejora','titulo:Qué se va a mejorar*|causa:Por qué pasó:T|persona_id:Responsable:p|hasta:Para cuándo:f*',{aviso:3,fin:'Ya se hizo'}],
  ['auditoria','O',null,'Pregunta de auditoría','Auditoría interna','titulo:Pregunta o requisito*|resultado:Resultado:[Cumple,No cumple,Cumple en parte,Sin revisar]|hallazgo:Hallazgo:T|fecha:Fecha:f*',{cuenta:'resultado'}],
  ['documento','L',null,'Documento controlado','Control de documentos','titulo:Nombre del formato*|codigo:Código|version:Versión*|enlace:Enlace del archivo:e|fecha:Fecha de la versión:f*|hasta:Revisarlo otra vez el:f',{aviso:15}]],
'Seguridad en el trabajo':[
  ['extintor','T',null,'Extintor o botiquín','Extintores y botiquines','titulo:Cuál y dónde está*|revision:Estado:[Bien,Recargar o completar,Cambiar]|fecha:Última revisión:f*|hasta:Vence o se revisa el:f*|nota:Nota',{aviso:15,cuenta:'revision'}],
  ['simulacro','L',null,'Simulacro','Simulacros','titulo:Clase de simulacro*|fecha:Fecha:f*|asisten:Quiénes participaron:T|minutos:Minutos de evacuación:n|mejoras:Qué hay que mejorar:T'],
  ['eppTarea','L',null,'Protección por tarea','Elementos de protección por tarea','titulo:Tarea (soldar, levantar, pintar)*|usar:Qué se debe usar*:T|cuidado:Con qué tener cuidado:T'],
  ['riesgo','L',null,'Riesgo','Matriz de riesgos','titulo:Peligro*|area:Área*|probable:Qué tan probable:[1 Baja,2 Media,3 Alta]|grave:Qué tan grave:[1 Leve,2 Seria,3 Muy grave]|control:Cómo se controla*:T|persona_id:Responsable:p',{x:d=>{const n=parseInt(d.probable)*parseInt(d.grave);return `Nivel ${n>=6?'alto':n>=3?'medio':'bajo'} (${n} de 9)`}}],
  ['comite','L',null,'Acta del comité','Comité de seguridad','titulo:Tema*|fecha:Fecha:f*|asisten:Asistentes:T|acuerdos:Acuerdos y tareas*:T|hasta:Próxima reunión:f',{aviso:3}],
  ['bloqueo','T',null,'Bloqueo de máquina','Bloqueo de máquinas','titulo:Máquina bloqueada*|candado:Número del candado*|persona_id:Quién la bloqueó:p*|motivo:Motivo*|fecha:Fecha:f*',{fin:'Ya se desbloqueó',pregunta:'¿Quien puso el candado ya lo retiró y no hay nadie en la máquina?'}],
  ['eslinga','T',null,'Eslinga o cadena','Eslingas y cadenas','titulo:Cuál (número o color)*|capacidad:Capacidad (kg):n|revision:Estado:[Buena,Vigilar,No usar]|fecha:Última revisión:f*|hasta:Próxima revisión:f*',{aviso:7,cuenta:'revision'}],
  ['aseo','T',null,'Revisión de orden y aseo','Orden y aseo por área','titulo:Área*|nota5:Calificación:[5 Excelente,4 Buena,3 Regular,2 Mala,1 Muy mala]|mejorar:Qué mejorar:T|fecha:Fecha:f*'],
  ['residuo','O',null,'Entrega de residuos','Residuos y aceite usado','titulo:Residuo:[Aceite usado,Filtros usados,Trapos con aceite,Baterías,Otro]|cantidad:Cantidad*:n|unidad:Unidad:[Galones,Kilos,Unidades,Canecas]|empresa:A quién se entregó*|certificado:Número del certificado|fecha:Fecha:f*',{suma:'cantidad'}],
  ['fumigacion','O',null,'Fumigación o aseo del local','Fumigación y aseo del local','titulo:Servicio*|empresa:Quién lo hace|valor:Valor:$|hasta:Próxima vez:f*|cada:Se repite:cada',{aviso:7,vuelve:1}],
  ['hojaseguridad','L',null,'Hoja de seguridad','Hojas de seguridad','titulo:Producto químico*|enlace:Enlace de la hoja*:e|cuidado:Qué hacer si hay contacto o derrame:T']],
'Empleados':[
  ['solicitud','M',null,'Permiso o vacaciones','Permisos y vacaciones','titulo:Qué pide:[Permiso,Vacaciones,Cambio de turno,Compensatorio]|fecha:Desde:f*|hasta:Hasta:f*|con:Si es cambio de turno, con quién|motivo:Motivo (opcional):T',{aprueba:1}],
  ['pidecompra','M',null,'Solicitud de compra','Solicitudes de compra','titulo:Qué hace falta*|cantidad:Cantidad*:n|para:Para qué trabajo|urgente:Es urgente:s',{aprueba:1}],
  ['idea','M',null,'Idea','Buzón de ideas','titulo:Su idea*|detalle:Cómo ayudaría:T',{aprueba:1,si:'La vamos a hacer',no:'Por ahora no'}],
  ['reintegro','M',null,'Reintegro','Reintegros a empleados','titulo:Qué compró*|valor:Valor*:$|soporte:Número del recibo*|fecha:Fecha:f*',{aprueba:1,si:'Ya se le pagó'}],
  ['reconocimiento','T',null,'Reconocimiento','Reconocimientos','persona_id:A quién:p*|titulo:Por qué lo felicita*|fecha:Fecha:f*'],
  ['sabe','L',null,'Habilidad','Qué sabe hacer cada uno','persona_id:Empleado:p*|titulo:Qué sabe hacer*|nivelsabe:Nivel:[Aprende,Lo hace solo,Puede enseñar]'],
  ['cumple','L',null,'Cumpleaños','Cumpleaños','titulo:Nombre*|hasta:Próximo cumpleaños:f*|telefono:Teléfono|cada:Se repite:anual',{aviso:1,vuelve:1,hecho:'Ya lo felicité',wa:f=>`¡Feliz cumpleaños, ${f.titulo}! Le deseamos un gran día de parte de todo el equipo de TODOHIDRAULICOS.`}],
  ['emergencia','J',null,'Contacto de emergencia','Contactos de emergencia','persona_id:Empleado:p*|titulo:A quién llamar*|parentesco:Parentesco|telefono:Teléfono*',{llama:1}],
  ['talla','O',null,'Tallas','Tallas de dotación','persona_id:Empleado:p*|titulo:Camisa y pantalón*|botas:Botas|guantes:Guantes'],
  ['fincontrato','J',null,'Contrato de empleado','Contratos de empleados','persona_id:Empleado:p*|titulo:Clase de contrato*|fecha:Empezó:f*|hasta:Termina:f*',{aviso:35}],
  ['examen','J',null,'Examen médico','Próximos exámenes médicos','persona_id:Empleado:p*|titulo:Clase de examen:[Ingreso,Periódico,Retiro]|hasta:Fecha del próximo:f*',{aviso:15,fin:'Ya se hizo',nota:'Guarde solo la fecha. No escriba resultados ni enfermedades.'}],
  ['compensa','E',null,'Compensatorio','Días compensatorios','persona_id:Empleado:p*|titulo:Por qué se le debe*|dias:Días que se le deben*:n|fecha:Fecha:f*',{fin:'Ya los tomó',suma:'dias'}],
  ['aprender','E',null,'Meta de aprendizaje','Plan de aprendizaje','persona_id:Empleado:p*|titulo:Qué va a aprender*|con:Quién le enseña|hasta:Para cuándo:f*',{aviso:7,fin:'Ya lo aprendió'}],
  ['sena','O',null,'Practicante','Practicantes del SENA','titulo:Nombre*|programa:Programa*|tutor:Tutor en la empresa*|horas:Horas cumplidas:n|necesita:Horas que necesita:n|hasta:Termina:f*',{aviso:15,x:d=>libro(d,'horas','necesita')&&`Lleva ${Math.round(entre(d.horas,d.necesita)*100)} % de las horas`}],
  ['contratista','O',null,'Contratista','Contratistas','titulo:Nombre o empresa*|trabajo:Qué hace*|telefono:Teléfono|valor:Valor acordado:$|social:Seguridad social al día:s|hasta:Termina o se revisa:f*',{aviso:7}],
  ['vacante','J',null,'Candidato','Vacantes y candidatos','titulo:Nombre del candidato*|cargo:Para qué cargo*|telefono:Teléfono|etapa:Etapa:[Hoja de vida,Entrevista,Prueba,Elegido,No sigue]|nota:Nota:T',{cuenta:'etapa'}],
  ['evaluacion','E',null,'Evaluación','Evaluación de empleados','persona_id:Empleado:p*|titulo:Periodo (ejemplo: 2026)*|metas:Metas que cumplió:T|fortalezas:Fortalezas:T|mejorar:Qué puede mejorar:T|fecha:Fecha:f*'],
  ['reunion','L',null,'Reunión','Reuniones','titulo:Tema*|fecha:Fecha:f*|asisten:Quiénes:T|acuerdos:Acuerdos y responsables*:T'],
  ['emergenciaturno','L',null,'Turno de emergencia','Turnos de emergencia','persona_id:Quién contesta:p*|titulo:Horario (noche, domingo)*|telefono:Teléfono*|fecha:Desde:f*|hasta:Hasta:f*',{llama:1}]],
'Clientes y ventas':[
  ['puntos','J',null,'Regla de puntos','Programa de puntos y recomendados','titulo:Nombre del programa*|cada:Cuántos pesos pagados dan un punto*:$|vale:Cuánto vale cada punto en descuento*:$|fecha:Se cuentan los pagos desde:f*|referido:Beneficio por recomendar a otro cliente:T',{fin:'Apagar el programa',revisa:d=>!(d.cada>0)||!(d.vale>0)?'Los dos valores deben ser mayores que cero.':d.vale>=d.cada?'Cada punto vale lo mismo o más de lo que el cliente paga por ganarlo. Baje el descuento.':'',x:d=>`Es el ${numero(d.vale/d.cada*100)} % de lo que pagan`,nota:'El cliente ve sus puntos en su cuenta en línea y pide cambiarlos. Mientras no haya una regla, nadie ve puntos. Vale la última que esté activa.'}],
  ['alertacliente','O','clientes','Alerta de un cliente','Alertas de clientes','titulo:Cliente*:c|telefono:Teléfono|aviso:Qué hay que saber*:[Pide factura,Llamar antes de hacer algo,Pago por adelantado,Cliente preferencial,Otro]|nota:Nota:T',{nota:'Sale al recibirle un equipo y al abrir sus órdenes. Solo la ve la oficina.'}],
  ['clienteunido','O','clientes','Cliente unido','Clientes unidos','titulo:Nombre que queda*|principal:Teléfono que queda*|otro:Teléfono repetido*',{nota:'El historial de los dos teléfonos se ve junto. Para separarlos toque «Quitar»: las órdenes no cambian.',revisa:d=>diez(d.principal).length<7||diez(d.otro).length<7||diez(d.principal)===diez(d.otro)?'Escriba dos teléfonos distintos y completos.':''}],
  ['oportunidad','O','clientes','Oportunidad de venta','Oportunidades de venta','titulo:Cliente:c*|telefono:Teléfono*|interes:Qué le interesa*|valor:Valor posible:$|etapa:Etapa:[Interesado,Cotizado,Negociando,Ganada,Perdida]|paso:Próximo paso|hasta:Cuándo:f*',{aviso:0,cuenta:'etapa',suma:'valor',fin:'Terminó',wa:f=>`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS.`}],
  ['llamada','O',null,'Llamada pendiente','Llamadas por hacer','titulo:A quién llamar:c*|telefono:Teléfono*|motivo:Para qué*|hasta:Cuándo:f*',{aviso:0,fin:'Ya lo llamé',llama:1,wa:f=>`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS.`}],
  ['contacto','O','clientes','Contacto de una empresa','Contactos por empresa','titulo:Empresa u obra:c*|nombre:Nombre de la persona*|area:Se encarga de:[Compras,Mantenimiento,Pagos,Recibe en la obra,Autoriza el trabajo,Otro]|telefono:Teléfono*',{llama:1,wa:(f,d)=>`Hola, ${d.nombre}. Le escribimos de TODOHIDRAULICOS.`}],
  ['ingresoobra','L',null,'Requisito de ingreso','Requisitos para entrar a una obra','titulo:Empresa u obra:c*|pide:Cursos y papeles que piden*:T|horario:Horario de ingreso|parqueo:Entrada y parqueo'],
  ['segundavisita','O','visitas','Segunda visita','Segundas visitas pendientes','titulo:Cliente:c*|telefono:Teléfono*|falto:Qué faltó*:T|hasta:Para cuándo:f*',{aviso:2,fin:'Ya se terminó',wa:f=>`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS para coordinar la visita que falta. ¿Le queda bien el ${fechaDia(f.hasta)}?`}],
  ['licitacion','J',null,'Licitación','Licitaciones','titulo:Empresa y objeto*|papeles:Papeles que piden:T|valor:Valor:$|resultado:Resultado:[En preparación,Enviada,Ganada,Perdida]|hasta:Fecha límite:f*',{aviso:7,cuenta:'resultado',fin:'Terminó'}],
  ['ordencompra','O','dinero','Orden de compra del cliente','Órdenes de compra de clientes','titulo:Cliente:c*|numero:Número*|orden:Orden del taller:o|valor:Valor:$|enlace:Enlace del archivo:e|fecha:Fecha:f*'],
  ['descuentocantidad','L','inventario','Descuento por cantidad','Descuentos por cantidad','titulo:Producto*:P|desde:Desde qué cantidad*:n|porcentaje:Descuento (%)*:n',{nota:'El precio baja solo en ventas y pedidos al llegar a esa cantidad. No se suma a otros descuentos: queda el que más le sirve al cliente.',revisa:d=>!productos.some(p=>p.activo&&rotulo(p).slice(0,120)===d.titulo)?'Elija el producto de la lista.':d.porcentaje>=.5&&d.porcentaje<=90?'':'El descuento va de 0,5 a 90 %.'}],
  ['frase','L',null,'Respuesta para el cliente','Respuestas para objeciones','titulo:Lo que dice el cliente*|responde:Qué responder*:T'],
  ['mensajewa','O',null,'Mensaje de WhatsApp','Mensajes de WhatsApp','titulo:Nombre del mensaje*|texto:Mensaje*:T',{mensaje:1}],
  ['perdida','O',null,'Venta perdida','Ventas perdidas por falta de producto','titulo:Producto que pidieron*|cantidad:Cantidad:n|cliente:Cliente:c|telefono:Teléfono|valor:Valor que se dejó de vender:$|fecha:Fecha:f*',{suma:'valor',wa:(f,d)=>`Hola${d.cliente?', '+d.cliente:''}. Le escribimos de TODOHIDRAULICOS. Ya tenemos ${f.titulo}. ¿Todavía lo necesita?`}],
  ['vale','O','dinero','Vale de compra','Vales de compra','titulo:Para quién:c*|codigo:Código*|valor:Valor*:$|hasta:Vence:f*',{fin:'Ya lo usó',suma:'valor'}],
  ['alquiler','O','dinero','Equipo alquilado','Alquiler de equipos','titulo:Equipo*|cliente:Cliente:c*|telefono:Teléfono*|valor:Valor del alquiler*:$|deposito:Depósito:$|fecha:Entregado el:f*|hasta:Debe devolverlo el:f*',{aviso:1,fin:'Lo devolvió',pide:'devuelto:Cuánto depósito se le devolvió:$',suma:'valor',wa:(f,d)=>`Hola, ${d.cliente}. Le recordamos que el alquiler de ${f.titulo} termina el ${fechaDia(f.hasta)}. TODOHIDRAULICOS.`}],
  ['muestra','O',null,'Muestra entregada','Muestras gratis','titulo:Producto*|cliente:A quién:c*|cantidad:Cantidad:n|fecha:Fecha:f*'],
  ['regalo','O',null,'Regalo','Regalos de fin de año','titulo:Cliente:c*|que:Qué se le da*|persona_id:Quién lo entrega:p|entregado:Ya se entregó:s'],
  ['obra','O',null,'Obra de la región','Obras de la región','titulo:Obra o empresa*|lugar:Municipio*|contacto:Contacto|telefono:Teléfono|maquinas:Máquinas que tienen:T|hasta:Visitarla el:f',{aviso:2}],
  ['competencia','J',null,'Precio de la competencia','Precios de la competencia','titulo:Producto o servicio*|quien:Quién lo vende*|valor:Precio de ellos*:$|mio:Precio nuestro:$|fecha:Fecha:f*',{x:d=>libro(d,'mio','valor')&&(d.mio===d.valor?'Mismo precio':`Nuestro precio es ${Math.abs(Math.round(entre(d.mio-d.valor,d.valor)*100))} % más ${d.mio>d.valor?'alto':'bajo'}`)}],
  ['publicacion','O',null,'Publicación','Calendario de publicaciones','titulo:Qué se va a publicar*|red:Dónde:[Facebook,Instagram,WhatsApp,Todas]|texto:Texto:T|hasta:Fecha:f*',{aviso:0,fin:'Ya se publicó'}],
  ['datopersonal','J',null,'Solicitud de datos personales','Solicitudes de datos personales','titulo:Quién lo pide*|telefono:Teléfono o correo*|pide:Qué pide:[Ver sus datos,Corregirlos,Borrarlos,No recibir mensajes]|hasta:Responder antes del:f*',{aviso:5,fin:'Ya se respondió'}],
  ['visitante','T',null,'Visitante','Visitantes del taller','titulo:Nombre*|empresa:Empresa|busca:A quién busca|fecha:Fecha:f*|entra:Hora de entrada:h*',{fin:'Ya salió'}]],
'Compras e inventario':[
  ['equivalente','L','inventario','Repuesto equivalente','Repuestos equivalentes','titulo:Referencia original*|otra:Marca y referencia que también sirve*|nota:Con qué tener cuidado:T'],
  ['devproveedor','O','inventario','Devolución a proveedor','Devoluciones a proveedores','titulo:Producto*|proveedor:Proveedor:r*|cantidad:Cantidad*:n|motivo:Motivo*:T|fecha:Se envió el:f*|hasta:Debe responder el:f',{aviso:1,fin:'Ya respondió',nota:'Esta lista no cambia las existencias. Haga la salida en Inventario.'}],
  ['garantiarep','O','inventario','Garantía de repuesto','Garantías de repuestos','titulo:Repuesto*|proveedor:Proveedor:r*|factura:Factura|orden:En qué orden se puso:o|hasta:Garantía hasta:f*',{aviso:10}],
  ['nucleo','O','inventario','Núcleo por devolver','Núcleos por devolver','titulo:Pieza vieja*|cliente:Quién la debe entregar:c*|telefono:Teléfono|valor:Valor del núcleo:$|hasta:Plazo:f*',{aviso:2,fin:'Ya la entregó',wa:(f,d)=>`Hola, ${d.cliente}. Le recordamos entregar la pieza usada: ${f.titulo}, antes del ${fechaDia(f.hasta)}. TODOHIDRAULICOS.`}],
  ['danado','O','inventario','Producto perdido o dañado','Productos perdidos o dañados','titulo:Producto:P*|cantidad:Cantidad*:n|motivo:Motivo*|persona_id:Responsable:p|valor:Costo:$|fecha:Fecha:f*',{suma:'valor',nota:'Esta lista no cambia las existencias. Haga la salida en Inventario.'}],
  ['guia','O','inventario','Envío en camino','Compras que vienen en camino','titulo:Qué viene*|proveedor:Proveedor:r|transporta:Transportadora*|guia:Número de guía*|hasta:Llega el:f*',{aviso:0,fin:'Ya llegó'}],
  ['reciclaje','O','gastos','Venta de reciclaje','Material reciclable','titulo:Material*|kilos:Kilos*:n|valor:Dinero recibido*:$|empresa:Comprador|fecha:Fecha:f*',{suma:'valor'}],
  ['califica','O','inventario','Calificación de proveedor','Calificación de proveedores','titulo:Proveedor:r*|calidad:Calidad (1 a 5)*:5|precio:Precio (1 a 5)*:5|cumple:Cumplimiento (1 a 5)*:5|nota:Nota:T',{x:d=>`Promedio: ${numero(Math.round((d.calidad+d.precio+d.cumple)/3*10)/10)} de 5`}],
  ['condicion','O','inventario','Condición de proveedor','Plazos y días de despacho','titulo:Proveedor:r*|plazo:Días de plazo para pagar:n|dias:Qué días despacha*|minimo:Pedido mínimo:$|preferido:Para qué productos es el preferido:T'],
  ['contratoprov','J',null,'Contrato con proveedor','Contratos con proveedores','titulo:Proveedor:r*|condiciones:Condiciones*:T|fecha:Empieza:f*|hasta:Termina:f*',{aviso:30}],
  ['prontopago','O','dinero','Descuento por pronto pago','Descuentos por pronto pago','titulo:Proveedor:r*|valor:Valor de la factura*:$|porciento:Descuento (%)*:n|hasta:Pagar antes del:f*',{aviso:3,fin:'Ya se pagó',x:d=>`Se ahorra ${pesos(Math.round(d.valor*d.porciento/100))} si paga a tiempo`}],
  ['importacion','J',null,'Importación','Compras de importación','titulo:Producto*|unidades:Unidades*:n|dolares:Costo total en dólares*:n|tasa:Valor del dólar*:n|flete:Flete:$|impuestos:Impuestos y trámites:$|hasta:Llega el:f',{aviso:1,fin:'Ya llegó',x:d=>{const t=Math.round(d.dolares*d.tasa+(d.flete||0)+(d.impuestos||0));return `Costo final: ${pesos(t)} · ${pesos(Math.round(entre(t,d.unidades)))} por unidad`}}],
  ['consigna','O','inventario','Producto en consignación','Productos en consignación','titulo:Producto*|proveedor:De quién es:r*|cantidad:Cantidad recibida*:n|vendidas:Cuántas se han vendido:n|valor:Se le paga por cada una*:$',{x:d=>`Se le debe ${pesos(Math.round((d.vendidas||0)*d.valor))} · quedan ${numero(d.cantidad-(d.vendidas||0))}`}],
  ['corte','T','inventario','Herramienta de corte','Brocas e insertos gastados','titulo:Broca, inserto o disco*|cantidad:Cuántos se gastaron*:n|orden:En qué orden:o|valor:Costo:$|fecha:Fecha:f*'],
  ['anticipoprov','O','dinero','Anticipo a proveedor','Anticipos a proveedores','titulo:Proveedor:r*|valor:Valor*:$|para:Para qué*|fecha:Fecha:f*|hasta:Debe entregar el:f*',{aviso:1,fin:'Ya cumplió',suma:'valor'}]],
'Dinero':[
  ['arqueo','O','gastos','Conteo de caja','Conteos de caja','titulo:Caja*|fecha:Día:f*|contado:Contado*:$|esperado:Debía haber*:n',{nota:'Es más fácil desde Caja diaria, con «Contar billetes».',x:d=>{const n=d.contado-d.esperado;return n?`${n>0?'Sobraron':'Faltaron'} ${pesos(Math.abs(n))}`:'Cuadró'}}],
  ['categoriagasto','L',null,'Categoría de gasto','Categorías de gasto propias','titulo:Nombre*|grupo:Se suma en:gasto',{nota:'Salen en la lista de tipos al anotar un gasto.'}],
  ['gastofijo','J','gastos','Gasto fijo','Gastos fijos automáticos','titulo:Qué es (arriendo, luz, internet)*|categoria:Categoría:gasto|valor:Valor de cada mes*:$|medio:Cómo se paga:medio|hasta:Próximo cobro:f*',{suma:'valor',nota:'Ese día el sistema lo anota solo en Gastos, y repite cada mes. No paga nada: usted hace el pago.',revisa:d=>d.hasta<HOY()&&'La fecha del próximo cobro no puede haber pasado.'}],
  ['impuesto','O','dinero','Fecha de impuestos','Calendario de impuestos','titulo:Impuesto o trámite*|hasta:Fecha límite:f*|valor:Valor aproximado:$|cada:Se repite:cada|nota:Nota',{aviso:8,vuelve:1,hecho:'Ya se presentó',nota:'Confirme las fechas con su contador.'}],
  ['promesa','O','dinero','Promesa de pago','Promesas de pago','titulo:Cliente:c*|telefono:Teléfono*|orden:Orden:o|valor:Cuánto prometió*:$|hasta:Qué día*:f',{aviso:0,suma:'valor',fin:'Cumplió',falla:'No cumplió',wa:(f,d)=>`Hola, ${f.titulo}. Le escribimos de TODOHIDRAULICOS. Quedamos en su pago de ${pesos(d.valor)} para el ${fechaDia(f.hasta)}. ¿Nos confirma, por favor?`}],
  ['cheque','O','dinero','Cheque','Cheques','titulo:De quién:c*|numero:Banco y número*|valor:Valor*:$|hasta:Se cobra el:f*',{aviso:0,suma:'valor',fin:'Ya se cobró',falla:'Lo devolvieron'}],
  ['prestamo','J','dinero','Préstamo del negocio','Préstamos del negocio','titulo:Banco o persona*|valor:Valor de la cuota*:$|cuotas:Cuotas que faltan*:n|interes:Interés al mes (%):n|hasta:Próxima cuota:f*',{aviso:3,cuota:1,x:d=>`Falta pagar ${pesos(Math.round(d.valor*d.cuotas))}`}],
  ['desgaste','J',null,'Equipo propio','Desgaste de sus equipos','titulo:Equipo*|valor:Cuánto costó*:$|anios:Años de vida útil*:n|fecha:Lo compró el:f*',{x:(d,f)=>{const a=(new Date(HOY())-new Date(f.fecha))/DIA/365.25;return `Hoy vale cerca de ${pesos(Math.max(0,Math.round(d.valor*(1-entre(a,d.anios)))))}`},nota:'Cuenta sencilla: pierde el mismo valor cada año. No reemplaza la del contador.'}],
  ['socio','J',null,'Movimiento de socio','Socios','titulo:Socio*|clase:Qué fue:[Aporte,Retiro,Reparto de ganancias]|valor:Valor*:$|fecha:Fecha:f*|nota:Nota',{cuenta:'clase'}],
  ['seguro','J',null,'Seguro','Seguros de la empresa','titulo:Qué cubre*|empresa:Aseguradora*|poliza:Número de póliza|valor:Valor:$|hasta:Vence:f*',{aviso:30}],
  ['arriendo','J',null,'Contrato de arriendo','Contratos de arriendo','titulo:Local o equipo*|dueno:Dueño*|telefono:Teléfono|valor:Valor al mes*:$|sube:Aumento de cada año (%):n|hasta:Vence:f*',{aviso:60,x:d=>d.sube&&`Con el aumento quedaría en ${pesos(Math.round(d.valor*(1+d.sube/100)))}`}],
  ['donacion','J',null,'Donación o patrocinio','Donaciones y patrocinios','titulo:A quién*|que:Qué se dio*|valor:Valor:$|fecha:Fecha:f*',{suma:'valor'}]],
'Viajes y vehículos':[
  ['viaje','O','gastos','Cuentas de un viaje','Cuentas de los viajes','persona_id:Quién viaja:p*|titulo:A dónde*|entregado:Dinero entregado*:$|comida:Comida:$|hotel:Hotel:$|peajes:Peajes:$|otros:Gasolina y otros:$|fecha:Fecha:f*',{fin:'Cuentas cerradas',x:d=>{const s=d.entregado-(d.comida||0)-(d.hotel||0)-(d.peajes||0)-(d.otros||0);return s>=0?`Sobran ${pesos(s)}`:`Hay que devolverle ${pesos(-s)}`}}],
  ['gasolina','T',null,'Tanqueada','Gasolina y rendimiento','titulo:Placa*|galones:Galones*:n|valor:Valor*:$|km:Kilometraje*:n|fecha:Fecha:f*',{suma:'valor',x:(d,f)=>{const a=deTipo('gasolina').filter(x=>plano(x.titulo)===plano(f.titulo)&&x.datos.km<d.km).sort((x,y)=>y.datos.km-x.datos.km)[0];return a&&`${numero(Math.round(entre(d.km-a.datos.km,d.galones)*10)/10)} km por galón`}}],
  ['multa','O','gastos','Multa o peaje','Multas y peajes por vehículo','titulo:Placa*|clase:Qué fue:[Multa,Peaje,Parqueadero]|valor:Valor*:$|persona_id:Quién manejaba:p|fecha:Fecha:f*',{suma:'valor',cuenta:'clase'}],
  ['camioneta','T',null,'Préstamo de camioneta','Quién tiene la camioneta','titulo:Placa*|persona_id:Quién la tiene:p*|para:Para qué*|km:Kilometraje al salir:n|fecha:Salió el:f*|entra:Hora:h',{fin:'Ya la devolvió'}],
  ['llanta','O','gastos','Cambio de llantas o aceite','Llantas y aceite de los vehículos','titulo:Placa*|que:Qué se cambió*|km:Kilometraje:n|valor:Valor:$|hasta:Próximo cambio:f*|cada:Se repite:cada',{aviso:7,vuelve:1}],
  ['hotel','L',null,'Hotel recomendado','Hoteles recomendados','titulo:Hotel*|lugar:Municipio*|telefono:Teléfono|valor:Precio por noche:$|nota:Qué tal es:T',{llama:1}],
  ['telefonoayuda','L',null,'Teléfono de emergencia','Teléfonos de emergencia','titulo:Hospital, bomberos o policía*|lugar:Municipio*|telefono:Teléfono*',{llama:1}]],
'Página web y sistema':[
  ['avisoweb','J',null,'Aviso en la página','Avisos y promociones en la página','clase:Qué es:[Aviso,Promoción,Horario especial,Noticia,Feria o evento]|titulo:Título*|texto:Texto corto*:T|fecha:Se muestra desde:f*|hasta:Se quita el:f*|dia:Si es horario especial, qué día:f|abre:Ese día abre a las:h|cierra:Ese día cierra a las:h|cerrado:Ese día no se abre:s',{nota:'Sale arriba en la página web y se quita solo cuando pasa la fecha. No escriba datos de clientes.',x:(d,f)=>f.fecha>HOY()?'Todavía no sale':f.hasta<HOY()?'Ya se quitó de la página':'Está en la página'}],
  ['recordatorio','P',null,'Recordatorio','Mis recordatorios','titulo:Qué debe recordar*|hasta:Qué día:f*|entra:Hora:h|nota:Nota:T',{aviso:0,mio:1,fin:'Ya lo hice'}]],
'La página web':[
  ['personaweb','J',null,'Persona del equipo','Equipo que sale en la página','titulo:Nombre*|cargo:Cargo*',{nota:'Sale en «La empresa». Pida permiso a cada persona antes de publicar su nombre y su foto.',botones:f=>jefe()?[boton(f.datos.foto?'Cambiar foto':'Poner foto',()=>fotoPersona(f))]:[],x:d=>d.foto?'Con foto':'Sin foto'}],
  ['hitoweb','J',null,'Momento de la historia','Historia de la empresa','ano:Año*:n|titulo:Qué pasó*|texto:Cuéntelo en pocas palabras:T',{revisa:d=>d.ano<1950||d.ano>+HOY().slice(0,4)||d.ano%1?'Revise el año.':'',nota:'Sale en orden de año en «La empresa».'}],
  ['casoweb','J',null,'Caso de éxito','Casos de éxito','titulo:Título*|problema:El problema*:T|solucion:La solución*:T|resultado:El resultado*:T',{nota:'Sale en la página. No escriba el nombre del cliente sin su permiso.'}],
  ['preciodesde','J',null,'Precio desde','Precios desde que salen en la página','titulo:Servicio*|valor:Desde cuánto cuesta*:$|texto:De qué depende:T',{nota:'Sale en «El taller hoy». Si no lo publica aquí, la página no muestra precios.'}],
  ['municipioweb','J',null,'Lugar donde trabajaron','Lugares donde han trabajado','titulo:Municipio*',{nota:'Sale en el mapa de «El taller hoy». Los municipios del Huila donde terminan visitas se agregan solos.'}],
  ['semanaweb','J',null,'Pregunta de la semana','Preguntas de la semana','titulo:La pregunta*|respuesta:La respuesta*:T|quien:Quién responde|fecha:Sale desde el:f*',{nota:'Sale en «Ayuda técnica» la más reciente. Puede dejar varias listas para las semanas que vienen.'}],
  ['glosariofoto','J',null,'Palabra con foto','Palabras del diccionario con foto','titulo:Palabra*|texto:Qué es:T',{nota:'Guarde la palabra y después toque «Poner foto». Use una foto real tomada en el taller.',botones:f=>jefe()?[boton(f.datos.foto?'Cambiar foto':'Poner foto',()=>fotoPersona(f),f.datos.foto?'':'fuerte')]:[],x:d=>d.foto?'Con foto':'Sin foto: todavía no sale en la página'}],
  ['estudioweb','J',null,'Material para estudiantes','Material para estudiantes','titulo:Título*|texto:De qué trata*:T|enlace:Enlace al archivo (https://…)',{revisa:d=>d.enlace&&!/^https:\/\/\S+$/.test(d.enlace)?'El enlace debe empezar por https://':'',nota:'Sale en la página «Para estudiantes».'}],
  ['distribuyeweb','J',null,'Marca que distribuyen','Marcas que distribuyen','titulo:Marca*|texto:Qué productos*:T|documento:Documento que lo respalda*|enlace:Enlace al documento (https://…)|hasta:Vigente hasta:f',{aviso:30,revisa:d=>d.enlace&&!/^https:\/\/\S+$/.test(d.enlace)?'El enlace debe empezar por https://':'',nota:'Sale en «La empresa» mientras el documento esté vigente. Publique solo las marcas que de verdad distribuyen.'}],
  ['marcaweb','J',null,'Marca que atienden','Marcas que atienden','titulo:Marca*|texto:Qué hacen para esa marca*:T',{nota:'Sale en la página.'}],
  ['aliadoweb','J',null,'Aliado','Talleres y transportadores aliados','titulo:Nombre*|que:Qué hace*|ciudad:Ciudad',{nota:'Sale en la página. Pídale permiso antes de publicarlo.'}],
  ['cursoweb','O',null,'Capacitación','Capacitaciones abiertas al público','titulo:Curso*|hasta:Qué día es:f*|entra:Hora:h|lugar:Lugar*|cupos:Cupos:n|texto:De qué trata:T',{aviso:3,fin:'Ya se dictó',nota:'La gente se inscribe en la página hasta que se llenen los cupos.',revisa:d=>d.cupos!=null&&(d.cupos<1||d.cupos>9999||d.cupos%1)?'Los cupos van en números enteros.':'',x:(d,f)=>{const n=inscritos(f.id);return `Inscritos: ${n}${d.cupos?' de '+d.cupos:''}`}}],
  ['constancia','O',null,'Constancia','Constancias de capacitación','titulo:Nombre de quien asistió*|curso:Curso*|horas:Cuántas horas:n|fecha:Fecha del curso:f*',{nota:'Cada constancia lleva un código. Cualquiera puede confirmarlo en la página, en «Verificar un documento».',botones:f=>f.estado==='activa'?[boton('Constancia en PDF',()=>crearArchivo(()=>pdfConstancia(f),$('#fallo')))]:[]}],
  ['ofertaweb','O','inventario','Oferta','Ofertas de un producto','titulo:Producto*:P|porcentaje:Descuento en %*:n|hasta:Se acaba el:f*',{aviso:2,fin:'Terminar oferta',nota:'Baja el precio solo en la tienda de la página. El producto debe estar publicado en la tienda.',revisa:d=>!elegido(d.titulo)?'Elija el producto de la lista.':!(d.porcentaje>=.5&&d.porcentaje<=90)?'El descuento va de 0,5 a 90.':'',x:(d,f)=>{const p=elegido(f.titulo),v=p&&preciosDe(p.id);return p&&v.precio?`Queda en ${pesos(Math.round(v.precio*(1-d.porcentaje/100)))}${v.costo&&v.precio*(1-d.porcentaje/100)<v.costo?'. Está por debajo del costo':''}${p.publicado?'':'. No sale: falta publicarlo en la tienda'}`:''}}],
  ['fallaapp','M',null,'Falla de la aplicación','Fallas de la aplicación','titulo:Qué pasó*|detalle:Qué estaba haciendo:T|pantalla:En qué pantalla|aparato:Aparato|version:Versión',{aprueba:1,si:'Ya se arregló',no:'No era una falla',botones:f=>f.datos.foto?[boton('Ver captura',()=>verCaptura(f.datos.foto))]:[]}],
  ['enviozona','O','pedidos','Envío','Valor del envío por ciudad','titulo:Ciudad*|valor:Valor del envío:$|minimo:Pedido mínimo:$|demora:Cuánto se demora',{nota:'Sale en la tienda. Si deja el valor vacío, dice que se confirma por WhatsApp.'}]]
};
// ---------- De cada renglón sale una libreta con su formulario, su lista y sus avisos ----------
const noVale=t=>Object.assign(new Error(t),{texto:t});
const REGLA={},CADA_LIBRO={0:'No se repite',...CADA};
const DINERO_LIBRO=new Set();
function preguntasDe(texto){
  return texto.split('|').map(p=>{const i=p.indexOf(':');let r=p.slice(i+1),tipo='';const m=r.match(/:(\[.*\]|[a-zA-Z$5]+\*?)$/);if(m){tipo=m[1];r=r.slice(0,-m[0].length)}
    const req=/\*$/.test(r)||/\*$/.test(tipo);return {k:p.slice(0,i),t:r.replace(/\*$/,''),tipo:tipo.replace(/\*$/,''),req}});
}
const ordenesLibro=()=>Object.fromEntries(ordenes.filter(o=>o.estado!=='anulado').slice(0,300).map(o=>[o.id,`${ot(o)} · ${o.nombre} · ${o.equipo}`]));
function campoLibro(q,f){
  const v=COLUMNAS.includes(q.k)?f?.[q.k]:f?.datos[q.k],x={req:q.req,valor:v},lis=l=>({de:Object.fromEntries(l.map(a=>[a,a])),valor:v??l[0]});
  if(q.tipo[0]==='[')return [q.k,q.t,'lista',lis(q.tipo.slice(1,-1).split(','))];
  return {T:()=>[q.k,q.t,'largo',{...x,max:800}],n:()=>[q.k,q.t,'numero',{...x,paso:.001}],5:()=>[q.k,q.t,'numero',{...x,min:1,max:5}],$:()=>[q.k,q.t,'numero',x],f:()=>[q.k,q.t,'fecha',{...x,valor:v??(q.k==='fecha'&&!f?.id?HOY():undefined)}],h:()=>[q.k,q.t,'hora',x],s:()=>[q.k,q.t,'si',x],
    p:()=>[q.k,q.t,'lista',{de:gente(),valor:v??'',...!q.req&&{vacio:'Sin escoger'}}],o:()=>[q.k,q.t,'lista',{de:ordenesLibro(),valor:v??'',...!q.req&&{vacio:'Ninguna'}}],c:()=>[q.k,q.t,'texto',{...x,lista:'lnombres'}],P:()=>[q.k,q.t,'texto',{...x,lista:'lproductos'}],r:()=>[q.k,q.t,'texto',{...x,lista:'lproveedores'}],
    e:()=>[q.k,q.t,'texto',{...x,max:500,guia:'https://'}],cada:()=>[q.k,q.t,'lista',{de:CADA_LIBRO,valor:v??'0'}],anual:()=>[q.k,q.t,'lista',{de:{12:'Cada año'},valor:'12'}],gasto:()=>[q.k,q.t,'lista',{de:GASTO,valor:v??'arriendo'}],medio:()=>[q.k,q.t,'lista',{de:MEDIOS,valor:v??'transferencia'}]}[q.tipo]?.()||[q.k,q.t,q.k==='telefono'?'tel':'texto',{...x,max:q.k==='titulo'?120:160}];
}
function decir(q,f){
  const v=COLUMNAS.includes(q.k)?f[q.k]:f.datos[q.k];if(v==null||v===''||q.tipo==='e')return '';
  const t={$:()=>pesos(v),n:()=>numero(v),5:()=>numero(v),f:()=>fechaDia(v),s:()=>v?'Sí':'No',p:()=>nombreDe(v)||'Usuario retirado',o:()=>{const o=ordenes.find(x=>x.id===v);return o?`${ot(o)} · ${o.nombre}`:'Orden que usted no ve'},cada:()=>+v?CADA_LIBRO[v]:'',anual:()=>'',gasto:()=>GASTO[v],medio:()=>MEDIOS[v]}[q.tipo]?.()??String(v);
  return t&&`${q.t}: ${t}`;
}
const suyaLibro=f=>f.persona_id===miId;
function botonesLibro(f){
  const g=REGLA[f.tipo],x=g.x7,d=f.datos,abierta=f.estado==='activa',l=[];
  const cerrar=(como,pide)=>pide?formulario(como,preguntasDe(pide).map(q=>campoLibro(q)),r=>guardarFicha(f,{estado:'cerrada',datos:{...d,...r,como,cuando:HOY()}})):(!x.pregunta||confirm(x.pregunta))&&intentar(()=>guardarFicha(f,{estado:'cerrada',datos:{...d,como,cuando:HOY()}}),'Listo. Quedó en «Terminados».');
  if(abierta&&x.aprueba&&jefe())l.push(boton(x.si||'Aprobar',()=>responderLibro(f,x.si||'Aprobado'),'fuerte'),boton(x.no||'No aprobar',()=>responderLibro(f,x.no||'No aprobado')));
  if(abierta&&(escribe(f.tipo)||x.mio&&suyaLibro(f))){
    if(x.cuota)l.push(boton('Pagó la cuota',()=>confirm('¿Marcar pagada esta cuota?')&&intentar(()=>guardarFicha(f,d.cuotas>1?{hasta:masMeses(f.hasta,1),datos:{...d,cuotas:d.cuotas-1}}:{estado:'cerrada',datos:{...d,cuotas:0,como:'Pagado completo',cuando:HOY()}}),'Cuota anotada. Regístrela también en Gastos.'),'fuerte'));
    if(x.vuelve)l.push(boton(x.hecho||'Ya se hizo',()=>intentar(()=>{const n=+d.cada;if(!n)return guardarFicha(f,{estado:'cerrada',datos:{...d,como:x.hecho||'Ya se hizo',cuando:HOY()}});let s=masMeses(f.hasta,n);while(s<=HOY())s=masMeses(s,n);return guardarFicha(f,{hasta:s,datos:{...d,ultimo:HOY()}})},+d.cada?'Listo. Quedó la próxima fecha.':'Listo.'),'fuerte'));
    if(x.fin)l.push(boton(x.fin,()=>cerrar(x.fin,x.pide),'fuerte'));if(x.falla)l.push(boton(x.falla,()=>cerrar(x.falla)));
  }
  if(!abierta&&escribe(f.tipo)&&!(x.aprueba&&f.estado==='cerrada'))l.push(boton('Volver a abrir',()=>intentar(()=>guardarFicha(f,{estado:'activa',datos:{...d,como:null,cuando:null}}),'Quedó abierto otra vez.')));
  if(d.telefono&&/\d{7}/.test(String(d.telefono).replace(/\D/g,''))){if(x.llama)l.push(ir('Llamar','tel:'+String(d.telefono).replace(/[^\d+]/g,'')));if(x.wa&&abierta)l.push(wa(d.telefono,x.wa(f,d)))}
  if(x.botones&&(abierta||f.tipo!=='bloquehidraulico')&&(escribe(f.tipo)||x.llama||suyaLibro(f)))l.push(...x.botones(f));
  if(x.lee&&abierta)l.push(...botonesLeer(f,x));if(x.curso&&abierta)l.push(...botonesCurso(f));
  if(CON_ADJUNTOS.has(f.tipo)&&f.estado!=='anulada')l.push(...botonesAdjunto(f));
  if(x.mensaje)l.push(ir('Abrir en WhatsApp','https://wa.me/?text='+encodeURIComponent(d.texto)),boton('Copiar',()=>navigator.clipboard.writeText(d.texto).then(()=>tostar('Copiado.'),()=>tostar('No se pudo copiar.'))));
  if(/^https:\/\/[^\s<>"]+$/.test(d.enlace||''))l.push(ir('Abrir archivo',d.enlace));
  return l;
}
function responderLibro(f,como){formulario(como,[['nota','Respuesta para el empleado','texto',{max:200}]],r=>guardarFicha(f,{estado:'cerrada',datos:{...f.datos,como,respuesta:r.nota,cuando:HOY()}}))}
function verLibro(f){
  const g=REGLA[f.tipo],d=f.datos,m=g.dinero&&d[g.dinero]!=null?pesos(d[g.dinero]):f.hasta&&f.estado==='activa'?fechaDia(f.hasta):'';
  let extra='';try{extra=g.x7.x?.(d,f)||''}catch{/* faltan datos para la cuenta */}
  return [m,[f.estado!=='activa'&&[d.como||(f.estado==='anulada'?'Quitado':'Terminado'),d.cuando&&fechaDia(d.cuando),d.respuesta].filter(Boolean).join(' · '),extra,...g.p.filter(q=>q.k!=='titulo'&&q.k!==g.dinero).map(q=>decir(q,f)),g.quien==='M'&&'Lo pidió '+(nombreDe(f.persona_id)||'alguien del equipo'),f.estado==='activa'&&f.hasta&&g.x7.aviso!=null&&cuando(f.hasta)]];
}
for(const [a,l] of [...Object.entries(MASLIBRO),...Object.entries(LIBRONUEVO)])(LIBRO[a]??=[]).push(...l);
for(const [area,l] of Object.entries(LIBRO))for(const [t0,quien,modulo,uno,otros,texto,x={}] of l){
  const t=t0.toLowerCase(),p=preguntasDe(texto),dinero=p.find(q=>q.tipo==='$')?.k;
  REGLA[t]={area:SEMUDA[t]||area,quien,modulo,p,x7:x,dinero};
  FICHA[t]={uno,otros,nueva:'Agregar',nota:x.nota,campos:(f,e)=>p.map(q=>campoLibro(q,f||e)),ver:verLibro,mas:botonesLibro,propia:botonesLibro,
    arma:(d,f)=>{for(const q of p)if(q.tipo==='e'&&d[q.k]&&!/^https:\/\/[^\s<>"]+$/.test(d[q.k]))throw noVale('El enlace debe empezar por https://');const no=x.revisa?.(d,f);if(no)throw noVale(no);return t==='gastofijo'?{...d,dia:+d.hasta.slice(8)}:quien==='M'||quien==='P'?{...d,persona_id:f?.persona_id||miId}:d}};
}
const libroPuede=t=>{const g=REGLA[t];return g&&(!g.modulo||tiene(g.modulo))&&(jefe()||!(g.quien==='J'||g.quien==='O'&&rol!=='recepcion'))};
const libroEscribe=t=>{const q=REGLA[t].quien;return q==='P'||jefe()||(q==='T'||'OL'.includes(q)&&rol==='recepcion')};
const libroCrea=t=>libroPuede(t)&&(libroEscribe(t)||REGLA[t].quien==='M');

// ---------- La pantalla: se escoge la lista y se ve lo que tiene ----------
let listaDe='',ultimaLista=null;
const buscaL=$('#buscarlista'),estadoL=$('#estadolista');
const textoFicha=f=>plano([f.titulo,nombreDe(f.persona_id),...verLibro(f)[1]].filter(Boolean).join(' '));
const abiertas=new Set([ORDENAREAS[0]]);
function pintarListas(){
  if(!rol||vista!=='listas')return;
  const q=plano(buscaL.value.trim()),todas=Object.keys(REGLA).filter(libroPuede);
  $('#indicelistas').hidden=!!listaDe;$('#unalista').hidden=!listaDe;
  if(!listaDe){
    const halla=q?fichas.filter(f=>REGLA[f.tipo]&&f.estado!=='anulada'&&todas.includes(f.tipo)&&textoFicha(f).includes(q)).slice(0,20):[];
    $('#hallado').replaceChildren(...halla.length?[el('h2',{textContent:'Encontrado'}),...halla.map(f=>{const y=filaFicha(f);y.querySelector('.cabeza').before(el('small',{textContent:FICHA[f.tipo].otros}));return y})]:[]);
    const grupos=[...ORDENAREAS,...Object.keys(LIBRO).filter(a=>!ORDENAREAS.includes(a))].map(a=>[a,todas.filter(t=>REGLA[t].area===a&&(!q||plano(FICHA[t].otros+' '+FICHA[t].uno+' '+a).includes(q)))]).filter(x=>x[1].length);
    $('#temaslistas').replaceChildren(...grupos.length?grupos.map(([a,l])=>el('details',{className:'li-tema',open:!!$('#buscarlista').value.trim()||abiertas.has(a),ontoggle:e=>{if($('#buscarlista').value.trim())return;abiertas[e.target.open?'add':'delete'](a)}},el('summary',{textContent:`${a} (${l.length})`}),el('div',{className:'li-botones'},...l.map(t=>{const n=deTipo(t).length,b=boton(FICHA[t].otros,()=>abrirLista(t));if(n)b.append(el('span',{className:'li-cuenta',textContent:n}));return b})))):halla.length?[]:[vacio('No hay listas con ese nombre.')]);
    return;
  }
  const c=FICHA[listaDe],g=REGLA[listaDe],e=estadoL.value,l=porDias('listas',fichas.filter(f=>f.tipo===listaDe&&f.estado===e),fechasFicha).filter(f=>(g.quien!=='P'||suyaLibro(f))&&(!q||textoFicha(f).includes(q))).sort(g.x7.aviso!=null&&e==='activa'?(a,b)=>(a.hasta||'9')<(b.hasta||'9')?-1:1:(a,b)=>(a.fecha||a.creado_en)<(b.fecha||b.creado_en)?1:-1);
  $('#nombrelista').textContent=c.otros;$('#notalista').textContent=c.nota||'';$('#notalista').hidden=!c.nota;$('#agregarlista').hidden=!libroCrea(listaDe);$('#pdflista').hidden=!l.length;
  const s=g.x7.suma,k=g.x7.cuenta,n=k?[...l.reduce((m,f)=>m.set(f.datos[k],(m.get(f.datos[k])||0)+1),new Map())].sort((a,b)=>b[1]-a[1]).slice(0,3):[];
  cifras('#cifraslista',[[l.length,l.length===1?'Anotado':'Anotados'],...s&&l.length?[[g.p.find(q=>q.k===s).tipo==='$'?corto(total(l,f=>+f.datos[s]||0)):numero(total(l,f=>+f.datos[s]||0)),'En total']]:[],...n.filter(x=>x[0]).map(([t,v])=>[v,t])].slice(0,4));
  $('#llistas').replaceChildren(...l.length?l.slice(0,100).map(filaFicha):[nadaPorDias('listas',q?'No hay nada con esas palabras.':e==='activa'?'No hay nada anotado todavía.':'No hay nada aquí.')]);
  ultimaLista={c,l};
}
function abrirLista(t){listaDe=t;buscaL.value='';estadoL.value='activa';delete diasDe.listas;pintarBarraDias('listas');ver('listas');scrollTo(0,0);$('#nombrelista').focus()}
$('#volverlistas').addEventListener('click',()=>{listaDe='';buscaL.value='';pintarListas();scrollTo(0,0)});
$('#agregarlista').addEventListener('click',()=>pedirFicha(listaDe));
buscaL.addEventListener('input',pintarListas);estadoL.addEventListener('change',pintarListas);
$('#pdflista').addEventListener('click',()=>crearArchivo(async()=>{
  const {c,l}=ultimaLista,{H,fin}=await documento('Lista',c.otros,[['Cantidad',String(l.length)],['Estado',estadoL.selectedOptions[0].textContent]]);
  H.titulo(c.otros);for(const f of l){const [m,d]=verLibro(f);H.pares([[m||' ',f.titulo]]);H.y-=14;H.parrafo(d.filter(Boolean).join('\n')||' ',{t:8.5,c:GRIS})}
  return fin(`TODOHIDRAULICOS-${plano(c.otros).replace(/\W+/g,'-')}-${HOY()}`);
},$('#fallo')));
// Lo que tiene fecha entra solo a «Pendientes», con sus botones
function librosPorVencer(pon,h){
  for(const f of fichas){const g=REGLA[f.tipo];if(!g||f.estado!=='activa'||!libroPuede(f.tipo)||g.x7.mio&&!suyaLibro(f))continue;
    if(g.x7.aprueba){if(jefe())pon(f.fecha||enBogota(f.creado_en),`${FICHA[f.tipo].uno}: ${f.titulo}`,'Lo pidió '+(nombreDe(f.persona_id)||'alguien del equipo')+'. Falta su respuesta.',...botonesLibro(f))}
    else if(g.x7.aviso!=null&&f.hasta&&f.hasta<=suma(h,g.x7.aviso))pon(f.hasta,`${FICHA[f.tipo].uno}: ${f.titulo}`,verLibro(f)[1].filter(Boolean).slice(0,2),...botonesLibro(f))}
}
MODULOS.push([pintarListas,[]]);
