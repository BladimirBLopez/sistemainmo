import ChatPublico from "@/components/ChatPublico";
import ExploradorMapa from "@/components/ExploradorMapa";
import { buscarPropiedadesPublicas, normalizarFiltros } from "@/lib/propiedades-publicas";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Buscar en el mapa | BOLIVIA MARKET",
  description: "Explora en el mapa casas, departamentos y terrenos en venta, alquiler y anticrético en Bolivia."
};

export default async function MapaPage({ searchParams }) {
  const filtros = normalizarFiltros((await searchParams) ?? {});
  const resultado = await buscarPropiedadesPublicas(filtros, { limite: 60 });

  return (
    <main className="bg-slate-50">
      <h1 className="sr-only">Buscar inmuebles en el mapa de Bolivia</h1>
      <ExploradorMapa
        q={filtros.q}
        operacion={filtros.operacion}
        tipo={filtros.tipo}
        filtros={filtros}
        total={resultado.total}
        propiedadesIniciales={resultado.items}
      />
      <ChatPublico modoMapa />
    </main>
  );
}
