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
  LuClock, LuCirclePlus, LuSearch, LuTrendingUp, LuKeyRound, LuShieldCheck, LuArrowRight
} from "react-icons/lu";
import Marca from "@/components/panel/Marca";
import { Avatar } from "@/components/ui";
import { EMPRESA } from "@/lib/empresa";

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

  const ROLES = { agente: "Asesor", cliente: "Cliente", inversionista: "Inversionista" };
  const roles = [
    estadoMfa?.administrador && "Administración",
    ...perfiles.map(p => ROLES[p.rol])
  ].filter(Boolean);

  const opciones = [
    { href: "/publicar", Icono: LuCirclePlus, tono: "bg-brand-50 text-brand-600",
      nombre: "Publicar mi propiedad", texto: "La revisamos y la publicamos por ti." },
    !perfiles.some(p => p.rol === "agente") && !estadoMfa?.administrador && {
      href: "/trabaja",
      Icono: postulacion === "pendiente" ? LuClock : LuBriefcase,
      tono: "bg-sky-50 text-sky-600",
      nombre: postulacion === "pendiente" ? "Tu postulación está en revisión" : "Trabaja con nosotros",
      texto: postulacion === "pendiente"
        ? "Te escribiremos por WhatsApp. Al aprobarla verás aquí tu espacio comercial."
        : "Únete como asesor inmobiliario."
    },
    { href: "/", Icono: LuSearch, tono: "bg-slate-100 text-slate-600",
      nombre: "Buscar propiedades", texto: "Venta, alquiler y anticrético." }
  ].filter(Boolean);

  const cuenta = [
    { href: "/acceso/clave", Icono: LuKeyRound,
      nombre: clave?.tieneClave ? "Cambiar mi contraseña" : "Crear una contraseña",
      texto: clave?.tieneClave
        ? `Entras con ${usuario.email} y tu contraseña.`
        : `Para entrar también con ${usuario.email} y contraseña, sin Google.` },
    administrador && { href: "/admin/seguridad", Icono: LuShieldCheck,
      nombre: "Seguridad", texto: "App de códigos, códigos de respaldo y equipos recordados." }
  ].filter(Boolean);

  const Fila = ({ href, Icono, tono = "bg-slate-100 text-slate-600", nombre, texto }) => (
    <li>
      <a href={href} className="flex items-center gap-4 px-4 py-3.5 transition hover:bg-slate-50 sm:px-5">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tono}`}>
          <Icono size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900">{nombre}</span>
          <span className="block text-xs text-slate-500">{texto}</span>
        </span>
        <LuChevronRight className="shrink-0 text-slate-400" aria-hidden="true" />
      </a>
    </li>
  );

  const Grupo = ({ titulo, items }) => (
    <section className="space-y-2.5">
      <h2 className="text-sm font-semibold text-slate-500">{titulo}</h2>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/70 bg-white">
        {items.map(x => <Fila key={x.href} {...x} />)}
      </ul>
    </section>
  );

  return (
    <div className="min-h-dvh bg-lienzo">
      <header className="border-b border-slate-200/70 bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-4">
          <a href="/"><Marca etiqueta="Mi cuenta" /></a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-4 pb-16 pt-8">
        <section className="flex items-center gap-4">
          <Avatar nombre={usuario.nombre || usuario.email} tam="lg" />
          <div className="min-w-0">
            <h1 className="page-title truncate">{usuario.nombre ? `Hola, ${usuario.nombre.split(" ")[0]}` : "Mi cuenta"}</h1>
            <p className="truncate text-sm text-slate-500">{usuario.email}</p>
            {roles.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {roles.map(r => <span key={r} className="badge-neutral">{r}</span>)}
              </div>
            )}
          </div>
        </section>

        {bienvenida && perfiles.length > 0 && (
          <p role="status" className="alert alert-ok">
            Encontramos tus datos en {EMPRESA.nombre} y los conectamos a tu cuenta.
            Ya puedes entrar a {perfiles.length === 1 ? "tu espacio" : "tus espacios"} aquí abajo.
          </p>
        )}

        {espaciosDisponibles.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-500">Tus espacios</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {espaciosDisponibles.map(({ href, Icono, nombre, texto }) => (
                <a key={href} href={href}
                  className="group flex items-start gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 transition hover:border-brand-300 hover:shadow-md">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
                    <Icono size={20} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                      {nombre}
                      <LuArrowRight size={16} className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-700" aria-hidden="true" />
                    </span>
                    <span className="mt-0.5 block text-sm text-slate-500">{texto}</span>
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}

        <Grupo titulo="Tu cuenta" items={cuenta} />
        <Grupo titulo={espaciosDisponibles.length ? "También puedes" : "¿Qué quieres hacer?"} items={opciones} />

        <section className="rounded-2xl border border-slate-200/70 bg-white p-5">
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
    </div>
  );
}
