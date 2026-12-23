"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AvisoCambios from "@/components/AvisoCambios";
import { toast } from "sonner";
import { SeccionForm } from "@/components/ui";

const campo = "input";

export default function FormularioInversionista() {
  const router = useRouter();
  const formRef = useRef(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setError("");
    try {
      const datos = Object.fromEntries(new FormData(evento.currentTarget).entries());
      const respuesta = await fetch("/api/admin/inversionistas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || "No se pudo guardar");
      toast.success("Inversionista registrado");
      formRef.current?.dispatchEvent(new Event("guardado"));
      router.push("/admin/inversionistas");
      router.refresh();
    } catch (fallo) {
      toast.error(fallo.message || "Error al guardar");
      setError(fallo.message || "Error al guardar");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={guardar} className="space-y-6">
      <AvisoCambios />
      <SeccionForm titulo="Datos del inversionista" descripcion="Persona o empresa que invierte.">
        <div className="space-y-4">
          <div>
            <label className="label">Nombre *</label>
            <input name="nombre" required minLength={3} maxLength={160} className={campo} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Documento (CI / NIT)</label>
              <input name="documento" maxLength={40} className={campo} />
            </div>
            <div>
              <label className="label">Teléfono</label>
              <input name="telefono" type="tel" maxLength={30} className={campo} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Correo</label>
              <input name="email" type="email" maxLength={160} className={campo} />
            </div>
            <div>
              <label className="label">Estado</label>
              <select name="estado" defaultValue="activo" className={campo}>
                <option value="activo">Activo</option>
                <option value="inactivo">Inactivo</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Notas internas</label>
            <textarea name="notas" rows={3} maxLength={2000} className={campo} />
          </div>
        </div>
      </SeccionForm>
      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <div className="barra-guardar">
        <button type="submit" disabled={guardando} className="btn-primary">
          {guardando ? "Guardando..." : "Guardar inversionista"}
        </button>
        <Link href="/admin/inversionistas" className="btn-ghost">Cancelar</Link>
      </div>
    </form>
  );
}
