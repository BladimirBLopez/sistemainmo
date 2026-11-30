import Link from "next/link";

const PESTANAS = [
  ["ventas", "Ventas", "/admin/ventas"],
  ["reservas", "Reservas", "/admin/ventas?vista=reservas"],
  ["cobranza", "Cobranza", "/admin/cobranza"]
];

export default function PestanasVentas({ activa }) {
  return (
    <div className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">
      {PESTANAS.map(([clave, texto, href]) => (
        <Link
          key={clave}
          href={href}
          aria-current={activa === clave ? "page" : undefined}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activa === clave
              ? "bg-white text-brand-700 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {texto}
        </Link>
      ))}
    </div>
  );
}
