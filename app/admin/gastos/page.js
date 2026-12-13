"use client";
import { useState, useEffect, useCallback } from "react";
import PanelShell from "@/components/admin/PanelShell";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import { toast } from "sonner";

const categorias = ["materiales","mano_de_obra","subcontrato","equipo","permisos","otros"];
const catLabel = c => c.replaceAll("_", " ");
const dinero = (v, m) => Number(v||0).toLocaleString("es-BO",{minimumFractionDigits:2,maximumFractionDigits:2}) + " " + m;

function Modal({ proyectos, proveedores, etapas, onClose, onSaved }) {
  const [f, setF] = useState({ proyecto_id:"", etapa_id:"", proveedor_id:"", fecha: new Date().toISOString().slice(0,10), categoria:"materiales", concepto:"", monto:"", moneda:"BOB" });
  const [busy, setBusy] = useState(false);
  const [etapasFilt, setEtapasFilt] = useState([]);

  useEffect(() => {
    if (f.proyecto_id) setEtapasFilt(etapas.filter(e => String(e.proyecto_id) === String(f.proyecto_id)));
    else setEtapasFilt([]);
  }, [f.proyecto_id, etapas]);

  const guardar = async () => {
    if (!f.proyecto_id || !f.concepto?.trim() || !f.monto) return toast.error("Proyecto, concepto y monto son requeridos");
    setBusy(true);
    const res = await fetch("/api/admin/gastos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, monto: parseFloat(f.monto) })
    });
    setBusy(false);
    if (!res.ok) return toast.error("Error al guardar");
    toast.success("Gasto registrado");
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl" onClick={e => e.stopPropagation()}>
        <h3 className="text-lg font-bold text-slate-900">Registrar gasto</h3>
        <div className="mt-4 space-y-3">
          <select className="input-field" value={f.proyecto_id} onChange={e => setF({...f, proyecto_id: e.target.value, etapa_id:""})}>
            <option value="">Proyecto *</option>
            {proyectos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
          {etapasFilt.length > 0 && (
            <select className="input-field" value={f.etapa_id} onChange={e => setF({...f, etapa_id: e.target.value})}>
              <option value="">Etapa (opcional)</option>
              {etapasFilt.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
          )}
          <select className="input-field" value={f.proveedor_id} onChange={e => setF({...f, proveedor_id: e.target.value})}>
            <option value="">Proveedor (opcional)</option>
            {proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
          <input className="input-field" type="date" value={f.fecha} onChange={e => setF({...f, fecha: e.target.value})} />
          <select className="input-field" value={f.categoria} onChange={e => setF({...f, categoria: e.target.value})}>
            {categorias.map(c => <option key={c} value={c}>{catLabel(c)}</option>)}
          </select>
          <input className="input-field" placeholder="Concepto *" value={f.concepto} onChange={e => setF({...f, concepto: e.target.value})} />
          <div className="flex gap-3">
            <input className="input-field flex-1" type="number" step="0.01" placeholder="Monto *" value={f.monto} onChange={e => setF({...f, monto: e.target.value})} />
            <select className="input-field w-24" value={f.moneda} onChange={e => setF({...f, moneda: e.target.value})}>
              <option value="BOB">BOB</option>
              <option value="USD">USD</option>
            </select>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" disabled={busy} onClick={guardar}>{busy ? "Guardando..." : "Guardar"}</button>
        </div>
      </div>
    </div>
  );
}

export default function GastosPage() {
  const [gastos, setGastos] = useState([]);
  const [proyectos, setProyectos] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [etapas, setEtapas] = useState([]);
  const [modal, setModal] = useState(false);
  const [filtro, setFiltro] = useState("");

  const cargar = useCallback(async () => {
    const [g, p, pv] = await Promise.all([
      fetch("/api/admin/gastos").then(r => r.json()),
      fetch("/api/admin/proyectos").then(r => r.json()).catch(() => []),
      fetch("/api/admin/proveedores").then(r => r.json()).catch(() => [])
    ]);
    setGastos(g);
    setProyectos(Array.isArray(p) ? p : p.proyectos || []);
    setProveedores(pv);
    const pIds = (Array.isArray(p) ? p : p.proyectos || []).map(x => x.id);
    if (pIds.length > 0) {
      const allEtapas = [];
      for (const pid of pIds.slice(0, 20)) {
        try {
          const r = await fetch("/api/admin/proyectos/" + pid + "/etapas");
          if (r.ok) { const e = await r.json(); allEtapas.push(...e.map(x => ({...x, proyecto_id: pid}))); }
        } catch {}
      }
      setEtapas(allEtapas);
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const eliminar = async (id) => {
    if (!confirm("Eliminar este gasto?")) return;
    const r = await fetch("/api/admin/gastos", {
      method: "DELETE", headers: {"Content-Type":"application/json"}, body: JSON.stringify({id})
    });
    if (r.ok) { toast.success("Eliminado"); cargar(); }
  };

  const totales = gastos.reduce((acc, g) => {
    acc[g.moneda] = (acc[g.moneda] || 0) + Number(g.monto || 0);
    return acc;
  }, {});

  const filtrados = gastos.filter(g =>
    g.concepto?.toLowerCase().includes(filtro.toLowerCase()) ||
    g.proyecto_nombre?.toLowerCase().includes(filtro.toLowerCase()) ||
    g.proveedor_nombre?.toLowerCase().includes(filtro.toLowerCase())
  );

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-black text-slate-900">Gastos de obra</h2>
          <button className="btn-primary flex items-center gap-2" onClick={() => setModal(true)}>
            <FiPlus size={16} /> Registrar
          </button>
        </div>

        <div className="flex flex-wrap gap-3">
          {Object.entries(totales).map(([m, t]) => (
            <div key={m} className="rounded-xl bg-red-50 px-4 py-3">
              <p className="text-xs text-red-500">Total {m}</p>
              <p className="font-display text-xl font-bold text-red-700">{dinero(t, m)}</p>
            </div>
          ))}
        </div>

        <input className="input-field" placeholder="Buscar por concepto, proyecto o proveedor..." value={filtro} onChange={e => setFiltro(e.target.value)} />

        {filtrados.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">Sin gastos registrados.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="border-b bg-slate-50 text-left text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Proyecto</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Concepto</th>
                  <th className="px-4 py-3">Proveedor</th>
                  <th className="px-4 py-3 text-right">Monto</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map(g => (
                  <tr key={g.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{g.fecha?.slice(0,10)}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{g.proyecto_nombre || "—"}</td>
                    <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{catLabel(g.categoria)}</span></td>
                    <td className="px-4 py-3 text-slate-700">{g.concepto}</td>
                    <td className="px-4 py-3 text-slate-500">{g.proveedor_nombre || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">{dinero(g.monto, g.moneda)}</td>
                    <td className="px-4 py-3">
                      <button className="rounded-lg p-1.5 text-red-400 hover:bg-red-50 hover:text-red-600" onClick={() => eliminar(g.id)}>
                        <FiTrash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {modal && <Modal proyectos={proyectos} proveedores={proveedores} etapas={etapas} onClose={() => setModal(false)} onSaved={() => { setModal(false); cargar(); }} />}
      </div>
    </PanelShell>
  );
}
