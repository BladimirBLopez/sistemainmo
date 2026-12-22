"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ofrecerAviso } from "@/components/admin/avisoAcceso";
import { accionEquipo } from "./accionEquipo";
import { CampoProvisoria, EntregaAcceso } from "./DarClave";
import { generarClaveProvisoria } from "@/lib/clave-provisoria";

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

// Agregar a alguien al equipo. Entra con Google (si su correo es
// Gmail) o con su correo y la contraseña provisoria que se le da
// aqui; al terminar, se le envian sus datos por WhatsApp.
export default function AgregarPersona() {
  const router = useRouter();
  const [rol, setRol] = useState("asesor");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [conClave, setConClave] = useState(true);
  const [clave, setClave] = useState("");
  // Se genera en el navegador (no en el servidor) para que no cambie al cargar.
  useEffect(() => { setClave(generarClaveProvisoria()); }, []);
  const [entrega, setEntrega] = useState(null);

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

      if (conClave) {
        try {
          await accionEquipo({ accion: "dar_clave", nombre, email, clave });
        } catch (fallo) {
          // La persona ya quedo agregada; la contraseña se puede dar luego.
          toast.error(`Se agregó, pero no se guardó la contraseña: ${fallo.message} Usa el botón Contraseña en su fila.`);
          router.replace("/admin/equipo");
          router.refresh();
          return;
        }
        toast.success(rol === "admin" ? "Administrador agregado" : "Asesor agregado");
        setEntrega({ nombre, email, telefono, tipo: rol });
        setGuardando(false);
        return;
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

  if (entrega) {
    return (
      <section className="card space-y-4">
        <h2 className="font-display text-lg font-semibold text-brand-950">Agregar persona</h2>
        <EntregaAcceso persona={entrega} clave={clave} alTerminar={() => {
          router.replace("/admin/equipo");
          router.refresh();
        }} />
      </section>
    );
  }

  return (
    <form onSubmit={guardar} className="card space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-brand-950">Agregar persona</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Entrará con su correo y una contraseña provisoria, o con Google si su correo es Gmail.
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
          <label htmlFor="email" className="label">Correo</label>
          <input id="email" name="email" type="email" required maxLength={180} autoComplete="off"
            placeholder="nombre@correo.com" className="input" />
        </div>
        <div>
          <label htmlFor="telefono" className="label">Celular (para avisarle)</label>
          <input id="telefono" name="telefono" type="tel" maxLength={25} placeholder="Ej: 70012345"
            pattern="\+?[0-9\s().\-]{7,25}" className="input" />
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200/80 p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={conClave} onChange={e => setConClave(e.target.checked)}
            className="mt-1 h-4 w-4 accent-brand-600" />
          <span>
            <span className="block text-sm font-semibold text-slate-900">Darle una contraseña</span>
            <span className="block text-xs text-slate-500">
              Al guardar te mostramos sus datos para enviárselos por WhatsApp. Sin esto, solo podrá entrar con Google.
            </span>
          </span>
        </label>
        {conClave && <CampoProvisoria valor={clave} alCambiar={setClave} />}
      </div>

      {(rol === "admin" || conClave) && (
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
