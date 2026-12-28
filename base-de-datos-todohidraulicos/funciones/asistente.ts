// Busca trabajos con una falla parecida usando la IA incluida en Supabase (gte-small). No envía datos a otros servicios.
// Las consultas van con la sesión de quien pregunta: cada empleado encuentra solo las órdenes que puede ver.
import { createClient } from 'jsr:@supabase/supabase-js@2.49.4';

const cabeceras = { 'Access-Control-Allow-Origin': 'https://todohidraulicos.vercel.app', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, prefer', 'Access-Control-Allow-Methods': 'POST', 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
const responder = (estado: number, datos: unknown) => new Response(JSON.stringify(datos), { status: estado, headers: cabeceras });
// @ts-ignore: Supabase lo pone en el entorno
const modelo = new Supabase.ai.Session('gte-small');
const vector = async (t: string) => JSON.stringify(Array.from(await modelo.run(t, { mean_pool: true, normalize: true }) as number[]));
const md5 = async (t: string) => { const { createHash } = await import('node:crypto'); return createHash('md5').update(t).digest('hex'); };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras });
  if (req.method !== 'POST') return responder(405, { code: 'metodo' });
  const url = Deno.env.get('SUPABASE_URL')!, sin = { auth: { persistSession: false, autoRefreshToken: false } };
  const quien = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { ...sin, global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: rol } = await quien.rpc('mi_rol');
  if (!rol) return responder(403, { code: 'sin_permiso' });
  let texto: unknown;
  try { texto = (await req.json())?.texto; } catch { return responder(400, { code: 'datos' }); }
  if (typeof texto !== 'string' || texto.trim().length < 3 || texto.length > 500) return responder(400, { code: 'datos' });

  // Pone al día dos órdenes por llamada: el plan gratuito da poco tiempo de proceso
  const { data: faltan, error } = await quien.rpc('huellas_pendientes', { p_tope: 2 });
  if (error) return responder(500, { code: 'base' });
  if (faltan.length) {
    const filas = [];
    for (const f of faltan) filas.push({ orden_id: f.id, texto_md5: await md5(f.texto), vector: await vector(f.texto) });
    const { error: mal } = await createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, sin).from('huellas').upsert(filas);
    if (mal) return responder(500, { code: 'base' });
  }
  const { data, error: fallo } = await quien.rpc('trabajos_parecidos', { p_vector: await vector(texto) });
  if (fallo) return responder(500, { code: 'base' });
  return responder(200, { parecidos: data, faltan: Math.max(0, (faltan[0]?.total ?? 0) - faltan.length) });
});
