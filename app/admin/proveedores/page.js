"use client";
import { useState, useEffect, useCallback } from "react";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado, Vacio } from "@/components/ui";
import { FiPlus, FiEdit2, FiPhone, FiMail, FiSearch } from "react-icons/fi";
import { toast } from "sonner";

const tipos = ["proveedor", "contratista", "ambos"];
const tipoLabel = { proveedor: "Proveedor", contratista: "Contratista", ambos: "Ambos" };
const tipoBadge = { proveedor: "badge-brand", contratista: "badge-gold", ambos: "badge-neutral" };

function Modal({ prov, onClose, onSaved }) {
  const [f, setF] = useState(prov || { nombre: "", tipo: "proveedor", telefono: "", email: "", nit: "", notas: "" });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF(prev => ({ ...prev, [k]: v }));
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-md animate-entrada rounded-2xl border border-slate-200/60 bg-white p-6 shadow-lift" onClick={e => e.stopPropagation()}>
        <h3 className="font-display text-lg font-bold text-slate-900">{prov ? "Editar" : "Nuevo"} proveedor</h3>
        <div className="mt-5 space-y-3">
          <div><label className="label">Nombre *</label><input className="input" placeholder="Nombre del proveedor" value={f.nombre} onChange={e => set("nombre", e.target.value)} /></div>
          <div><label className="label">Tipo</label><select className="input" value={f.tipo} onChange={e => set("tipo", e.target.value)}>{tipos.map(t => <option key={t} value={t}>{tipoLabel[t]}</option>)}</select></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Teléfono</label><input className="input" placeholder="70012345" value={f.telefono || ""} onChange={e => set("telefono", e.target.value)} /></div>
            <div><label className="label">Email</label><input className="input" placeholder="correo@email.com" value={f.email || ""} onChange={e => set("email", e.target.value)} /></div>
          </div>
          <div><label className="label">NIT</label><input className="input" placeholder="Número de NIT" value={f.nit || ""} onChange={e => set("nit", e.target.value)} /></div>
          <div><label className="label">Notas</label><textarea className="input" placeholder="Notas adicionales..." rows={2} value={f.notas || ""} onChange={e => set("notas", e.target.value)} /></div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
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

  const activos = data.filter(p => p.estado === "activo").length;

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <Encabezado
          titulo="Proveedores"
          descripcion={`${activos} activos de ${data.length} registrados.`}
        >
          <button className="btn-primary" onClick={() => setModal({})}>
            <FiPlus size={16} aria-hidden="true" /> Nuevo
          </button>
        </Encabezado>

        <div className="relative">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} aria-hidden="true" />
          <input className="input !pl-10" placeholder="Buscar por nombre o tipo" aria-label="Buscar proveedores" value={filtro} onChange={e => setFiltro(e.target.value)} />
        </div>

        {filtrados.length === 0 ? (
          <Vacio titulo={filtro ? "Nada coincide con la búsqueda." : "Aún no hay proveedores."} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filtrados.map(p => (
              <div key={p.id} className="card group">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-display font-semibold text-slate-900">{p.nombre}</p>
                    <span className={"mt-1.5 " + (tipoBadge[p.tipo] || "badge-neutral")}>{tipoLabel[p.tipo] || p.tipo}</span>
                  </div>
                  <button className="rounded-xl p-2.5 text-slate-400 transition hover:bg-slate-50 hover:text-slate-600 md:opacity-0 md:group-hover:opacity-100" aria-label={`Editar ${p.nombre}`} onClick={() => setModal(p)}>
                    <FiEdit2 size={16} />
                  </button>
                </div>
                <div className="mt-4 space-y-1.5 text-sm text-slate-500">
                  {p.telefono && <p className="flex items-center gap-2"><FiPhone size={14} className="text-slate-400" /> {p.telefono}</p>}
                  {p.email && <p className="flex items-center gap-2"><FiMail size={14} className="text-slate-400" /> {p.email}</p>}
                  {p.nit && <p className="text-xs text-slate-400">NIT: {p.nit}</p>}
                </div>
                {p.estado === "inactivo" && <span className="badge-bad mt-3">Inactivo</span>}
              </div>
            ))}
          </div>
        )}

        {modal !== null && <Modal prov={modal.id ? modal : null} onClose={() => setModal(null)} onSaved={() => { setModal(null); cargar(); }} />}
      </div>
    </PanelShell>
  );
}