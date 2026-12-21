import { Pestanas } from "@/components/ui";

const PESTANAS = [
  ["ventas", "Ventas", "/admin/ventas"],
  ["reservas", "Reservas", "/admin/ventas?vista=reservas"],
  ["cobranza", "Cobranza", "/admin/cobranza"]
];

export default function PestanasVentas({ activa }) {
  return <Pestanas items={PESTANAS} activa={activa} />;
}
