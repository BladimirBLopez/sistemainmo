"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ofrecerAviso } from "@/components/admin/avisoAcceso";
import { accionEquipo } from "./accionEquipo";

const ROLES = [
  {
    valor: "asesor",
    titulo: "Asesor",
    texto: "Atiende interesados, agenda visitas y ve solo lo que tiene asignado."
  },
  {
    valor: "admin",
    titulo: "Administrador",
    texto: "Ve y cambia todo: ventas, cobros, obras y equipo. La primera vez registrará su huella."
  }
];

// Agregar a alguien al equipo con su cuenta de Google. No hay
// invitaciones ni contraseñas: entra con ese Gmail y el sistema
// lo reconoce solo.
export default function AgregarPersona() {
  const router = useRouter();
  const [rol, setRol] = useState("asesor");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;

    const f = new FormData(evento.currentTarget);
    const nombre = String(f.get("nombre") || "").trim();
    const email = String(f.get("email") || "").trim().toLowerCase();
    const telefono = String(f.get("telefono") || "").trim();

    setGuardando(true);
    setError("");

    try {
      if (rol === "admin") {
        await accionEquipo({ accion: "agregar_admin", nombre, email });
      } else {
        const respuesta = await fetch("/api/admin/agentes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombre_completo: nombre, email, telefono: telefono || null, estado: "activo" })
        });
        const datos = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) throw new Error(datos.error || "No se pudo agregar al asesor.");
      }

      toast.success(rol === "admin" ? "Administrador agregado" : "Asesor agregado");
      ofrecerAviso({ nombre, email, telefono, tipo: rol });
      router.replace("/admin/equipo");
      router.refresh();
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : "No se pudo agregar.");
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="card space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-brand-950">Agregar persona</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Entrará con esta cuenta de Google. Sin contraseñas ni invitaciones.
        </p>
      </div>

      <fieldset>
        <legend className="label">Rol</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {ROLES.map(r => (
            <label key={r.valor}
              className={`flex cursor-pointer gap-3 rounded-xl border p-3.5 transition-colors ${
                rol === r.valor ? "border-brand-700 bg-brand-50/60 ring-1 ring-brand-700" : "border-slate-200/80 hover:border-brand-300"
              }`}>
              <input type="radio" name="rol" value={r.valor} checked={rol === r.valor}
                onChange={() => setRol(r.valor)} className="mt-1 accent-brand-700" />
              <span>
                <span className="block text-sm font-semibold text-slate-900">{r.titulo}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{r.texto}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="nombre" className="label">Nombre completo</label>
          <input id="nombre" name="nombre" required minLength={2} maxLength={150} autoComplete="off" className="input" />
        </div>
        <div>
          <label htmlFor="email" className="label">Correo de Google (Gmail)</label>
          <input id="email" name="email" type="email" required maxLength={180} autoComplete="off"
            placeholder="nombre@gmail.com" className="input" />
        </div>
        <div>
          <label htmlFor="telefono" className="label">Celular (para avisarle)</label>
          <input id="telefono" name="telefono" type="tel" maxLength={25} placeholder="Ej: 70012345"
            pattern="\+?[0-9\s().\-]{7,25}" className="input" />
        </div>
      </div>

      {rol === "admin" && (
        <p className="alert alert-info text-sm">
          Te pediremos tu huella o llave para confirmar este cambio.
        </p>
      )}

      {error && <p role="alert" className="alert alert-bad text-sm">{error}</p>}

      <div className="flex flex-wrap justify-end gap-2">
        <Link href="/admin/equipo" className="btn-ghost">Cancelar</Link>
        <button type="submit" disabled={guardando} className="btn-primary">
          {guardando ? "Agregando…" : rol === "admin" ? "Agregar administrador" : "Agregar asesor"}
        </button>
      </div>
    </form>
  );
}
