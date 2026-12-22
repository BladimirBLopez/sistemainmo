import Link from "next/link";
import { dinero, fecha } from "@/lib/formato";
import BotonPagoComision from "./BotonPagoComision";

// Lista de comisiones por venta. El administrador puede marcar
// cada una como pagada; el asesor solo ve su estado.
export default function ListaComisiones({ filas, admin = false }) {
  return (
    <ul className="divide-y divide-slate-100">
      {filas.map(v => (
        <li key={v.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 text-sm">
          <div className="w-full min-w-0 sm:w-auto sm:flex-1">
            {admin ? (
              <Link href={`/admin/ventas/${v.id}`} className="font-medium text-slate-800 hover:text-brand-700">{v.propiedad}</Link>
            ) : (
              <p className="font-medium text-slate-800">{v.propiedad}</p>
            )}
            <p className="text-xs text-slate-500">
              Venta del {fecha(v.fecha)} · {dinero(v.precio, v.moneda)} · {Number(v.porcentaje)}%
            </p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="num font-semibold text-brand-950">{dinero(v.comision, v.moneda)}</span>
            {admin
              ? <BotonPagoComision ventaId={v.id} pagadaEn={v.pagada_en} />
              : <span className={v.pagada_en ? "badge-ok" : "badge-warn"}>
                  {v.pagada_en ? `Cobrada el ${fecha(v.pagada_en)}` : "Por cobrar"}
                </span>}
          </div>
        </li>
      ))}
    </ul>
  );
}
