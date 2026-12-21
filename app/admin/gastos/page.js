"use client";
import { dinero, fecha } from "@/lib/formato";
import { useState, useEffect, useCallback } from "react";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado, Indicadores, Vacio } from "@/components/ui";
import { FiPlus, FiTrash2, FiSearch } from "react-icons/fi";
import { toast } from "sonner";

const categorias = ["materiales","mano_de_obra","subcontrato","equipo","permisos","otros"];
const catLabel = c => ({ materiales:"Materiales", mano_de_obra:"Mano de obra", subcontrato:"Subcontrato", equipo:"Equipo", permisos:"Permisos", otros:"Otros" }[c] || c);
const catBadge = c => ({ materiales:"badge-brand", mano_de_obra:"badge-gold", subcontrato:"badge-warn", equipo:"badge-neutral", permisos:"badge-ok", otros:"badge-neutral" }[c] || "badge-neutral");

function Modal({ proyectos, proveedores, etapas, onClose, onSaved }) {
  const [f, setF] = useState({ proyecto_id:"", etapa_id:"", proveedor_id:"", fecha: new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" }), categoria:"materiales", concepto:"", monto:"", moneda:"BOB" });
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
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      return toast.error(d.error || "No se pudo guardar el gasto");
    }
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
            <div><label className="label">Moneda</label><select className="input" value={f.moneda} onChange={e => set("moneda", e.target.value)}><option value="BOB">Bs</option><option value="USD">$us</option></select></div>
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
    const r = await fetch("/api/admin/gastos");
    const d = await r.json().catch(() => null);
    if (!r.ok || !d) return toast.error(d?.error || "No se pudieron cargar los gastos");
    setGastos(d.gastos);
    setProyectos(d.proyectos);
    setEtapas(d.etapas);
    setProveedores(d.proveedores);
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
        <Encabezado
          titulo="Gastos de obra"
          descripcion="Materiales, mano de obra y servicios de cada proyecto."
        >
          <button className="btn-primary" onClick={() => setModal(true)}>
            <FiPlus size={16} aria-hidden="true" /> Registrar
          </button>
        </Encabezado>

        <Indicadores items={[
          { titulo: "Gastado", valor: Object.entries(totales).map(([m, t]) => dinero(t, m)).join(" + ") || "—", tono: "peligro" },
          { titulo: "Registros", valor: gastos.length }
        ]} />

        <div className="relative">
          <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} aria-hidden="true" />
          <input className="input !pl-10" placeholder="Buscar por concepto, proyecto o proveedor" aria-label="Buscar gastos" value={filtro} onChange={e => setFiltro(e.target.value)} />
        </div>

        {filtrados.length === 0 ? (
          <Vacio
            titulo={filtro ? "Nada coincide con la búsqueda." : "Aún no hay gastos."}
            texto="Registra cada compra o pago de obra para ver el costo real del proyecto."
          />
        ) : (
          <>
          <ul className="space-y-2 md:hidden">
            {filtrados.map(g => (
              <li key={g.id} className="card !p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{g.concepto}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {fecha(g.fecha)} · {g.proyecto_nombre || "Sin proyecto"}
                      {g.proveedor_nombre ? ` · ${g.proveedor_nombre}` : ""}
                    </p>
                    <span className={`mt-2 ${catBadge(g.categoria)}`}>{catLabel(g.categoria)}</span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <span className="num font-semibold text-slate-900">{dinero(g.monto, g.moneda)}</span>
                    <button className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Eliminar gasto" onClick={() => eliminar(g.id)}>
                      <FiTrash2 size={15} />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="tabla-wrap hidden md:block">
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
                    <td className="whitespace-nowrap num">{fecha(g.fecha)}</td>
                    <td className="font-medium text-slate-800">{g.proyecto_nombre || "—"}</td>
                    <td><span className={catBadge(g.categoria)}>{catLabel(g.categoria)}</span></td>
                    <td>{g.concepto}</td>
                    <td className="text-slate-500">{g.proveedor_nombre || "—"}</td>
                    <td className="whitespace-nowrap text-right font-semibold num">{dinero(g.monto, g.moneda)}</td>
                    <td>
                      <button className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600" aria-label="Eliminar gasto" onClick={() => eliminar(g.id)}>
                        <FiTrash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}

        {modal && <Modal proyectos={proyectos} proveedores={proveedores} etapas={etapas} onClose={() => setModal(false)} onSaved={() => { setModal(false); cargar(); }} />}
      </div>
    </PanelShell>
  );
}