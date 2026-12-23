"use client";

import { useEffect, useRef, useState } from "react";
import HojaInferior from "@/components/HojaInferior";
import FormaConfirmar from "@/components/seguridad/FormaConfirmar";
import { enviarCodigo } from "@/lib/mfa-cliente";

// "Confirma que eres tú" antes de un cambio delicado (como Google
// o un banco). Cualquier pantalla del panel llama:
//   await confirmarIdentidad();   // falla si la persona cancela
// y la hoja aparece con la app de códigos, la huella o un código
// de respaldo. El panel del administrador monta <ConfirmarIdentidad />.

let abrirHoja = null;

export function confirmarIdentidad() {
  if (!abrirHoja) return Promise.reject(new Error("NO_DISPONIBLE"));
  return new Promise((resolver, rechazar) => abrirHoja({ resolver, rechazar }));
}

// Hace la accion; si el servidor la rechaza (pide haber
// confirmado hace poco), pide confirmar una vez y la repite.
export async function conConfirmacion(accion) {
  try {
    return await accion();
  } catch (fallo) {
    if (fallo?.message !== "RECHAZADO") throw fallo;
    await confirmarIdentidad();
    return accion();
  }
}

export default function ConfirmarIdentidad() {
  const [abierta, setAbierta] = useState(false);
  const [metodos, setMetodos] = useState(null);
  const pedido = useRef(null);

  useEffect(() => {
    abrirHoja = nuevo => {
      pedido.current?.rechazar(new Error("CANCELADO"));
      pedido.current = nuevo;
      setMetodos(null);
      setAbierta(true);
      enviarCodigo("estado")
        .then(r => setMetodos(r.metodos))
        .catch(() => setMetodos({ app: true, huellas: 1, respaldo: 1 }));
    };
    return () => { abrirHoja = null; };
  }, []);

  function terminar(ok) {
    const actual = pedido.current;
    pedido.current = null;
    setAbierta(false);
    if (ok) actual?.resolver();
    else actual?.rechazar(new Error("CANCELADO"));
  }

  return (
    <HojaInferior abierta={abierta} alCerrar={() => terminar(false)} titulo="Confirma que eres tú">
      {metodos
        ? <FormaConfirmar key={JSON.stringify(metodos)} metodos={metodos} alListo={() => terminar(true)} />
        : <p className="py-8 text-center text-sm text-slate-500">Cargando...</p>}
    </HojaInferior>
  );
}
