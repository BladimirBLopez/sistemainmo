import { Pestanas } from "@/components/ui";

const PESTANAS = [
  ["campanas", "Campañas", "/admin/marketing"],
  ["calendario", "Calendario", "/admin/marketing/calendario"],
  ["contenidos", "Contenidos", "/admin/marketing/contenidos"],
  ["gastos", "Gastos", "/admin/marketing/gastos"]
];

export default function PestanasMarketing({ activa }) {
  return <Pestanas items={PESTANAS} activa={activa} />;
}
