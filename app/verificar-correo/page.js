import { createElement as h } from "react";

import AccesoUsuario from "@/components/AccesoUsuario";

import {
  registroUsuarioHabilitado
} from "@/lib/activacion-usuario";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Verificar correo | BOLIVIA MARKET",
  referrer: "no-referrer",
  robots: { index: false, follow: false }
};

export default function Page() {

  return h(AccesoUsuario, {
    modalidad: "verificacion",
    correoDisponible: registroUsuarioHabilitado()
  });
}
