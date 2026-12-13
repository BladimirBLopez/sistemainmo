"use client";
import { useState } from "react";
import PanelShell from "@/components/admin/PanelShell";
import { FiDownload, FiShoppingBag, FiCreditCard, FiTruck } from "react-icons/fi";
import { toast } from "sonner";

const reportes = [
  { tipo: "ventas", titulo: "Reporte de Ventas", desc: "Todas las ventas con cliente, agente, comisión y totales por moneda.", Icono: FiShoppingBag, color: "bg-emerald-50 text-emerald-600", borde: "border-emerald-400" },
  { tipo: "cobranza", titulo: "Reporte de Cobranza", desc: "Pagos recibidos con método de pago, estado de verificación y totales.", Icono: FiCreditCard, color: "bg-blue-50 text-blue-600", borde: "border-blue-400" },
  { tipo: "gastos", titulo: "Reporte de Gastos", desc: "Gastos de obra por proyecto, categoría, proveedor con totales.", Icono: FiTruck, color: "bg-red-50 text-red-600", borde: "border-red-400" }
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
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h2 className="page-title">Reportes</h2>
          <p className="page-sub">Descarga reportes en PDF con datos actualizados del sistema.</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          {reportes.map(r => (
            <div key={r.tipo} className={"card border-l-4 " + r.borde + " flex flex-col"}>
              <div className={"mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl " + r.color}>
                <r.Icono size={22} />
              </div>
              <h3 className="font-display font-semibold text-slate-900">{r.titulo}</h3>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-500">{r.desc}</p>
              <button
                className="btn-primary mt-5 w-full"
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