"use client";

import { useContext, useEffect } from "react";
import Link from "next/link";
import { FiPlus } from "react-icons/fi";
import { ContextoMarco } from "./Volver";

// Boton "Nuevo" de una pantalla. Dentro del panel, en el celular no se
// muestra aqui: el boton flotante "+" pasa a hacer esta misma accion.
export default function AccionPrincipal({ href, texto }) {
  const marco = useContext(ContextoMarco);
  const registrar = marco?.registrarAccion;

  useEffect(() => {
    if (!registrar) return;
    registrar({ href, texto });
    return () => registrar(null);
  }, [registrar, href, texto]);

  return (
    <Link href={href} className={`btn-primary ${marco ? "hidden lg:inline-flex" : ""}`}>
      <FiPlus size={16} aria-hidden="true" /> {texto}
    </Link>
  );
}
