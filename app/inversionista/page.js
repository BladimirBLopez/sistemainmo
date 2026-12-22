import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FiArrowDownLeft, FiArrowUpRight, FiTrendingUp } from "react-icons/fi";
import CabeceraPortal from "@/components/CabeceraPortal";
import { Encabezado, Indicadores, Seccion, Vacio } from "@/components/ui";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { resolverPerfilComercial } from "@/lib/autorizacion-usuario";
import { datosPortalInversionista } from "@/lib/portal-inversionista";
import { dinero, enlaceWhatsapp, fecha } from "@/lib/formato";
import { ESTADOS_OBRA } from "@/lib/proyectos-opciones";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Mis inversiones | BOLIVIA MARKET",
  robots: { index: false, follow: false }
};

const TIPOS = { participacion: "Participación", prestamo: "Préstamo", terreno: "Aporte de terreno" };

const MOVIMIENTO = {
  aporte: { texto: "Aporte", Icono: FiArrowUpRight, clase: "text-brand-700" },
  ganancia: { texto: "Ganancia", Icono: FiTrendingUp, clase: "text-emerald-700" },
  devolucion: { texto: "Devolución", Icono: FiArrowDownLeft, clase: "text-amber-700" }
};

const WHATSAPP = "59169356292";

// Totales por moneda: no se mezclan bolivianos con dolares.
function sumar(filas, campo) {
  const t = {};
  for (const f of filas) t[f.moneda] = (t[f.moneda] || 0) + Number(f[campo] || 0);
  return Object.entries(t).filter(([, v]) => v > 0).map(([m, v]) => dinero(v, m)).join(" + ") || "—";
}

export default async function PortalInversionista() {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  const perfil = await resolverPerfilComercial(token, "inversionista").catch(() => null);

  if (!perfil) redirect("/acceso");

  const { nombre, inversiones, movimientos } = await datosPortalInversionista(perfil.id);
  const vigentes = inversiones.filter(i => i.estado === "vigente");

  return (
    <div className="min-h-screen bg-[#f4f6f8]">
      <CabeceraPortal espacio="Inversionista" />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <Encabezado
          titulo={`Hola, ${nombre.split(" ")[0] || "inversionista"}`}
          descripcion="Tus inversiones, aportes y el avance de cada obra, al día."
        />

        <Indicadores items={[
          { titulo: "Comprometido", valor: sumar(vigentes, "monto") },
          { titulo: "Aportado", valor: sumar(vigentes, "aportado") },
          { titulo: "Ganancias recibidas", valor: sumar(inversiones, "ganancias"), tono: "ok" },
          { titulo: "Devuelto", valor: sumar(inversiones, "devuelto"), tono: "neutro" }
        ]} />

        <Seccion titulo="Tus inversiones">
          {inversiones.length === 0 ? (
            <Vacio titulo="Aún no hay inversiones registradas." texto="Cuando registremos tu inversión, la verás aquí con su avance." />
          ) : (
            <ul className="space-y-3">
              {inversiones.map(i => {
                const aporte = Math.min(100, Math.round(Number(i.aportado) / Number(i.monto) * 100) || 0);
                const avance = Math.min(100, Number(i.avance) || 0);
                return (
                  <li key={i.id} className="rounded-xl border border-[#e2e6ec] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-brand-950">{i.proyecto}</p>
                        <p className="text-xs text-slate-500">
                          {[i.tipo === "participacion" && i.porcentaje ? `${Number(i.porcentaje)}% de participación` : TIPOS[i.tipo] || "Inversión",
                            i.fecha_contrato && `contrato del ${fecha(i.fecha_contrato)}`].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <span className={i.estado === "vigente" ? "badge-brand" : "badge-neutral"}>
                        {i.estado === "vigente" ? ESTADOS_OBRA[i.proyecto_estado] || "Vigente" : "Liquidada"}
                      </span>
                    </div>

                    <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div>
                        <dt className="flex justify-between text-xs text-slate-500">
                          <span>Tu aporte</span>
                          <span className="num">{dinero(i.aportado, i.moneda)} de {dinero(i.monto, i.moneda)}</span>
                        </dt>
                        <dd className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-brand-700" style={{ width: `${aporte}%` }} />
                        </dd>
                      </div>
                      <div>
                        <dt className="flex justify-between text-xs text-slate-500">
                          <span>Avance de obra</span>
                          <span className="num">{avance}%{i.entrega && i.proyecto_estado !== "terminado" ? ` · entrega ${fecha(i.entrega)}` : ""}</span>
                        </dt>
                        <dd className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-gold-500" style={{ width: `${avance}%` }} />
                        </dd>
                      </div>
                    </dl>

                    {(Number(i.ganancias) > 0 || Number(i.devuelto) > 0) && (
                      <p className="mt-3 text-xs text-slate-500">
                        {Number(i.ganancias) > 0 && <>Ganancias: <b className="num font-semibold text-emerald-700">{dinero(i.ganancias, i.moneda)}</b></>}
                        {Number(i.ganancias) > 0 && Number(i.devuelto) > 0 && " · "}
                        {Number(i.devuelto) > 0 && <>Devuelto: <b className="num font-semibold text-slate-700">{dinero(i.devuelto, i.moneda)}</b></>}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Seccion>

        <Seccion titulo="Movimientos">
          {movimientos.length === 0 ? (
            <p className="text-sm text-slate-500">Aún no hay movimientos.</p>
          ) : (
            <ul className="divide-y divide-[#eef1f5]">
              {movimientos.map(m => {
                const t = MOVIMIENTO[m.tipo] || MOVIMIENTO.aporte;
                return (
                  <li key={m.id} className="flex items-center gap-3 py-3">
                    <t.Icono className={`shrink-0 ${t.clase}`} size={16} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800">{t.texto}</p>
                      <p className="truncate text-xs text-slate-500">{m.proyecto} · {fecha(m.fecha)}</p>
                    </div>
                    <span className={`num shrink-0 text-sm font-semibold ${t.clase}`}>{dinero(m.monto, m.moneda)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Seccion>

        <p className="text-center text-sm text-slate-500">
          ¿Tienes una duda sobre tu inversión?{" "}
          <a href={enlaceWhatsapp(WHATSAPP, `Hola, soy ${nombre}. Tengo una consulta sobre mi inversión.`)}
            target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 hover:underline">
            Escríbenos por WhatsApp
          </a>
        </p>
      </main>
    </div>
  );
}
