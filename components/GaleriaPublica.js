"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  LuChevronLeft, LuChevronRight, LuX, LuMaximize2
} from "react-icons/lu";
import { AMBIENTES } from "@/lib/ambientes-fotos";
import { IconoAmbiente } from "@/lib/ambientes-iconos";

const PESTANA =
  "shrink-0 rounded-full px-4 py-2 text-xs font-bold transition";
const FLECHA =
  "absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center " +
  "justify-center rounded-full bg-white/90 text-slate-800 shadow " +
  "md:flex";

const VACIO =
  "flex aspect-video items-center justify-center rounded-2xl " +
  "bg-slate-200 text-slate-500";
const PISTA =
  "flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]";
const DIAPO =
  "relative aspect-[4/3] w-full shrink-0 snap-center md:aspect-[16/9]";
const CHIP =
  "pointer-events-none absolute bottom-3 rounded-full bg-black/60 " +
  "px-3 py-1 text-xs text-white";
const CERRAR =
  "flex h-12 w-12 items-center justify-center rounded-full bg-white/10";

function usarIndice(ref) {
  const [i, setI] = useState(0);
  const alDesplazar = () => {
    const el = ref.current;
    if (el && el.clientWidth)
      setI(Math.round(el.scrollLeft / el.clientWidth));
  };
  return [i, setI, alDesplazar];
}

export default function GaleriaPublica({ fotos = [], titulo = "" }) {
  const [filtro, setFiltro] = useState("todas");
  const [abierta, setAbierta] = useState(null);
  const pista = useRef(null);
  const pistaGrande = useRef(null);
  const [i, setI, alDesplazar] = usarIndice(pista);
  const [g, setG, alDesplazarG] = usarIndice(pistaGrande);

  const pestanas = useMemo(() => {
    const cuenta = {};
    for (const f of fotos)
      cuenta[f.ambiente] = (cuenta[f.ambiente] || 0) + 1;
    return AMBIENTES
      .filter(([k]) => cuenta[k])
      .map(([k, nombre]) => [k, nombre, cuenta[k]]);
  }, [fotos]);

  const lista = filtro === "todas"
    ? fotos : fotos.filter(f => f.ambiente === filtro);

  useEffect(() => {
    if (pista.current) pista.current.scrollLeft = 0;
    setI(0);
  }, [filtro, setI]);

  useEffect(() => {
    if (abierta === null) return;
    const el = pistaGrande.current;
    if (el) el.scrollLeft = abierta * el.clientWidth;
    setG(abierta);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = e => { if (e.key === "Escape") setAbierta(null); };
    window.addEventListener("keydown", tecla);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener("keydown", tecla);
    };
  }, [abierta, setG]);

  const mover = (ref, paso) => {
    const el = ref.current;
    if (el)
      el.scrollBy({ left: paso * el.clientWidth, behavior: "smooth" });
  };

  if (!fotos.length) {
    return (
      <div className={VACIO}>
        Fotografías próximamente
      </div>
    );
  }

  return (
    <section className="space-y-3">
      {pestanas.length > 1 && (
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
          {[["todas", "Todas", fotos.length], ...pestanas].map(
            ([k, nombre, n]) => (
              <button key={k} type="button" onClick={() => setFiltro(k)}
                aria-pressed={filtro === k}
                className={`${PESTANA} ${filtro === k
                  ? "bg-brand-700 text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>
                <span className="flex items-center gap-1.5">{k !== "todas" && <IconoAmbiente clave={k} size={14} />}{nombre} ({n})</span>
              </button>
            ))}
        </div>
      )}

      <div className="relative overflow-hidden rounded-2xl bg-slate-200">
        <div ref={pista} onScroll={alDesplazar}
          className={PISTA}>
          {lista.map((f, n) => (
            <button key={f.id} type="button" onClick={() => setAbierta(n)}
              aria-label={`Ampliar foto ${n + 1}`}
              className={DIAPO}>
              <Image src={f.url} alt={`${titulo} - foto ${n + 1}`} fill
                sizes="(max-width: 1280px) 100vw, 1200px"
                priority={n === 0} className="object-cover" />
            </button>
          ))}
        </div>

        <span className={`${CHIP} right-3 font-bold`}>
          {Math.min(i + 1, lista.length)} / {lista.length}
        </span>
        <span className={`${CHIP} left-3 flex items-center gap-1`}>
          <LuMaximize2 size={12} /> Toca para ampliar
        </span>
        <button type="button" aria-label="Foto anterior"
          onClick={() => mover(pista, -1)} className={`${FLECHA} left-3`}>
          <LuChevronLeft size={22} />
        </button>
        <button type="button" aria-label="Foto siguiente"
          onClick={() => mover(pista, 1)} className={`${FLECHA} right-3`}>
          <LuChevronRight size={22} />
        </button>
      </div>

      {abierta !== null && (
        <div role="dialog" aria-modal="true" aria-label="Galería ampliada"
          className="fixed inset-0 z-[60] flex flex-col bg-black">
          <div className="flex items-center justify-between p-3 text-white">
            <span className="text-sm font-bold">
              {Math.min(g + 1, lista.length)} / {lista.length}
            </span>
            <button type="button" aria-label="Cerrar"
              onClick={() => setAbierta(null)}
              className={CERRAR}>
              <LuX size={24} />
            </button>
          </div>
          <div className="relative flex-1">
            <div ref={pistaGrande} onScroll={alDesplazarG}
              className={`absolute inset-0 ${PISTA}`}>
              {lista.map((f, n) => (
                <div key={f.id}
                  className="relative h-full w-full shrink-0 snap-center">
                  <Image src={f.url} alt={`${titulo} - foto ${n + 1}`}
                    fill sizes="100vw" className="object-contain" />
                </div>
              ))}
            </div>
            <button type="button" aria-label="Foto anterior"
              onClick={() => mover(pistaGrande, -1)}
              className={`${FLECHA} left-3`}>
              <LuChevronLeft size={22} />
            </button>
            <button type="button" aria-label="Foto siguiente"
              onClick={() => mover(pistaGrande, 1)}
              className={`${FLECHA} right-3`}>
              <LuChevronRight size={22} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
