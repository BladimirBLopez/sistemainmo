"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FiLogIn, FiFileText, FiPhone } from "react-icons/fi";
import { toast } from "sonner";

export default function ClienteLoginPage() {
  const router = useRouter();
  const [f, setF] = useState({ numero_documento: "", telefono: "" });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF(prev => ({ ...prev, [k]: v }));

  const entrar = async (e) => {
    e.preventDefault();
    if (!f.numero_documento || !f.telefono) return toast.error("Completa ambos campos");
    setBusy(true);
    const res = await fetch("/api/cliente/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(f)
    });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      return toast.error(d.error || "Datos incorrectos");
    }
    router.push("/cliente");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-white to-brand-50/30 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 shadow-lg shadow-brand-600/25">
            <FiLogIn size={24} className="text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Portal del Cliente</h1>
          <p className="mt-2 text-sm text-slate-500">Accede a tus propiedades, pagos y cuotas</p>
        </div>
        <form onSubmit={entrar} className="card space-y-4">
          <div>
            <label className="label">Número de documento</label>
            <div className="relative">
              <FiFileText className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input className="input pl-10" placeholder="CI o Pasaporte" value={f.numero_documento} onChange={e => set("numero_documento", e.target.value)} />
            </div>
          </div>
          <div>
            <label className="label">Teléfono</label>
            <div className="relative">
              <FiPhone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input className="input pl-10" placeholder="70012345" value={f.telefono} onChange={e => set("telefono", e.target.value)} />
            </div>
          </div>
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? "Verificando..." : "Ingresar"}
          </button>
        </form>
        <p className="mt-6 text-center text-xs text-slate-400">
          Si no tienes acceso, contacta a tu asesor comercial.
        </p>
      </div>
    </div>
  );
}