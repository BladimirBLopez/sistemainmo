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
import {
  LuBriefcase, LuChevronRight, LuLayoutDashboard, LuHouse,
  LuClock, LuCirclePlus, LuSearch, LuTrendingUp, LuKeyRound
} from "react-icons/lu";

import AccesoUsuario from "@/components/AccesoUsuario";
import { estadoClave } from "@/lib/clave-usuario";
import { mensajeErrorAcceso } from "@/lib/errores-acceso";
import { misSolicitudes } from "@/lib/solicitudes";

import {
  registroUsuarioHabilitado
} from "@/lib/activacion-usuario";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Acceso",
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
      errorGoogle: mensajeErrorAcceso(parametros?.error)
    });
  }

  const { usuario, perfiles } = acceso;

  // Contraseña provisoria (la dio el administrador): primero la cambia.
  const clave = await estadoClave(token).catch(() => null);
  if (clave?.debeCambiar) redirect("/acceso/clave");
  // bienvenida=1: en este ingreso la cuenta se conecto a
  // fichas que ya existian con su correo. Se muestra Mi cuenta
  // con un aviso en vez de entrar directo a un espacio.
  const bienvenida = parametros?.bienvenida === "1";
  const seleccionar = parametros?.seleccionar === "1" || bienvenida;

  const espacios = {
    agente: {
      nombre: "Espacio comercial",
      href: "/agente",
      Icono: LuBriefcase,
      texto: "Tus leads, clientes, visitas y propiedades."
    },
    cliente: {
      nombre: "Mi portal",
      href: "/cliente",
      Icono: LuHouse,
      texto: "Tus compras, cuotas y propiedades publicadas."
    },
    inversionista: {
      nombre: "Mis inversiones",
      href: "/inversionista",
      Icono: LuTrendingUp,
      texto: "Tus inversiones y movimientos."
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

  // Administrador: paso 2 (confirmar identidad) antes de todo,
  // como Google o un banco. Ya confirmado y sin otros espacios,
  // entra directo al panel.
  // Recien agregado como administrador (bienvenida): tambien
  // va directo al paso 2 para activar su verificacion.
  if (estadoMfa?.administrador && !administrador && (!seleccionar || bienvenida)) {
    redirect("/acceso/verificar");
  }

  if (!seleccionar) {

    if (administrador && perfiles.length === 0) {
      redirect("/admin");
    }

    if (perfiles.length === 1 && !estadoMfa?.administrador) {
      redirect(espacios[perfiles[0].rol].href);
    }
  }

  const [vinculacion, solicitudes] = await Promise.all([
    consultarVinculacionGoogle(await leerTokenUsuario(token)),
    misSolicitudes(usuario.id).catch(() => [])
  ]);
  const postulacion = solicitudes.find(x => x.tipo === "asesor")?.estado ?? null;

  const espaciosDisponibles = [
    estadoMfa?.administrador && {
      href: administrador ? "/admin" : "/acceso/verificar",
      Icono: LuLayoutDashboard,
      nombre: "Panel administrativo",
      texto: administrador
        ? "Inventario, ventas, cobranza y equipo."
        : "Confirma que eres tú para entrar."
    },
    ...perfiles.map(perfil => ({
      href: espacios[perfil.rol].href,
      Icono: espacios[perfil.rol].Icono,
      nombre: espacios[perfil.rol].nombre,
      texto: espacios[perfil.rol].texto
    }))
  ].filter(Boolean);

  const tarjeta = "card flex items-center gap-4 !p-4 transition hover:border-brand-300 hover:shadow-lift";

  return (
    <main className="mx-auto mt-10 max-w-lg space-y-6 px-4 pb-12">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-brand-600">Mi cuenta</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">Hola, {usuario.nombre}</h1>
      </header>

      {bienvenida && perfiles.length > 0 && (
        <p role="status" className="alert alert-ok">
          Encontramos tus datos en Bolivia Market y los conectamos a tu cuenta.
          Ya puedes entrar a {perfiles.length === 1 ? "tu espacio" : "tus espacios"} aquí abajo.
        </p>
      )}

      {espaciosDisponibles.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-500">Tus espacios</h2>
          {espaciosDisponibles.map(({ href, Icono, nombre, texto }) => (
            <a key={href} href={href} className={tarjeta}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Icono size={20} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-slate-900">{nombre}</span>
                <span className="block text-xs text-slate-500">{texto}</span>
              </span>
              <LuChevronRight className="text-slate-400" aria-hidden="true" />
            </a>
          ))}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-500">
          {espaciosDisponibles.length ? "También puedes" : "¿Qué quieres hacer?"}
        </h2>
        <a href="/publicar" className={tarjeta}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <LuCirclePlus size={20} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-slate-900">Publicar mi propiedad</span>
            <span className="block text-xs text-slate-500">La revisamos y la publicamos por ti.</span>
          </span>
          <LuChevronRight className="text-slate-400" aria-hidden="true" />
        </a>
        {!perfiles.some(p => p.rol === "agente") && !estadoMfa?.administrador && (
          <a href="/trabaja" className={tarjeta}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              {postulacion === "pendiente"
                ? <LuClock size={20} aria-hidden="true" />
                : <LuBriefcase size={20} aria-hidden="true" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-slate-900">
                {postulacion === "pendiente" ? "Tu postulación está en revisión" : "Trabaja con nosotros"}
              </span>
              <span className="block text-xs text-slate-500">
                {postulacion === "pendiente"
                  ? "Te escribiremos por WhatsApp. Al aprobarla verás aquí tu espacio comercial."
                  : "Únete como asesor inmobiliario."}
              </span>
            </span>
            <LuChevronRight className="text-slate-400" aria-hidden="true" />
          </a>
        )}
        <a href="/" className={tarjeta}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <LuSearch size={20} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-slate-900">Buscar propiedades</span>
            <span className="block text-xs text-slate-500">Venta, alquiler y anticrético.</span>
          </span>
          <LuChevronRight className="text-slate-400" aria-hidden="true" />
        </a>
      </section>

      <a href="/acceso/clave" className={tarjeta}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          <LuKeyRound size={20} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-900">
            {clave?.tieneClave ? "Cambiar mi contraseña" : "Crear una contraseña"}
          </span>
          <span className="block text-xs text-slate-500">
            {clave?.tieneClave
              ? `Entras con ${usuario.email} y tu contraseña.`
              : `Para entrar también con ${usuario.email} y contraseña, sin Google.`}
          </span>
        </span>
        <LuChevronRight className="text-slate-400" aria-hidden="true" />
      </a>

      <section className="card">
        {h(AccesoUsuario, {
          modalidad: "sesion",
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
        })}
      </section>
    </main>
  );
}
