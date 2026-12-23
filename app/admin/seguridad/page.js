import { cookies } from "next/headers";
import { Encabezado } from "@/components/ui";
import PanelSeguridad from "@/components/seguridad/PanelSeguridad";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { estadoMetodos } from "@/lib/mfa-codigo";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Seguridad",
  referrer: "no-referrer"
};

// Formas de confirmar que eres tú al entrar al panel.
export default async function SeguridadPage() {
  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;
  const metodos = await estadoMetodos(token);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Encabezado
        titulo="Seguridad"
        descripcion="Cómo confirmas que eres tú al entrar al panel."
      />
      <PanelSeguridad metodos={metodos || { app: false, huellas: 0, respaldo: 0, recordados: 0 }} />
    </div>
  );
}
