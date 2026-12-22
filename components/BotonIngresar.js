"use client";

import { useRef } from "react";
import Link from "next/link";
import { LuUser, LuX } from "react-icons/lu";
import OpcionesIngreso from "@/components/OpcionesIngreso";
import Marca from "@/components/panel/Marca";

// "Entrar" de las paginas publicas: abre una ventana sin salir de
// la pagina (como los portales grandes). Con sesion: "Mi cuenta".
// conIcono: con el icono de persona encima (barra inferior del celular).
export default function BotonIngresar({ conSesion = false, className = "", conIcono = false }) {
  const ventana = useRef(null);
  const contenido = texto => conIcono
    ? <><LuUser size={20} aria-hidden="true" />{texto}</>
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
              <Marca etiqueta="Constructora y bienes raíces" />
              <h2 id="titulo-ingreso" className="mt-4 font-display text-xl font-semibold text-brand-950">Entra o crea tu cuenta</h2>
            </div>
            <button type="button" onClick={() => ventana.current?.close()} aria-label="Cerrar"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
              <LuX size={20} aria-hidden="true" />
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
