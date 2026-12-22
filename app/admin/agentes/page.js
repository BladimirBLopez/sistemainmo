import { redirect } from "next/navigation";

// Los asesores se ven en Equipo, junto a los administradores.
export default function AgentesPage() {
  redirect("/admin/equipo");
}
