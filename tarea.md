# Encargo: verificador de transferencias para la Tienda María

Objetivo: ayudar al dueño a no ser engañado con comprobantes de transferencia falsos. Importante y no negociable: la herramienta NUNCA debe decir que una transferencia es «real» o «confirmada». Una captura no prueba que el dinero llegó. Solo puede decir «sospechoso» o «no veo señales raras», y siempre debe recordar que la única confirmación es ver el dinero en la cuenta (app del banco, Nequi o Bold).

## Parte 1: archivo nuevo `verificar.html`

Un solo archivo HTML con CSS y JS dentro, sin librerías. Copia el estilo de `bold.html` (variables de color, modo oscuro, fuentes Jost e Inter, enlace «Volver a la tienda» a `index.html`). Español sencillo, adaptable al celular, accesible (lang="es", foco visible, botones de 44px mínimo).

Contenido, en este orden:

1. Título «¿La transferencia es real?» y una caja de aviso fija, siempre visible: «Una captura no confirma un pago. Antes de entregar el producto, mira que el dinero ya esté en tu cuenta (app del banco, Nequi o Bold).»
2. **Lista de pasos** (casillas marcables, solo en pantalla, sin guardar nada):
   - Abrí mi app del banco, Nequi o Bold y el dinero ya aparece en mi cuenta.
   - El monto es exactamente el que pedí.
   - La fecha y la hora son de hoy y de hace pocos minutos.
   - La referencia o el número de aprobación aparece en mi app (no solo en la captura).
   - El nombre y los últimos dígitos de quien paga coinciden con quien tengo enfrente.
   - No acepté una captura, un video ni un «ya te pago ahorita» como prueba.
   Cuando las 6 estén marcadas muestra «Listo, puedes entregar». Si falta alguna, muestra «Aún no entregues».
3. **Revisar una captura con IA**: botón para elegir imagen (`accept="image/*"`, también permite tomar foto en el celular). Muestra la vista previa. Reduce la imagen en el navegador con un canvas (lado mayor máx. 1600 px, JPEG calidad 0.85) y envíala en base64 sin el prefijo `data:`. Botón «Revisar captura».
   - Código de acceso: léelo de `localStorage` clave `altiplano_pos_v2`, campo `settings.aiCode` (JSON). Si no existe o está vacío, muestra un mensaje: «Activa el asistente en la tienda: Ajustes → Asistente con IA» con enlace a `index.html`, y deshabilita el botón.
   - Llamada: `fetch("/api/ask", {method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({code, mode:"comprobante", question:"Revisa este comprobante de transferencia.", image:{mediaType:"image/jpeg", data}, context:{}})})`.
   - Respuesta: JSON `{answer, charts}`. Muestra `answer` como texto (escapa HTML, usa `textContent`; respeta saltos de línea). Si `answer` empieza con «SOSPECHOSO», pinta la tarjeta de rojo suave; con «SIN SEÑALES RARAS», de ámbar (nunca verde); con «NO SE PUEDE EVALUAR», de gris. Debajo de cualquier resultado repite siempre la caja de aviso.
   - Errores: 401 «El código del asistente no coincide», 429 «Demasiadas consultas, espera un minuto», 503 «El asistente aún no está activado en el servidor», otros «No se pudo revisar. Intenta de nuevo». Mientras espera, botón deshabilitado con «Revisando…».
   - Nota de privacidad bajo el botón: «La imagen se envía a Google (Gemini) para analizarla. No subas capturas con datos que no quieras compartir.»

## Parte 2: cambio pequeño en `api/ask.js`

Agrega soporte para `body.mode === "comprobante"` sin romper el comportamiento actual:
- Una función `receiptPrompt()` con un prompt de sistema propio, en español, que diga: eres un asistente que revisa capturas de comprobantes de transferencia (Nequi, Bancolombia, Bre-B, Daviplata, etc.) para un tendero en Colombia; NO puedes confirmar que una transferencia es real, solo buscar señales de edición o inconsistencias; busca: montos con tipografía o alineación distintas, fecha u hora ilógicas o futuras, referencia o número de aprobación ausente o con formato raro, nombres o dígitos cortados, bordes o fondos con restos de edición, logos borrosos, captura que parece de una página y no de la app, comprobante «en proceso» o «pendiente» (eso NO es pago). La primera palabra de `answer` debe ser exactamente una de: «SOSPECHOSO:», «SIN SEÑALES RARAS:» o «NO SE PUEDE EVALUAR:» (por ejemplo si la imagen no es un comprobante o es ilegible). Luego 2 a 5 líneas con guion explicando qué viste. La última línea siempre: «Esto no confirma el pago: mira que el dinero esté en tu cuenta.» `charts` siempre vacío. No uses los datos de la tienda.
- En `handler`, si `body.mode === "comprobante"`, usa `receiptPrompt()` en lugar de `systemPrompt(context)` en las dos rutas (Gemini y Claude). Sin historial (ignora `body.history`) y con `context` ignorado.
- No cambies nada más: ni límites, ni validación de código, ni modelos.

## Parte 3: enlace desde `bold.html`

En la sección «¿Cuál te conviene?» de `bold.html`, agrega debajo del botón un enlace de texto «¿Te llegó una transferencia? Verifícala aquí» que apunte a `verificar.html`.

## Pruebas (corre lo que puedas; el entorno puede bloquear el navegador)

- `node --check api/ask.js`
- Una prueba con `node` que importe el handler con `GEMINI_API_KEY` y `ASSISTANT_CODE` falsos y `fetch` simulado, y confirme: (a) con `mode:"comprobante"` el prompt enviado es el de comprobantes; (b) sin `mode`, el prompt sigue siendo el de la tienda; (c) un código incorrecto sigue dando 401.
- Revisa que `verificar.html` no tenga errores de sintaxis de JavaScript.

## Reglas

- Solo toca: `verificar.html` (nuevo), `api/ask.js` y `bold.html`. En `index.html` NO cambies nada.
- No uses Supabase ni base de datos. No agregues dependencias.
- No hagas commits.
