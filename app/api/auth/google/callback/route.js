import {
  obtenerSesionesAnteriores,
  cookiesComerciales,
  eliminarCookiesComerciales
} from "@/lib/auth-portal";
import { NextResponse } from "next/server";
import { sqlAuth as sql } from "@/lib/db";
import {
  authUsuarioHabilitado
} from "@/lib/activacion-usuario";
import {
  identificarUsuarioGoogle,
  registrarUsuarioGoogle,
  vincularUsuarioGoogle
} from "@/lib/identidad-google";
import {
  aceptarInvitacionPorHash,
  consultarInvitacionPendiente
} from "@/lib/vinculacion-usuario";
import {
  USUARIO_COOKIE_NAME,
  USUARIO_COOKIE_OPTIONS,
  crearSesionUsuario,
  leerTokenUsuario
} from "@/lib/auth-usuario";
import {
  GOOGLE_OAUTH_ORIGEN,
  origenGoogleValido,
  leerRetornoGoogle,
  verificarIdentidadGoogle,
  limpiarCookieGoogle
} from "@/lib/oauth-google";
import { obtenerClaveIpUsuario } from "@/lib/login-ip";
import { reservarIntentoUsuario } from "@/lib/login-limite";
import {
  AGENTE_COOKIE_NAME,
  AGENTE_COOKIE_OPTIONS,
  crearSesionAgente
} from "@/lib/auth-agente";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function finalizar(respuesta) {
  respuesta.headers.set("Cache-Control", "no-store");
  respuesta.headers.set("Referrer-Policy", "no-referrer");

  return limpiarCookieGoogle(respuesta);
}

function volver(codigo, modo = "agente") {
  return finalizar(
    NextResponse.redirect(
      new URL(
        (modo === "vincular"
          ? "/acceso?seleccionar=1&vinculacion=error&error="
          : modo === "invitacion"
            ? "/invitacion?error="
            : modo === "usuario"
              ? "/acceso?error="
              : "/agente/login?error=") + codigo,
        GOOGLE_OAUTH_ORIGEN
      )
    )
  );
}

