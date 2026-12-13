"use client";
import { useState, useEffect, useCallback } from "react";
import PanelShell from "@/components/admin/PanelShell";
import { FiPlus, FiEdit2, FiPhone, FiMail } from "react-icons/fi";
import { toast } from "sonner";

const tipos = ["proveedor", "contratista", "ambos"];

function Modal({ prov, onClose, onSaved }) {
  const [f, setF] = useState(prov || { nombre: "", tipo: "proveedor", telefono: "", email: "", nit: "", notas: "" });
  const [busy, setBusy] = useState(false);
  const guardar = async () => {
    if (!f.nombre?.trim()) return toast.error("Nombre requerido");
    setBusy(true);
    const res = await fetch("/api/admin/proveedores", {
      method: prov ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prov ? { ...f, id: prov.id } : f)
    });
    setBusy(false);
    if (!res.ok) return toast.error("Error al guardar");
    toast.success(prov ? "Actualizado" : "Proveedor creado");
    onSaved();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={e => e.stopPropagation()}>
        <h3 className="text-lg font-bold text-slate-900">{prov ? "Editar" : "Nuevo"} proveedor</h3>
        <div className="mt-4 space-y-3">
          <input className="input-field" placeholder="Nombre *" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} />
          <select className="input-field" value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}>
            {tipos.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <input className="input-field" placeholder="Teléfono" value={f.telefono || ""} onChange={e => setF({ ...f, telefono: e.target.value })} />
          <input className="input-field" placeholder="Email" value={f.email || ""} onChange={e => setF({ ...f, email: e.target.value })} />
          <input className="input-field" placeholder="NIT" value={f.nit || ""} onChange={e => setF({ ...f, nit: e.target.value })} />
          <textarea className="input-field" placeholder="Notas" rows={2} value={f.notas || ""} onChange={e => setF({ ...f, notas: e.target.value })} />
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" disabled={busy} onClick={guardar}>{busy ? "Guardando..." : "Guardar"}</button>
        </div>
      </div>
    </div>
  );
}

export default function ProveedoresPage() {
  const [data, setData] = useState([]);
  const [modal, setModal] = useState(null);
  const [filtro, setFiltro] = useState("");
  const cargar = useCallback(async () => {
    const r = await fetch("/api/admin/proveedores");
    if (r.ok) setData(await r.json());
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const filtrados = data.filter(p =>
    p.nombre.toLowerCase().includes(filtro.toLowerCase()) ||
    p.tipo.includes(filtro.toLowerCase())
  );

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-black text-slate-900">Proveedores</h2>
          <button className="btn-primary flex items-center gap-2" onClick={() => setModal({})}>
            <FiPlus size={16} /> Nuevo
          </button>
        </div>

        <input className="input-field" placeholder="Buscar por nombre o tipo..." value={filtro} onChange={e => setFiltro(e.target.value)} />

        {filtrados.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">Sin proveedores registrados.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filtrados.map(p => (
              <div key={p.id} className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{p.nombre}</p>
                    <span className="mt-1 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{p.tipo}</span>
                  </div>
                  <button className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-600" onClick={() => setModal(p)}>
                    <FiEdit2 size={16} />
                  </button>
                </div>
                <div className="mt-3 space-y-1 text-sm text-slate-500">
                  {p.telefono && <p className="flex items-center gap-2"><FiPhone size={14} /> {p.telefono}</p>}
                  {p.email && <p className="flex items-center gap-2"><FiMail size={14} /> {p.email}</p>}
                  {p.nit && <p>NIT: {p.nit}</p>}
                </div>
                {p.estado === "inactivo" && <span className="mt-2 inline-block text-xs text-red-400">Inactivo</span>}
              </div>
            ))}
          </div>
        )}

        {modal !== null && <Modal prov={modal.id ? modal : null} onClose={() => setModal(null)} onSaved={() => { setModal(null); cargar(); }} />}
      </div>
    </PanelShell>
  );
}
