"use client";

import { Vacio } from "@/components/ui";
import { estadoAcceso } from "./ListaEquipo";
import { mensajeAcceso } from "@/components/admin/avisoAcceso";
import DarClave from "./DarClave";

const TIPO = { cliente: "Cliente", inversionista: "Inversionista" };

// Clientes e inversionistas: entran con el Gmail de su ficha y
// el acceso se activa solo en su primer ingreso.
export default function ListaAccesosClientes({ personas }) {
  if (personas.length === 0) {
    return <Vacio titulo="Aún no hay clientes ni inversionistas." texto="Se agregan al registrar una venta o una inversión." />;
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">
        Cada persona entra con el Gmail de su ficha, o con su correo y una contraseña que le das aquí.
      </p>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
        {personas.map(p => {
          const estado = p.email ? estadoAcceso(p) : { texto: "Falta su correo", clase: "badge-bad" };
          return (
            <li key={p.tipo + p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">{p.nombre}</p>
                <p className="truncate text-xs text-slate-500">{TIPO[p.tipo]} · {p.email || "sin correo"}</p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <span className={`${estado.clase} text-[11px]`}>{estado.texto}</span>
                {p.activo && !p.vinculado && p.email && (
                  <a href={mensajeAcceso(p).whatsapp} target="_blank" rel="noreferrer noopener" className="btn-ghost btn-sm">
                    Avisar
                  </a>
                )}
                {p.activo && p.email && (
                  <DarClave persona={{ nombre: p.nombre, email: p.email, telefono: p.telefono, tipo: p.tipo }} />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
