import Link from "next/link";
import { LuCalendarDays, LuPhone, LuMapPin } from "react-icons/lu";
import { Seccion } from "@/components/ui";
import { celdasMes, diaBolivia } from "@/lib/formato";
import { cn } from "@/lib/cn";

const DIAS = ["L", "M", "M", "J", "V", "S", "D"];
const ICONOS = { visita: LuMapPin, llamada: LuPhone };

function partes(valor) {
  const d = new Date(valor);
  const o = { timeZone: "America/La_Paz" };
  return {
    dia: d.toLocaleDateString("es-BO", { ...o, day: "numeric" }),
    mes: d.toLocaleDateString("es-BO", { ...o, month: "short" }).replace(".", ""),
    hora: d.toLocaleTimeString("es-BO", { ...o, hour: "2-digit", minute: "2-digit", hour12: false })
  };
}

// Calendario chico del mes con puntos en los dias que tienen
// actividades pendientes, y las proximas debajo.
// dias: { "2026-12-23": 2 }; proximas: actividades con lead_id.
export default function MiniAgenda({ dias, proximas, rutaLead, rutaAgenda }) {
  const hoy = diaBolivia();
  const mes = hoy.slice(0, 7);
  const { nombre, celdas } = celdasMes(mes);

  return (
    <Seccion titulo="Agenda" descripcion={nombre} enlace={{ href: rutaAgenda, texto: "Abrir agenda" }}>
      <div className="grid grid-cols-7 gap-1 text-center">
        {DIAS.map((d, i) => (
          <span key={i} className="pb-1 text-[11px] font-medium text-slate-400">{d}</span>
        ))}
        {celdas.map((dia, i) => {
          if (!dia) return <span key={`v${i}`} />;
          const clave = `${mes}-${String(dia).padStart(2, "0")}`;
          const n = dias[clave] || 0;
          const esHoy = clave === hoy;
          return (
            <span key={clave}
              title={n ? `${n} ${n === 1 ? "actividad" : "actividades"}` : undefined}
              className={cn(
                "num relative flex h-8 items-center justify-center rounded-lg text-[13px]",
                esHoy ? "bg-brand-600 font-semibold text-white"
                  : n ? "bg-brand-50 font-semibold text-brand-700"
                  : clave < hoy ? "text-slate-300" : "text-slate-700"
              )}>
              {dia}
              {n > 0 && <span className={cn("absolute bottom-1 h-1 w-1 rounded-full", esHoy ? "bg-white" : "bg-amber-500")} />}
            </span>
          );
        })}
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        {proximas.length === 0 ? (
          <p className="py-3 text-center text-sm text-slate-500">No hay actividades próximas.</p>
        ) : (
          <ul className="space-y-1">
            {proximas.map(a => {
              const p = partes(a.programado_en);
              const atrasada = new Date(a.programado_en) < new Date();
              const Icono = ICONOS[a.tipo] || LuCalendarDays;
              return (
                <li key={a.id}>
                  <Link href={`${rutaLead}/${a.lead_id}`}
                    className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-slate-50">
                    <span className={cn("flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl leading-none",
                      atrasada ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-700")}>
                      <span className="num text-sm font-semibold">{p.dia}</span>
                      <span className="text-[10px] capitalize">{p.mes}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">{a.titulo}</span>
                      <span className="flex items-center gap-1 truncate text-xs text-slate-500">
                        <Icono size={12} aria-hidden="true" className="shrink-0" />
                        {a.contacto}
                      </span>
                    </span>
                    <span className={cn("num shrink-0 text-xs font-medium", atrasada ? "text-red-700" : "text-slate-500")}>
                      {atrasada ? "Atrasada" : p.hora}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Seccion>
  );
}
