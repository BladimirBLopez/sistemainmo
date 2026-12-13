"use client";
import { useState, useEffect, useCallback } from "react";
import PanelShell from "@/components/admin/PanelShell";
import { FiPlus, FiTrash2, FiSearch } from "react-icons/fi";
import { toast } from "sonner";

const categorias = ["materiales","mano_de_obra","subcontrato","equipo","permisos","otros"];
const catLabel = c => ({ materiales:"Materiales", mano_de_obra:"Mano de obra", subcontrato:"Subcontrato", equipo:"Equipo", permisos:"Permisos", otros:"Otros" }[c] || c);
const catBadge = c => ({ materiales:"badge-brand", mano_de_obra:"badge-gold", subcontrato:"badge-warn", equipo:"badge-neutral", permisos:"badge-ok", otros:"badge-neutral" }[c] || "badge-neutral");
const dinero = (v, m) => Number(v||0).toLocaleString("es-BO",{minimumFractionDigits:2,maximumFractionDigits:2}) + " " + m;

function Modal({ proyectos, proveedores, etapas, onClose, onSaved }) {
  const [f, setF] = useState({ proyecto_id:"", etapa_id:"", proveedor_id:"", fecha: new Date().toISOString().slice(0,10), categoria:"materiales", concepto:"", monto:"", moneda:"BOB" });
  const [busy, setBusy] = useState(false);
  const [etapasFilt, setEtapasFilt] = useState([]);
  const set = (k, v) => setF(prev => ({ ...prev, [k]: v }));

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto animate-entrada rounded-2xl border border-slate-200/60 bg-white p-6 shadow-lift" onClick={e => e.stopPropagation()}>
        <h3 className="font-display text-lg font-bold text-slate-900">Registrar gasto</h3>
        <div className="mt-5 space-y-3">
          <div><label className="label">Proyecto *</label><select className="input" value={f.proyecto_id} onChange={e => { set("proyecto_id", e.target.value); set("etapa_id", ""); }}><option value="">Seleccionar proyecto</option>{proyectos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
          {etapasFilt.length > 0 && <div><label className="label">Etapa</label><select className="input" value={f.etapa_id} onChange={e => set("etapa_id", e.target.value)}><option value="">Sin etapa</option>{etapasFilt.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></div>}
          <div><label className="label">Proveedor</label><select className="input" value={f.proveedor_id} onChange={e => set("proveedor_id", e.target.value)}><option value="">Sin proveedor</option>{proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Fecha *</label><input className="input" type="date" value={f.fecha} onChange={e => set("fecha", e.target.value)} /></div>
            <div><label className="label">Categoría *</label><select className="input" value={f.categoria} onChange={e => set("categoria", e.target.value)}>{categorias.map(c => <option key={c} value={c}>{catLabel(c)}</option>)}</select></div>
          </div>
          <div><label className="label">Concepto *</label><input className="input" placeholder="Descripción del gasto" value={f.concepto} onChange={e => set("concepto", e.target.value)} /></div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2"><label className="label">Monto *</label><input className="input num" type="number" step="0.01" placeholder="0.00" value={f.monto} onChange={e => set("monto", e.target.value)} /></div>
            <div><label className="label">Moneda</label><select className="input" value={f.moneda} onChange={e => set("moneda", e.target.value)}><option value="BOB">BOB</option><option value="USD">USD</option></select></div>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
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
    if (!confirm("¿Eliminar este gasto?")) return;
    const r = await fetch("/api/admin/gastos", {
      method: "DELETE", headers: {"Content-Type":"application/json"}, body: JSON.stringify({id})
    });
    if (r.ok) { toast.success("Gasto eliminado"); cargar(); }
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
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="page-head">
          <div>
            <h2 className="page-title">Gastos de obra</h2>
            <p className="page-sub">{gastos.length} gastos registrados</p>
          </div>
          <button className="btn-primary" onClick={() => setModal(true)}>
            <FiPlus size={16} /> Registrar gasto
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(totales).map(([m, t]) => (
            <div key={m} className="card border-l-4 border-red-400">
              <p className="kpi-label">Total gastos {m}</p>
              <p className="kpi-valor text-red-700">{dinero(t, m)}</p>
            </div>
          ))}
        </div>

        <div className="relative">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input className="input pl-10" placeholder="Buscar por concepto, proyecto o proveedor..." value={filtro} onChange={e => setFiltro(e.target.value)} />
        </div>

        {filtrados.length === 0 ? (
          <div className="vacio">Sin gastos registrados.</div>
        ) : (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Proyecto</th>
                  <th>Categoría</th>
                  <th>Concepto</th>
                  <th>Proveedor</th>
                  <th className="text-right">Monto</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map(g => (
                  <tr key={g.id}>
                    <td className="whitespace-nowrap num">{g.fecha?.slice(0,10)}</td>
                    <td className="font-medium text-slate-800">{g.proyecto_nombre || "—"}</td>
                    <td><span className={catBadge(g.categoria)}>{catLabel(g.categoria)}</span></td>
                    <td>{g.concepto}</td>
                    <td className="text-slate-500">{g.proveedor_nombre || "—"}</td>
                    <td className="whitespace-nowrap text-right font-semibold num">{dinero(g.monto, g.moneda)}</td>
                    <td>
                      <button className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600" onClick={() => eliminar(g.id)}>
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