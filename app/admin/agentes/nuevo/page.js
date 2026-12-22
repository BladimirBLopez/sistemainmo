import { redirect } from "next/navigation";

// Agregar asesor o administrador: Equipo > Agregar persona.
export default function NuevoAgentePage() {
  redirect("/admin/equipo?agregar=1");
}
