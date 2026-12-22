import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Encabezado, Indicadores, Seccion, Vacio } from "@/components/ui";
import ListaComisiones from "@/components/comisiones/ListaComisiones";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import { listarComisiones, totalesComision } from "@/lib/comisiones";
import { dinero } from "@/lib/formato";

export const dynamic = "force-dynamic";

export const metadata = { title: "Mis comisiones | BOLIVIA MARKET" };

const montos = t => ["USD", "BOB"].filter(m => t[m] > 0).map(m => dinero(t[m], m)).join(" + ") || dinero(0, "USD");

// El asesor ve solo sus comisiones: lo que tiene por cobrar y lo
// que ya le pagaron (lo marca el administrador).
export default async function MisComisionesPage() {
  const sesion = await obtenerAgenteDeCookies(await cookies());
  if (!sesion) redirect("/acceso");

  const ventas = await listarComisiones(String(sesion.id));
  const totales = totalesComision(ventas);

  return (
    <main className="p-4 md:p-8">
    <div className="mx-auto max-w-4xl space-y-6">
      <Encabezado
        titulo="Mis comisiones"
        descripcion="Lo que ganas por cada venta. Cuando te paguemos una, aparecerá como cobrada."
      />

      <Indicadores items={[
        { titulo: "Por cobrar", valor: montos(totales.pendiente), tono: "alerta" },
        { titulo: "Cobrado", valor: montos(totales.pagado), tono: "ok" }
      ]} />

      <Seccion titulo="Tus ventas">
        {ventas.length === 0 ? (
          <Vacio
            titulo="Aún no tienes comisiones."
            texto="Cuando se registre una venta a tu nombre, verás aquí cuánto te corresponde."
          />
        ) : (
          <ListaComisiones filas={ventas} />
        )}
      </Seccion>
    </div>
    </main>
  );
}
