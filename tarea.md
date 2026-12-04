# Tarea: cargar los 10 productos de la factura en el inventario de Tienda María (index.html)

Contexto: la app guarda los productos en `S.items` (ver el submit de `$("addf")` cerca de la línea 1400 de index.html y `unitCost`). Cada producto tiene `p` (precio de venta), `k` (costo por unidad), `bk` (lo que costó el paquete), `bq` (unidades por paquete), `stock`, `al`, `cd`, `m:"unit"`, `mq:0`, `mp:0`, `bg`, `fg`, `img`. El catálogo público (`catItems` / `api/catalog.js`) solo expone nombre, categoría y precio de venta: NO debe mostrar costo, ganancia, stock real ni la factura. No cambies `api/catalog.js` ni `api/state.js`.

## Qué hacer
1. Agrega en la pestaña de inventario (cerca de `#istats` / el formulario de agregar producto) un botón «Cargar productos de la factura (04-12-2026)», visible solo si `mgr()` es verdadero.
2. Al tocarlo, pide confirmación (`confirm`), y agrega a `S.items` solo los productos cuyo nombre (comparado con `norm`) aún no exista. Nunca borres ni modifiques productos existentes. Usa `S.idseq++`, colores con `COLORS[S.idseq%COLORS.length]`, `al:2`, `cd:""`, `img:""`, categoría "Galletas". Luego `save(); render(); toast("N productos agregados.")`. Si ya existían todos, muestra un toast que lo diga.
3. Productos (nombre, precio paquete `bk`, unidades `bq`, precio venta `p`); calcula `k=unitCost(bk,bq)` y `stock=bq` (una unidad de paquete comprada):
   - Club Social Original x9 — bk 8300×2 compras: usa bk 8300, bq 9, stock 18, p 1300
   - Colombina Multicereal Miel x6 — bk 5550, bq 6, stock 6, p 1300
   - Muuu Galletas de Leche x18 — bk 6600, bq 18, stock 18, p 500
   - Oreo Original x12 — bk 15850, bq 12, stock 12, p 1800
   - Wafer Muuu Vainilla x18 — bk 9150, bq 18, stock 18, p 700
   - Wafer Capri Vainilla x24 — bk 8250, bq 24, stock 24, p 500
   - Wafers Noel Doble Crema x12 (3 paquetes comprados) — bk 7950, bq 12, stock 36, p 900
   - Wafers Noel Vainilla x18 — bk 10700, bq 18, stock 18, p 800
   - Nucita Wafer Avellana x8 — bk 6250, bq 8, stock 8, p 1100
   - Milo Wafer x8 — bk 16900, bq 8, stock 8, p 2900
4. No toques los datos reales ni Supabase/Blob; todo es código que el dueño ejecuta con el botón.

## Reglas
- Cambios mínimos, solo en index.html. Mantén el estilo del código (una línea compacta, sin dependencias nuevas).
- Corre `node --check` sobre el JS extraído si puedes, o al menos asegúrate de que la página cargue sin errores.
- No hagas commits.
