"use client";

import { useRef } from "react";
import Link from "next/link";
import { FiUser, FiX } from "react-icons/fi";
import OpcionesIngreso from "@/components/OpcionesIngreso";

// "Entrar" de las paginas publicas: abre una ventana sin salir de
// la pagina (como los portales grandes). Con sesion: "Mi cuenta".
// conIcono: con el icono de persona encima (barra inferior del celular).
export default function BotonIngresar({ conSesion = false, className = "", conIcono = false }) {
  const ventana = useRef(null);
  const contenido = texto => conIcono
    ? <><span className="flex h-7 w-14 items-center justify-center"><FiUser size={20} aria-hidden="true" /></span>{texto}</>
    : texto;

  if (conSesion) {
    return <Link href="/acceso?seleccionar=1" className={className}>{contenido("Mi cuenta")}</Link>;
  }

  return (
    <>
      <button type="button" onClick={() => ventana.current?.showModal()} className={className}>
        {contenido("Entrar")}
      </button>

      <dialog ref={ventana} aria-labelledby="titulo-ingreso"
        onClick={e => { if (e.target === ventana.current) ventana.current.close(); }}
        className="w-[calc(100%-2rem)] max-w-sm rounded-2xl p-0 text-left text-slate-800 shadow-lift backdrop:bg-brand-950/60">
        <div className="space-y-5 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-sm font-semibold text-brand-950">BOLIVIA MARKET</p>
              <h2 id="titulo-ingreso" className="mt-1 font-display text-xl font-semibold text-brand-950">Entra o crea tu cuenta</h2>
            </div>
            <button type="button" onClick={() => ventana.current?.close()} aria-label="Cerrar"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
              <FiX size={20} aria-hidden="true" />
            </button>
          </div>

          <OpcionesIngreso />

          <p className="text-center text-xs text-slate-500">
            ¿Tienes contraseña de antes?{" "}
            <Link href="/acceso" className="font-medium text-brand-700 hover:underline">Entra con tu correo</Link>
          </p>
        </div>
      </dialog>
    </>
  );
}
