import { createElement as h } from "react";

import AccesoUsuario from "@/components/AccesoUsuario";

import {
  authUsuarioHabilitado,
  registroUsuarioHabilitado
} from "@/lib/activacion-usuario";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Verificar correo | BOLIVIA MARKET",
  referrer: "no-referrer",
  robots: { index: false, follow: false }
};

export default function Page() {
  if (!authUsuarioHabilitado()) {
    return h("main", {
      className: "card mx-auto mt-12 max-w-md"
    }, "El acceso central todavía no está disponible.");
  }

  return h(AccesoUsuario, {
    modalidad: "verificacion",
    correoDisponible: registroUsuarioHabilitado()
  });
}
