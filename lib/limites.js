import { createHash } from "node:crypto";
import { sql, sqlAuth } from "@/lib/db";

// Limites de uso del sistema en una sola tabla
// (public.limites_uso). Cada limite es un "ambito" y una
// "clave" (normalmente un hash de IP, usuario o correo).

const AMBITO_RE = /^[a-z][a-z0-9_]{1,39}$/;

// Suma un uso y dice si esta permitido.
// - segundos: tamano de la ventana.
// - bloquear: al llegar al maximo, bloquea la clave hasta
//   que pase la ventana (para inicios de sesion).
export async function consumirLimite({
  ambito,
  clave,
  maximo,
  segundos,
  bloquear = false,
  conexion = sql
}) {
  if (
    !AMBITO_RE.test(ambito) ||
    typeof clave !== "string" ||
    clave.length < 1 ||
    clave.length > 200 ||
    !Number.isInteger(maximo) || maximo < 1 ||
    !Number.isInteger(segundos) || segundos < 1
  ) {
    throw new Error("Limite invalido");
  }

  const [fila] = await conexion`
    INSERT INTO public.limites_uso AS l (
      ambito, clave, conteo, ventana_inicio,
      bloqueado_hasta, actualizado_en
    )
    VALUES (
      ${ambito}, ${clave}, 1, now(),
      CASE
        WHEN ${bloquear}::boolean AND ${maximo}::int = 1
        THEN now() + make_interval(secs => ${segundos}::int)
      END,
      now()
    )
    ON CONFLICT (ambito, clave) DO UPDATE SET
      conteo = CASE
        WHEN l.ventana_inicio <= now() - make_interval(secs => ${segundos}::int)
        THEN 1
        ELSE l.conteo + 1
      END,
      ventana_inicio = CASE
        WHEN l.ventana_inicio <= now() - make_interval(secs => ${segundos}::int)
        THEN now()
        ELSE l.ventana_inicio
      END,
      bloqueado_hasta = CASE
        WHEN NOT ${bloquear}::boolean THEN NULL
        WHEN l.ventana_inicio <= now() - make_interval(secs => ${segundos}::int)
        THEN CASE
          WHEN ${maximo}::int = 1
          THEN now() + make_interval(secs => ${segundos}::int)
        END
        WHEN l.conteo >= ${maximo}::int - 1
        THEN now() + make_interval(secs => ${segundos}::int)
      END,
      actualizado_en = now()
    WHERE l.bloqueado_hasta IS NULL
       OR l.bloqueado_hasta <= now()
    RETURNING
      conteo,
      conteo <= ${maximo}::int AS permitido,
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (
        ventana_inicio + make_interval(secs => ${segundos}::int) - now()
      )))::int) AS reintentar
  `;

  // Sin fila: la clave esta bloqueada.
  if (!fila) {
    return { permitido: false, conteo: maximo + 1, retryAfter: segundos };
  }

  return {
    permitido: fila.permitido === true,
    conteo: Number(fila.conteo),
    retryAfter: Number(fila.reintentar) || segundos
  };
}

// Borra contadores viejos que ya no bloquean nada.
export async function limpiarLimitesVencidos() {
  await sql`
    DELETE FROM public.limites_uso
    WHERE actualizado_en < now() - interval '2 days'
      AND (bloqueado_hasta IS NULL OR bloqueado_hasta <= now())
  `;
}

// ── Limites concretos ────────────────────────────────

// Inicio de sesion, registro, recuperacion y Google:
// bloqueo de 15 minutos al llegar al maximo.
export async function reservarIntentoUsuario(claveHash, maximo = 5) {
  if (typeof claveHash !== "string" || !/^[0-9a-f]{64}$/.test(claveHash)) {
    throw new Error("Clave de acceso invalida");
  }

  const r = await consumirLimite({
    ambito: "acceso",
    clave: claveHash,
    maximo,
    segundos: 900,
    bloquear: true,
    conexion: sqlAuth
  });

  return r.permitido;
}

// Formularios publicos de contacto (por hora). Devuelve
// cuantos envios lleva esa IP en la hora.
export async function reservarCaptacionLead(hash) {
  const r = await consumirLimite({
    ambito: "lead",
    clave: hash,
    maximo: 1000,
    segundos: 3600
  });

  return r.conteo;
}

// Busqueda de direcciones (Geoapify): 20 por minuto.
export async function reservarConsultaGeoapify(perfil, id) {
  const r = await consumirLimite({
    ambito: "geoapify",
    clave: perfil + ":" + String(id),
    maximo: 20,
    segundos: 60
  });

  return r.permitido;
}

// Inteligencia artificial del panel (Gemini) por minuto.
const LIMITES_GEMINI = { admin: 10, agente: 5 };

export async function reservarConsultaGemini(perfil, usuarioId) {
  const maximo = LIMITES_GEMINI[perfil];
  const id = String(usuarioId ?? "");

  if (!maximo) throw new Error("Perfil Gemini no válido");

  if (
    (perfil === "admin" && id !== "admin") ||
    (perfil === "agente" && !/^[1-9]\d{0,18}$/.test(id))
  ) {
    throw new Error("Identificador de usuario no válido");
  }

  const r = await consumirLimite({
    ambito: "gemini",
    clave: perfil + ":" + id,
    maximo,
    segundos: 60
  });

  return { permitido: r.permitido, retryAfter: r.retryAfter };
}

// Asistente publico (chat): por IP y por dia.
export function hashIp(ip) {
  return createHash("sha256")
    .update(`ia|${process.env.SESSION_SECRET || ""}|${ip}`)
    .digest("hex");
}

export async function reservarMensajeIA(ipHash) {
  const porIp = await consumirLimite({
    ambito: "asistente_ip",
    clave: ipHash,
    maximo: 25,
    segundos: 3600
  });

  if (!porIp.permitido) return { ok: false, motivo: "ip" };

  const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/La_Paz"
  }).format(new Date());

  const porDia = await consumirLimite({
    ambito: "asistente_dia",
    clave: hoy,
    maximo: 200,
    segundos: 172800
  });

  if (!porDia.permitido) return { ok: false, motivo: "dia" };

  return { ok: true };
}

// Vistas de propiedades: 60 por hora por IP.
export async function reservarVista(ipHash) {
  const r = await consumirLimite({
    ambito: "vista",
    clave: ipHash,
    maximo: 60,
    segundos: 3600
  });

  return r.permitido;
}
