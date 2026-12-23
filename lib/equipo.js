import "server-only";

import { sql, sqlAuth } from "@/lib/db";

// Equipo: administradores y asesores, con su estado de acceso.
// Las reglas (quien puede agregar, no quitarse a si mismo, no
// dejar el sistema sin administrador) estan en la base:
// agregar_administrador y cambiar_estado_administrador.

const iso = valor => (valor ? new Date(valor).toISOString() : null);

export async function listarEquipo() {
  const [administradores, asesores, carga] = await Promise.all([
    sqlAuth`
      SELECT a.id::text, a.nombre, a.email, a.estado, a.usuario_id::text,
             u.ultimo_acceso_en,
             EXISTS (
               SELECT 1 FROM public.usuario_factores_mfa f
               WHERE f.usuario_id = a.usuario_id AND f.tipo <> 'respaldo'
                 AND f.verificado_en IS NOT NULL AND f.revocado_en IS NULL
             ) AS tiene_huella
      FROM public.administradores a
      LEFT JOIN public.usuarios u ON u.id = a.usuario_id
      ORDER BY a.estado, a.creado_en
    `,
    sqlAuth`
      SELECT g.id::text, g.nombre_completo AS nombre, g.email, g.telefono, g.estado,
             g.usuario_id::text, u.ultimo_acceso_en
      FROM public.agentes g
      LEFT JOIN public.usuarios u ON u.id = g.usuario_id
      ORDER BY g.estado, g.nombre_completo
      LIMIT 300
    `,
    sql`
      SELECT agente_id::text AS id, count(*)::int AS n
      FROM public.leads
      WHERE agente_id IS NOT NULL AND estado NOT IN ('ganado', 'perdido')
      GROUP BY agente_id
    `
  ]);

  const prospectos = new Map(carga.map(c => [c.id, c.n]));

  return [
    ...administradores.map(a => ({
      clave: "admin-" + a.id,
      id: a.id,
      rol: "admin",
      nombre: a.nombre,
      email: a.email,
      telefono: null,
      activo: a.estado === "activo",
      usuarioId: a.usuario_id,
      vinculado: Boolean(a.usuario_id),
      tieneHuella: a.tiene_huella === true,
      ultimoAcceso: iso(a.ultimo_acceso_en)
    })),
    ...asesores.map(g => ({
      clave: "asesor-" + g.id,
      id: g.id,
      rol: "asesor",
      nombre: g.nombre,
      email: g.email,
      telefono: g.telefono,
      activo: g.estado === "activo",
      usuarioId: g.usuario_id,
      vinculado: Boolean(g.usuario_id),
      prospectos: prospectos.get(g.id) ?? 0,
      ultimoAcceso: iso(g.ultimo_acceso_en)
    }))
  ];
}

// Clientes e inversionistas: si ya entraron con su Gmail.
export async function listarAccesosClientes() {
  const filas = await sqlAuth`
    SELECT 'cliente' AS tipo, p.id::text AS id, p.nombre_completo AS nombre,
           p.email, p.telefono, p.estado, u.ultimo_acceso_en, p.usuario_id IS NOT NULL AS vinculado
    FROM public.clientes p LEFT JOIN public.usuarios u ON u.id = p.usuario_id
    UNION ALL
    SELECT 'inversionista', p.id::text, p.nombre,
           p.email, p.telefono, p.estado, u.ultimo_acceso_en, p.usuario_id IS NOT NULL
    FROM public.inversionistas p LEFT JOIN public.usuarios u ON u.id = p.usuario_id
    ORDER BY 3
    LIMIT 1000
  `;

  return filas.map(f => ({
    tipo: f.tipo,
    id: f.id,
    nombre: f.nombre,
    email: f.email || "",
    telefono: f.telefono || "",
    activo: f.estado === "activo",
    vinculado: f.vinculado === true,
    ultimoAcceso: iso(f.ultimo_acceso_en)
  }));
}

const RESULTADO = {
  sin_confirmar: { status: 403, confirmar: true, error: "Confirma que eres tú para continuar." },
  ya_existe: { status: 409, error: "Ese correo ya es administrador." },
  no_existe: { status: 404, error: "No encontramos a ese administrador." },
  es_usted: { status: 409, error: "No puedes quitarte el acceso a ti mismo. Pídeselo a otro administrador." },
  ultimo: { status: 409, error: "Debe quedar al menos un administrador activo." }
};

function respuesta(codigo) {
  return codigo === "agregado" || codigo === "ok"
    ? { ok: true }
    : RESULTADO[codigo] ?? { status: 503, error: "No se pudo completar. Intenta de nuevo." };
}

// identidad: { id, version, hash } de la sesion del administrador.
export async function agregarAdministrador(identidad, nombre, email) {
  const [r] = await sqlAuth`
    SELECT public.agregar_administrador(
      ${identidad.id}::bigint, ${identidad.version}::bigint, ${identidad.hash}::text,
      ${nombre}, ${email}
    ) AS codigo
  `;

  return respuesta(r?.codigo);
}

export async function cambiarEstadoAdministrador(identidad, id, activo) {
  const [r] = await sqlAuth`
    SELECT public.cambiar_estado_administrador(
      ${identidad.id}::bigint, ${identidad.version}::bigint, ${identidad.hash}::text,
      ${id}::bigint, ${activo}::boolean
    ) AS codigo
  `;

  return respuesta(r?.codigo);
}
