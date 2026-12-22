"use client";

import { createContext, useContext, useEffect } from "react";
import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";

// Dentro del panel, el enlace "Volver" de cada pagina tambien le dice
// al encabezado del celular a donde lleva su flecha. Asi hay una sola
// flecha en pantalla: en el celular va arriba, en la computadora en la
// pagina.
export const ContextoMarco = createContext(null);

export default function Volver({ href, texto, className = "" }) {
  const marco = useContext(ContextoMarco);
  const registrar = marco?.registrarVolver;

  useEffect(() => {
    if (!registrar) return;
    registrar({ href, texto });
    return () => registrar(null);
  }, [registrar, href, texto]);

  return (
    <Link
      href={href}
      className={`${marco ? "hidden lg:inline-flex" : "inline-flex"} items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700 ${className}`}
    >
      <FiArrowLeft size={15} aria-hidden="true" /> {texto}
    </Link>
  );
}
