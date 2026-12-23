"use client";

import { normalizarNumero } from "@/lib/normalizar-numero";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import Campo from "./Campo";
import { SeccionForm } from "@/components/ui";

const metodos = [
  ["efectivo", "Efectivo"],
  ["qr", "QR"],
  ["transferencia", "Transferencia"],
  ["deposito", "Depósito"]
];

export default function FormularioReserva({
  propiedades = [],
  clientes = [],
  agentes = []
}) {
  const router = useRouter();
  const [guardando, setGuardando] = useState(false);
  const [propiedadId, setPropiedadId] = useState("");
  const propiedad = propiedades.find(p => p.id === propiedadId);
  const simbolo = propiedad?.moneda === "USD" ? "$us" : "Bs";

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    try {
      const datos = Object.fromEntries(
        new FormData(evento.currentTarget).entries()
      );
      datos.anticipo = normalizarNumero(datos.anticipo);
      const respuesta = await fetch("/api/admin/reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo registrar la reserva");
      }
      toast.success(resultado.mensaje || "Reserva registrada");
      router.push("/admin/ventas?vista=reservas");
      router.refresh();
    } catch (fallo) {
      toast.error(
        fallo instanceof Error ? fallo.message : "No se pudo registrar la reserva"
      );
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-6">
      <SeccionForm titulo="Qué se reserva" descripcion="La propiedad y quién la reserva.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="r-propiedad" etiqueta="Propiedad *" className="sm:col-span-2">
            <select id="r-propiedad" name="propiedad_id" required className="input"
              value={propiedadId} onChange={e => setPropiedadId(e.target.value)}>
              <option value="">Elige una propiedad</option>
              {propiedades.map(p => (
                <option key={p.id} value={p.id}>
                  {p.titulo} ({p.moneda === "USD" ? "$us" : "Bs"} {p.precio})
                </option>
              ))}
            </select>
            {propiedades.length === 0 && (
              <p className="mt-1.5 text-xs font-medium text-amber-700">
                No hay propiedades disponibles para venta.
              </p>
            )}
          </Campo>
          <Campo id="r-cliente" etiqueta="Cliente *" className="sm:col-span-2">
            <select id="r-cliente" name="cliente_id" required className="input" defaultValue="">
              <option value="">Elige un cliente</option>
              {clientes.map(c => (
                <option key={c.id} value={c.id}>{c.nombre_completo}</option>
              ))}
            </select>
          </Campo>
        </div>
      </SeccionForm>

      <SeccionForm titulo="Anticipo y plazo" descripcion="Cuánto dejó y hasta cuándo se guarda la propiedad.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="r-anticipo" etiqueta={`Anticipo (${simbolo}) *`}
            ayuda="Usa punto o coma para los centavos, sin separador de miles.">
            <input id="r-anticipo" name="anticipo" required inputMode="decimal"
              placeholder="0.00" className="input num" />
          </Campo>
          <Campo id="r-metodo" etiqueta="Cómo pagó el anticipo">
            <select id="r-metodo" name="metodo_anticipo" className="input" defaultValue="efectivo">
              {metodos.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </Campo>
          <Campo id="r-vence" etiqueta="La reserva vence el *"
            ayuda="Pasada esa fecha, la reserva vence sola y la propiedad queda libre.">
            <input id="r-vence" name="vence_en" type="date" required className="input" />
          </Campo>
        </div>
      </SeccionForm>

      <SeccionForm titulo="Detalles" descripcion="Asesor y notas internas.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="r-agente" etiqueta="Asesor">
            <select id="r-agente" name="agente_id" className="input" defaultValue="">
              <option value="">Sin asesor</option>
              {agentes.map(a => (
                <option key={a.id} value={a.id}>{a.nombre_completo}</option>
              ))}
            </select>
          </Campo>
          <Campo id="r-notas" etiqueta="Notas" className="sm:col-span-2">
            <textarea id="r-notas" name="notas" rows={3} maxLength={1000} className="input" />
          </Campo>
        </div>
      </SeccionForm>

      <div className="barra-guardar">
        <button type="submit" disabled={guardando} className="btn-primary">
          {guardando ? "Guardando..." : "Registrar reserva"}
        </button>
        <button type="button" onClick={() => router.back()} className="btn-ghost">
          Cancelar
        </button>
      </div>
    </form>
  );
}
