"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function BotonConvertirCliente({ leadId, clienteId }) {
  const router = useRouter();
  const [cargando, setCargando] = useState(false);
  const [msg, setMsg] = useState("");

  if (clienteId) {
    return (
      <p className="mt-5 text-sm">
        <Link href={`/admin/clientes/${clienteId}`} className="font-semibold text-brand-700 hover:underline">
          Ver cliente vinculado
        </Link>
      </p>
    );
  }

  async function convertir() {
    if (cargando) return;
    setCargando(true);
    setMsg("");
    try {
      const r = await fetch(`/api/admin/leads/${leadId}/convertir`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg(d.error || "No se pudo convertir");
      } else {
        router.refresh();
      }
    } catch {
      setMsg("Error de conexión");
    }
    setCargando(false);
  }

  return (
    <div className="mt-5">
      <button type="button" onClick={convertir} disabled={cargando} className="btn-gold btn-sm">
        {cargando ? "Convirtiendo..." : "Convertir en cliente"}
      </button>
      {msg && <p className="mt-2 text-sm text-red-700">{msg}</p>}
    </div>
  );
}
