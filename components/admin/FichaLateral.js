"use client";

import { dinero } from "@/lib/formato";
import { AMBIENTES } from "@/lib/ambientes-fotos";
import { IconoAmbiente } from "@/lib/ambientes-iconos";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LuX, LuMapPin } from "react-icons/lu";
import { LuBedDouble, LuBath, LuCar, LuRuler, LuBuilding2 } from "react-icons/lu";
import AccionesMarketing from "./AccionesMarketing";
import BotonEliminarPropiedad from "./BotonEliminarPropiedad";
import EstadoBadge from "@/components/EstadoBadge";

const OPERACION = { venta: "Venta", alquiler: "Alquiler", anticretico: "Anticrético" };
const PUBLICACION = {
  pendiente: ["En revisión", "badge-warn"],
  borrador: ["Borrador", "badge-neutral"],
  oculta: ["Oculta", "badge-neutral"]
};

export default function FichaLateral({ id, alCerrar, modo = "admin" }) {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const cerrarRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    const controlador = new AbortController();

    async function cargar() {
      setCargando(true);
      setError("");

      try {
        const respuesta = await fetch(
          `${modo === "agente" ? "/api/agente/propiedades" : "/api/admin/propiedades"}/${id}`,
          { signal: controlador.signal, cache: "no-store" }
        );
        const resultado = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(resultado.error || "Error de consulta");
        }

        if (!controlador.signal.aborted) {
          setDatos(resultado);
        }
      } catch (fallo) {
        if (!controlador.signal.aborted) {
          setError(fallo.message || "No se pudo cargar");
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    }

    cargar();
    return () => controlador.abort();
  }, [id, modo, version]);

  useEffect(() => {
    const anterior = document.activeElement;
    const overflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    cerrarRef.current?.focus();

    function teclado(evento) {
      if (evento.key === "Escape") {
        evento.preventDefault();
        alCerrar();
        return;
      }

      if (evento.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;

      const elementos = Array.from(
        panel.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter(elemento => elemento.getClientRects().length > 0);

      if (!elementos.length) {
        evento.preventDefault();
        panel.focus();
        return;
      }

      const primero = elementos[0];
      const ultimo = elementos[elementos.length - 1];

      if (
        evento.shiftKey &&
        (document.activeElement === primero ||
         !panel.contains(document.activeElement))
      ) {
        evento.preventDefault();
        ultimo.focus();
      } else if (
        !evento.shiftKey &&
        (document.activeElement === ultimo ||
         !panel.contains(document.activeElement))
      ) {
        evento.preventDefault();
        primero.focus();
      }
    }

    window.addEventListener("keydown", teclado);

    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", teclado);
      anterior?.focus?.();
    };
  }, [alCerrar]);

  const propiedad = datos?.propiedad;
  const fotos = datos?.fotos || [];
  const actualizar = () => setVersion(valor => valor + 1);

  const caracteristicas = propiedad ? [
    ["Dormitorios", propiedad.dormitorios, "", LuBedDouble],
    ["Baños", propiedad.banos, "", LuBath],
    ["Parqueos", propiedad.parqueos, "", LuCar],
    ["Terreno", propiedad.superficie_terreno_m2, " m²", LuRuler],
    ["Construcción", propiedad.superficie_construida_m2, " m²", LuBuilding2]
  ].filter(([, valor]) => valor != null) : [];

  return (
    <div className="fixed inset-0 z-[60]">
      <button
        type="button"
        aria-label="Cerrar ficha"
        onClick={alCerrar}
        className="absolute inset-0 bg-black/50"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-ficha-lateral"
        ref={panelRef}
        tabIndex={-1}
        className="relative ml-auto h-full w-full max-w-xl overflow-y-auto bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="titulo-ficha-lateral"
            className="font-display text-base font-semibold text-slate-900">
            Ficha del inmueble
          </h2>

          <button ref={cerrarRef} type="button"
            onClick={alCerrar}
            aria-label="Cerrar ficha lateral"
            className="rounded-lg bg-slate-100 p-2">
            <LuX size={24} />
          </button>
        </div>

        {cargando && (
          <p className="py-10 text-center text-slate-500">
            Cargando propiedad...
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        {!cargando && propiedad && (
          <div className="space-y-5">
            {fotos.length > 0 && (
              <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-100">
                <Image
                  src={fotos[0].secure_url}
                  alt={propiedad.titulo}
                  fill
                  sizes="(max-width: 640px) 100vw, 576px"
                  className="object-cover"
                />
              </div>
            )}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="badge-brand">{OPERACION[propiedad.tipo_operacion] || "Sin operación"}</span>
                <EstadoBadge estado={propiedad.estado_comercial} />
                {PUBLICACION[propiedad.estado_publicacion] && (
                  <span className={PUBLICACION[propiedad.estado_publicacion][1]}>{PUBLICACION[propiedad.estado_publicacion][0]}</span>
                )}
              </div>
              <p className="num font-display text-3xl font-semibold text-brand-950">
                {propiedad.precio != null && propiedad.moneda
                  ? dinero(propiedad.precio, propiedad.moneda)
                  : "Precio no registrado"}
              </p>
              <h3 className="text-lg font-semibold text-slate-900">{propiedad.titulo}</h3>
              <p className="flex items-center gap-1.5 text-sm text-slate-500">
                <LuMapPin size={14} className="shrink-0" aria-hidden="true" />
                {[propiedad.tipo && propiedad.tipo[0].toUpperCase() + propiedad.tipo.slice(1),
                  [propiedad.zona, propiedad.ciudad].filter(Boolean).join(", ")]
                  .filter(Boolean).join(" · ")}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link href={`/${modo}/propiedades/${id}/editar`} className="btn-primary btn-sm">
                Editar ficha
              </Link>
              {modo !== "admin" && (
                <Link href={`/${modo}/propiedades/${id}`} className="btn-ghost btn-sm">
                  Abrir página completa
                </Link>
              )}
            </div>

            {caracteristicas.length > 0 && (
              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200/80 bg-slate-200 sm:grid-cols-4">
                {caracteristicas.map(([nombre, valor, unidad, Icono]) => (
                  <div key={nombre} className="bg-white p-3">
                    <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Icono size={14} aria-hidden="true" /> {nombre}
                    </dt>
                    <dd className="num mt-0.5 font-semibold text-slate-900">
                      {Number(valor).toLocaleString("es-BO", { maximumFractionDigits: 2 })}{unidad}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {propiedad.descripcion && (
              <p className="whitespace-pre-wrap text-sm text-slate-700">
                {propiedad.descripcion}
              </p>
            )}

            {fotos.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-bold">Fotografías ({fotos.length})</h4>
                {AMBIENTES.filter(([k]) => fotos.some(f => (f.ambiente || "otros") === k)).map(([k, nombre]) => {
                  const lista = fotos.filter(f => (f.ambiente || "otros") === k);
                  return (
                    <div key={k}>
                      <p className="mb-1.5 flex items-center gap-2 text-sm font-bold text-slate-800">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                          <IconoAmbiente clave={k} size={16} />
                        </span>
                        {nombre} <span className="font-normal text-slate-500">({lista.length})</span>
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {lista.map(f => (
                          <div key={f.id} className="relative aspect-square overflow-hidden rounded-lg bg-slate-100">
                            <Image src={f.secure_url} alt={nombre} fill sizes="100px" className="object-cover" />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {modo === "admin" && (
              <section className="space-y-2 border-t border-slate-100 pt-5">
                <h4 className="text-sm font-semibold text-slate-800">Material para compartir</h4>
                <AccionesMarketing propiedadId={String(id)} modo={modo} />
              </section>
            )}

            {modo === "admin" && (
              <div className="border-t border-slate-100 pt-5">
                <BotonEliminarPropiedad
                  propiedadId={String(id)}
                  titulo={propiedad.titulo}
                  alEliminar={alCerrar}
                />
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
