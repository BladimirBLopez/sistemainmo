import AceptarInvitacion from "@/components/AceptarInvitacion";
import { authUsuarioHabilitado } from "@/lib/activacion-usuario";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Invitación | SistemaInmo",
  referrer: "no-referrer",
  robots: { index: false, follow: false }
};

const ERRORES = new Set([
  "vencida", "correo", "cuenta", "existente",
  "sinacceso", "google", "intentos", "reingresar"
]);

export default async function InvitacionPage({ searchParams }) {
  if (!authUsuarioHabilitado()) {
    return (
      <main className="card mx-auto mt-12 max-w-md">
        El acceso con invitación todavía no está disponible.
      </main>
    );
  }

  const parametros = await searchParams;
  const error = ERRORES.has(parametros?.error) ? parametros.error : null;

  return <AceptarInvitacion error={error} />;
}
