"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FiChevronRight, FiShield } from "react-icons/fi";
import { Vacio } from "@/components/ui";
import { mensajeAcceso } from "@/components/admin/avisoAcceso";
import { accionEquipo } from "./accionEquipo";

const fecha = iso => new Date(iso).toLocaleDateString("es-BO", {
  day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "America/La_Paz"
});

// Estado de acceso en palabras simples.
export function estadoAcceso(m) {
  if (!m.activo) return { texto: "Sin acceso", clase: "badge-neutral" };
  if (!m.vinculado) return { texto: "Aún no entró", clase: "badge-warn" };
  if (m.rol === "admin" && !m.tieneHuella) return { texto: "Falta su huella", clase: "badge-warn" };
  return {
    texto: m.ultimoAcceso ? `Entró el ${fecha(m.ultimoAcceso)}` : "Activo",
    clase: "badge-ok"
  };
}

const iniciales = nombre => nombre.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase();

function Fila({ m, esYo, ocupado, cambiar }) {
  const estado = estadoAcceso(m);
  const admin = m.rol === "admin";

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:flex-nowrap">
      <span aria-hidden="true"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
          admin ? "bg-brand-900 text-white" : "bg-brand-50 text-brand-700"
        } ${m.activo ? "" : "opacity-50"}`}>
        {iniciales(m.nombre)}
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate font-semibold text-slate-900">
          {m.nombre}
          {esYo && <span className="badge-neutral text-[10px]">Tú</span>}
        </p>
        <p className="truncate text-xs text-slate-500">
          {admin ? "Administrador" : "Asesor"} · {m.email}
        </p>
        {!admin && m.activo && m.prospectos > 0 && (
          <p className="text-xs text-slate-500">
            {m.prospectos} {m.prospectos === 1 ? "interesado" : "interesados"} en curso
          </p>
        )}
      </div>

      <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
        <span className={`${estado.clase} text-[11px]`}>{estado.texto}</span>

        {m.activo && !m.vinculado && (
          <a href={mensajeAcceso({ ...m, tipo: m.rol }).whatsapp} target="_blank" rel="noreferrer noopener"
            className="btn-ghost btn-sm">
            Avisar
          </a>
        )}

        {admin && !esYo && (
          <button type="button" disabled={Boolean(ocupado)} onClick={() => cambiar(m)}
            className={`btn-sm ${m.activo ? "btn-ghost text-red-700" : "btn-ghost"}`}>
            {ocupado === m.clave ? "Guardando…" : m.activo ? "Quitar acceso" : "Devolver acceso"}
          </button>
        )}

        {!admin && (
          <Link href={`/admin/agentes/${m.id}`} aria-label={`Ver ficha de ${m.nombre}`}
            className="btn-ghost btn-sm">
            Ficha <FiChevronRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
    </li>
  );
}

export default function ListaEquipo({ miembros, miUsuarioId }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState("");

  async function cambiar(m) {
    if (ocupado) return;

    const pregunta = m.activo
      ? `¿Quitar el acceso de administrador a ${m.nombre}? Se cerrarán sus sesiones en todos sus dispositivos.`
      : `¿Devolver el acceso de administrador a ${m.nombre}?`;

    if (!window.confirm(pregunta)) return;

    setOcupado(m.clave);
    try {
      await accionEquipo({ accion: "estado_admin", id: m.id, activo: !m.activo });
      toast.success(m.activo ? "Acceso quitado" : "Acceso devuelto");
      router.refresh();
    } catch (fallo) {
      toast.error(fallo.message);
    } finally {
      setOcupado("");
    }
  }

  const admins = miembros.filter(m => m.rol === "admin");
  const asesores = miembros.filter(m => m.rol === "asesor");

  const grupo = (titulo, lista, vacio) => (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
        {titulo} <span className="font-normal text-slate-400">{lista.length}</span>
      </h2>
      {lista.length === 0 ? vacio : (
        <ul className="divide-y divide-[#eef1f5] overflow-hidden rounded-xl border border-[#e2e6ec] bg-white">
          {lista.map(m => (
            <Fila key={m.clave} m={m} ocupado={ocupado} cambiar={cambiar}
              esYo={m.rol === "admin" && m.usuarioId === miUsuarioId} />
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      {grupo("Administradores", admins, null)}
      <p className="-mt-3 flex items-start gap-2 text-xs text-slate-500">
        <FiShield className="mt-0.5 shrink-0" size={13} aria-hidden="true" />
        Ven y cambian todo el sistema. Entran con Google y confirman con su huella o llave.
      </p>

      {grupo("Asesores", asesores, (
        <Vacio
          titulo="Aún no hay asesores."
          texto="Agrega uno con su Gmail o aprueba una solicitud de “Trabaja con nosotros”."
          accion={{ href: "/admin/equipo?agregar=1", texto: "Agregar persona" }}
        />
      ))}
    </div>
  );
}
