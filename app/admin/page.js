import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LuCalendarClock, LuChevronRight, LuShoppingBag, LuTarget, LuWallet } from "react-icons/lu";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { dinero } from "@/lib/formato";
import { datosMarco } from "@/lib/panel/marco";
import {
  PERIODOS, periodoValido, cambio, resumenPeriodo, flujoPorTramo, cartera,
  reservasPorVencer, inventarioPorEstado, ultimosCobros, masVistos,
  agendaDelMes, interesadosRecientes
} from "@/lib/panel/inicio";
import { Indicadores, Pestanas } from "@/components/ui";
import GraficoFlujo from "@/components/panel/inicio/GraficoFlujo";
import Dona from "@/components/panel/inicio/Dona";
import MiniAgenda from "@/components/panel/inicio/MiniAgenda";
import { InteresadosRecientes, MasVistos, UltimosCobros } from "@/components/panel/inicio/Listas";

export const dynamic = "force-dynamic";

const ESTADOS_INMUEBLE = {
  disponible: ["Disponibles", "#10b981"],
  reservada: ["Reservados", "#f59e0b"],
  vendida: ["Vendidos", "#4f46e5"],
  alquilada: ["Alquilados", "#0ea5e9"],
  anticretada: ["En anticrético", "#8b5cf6"],
  retirada: ["Retirados", "#cbd5e1"]
};

const TEXTO_PERIODO = { semana: "esta semana", mes: "este mes", anio: "este año" };

// Montos de varias monedas: "$us 12.000 + Bs 5.000" ("—" si no hay).
const montos = (filas, campo = "actual") => {
  const con = filas.filter(f => Number(f[campo]) !== 0);
  return con.length ? con.map(f => dinero(f[campo], f.moneda)).join(" + ") : "—";
};

// Tendencia solo cuando se compara una sola moneda.
const tendenciaMonto = (filas, texto) =>
  filas.length === 1 ? { valor: cambio(filas[0].actual, filas[0].anterior), texto } : null;

export default async function AdminPage({ searchParams }) {
  const cookieStore = await cookies();
  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  const p = searchParams ? await searchParams : {};
  const periodo = periodoValido(p.periodo);
  const info = PERIODOS[periodo];
  const vs = `vs ${info.anterior}`;

  const [{ usuario }, resumen, flujo, car, porVencer, inventario, cobros, vistos, agenda, recientes] =
    await Promise.all([
      datosMarco(),
      resumenPeriodo(periodo),
      flujoPorTramo(periodo),
      cartera(),
      reservasPorVencer(),
      inventarioPorEstado(),
      ultimosCobros(5),
      masVistos(null, 4),
      agendaDelMes(null, { limite: 4 }),
      interesadosRecientes(null, 5)
    ]);

  // Por cobrar: saldo de las ventas activas; el anillo muestra cuanto
  // ya se cobro de ellas (moneda con mas ventas).
  const principal = [...car.saldos].sort((a, b) => Number(b.precio) - Number(a.precio))[0];
  const avance = principal && Number(principal.precio) > 0
    ? (Number(principal.pagado) / Number(principal.precio)) * 100 : null;
  const cuotasVencidas = car.vencidas.reduce((a, v) => a + v.cuotas, 0);
  const vencido = car.vencidas.length ? (
    <span className="font-medium text-red-700">
      Vencido {car.vencidas.map(v => dinero(v.total, v.moneda)).join(" + ")} · {cuotasVencidas} {cuotasVencidas === 1 ? "cuota" : "cuotas"}
    </span>
  ) : "Sin cuotas vencidas";
  const nVentas = resumen.ventas.reduce((a, v) => a + v.n_actual, 0);
  const nombre = usuario?.nombre?.split(" ")[0];

  return (
    <div className="animate-entrada mx-auto max-w-6xl space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">{nombre ? `Hola, ${nombre}` : "Inicio"}</h1>
          <p className="page-sub">Así va el negocio {TEXTO_PERIODO[periodo]}.</p>
        </div>
        <Pestanas activa={periodo} items={[
          ["semana", "Semana", "/admin?periodo=semana"],
          ["mes", "Mes", "/admin"],
          ["anio", "Año", "/admin?periodo=anio"]
        ]} />
      </div>

      {porVencer > 0 && (
        <Link href="/admin/ventas?vista=reservas"
          className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 transition hover:bg-amber-100/70">
          <LuCalendarClock size={18} className="shrink-0 text-amber-600" aria-hidden="true" />
          <span className="flex-1">
            {porVencer === 1 ? "1 reserva vence" : `${porVencer} reservas vencen`} en los próximos 3 días.
          </span>
          <LuChevronRight size={18} className="shrink-0 text-amber-600" aria-hidden="true" />
        </Link>
      )}

      <Indicadores items={[
        {
          icono: LuWallet, titulo: "Cobrado", valor: montos(resumen.cobrado), tono: "ok",
          tendencia: tendenciaMonto(resumen.cobrado, vs), href: "/admin/finanzas",
          detalle: tendenciaMonto(resumen.cobrado, vs)?.valor == null ? `Pagos y anticipos ${TEXTO_PERIODO[periodo]}` : null
        },
        {
          icono: LuShoppingBag, titulo: "Ventas", valor: montos(resumen.ventas),
          detalle: `${nVentas} ${nVentas === 1 ? "venta" : "ventas"}`,
          tendencia: tendenciaMonto(resumen.ventas, vs), href: "/admin/ventas"
        },
        {
          icono: LuTarget, titulo: "Interesados nuevos", valor: resumen.interesados.actual,
          tendencia: { valor: cambio(resumen.interesados.actual, resumen.interesados.anterior), texto: vs },
          detalle: cambio(resumen.interesados.actual, resumen.interesados.anterior) == null
            ? `Llegaron ${TEXTO_PERIODO[periodo]}` : null,
          href: "/admin/leads"
        },
        {
          titulo: "Por cobrar", valor: montos(car.saldos, "saldo"),
          progreso: avance, detalle: vencido,
          href: car.vencidas.length ? "/admin/cobranza" : "/admin/ventas"
        }
      ]} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <GraficoFlujo series={flujo.series} tramo={flujo.tramo}
            descripcion={`${info.grafico} · gastos de obra, marketing y comisiones`} />
        </div>
        <Dona titulo="Inmuebles" descripcion="Por estado" centro="inmuebles"
          enlace={{ href: "/admin/propiedades", texto: "Ver inmuebles" }}
          vacio="Aún no hay inmuebles."
          filas={inventario.map(f => ({
            clave: f.estado,
            etiqueta: ESTADOS_INMUEBLE[f.estado]?.[0] ?? f.estado,
            color: ESTADOS_INMUEBLE[f.estado]?.[1] ?? "#94a3b8",
            n: f.n
          }))} />
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        <MiniAgenda dias={agenda.dias} proximas={agenda.proximas}
          rutaLead="/admin/leads" rutaAgenda="/admin/visitas" />
        <InteresadosRecientes filas={recientes} ruta="/admin/leads" />
        <UltimosCobros filas={cobros} />
      </div>

      <MasVistos filas={vistos} ruta="/admin/propiedades" rutaTodos="/admin/propiedades" />
    </div>
  );
}
