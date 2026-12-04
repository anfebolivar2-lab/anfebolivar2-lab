# Encargo: página de aparatos Bold para la Tienda María

Crea un archivo nuevo `bold.html` en la raíz del repositorio. No borres ni cambies el contenido de otros archivos, salvo lo indicado abajo.

## Contenido (usa SOLO estos datos, no inventes precios ni especificaciones)

Título: «Aparatos Bold: cobra con tarjeta y QR». Introducción: un aparato de Bold sirve para cobrar ventas en un negocio de forma rápida y segura, con tarjetas o códigos QR, sin depender solo del efectivo.

Sección «¿Qué hace?»:
- Cobrar con tarjetas: los datáfonos reciben tarjetas débito, crédito y pagos sin contacto (NFC), leyendo chip, banda magnética o acercando la tarjeta o el celular.
- Cobrar con QR y confirmar por voz (SonoQR): recibe pagos QR (incluido Bre-B y billeteras o bancos) y dice en voz alta y en pantalla cuánto pagaron, para reducir el riesgo de comprobantes falsos.
- Gestionar el dinero y las ventas: el dinero entra a la cuenta Bold y se hace seguimiento de cobros y cierres de turno desde la app de Bold.

Sección «Modelos» (tarjetas, sin precio):
- Datáfono Bold Neo: compacto y portátil, se conecta por Bluetooth al celular para cobrar con tarjeta.
- Datáfono Bold Smart: pantalla táctil, conexión Wi-Fi y SIM con datos (según versión).
- Datáfono Bold Smart Pro: como el Smart, con impresora integrada.
- Bold SonoQR: cobros con QR con confirmación por voz y pantalla, Wi-Fi o SIM, batería recargable.

Sección «¿Cuál te conviene?»: una pregunta final que invite a escribir por WhatsApp contándonos qué tipo de negocio tienen y cómo les pagan sus clientes (tarjetas, QR o ambos). El botón abre `https://wa.me/` con un texto prellenado; deja el número en una constante `WHATSAPP` al inicio del script con valor vacío y, si está vacío, el botón muestra «Próximamente». Pregunta al dueño el número, no lo inventes.

Pie: «Información tomada de Bold. Verifica detalles y precios en bold.co». Enlace a `https://bold.co` con `rel="noopener"`.

## Diseño

- Un solo archivo HTML con CSS dentro, sin librerías ni imágenes externas. Se permiten las mismas fuentes de Google que usa `vitrina.html` (Jost e Inter).
- Copia las variables de color, modo oscuro y estilo general de `vitrina.html` (`:root`, `--accent`, etc.) para que se vea de la misma tienda.
- Adaptable al celular (una columna) y al computador (tarjetas en cuadrícula).
- Para cada modelo dibuja un ícono sencillo en SVG en línea (no fotos).
- Enlace «Volver a la tienda» que apunte a `index.html`.
- Texto en español sencillo. Accesible: `lang="es"`, encabezados en orden, buen contraste, foco visible.

## Reglas

- Solo toca `bold.html` (nuevo). En `index.html` NO cambies nada.
- No uses base de datos ni Supabase ni funciones de `api/`.
- Prueba abriendo el archivo con un servidor local (`python3 -m http.server`) y revisa que no haya errores en consola.
- No hagas commits.
