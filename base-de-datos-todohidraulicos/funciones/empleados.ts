// Crea la cuenta de un empleado o le pone una contraseña temporal. Solo la puede usar un administrador:
// el permiso lo comprueba la base de datos con la sesión de quien llama, no esta función.
import { createClient } from 'jsr:@supabase/supabase-js@2.49.4';

const ORIGEN = 'https://todohidraulicos.vercel.app';
const cabeceras = { 'Access-Control-Allow-Origin': ORIGEN, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, prefer', 'Access-Control-Allow-Methods': 'POST', 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
const responder = (estado: number, datos: unknown) => new Response(JSON.stringify(datos), { status: estado, headers: cabeceras });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras });
  if (req.method !== 'POST') return responder(405, { code: 'metodo' });
  const url = Deno.env.get('SUPABASE_URL')!, sin = { auth: { persistSession: false, autoRefreshToken: false } };
  const quien = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { ...sin, global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: rol } = await quien.rpc('mi_rol');
  if (rol !== 'administrador') return responder(403, { code: 'sin_permiso' });

  let d: Record<string, unknown>;
  try { d = await req.json(); } catch { return responder(400, { code: 'datos' }); }
  const correo = String(d?.correo ?? '').trim().toLowerCase(), clave = String(d?.clave ?? '');
  if (clave.length < 10 || clave.length > 72 || !correo) return responder(400, { code: 'datos' });

  if (d.nuevo === true) {
    const { error } = await quien.rpc('guardar_empleado', { p_correo: correo, p_nombre: String(d.nombre ?? ''), p_rol: String(d.rol ?? ''), p_nuevo: true });
    if (error) return responder(error.code === '23505' ? 409 : 400, { code: error.code });
  }
  const { data: equipo, error: fallo } = await quien.rpc('equipo_trabajo');
  const e = equipo?.find((x: { correo: string }) => x.correo === correo);
  if (fallo || !e) return responder(404, { code: 'no_existe' });
  // La contraseña de un administrador solo la cambia él mismo, desde «Cambiar contraseña» o por correo
  if (d.nuevo !== true && e.rol === 'administrador' && e.id) return responder(403, { code: 'es_administrador' });

  const jefe = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, sin).auth.admin;
  const datos = { password: clave, email_confirm: true, user_metadata: { temporal: true } };
  const { error } = e.id ? await jefe.updateUserById(e.id, datos) : await jefe.createUser({ email: correo, ...datos });
  if (error) return responder(error.code === 'weak_password' ? 422 : 500, { code: error.code ?? 'cuenta' });
  return responder(200, { listo: true });
});
