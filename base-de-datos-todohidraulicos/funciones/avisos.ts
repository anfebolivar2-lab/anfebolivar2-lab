// Avisa al celular del equipo (visita nueva, pendientes, informe, versión nueva) y al del cliente que lo pidió en su cuenta. El aviso va sin datos.
// Es pública a propósito: solo entrega lo que la base ya dejó pendiente y no devuelve nada.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const bd = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cabeceras = { 'Access-Control-Allow-Origin': 'https://todohidraulicos.vercel.app', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, prefer', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Content-Type': 'application/json' };
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const texto = (o: unknown) => b64(new TextEncoder().encode(JSON.stringify(o)));
const curva = { name: 'ECDSA', namedCurve: 'P-256' };

// La llave se crea una sola vez y nunca sale del servidor; el navegador solo recibe la parte pública
async function llave() {
  let { data } = await bd.rpc('llave_push');
  if (!data) {
    const k = await crypto.subtle.generateKey(curva, true, ['sign', 'verify']) as CryptoKeyPair;
    ({ data } = await bd.rpc('llave_push', { p: { privada: await crypto.subtle.exportKey('jwk', k.privateKey), publica: b64(await crypto.subtle.exportKey('raw', k.publicKey)) } }));
  }
  return data as { privada: JsonWebKey; publica: string };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cabeceras });
  try {
    if (req.method === 'GET') {
      // El celular pregunta de qué era el aviso: visita, pendientes o informe
      if (new URL(req.url).searchParams.has('ultimo')) return new Response(JSON.stringify({ clase: (await bd.rpc('ultimo_aviso')).data }), { headers: { ...cabeceras, 'Cache-Control': 'no-store' } });
      return new Response(JSON.stringify({ publica: (await llave()).publica }), { headers: cabeceras });
    }
    // Cada 10 minutos la base pide mirar si se publicó otra versión. La dirección es fija: quien llame no la puede cambiar
    if (new URL(req.url).searchParams.has('version')) {
      const v = await fetch('https://todohidraulicos.vercel.app/todohidraulicos/panel/version.json', { signal: AbortSignal.timeout(8000) }).then((r) => r.ok ? r.json() : null).catch(() => null);
      if (typeof v?.version === 'string' && /^[0-9.]{5,20}$/.test(v.version)) await bd.rpc('version_publicada', { p: v.version });
    }
    const [equipo, clientes] = await Promise.all([bd.rpc('tomar_avisos'), bd.rpc('tomar_avisos_cliente')]);
    const destinos = [...new Set([...(equipo.data ?? []), ...(clientes.data ?? [])] as string[])];
    if (destinos.length) {
      const k = await llave(), firma = await crypto.subtle.importKey('jwk', k.privada, curva, false, ['sign']);
      await Promise.all(destinos.map(async (d) => {
        const base = texto({ typ: 'JWT', alg: 'ES256' }) + '.' + texto({ aud: new URL(d).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://todohidraulicos.vercel.app' });
        const s = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, firma, new TextEncoder().encode(base));
        const r = await fetch(d, { method: 'POST', headers: { TTL: '86400', Urgency: 'high', 'Content-Length': '0', Authorization: `vapid t=${base}.${b64(s)}, k=${k.publica}` }, signal: AbortSignal.timeout(8000) }).catch(() => null);
        if (r?.status === 404 || r?.status === 410) await bd.rpc('quitar_destino', { p: d });
      }));
    }
    return new Response('{}', { headers: cabeceras });
  } catch {
    return new Response('{}', { status: 500, headers: cabeceras });
  }
});