export async function GET(request) {
  let modo = "agente";

  try {
    if (!origenGoogleValido(request)) {
      return volver("google");
    }

    const retorno = leerRetornoGoogle(request);

    if (!retorno) {
      return volver("google");
    }

    modo = retorno.modo;

    if (retorno.cancelado) {
      return volver("google", modo);
    }

    if (
      ["usuario", "vincular", "invitacion"].includes(modo) &&
      !authUsuarioHabilitado()
    ) {
      return volver("sinacceso", modo);
    }

    const clave = obtenerClaveIpUsuario(
      request,
      "google_callback_ip"
    );

    if (!(await reservarIntentoUsuario(clave, 20))) {
      return volver("intentos", modo);
    }

    let sesionVinculacion = null;

    if (modo === "vincular") {
      const token = request.cookies.get(
        USUARIO_COOKIE_NAME
      )?.value;

      if (!token) return volver("sinacceso", modo);

      sesionVinculacion = await leerTokenUsuario(token);

      if (
        !sesionVinculacion ||
        sesionVinculacion.hash !== retorno.vinculacion
      ) return volver("sinacceso", modo);
    }

    const identidad = await verificarIdentidadGoogle(
      request
    );

    if (!identidad || identidad.modo !== modo) {
      return volver("google", modo);
    }

    if (modo === "vincular") {
      if (!authUsuarioHabilitado()) {
        return volver("sinacceso", modo);
      }

      if (!(await vincularUsuarioGoogle(
        identidad, sesionVinculacion
      ))) return volver("sinacceso", modo);

      return finalizar(
        NextResponse.redirect(
          new URL(
            "/acceso?seleccionar=1&vinculacion=ok",
            GOOGLE_OAUTH_ORIGEN
          )
        )
      );
    }

    if (modo === "invitacion") {
      // La cookie firmada trae el hash de la invitacion.
      const invitacion = await consultarInvitacionPendiente(
        retorno.vinculacion
      );

      if (!invitacion) return volver("vencida", modo);

      if (identidad.correoAutoritativo !== true) {
        return volver("cuenta", modo);
      }

      if (invitacion.email !== identidad.email) {
        return volver("correo", modo);
      }

      let acceso = await identificarUsuarioGoogle(identidad);

      if (acceso.estado === "nueva") {
        acceso = await registrarUsuarioGoogle(
          identidad,
          retorno.vinculacion
        );
      }

      if (acceso.estado === "requiere_vinculacion") {
        return volver("existente", modo);
      }

      if (
        !["autorizada", "registrada"].includes(acceso.estado)
      ) {
        return volver("sinacceso", modo);
      }

      const sesionInicial = await crearSesionUsuario(
        acceso.usuarioId,
        acceso.sessionVersion,
        await obtenerSesionesAnteriores(request.cookies)
      );

      if (!sesionInicial) return volver("sinacceso", modo);

      const aceptada = await aceptarInvitacionPorHash(
        sesionInicial,
        retorno.vinculacion
      );

      if (!aceptada) return volver("sinacceso", modo);

      // Aceptar invalida las sesiones anteriores de la
      // cuenta: se emite una nueva con la version vigente.
      const [cuenta] = await sql`
        SELECT session_version::text AS session_version
        FROM public.usuarios
        WHERE id = ${acceso.usuarioId}::bigint
      `;

      const token = cuenta && await crearSesionUsuario(
        acceso.usuarioId,
        cuenta.session_version
      );

      if (!token) return volver("reingresar", modo);

      const respuesta = NextResponse.redirect(
        new URL("/acceso", GOOGLE_OAUTH_ORIGEN)
      );

      eliminarCookiesComerciales(respuesta, cookiesComerciales());

      respuesta.cookies.set(
        USUARIO_COOKIE_NAME,
        token,
        USUARIO_COOKIE_OPTIONS
      );

      return finalizar(respuesta);
    }

    if (modo === "usuario") {
      if (!authUsuarioHabilitado()) {
        return volver("sinacceso", modo);
      }

      let acceso = await identificarUsuarioGoogle(
        identidad
      );

      if (acceso.estado === "nueva") {
        acceso = await registrarUsuarioGoogle(
          identidad
        );
      }

      if (
        !["autorizada", "registrada"]
          .includes(acceso.estado)
      ) {
        return volver("sinacceso", modo);
      }

      const token = await crearSesionUsuario(
        acceso.usuarioId,
        acceso.sessionVersion,
        await obtenerSesionesAnteriores(request.cookies)
      );

      if (!token) {
        return volver("sinacceso", modo);
      }

      const respuesta = NextResponse.redirect(
        new URL("/acceso", GOOGLE_OAUTH_ORIGEN)
      );


      eliminarCookiesComerciales(respuesta, cookiesComerciales());

      respuesta.cookies.set(
        USUARIO_COOKIE_NAME,
        token,
        USUARIO_COOKIE_OPTIONS
      );

      return finalizar(respuesta);
    }

    if (modo !== "agente") {
      return volver("sinacceso", modo);
    }

    // Identificacion exclusiva por Google sub.
    // Nunca vincular automaticamente por correo.

    const [agente] = await sql`
      SELECT
        id::text AS id,
        session_version::text AS session_version
      FROM public.agentes a
      WHERE google_sub = ${identidad.sub}
        AND estado = 'activo'
      AND a.usuario_id IS NULL
      AND a.acceso_central_desde IS NULL
      LIMIT 1
    `;

    if (!agente) {
      return volver("sinacceso");
    }

    const token = await crearSesionAgente(
      agente.id,
      agente.session_version,
        await obtenerSesionesAnteriores(request.cookies)
    );

    if (!token) {
      return volver("sinacceso");
    }

    const respuesta = NextResponse.redirect(
      new URL("/agente", GOOGLE_OAUTH_ORIGEN)
    );


    eliminarCookiesComerciales(respuesta, cookiesComerciales());

    respuesta.cookies.set(
      AGENTE_COOKIE_NAME,
      token,
      AGENTE_COOKIE_OPTIONS
    );

    return finalizar(respuesta);

  } catch {
    return volver("google", modo);
  }
}
