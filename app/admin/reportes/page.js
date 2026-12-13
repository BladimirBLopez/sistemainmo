"use client";
import { useState } from "react";
import PanelShell from "@/components/admin/PanelShell";
import { FiDownload, FiFileText } from "react-icons/fi";
import { toast } from "sonner";

const reportes = [
  { tipo: "ventas", titulo: "Ventas", desc: "Todas las ventas con cliente, agente, comisión y totales por moneda.", color: "bg-emerald-50 text-emerald-700" },
  { tipo: "cobranza", titulo: "Cobranza", desc: "Pagos recibidos con método, estado y totales verificados.", color: "bg-blue-50 text-blue-700" },
  { tipo: "gastos", titulo: "Gastos de obra", desc: "Gastos por proyecto, categoría, proveedor y totales.", color: "bg-red-50 text-red-700" }
];

export default function ReportesPage() {
  const [descargando, setDescargando] = useState(null);

  const descargar = async (tipo) => {
    setDescargando(tipo);
    try {
      const r = await fetch("/api/admin/reportes?tipo=" + tipo);
      if (!r.ok) throw new Error();
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "reporte_" + tipo + ".pdf";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Reporte descargado");
    } catch {
      toast.error("Error al generar reporte");
    }
    setDescargando(null);
  };

  return (
    <PanelShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <h2 className="text-2xl font-black text-slate-900">Reportes</h2>
        <p className="text-sm text-slate-500">Descarga reportes en PDF con los datos actualizados del sistema.</p>

        <div className="grid gap-4 sm:grid-cols-3">
          {reportes.map(r => (
            <div key={r.tipo} className="flex flex-col rounded-2xl bg-white p-5 shadow-sm">
              <div className={"mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl " + r.color}>
                <FiFileText size={20} />
              </div>
              <h3 className="font-semibold text-slate-900">{r.titulo}</h3>
              <p className="mt-1 flex-1 text-xs text-slate-400">{r.desc}</p>
              <button
                className="btn-primary mt-4 flex items-center justify-center gap-2 text-sm"
                disabled={descargando === r.tipo}
                onClick={() => descargar(r.tipo)}
              >
                <FiDownload size={15} />
                {descargando === r.tipo ? "Generando..." : "Descargar PDF"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </PanelShell>
  );
}
