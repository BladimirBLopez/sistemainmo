"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export default function InversionistaLoginPage() {
  const router = useRouter();
  const [doc, setDoc] = useState("");
  const [tel, setTel] = useState("");
  const [busy, setBusy] = useState(false);

  const entrar = async (e) => {
    e.preventDefault();
    if (!doc.trim() || !tel.trim()) return toast.error("Ingrese documento y teléfono");
    setBusy(true);
    const r = await fetch("/api/inversionista/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documento: doc.trim(), telefono: tel.trim() })
    });
    const data = await r.json();
    setBusy(false);
    if (!r.ok) return toast.error(data.error || "Error al ingresar");
    toast.success("Bienvenido, " + data.nombre);
    router.push("/inversionista");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-900 to-brand-800 p-4">
      <form onSubmit={entrar} className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-xl">
        <h1 className="text-center font-display text-2xl font-black text-slate-900">Portal del inversionista</h1>
        <p className="mt-2 text-center text-sm text-slate-500">Ingrese con su documento y teléfono registrado</p>
        <div className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Número de documento</label>
            <input className="input-field" placeholder="Ej: 12345678" value={doc} onChange={e => setDoc(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Teléfono</label>
            <input className="input-field" type="tel" placeholder="Ej: 70012345" value={tel} onChange={e => setTel(e.target.value)} />
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? "Ingresando..." : "Ingresar"}
          </button>
        </div>
      </form>
    </div>
  );
}
