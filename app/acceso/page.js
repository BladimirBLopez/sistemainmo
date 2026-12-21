import {
  consultarVinculacionGoogle
} from "@/lib/identidad-google";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  USUARIO_COOKIE_NAME,
  leerTokenUsuario
} from "@/lib/auth-usuario";
import {
  obtenerAccesoComercial,
  obtenerEstadoMfaUsuario,
  obtenerAdministradorCentral
} from "@/lib/autorizacion-usuario";

import { createElement as h } from "react";

import AccesoUsuario from "@/components/AccesoUsuario";

import {
  registroUsuarioHabilitado
} from "@/lib/activacion-usuario";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Acceso | BOLIVIA MARKET",
  referrer: "no-referrer",
  robots: { index: false, follow: false }
};

export default async function Page({ searchParams }) {
  const parametros = await searchParams;
  const almacen = await cookies();
  const token = almacen.get(USUARIO_COOKIE_NAME)?.value;

  const acceso = token
    ? await obtenerAccesoComercial(token)
    : null;

  if (!acceso) {
    return h(AccesoUsuario, {
      modalidad: "acceso",
      correoDisponible: registroUsuarioHabilitado(),
      googleDisponible: Boolean(
        process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET
      ),
      errorGoogle: [
        "google", "sinacceso", "intentos"
      ].includes(parametros?.error)
    });
  }

  const { usuario, perfiles } = acceso;
  const seleccionar = parametros?.seleccionar === "1";

  const espacios = {
    agente: {
      nombre: "Espacio comercial",
      href: "/agente"
    },
    cliente: {
      nombre: "Mi portal",
      href: "/cliente"
    },
    inversionista: {
      nombre: "Mis inversiones",
      href: "/inversionista"
    }
  };

  let estadoMfa = null;
  let administrador = null;

  try {
    estadoMfa = await obtenerEstadoMfaUsuario(token);

    if (estadoMfa?.administrador) {
      administrador = await obtenerAdministradorCentral(token);
    }
  } catch (error) {
    console.error("Estado MFA:", error?.code);
  }

  // Un solo espacio: se entra directo, sin pasos extra.
  if (!seleccionar) {
    if (administrador && perfiles.length === 0) {
      redirect("/admin");
    }

    if (perfiles.length === 1 && !estadoMfa?.administrador) {
      redirect(espacios[perfiles[0].rol].href);
    }
  }

  const vinculacion = await consultarVinculacionGoogle(
    await leerTokenUsuario(token)
  );

  return h("main", {
    className: "card mx-auto mt-12 max-w-lg space-y-4"
  },
    h("h1", {
      className: "page-title"
    }, "Bienvenido, " + usuario.nombre),

    h("p", {
      className: "text-sm text-slate-600"
    }, perfiles.length || estadoMfa?.administrador
      ? "Selecciona tu espacio de trabajo."
      : "Todavía no tienes propiedades ni compras con nosotros."),

    !perfiles.length && !estadoMfa?.administrador && h("a", {
      href: "/publicar",
      className: "btn-primary block w-full text-center"
    }, "Publicar mi propiedad"),

    administrador && h("a", {
      href: "/admin",
      className: "btn-primary block w-full text-center"
    }, "Panel administrativo"),

    ...perfiles.map(perfil =>
      h("a", {
        key: perfil.rol,
        href: espacios[perfil.rol].href,
        className: "btn-primary block w-full text-center"
      }, espacios[perfil.rol].nombre)
    ),

    h(AccesoUsuario, {
      modalidad: "sesion",
      estadoMfa,
      adminAutorizado: Boolean(administrador),
      correoDisponible: false,
      googleDisponible: Boolean(
        vinculacion.disponible &&
        process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET
      ),
      resultadoVinculacion:
        parametros?.vinculacion === "ok" &&
        vinculacion.vinculada ? "ok"
        : parametros?.vinculacion === "error" ? "error"
        : null
    })
  );
}
