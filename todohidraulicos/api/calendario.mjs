// Las visitas confirmadas de una persona, en formato de calendario. El enlace es privado: sin él no se ve nada
const BD = 'https://wpmeaytoaelkgdtlgcfn.supabase.co/rest/v1/rpc/ver_calendario', CLAVE = 'sb_publishable_JrctF5ci2UYOga_jSbCL0w_4CBglUec';
const limpio = t => String(t ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, ' ').replace(/([,;])/g, '\\$1');
// Cada renglón lleva máximo 75 bytes, como pide el formato
export const partir = r => { const s = []; let a = ''; for (const c of r) { if (Buffer.byteLength(a + c) > 73) { s.push(a); a = ' '; } a += c; } return [...s, a].join('\r\n'); };
const utc = (f, h) => new Date(`${f}T${h}:00-05:00`), sello = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
export function calendario(l) {
  const r = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TODOHIDRAULICOS//Visitas//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Visitas TODOHIDRAULICOS', 'X-WR-TIMEZONE:America/Bogota', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  for (const v of l) {
    const i = utc(v.fecha, v.hora); if (isNaN(i)) continue;
    r.push('BEGIN:VEVENT', `UID:${v.id}@todohidraulicos`, 'DTSTAMP:' + sello(new Date(v.cambio || Date.now())), 'DTSTART:' + sello(i), 'DTEND:' + sello(new Date(+i + (v.turnos || 1) * 72e5)), 'SUMMARY:' + limpio(`Visita: ${v.nombre} · ${v.equipo}`), ...v.lugar ? ['LOCATION:' + limpio(v.lugar)] : [], 'DESCRIPTION:' + limpio('Los datos completos están en el panel de TODOHIDRAULICOS.'), 'END:VEVENT');
  }
  return [...r, 'END:VCALENDAR', ''].map(partir).join('\r\n');
}
export async function GET(pedido) {
  const k = new URL(pedido.url).searchParams.get('k') || '', no = e => new Response('No disponible', { status: e, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(k)) return no(404);
  try {
    const r = await fetch(BD, { method: 'POST', headers: { apikey: CLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_enlace: k }), signal: AbortSignal.timeout(8000) });
    if (!r.ok) return no(503); const l = await r.json();
    return new Response(calendario(Array.isArray(l) ? l : []), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="visitas.ics"', 'Cache-Control': 'private, max-age=600', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' } });
  } catch { return no(503); }
}
