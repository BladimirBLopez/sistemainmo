"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FiBriefcase, FiChevronUp, FiGrid, FiHome, FiLayers, FiMap,
  FiMoreHorizontal, FiSearch, FiShoppingBag, FiSliders, FiSun, FiTruck
} from "react-icons/fi";

const MapaPublico = dynamic(() => import("./MapaPublico"), {
  ssr: false,
  loading: () => <p className="p-6 text-sm text-slate-500">Cargando mapa...</p>
});

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP || "59169356292";
const MENSAJE_PUBLICAR = "Hola, quiero publicar mi propiedad en Bolivia Market.";
const BARRA = 76;

const FICHAS = [
  { valor: "", etiqueta: "Todo", Icono: FiGrid },
  { valor: "Casa", etiqueta: "Casas", Icono: FiHome },
  { valor: "Departamento", etiqueta: "Departamentos", Icono: FiLayers },
  { valor: "Oficina", etiqueta: "Oficinas", Icono: FiBriefcase },
  { valor: "Terreno", etiqueta: "Terrenos", Icono: FiMap },
  { valor: "Galpon", etiqueta: "Galpones", Icono: FiTruck },
  { valor: "Local comercial", etiqueta: "Locales", Icono: FiShoppingBag },
  { valor: "Quinta", etiqueta: "Quintas", Icono: FiSun },
  { valor: "Otro", etiqueta: "Otros", Icono: FiMoreHorizontal }
];

const OPERACIONES = [
  ["", "Todas"],
  ["venta", "Venta"],
  ["alquiler", "Alquiler"],
  ["anticretico", "Anticrético"]
];

const ACCESOS = [
  ["/cliente/login", "Cliente"],
  ["/inversionista/login", "Inversionista"],
  ["/agente/login", "Agente"]
];

export default function InicioMapa({ q = "", operacion = "", tipo = "", total = 0, children }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [menu, setMenu] = useState("");
  const inicioY = useRef(null);

  const hrefDe = cambios => {
    const params = new URLSearchParams();
    const valores = { q, operacion, tipo, ...cambios };
    for (const [clave, valor] of Object.entries(valores)) {
      if (valor) params.set(clave, valor);
    }
    const texto = params.toString();
    return texto ? "/?" + texto : "/";
  };

  useEffect(() => {
    if (!abierto && !menu) return;
    const tecla = e => {
      if (e.key !== "Escape") return;
      setMenu("");
      setAbierto(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierto, menu]);

  function buscar(e) {
    e.preventDefault();
    const valor = String(new FormData(e.currentTarget).get("q") || "").trim().slice(0, 100);
    setMenu("");
    router.push(hrefDe({ q: valor }), { scroll: false });
  }

  function alBajarDedo(e) {
    inicioY.current = e.clientY;
  }

  function alSoltarDedo(e) {
    if (inicioY.current == null) return;
    const dy = e.clientY - inicioY.current;
    inicioY.current = null;
    if (dy < -30) setAbierto(true);
    else if (dy > 30) setAbierto(false);
    else setAbierto(v => !v);
  }

  function alTeclaBarra(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    setAbierto(v => !v);
  }

  const textoTotal = total >= 60
    ? "60+ propiedades"
    : total + (total === 1 ? " propiedad" : " propiedades");

  return (
    <div className="flex h-screen flex-col bg-white" style={{ height: "100dvh" }}>
      <header className="relative z-40 border-b border-slate-200 bg-white">
        {menu && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Cerrar menú"
            onClick={() => setMenu("")}
            className="fixed inset-0 cursor-default"
          />
        )}

        <div className="flex items-center gap-2 px-4 py-3">
          <Link href="/" className="mr-auto text-lg font-black tracking-tight text-slate-900 sm:text-2xl">
            BOLIVIA MARKET<span className="text-brand-600">.</span>
          </Link>

          <a
            href={"https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(MENSAJE_PUBLICAR)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Publicar<span className="hidden sm:inline"> propiedad</span>
          </a>

          <div className="relative">
            <button
              type="button"
              aria-expanded={menu === "acceso"}
              onClick={() => setMenu(menu === "acceso" ? "" : "acceso")}
              className="rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800"
            >
              <span className="sm:hidden">Entrar</span>
              <span className="hidden sm:inline">Iniciar sesión</span>
            </button>
            {menu === "acceso" && (
              <div className="absolute right-0 top-full mt-2 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1 shadow-lift">
                {ACCESOS.map(([href, etiqueta]) => (
                  <Link
                    key={href}
                    href={href}
                    className="block px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {etiqueta}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <form
          role="search"
          onSubmit={buscar}
          className="mx-4 mb-3 flex items-center gap-2 rounded-full border border-slate-300 bg-white py-1.5 pl-4 pr-1.5 shadow-soft"
        >
          <FiSearch className="shrink-0 text-slate-500" size={18} aria-hidden="true" />
          <input
            key={q}
            name="q"
            type="search"
            defaultValue={q}
            maxLength={100}
            aria-label="Buscar propiedades"
            placeholder="Ciudad, zona o inmueble..."
            className="min-w-0 flex-1 border-0 bg-transparent p-1 text-sm text-slate-900 focus:border-transparent focus:outline-none focus:ring-0"
          />
          <div className="relative">
            <button
              type="button"
              aria-label="Filtrar por operación"
              aria-expanded={menu === "filtros"}
              onClick={() => setMenu(menu === "filtros" ? "" : "filtros")}
              className={
                "flex h-10 w-10 items-center justify-center rounded-full border " +
                (operacion
                  ? "border-brand-500 bg-brand-50 text-brand-700"
                  : "border-slate-200 bg-white text-slate-700")
              }
            >
              <FiSliders size={18} />
            </button>
            {menu === "filtros" && (
              <div className="absolute right-0 top-full mt-2 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1 shadow-lift">
                <p className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Operación
                </p>
                {OPERACIONES.map(([valor, etiqueta]) => (
                  <Link
                    key={etiqueta}
                    href={hrefDe({ operacion: valor })}
                    scroll={false}
                    onClick={() => setMenu("")}
                    className={
                      "block px-4 py-2.5 text-sm font-medium " +
                      (operacion === valor
                        ? "bg-brand-50 text-brand-700"
                        : "text-slate-700 hover:bg-slate-50")
                    }
                  >
                    {etiqueta}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </form>

        <nav
          aria-label="Tipo de inmueble"
          className="flex gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {FICHAS.map(({ valor, etiqueta, Icono }) => {
            const activa = tipo === valor;
            return (
              <Link
                key={etiqueta}
                href={hrefDe({ tipo: valor })}
                scroll={false}
                aria-current={activa ? "true" : undefined}
                className={
                  "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold " +
                  (activa
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50")
                }
              >
                <Icono size={16} aria-hidden="true" />
                {etiqueta}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="absolute inset-x-0 top-0 isolate" style={{ bottom: BARRA }}>
          <MapaPublico operacion={operacion} tipo={tipo} busqueda={q} />
        </div>

        <section
          aria-label="Lista de propiedades"
          className="absolute inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden rounded-t-3xl border-t border-slate-200 bg-slate-50 shadow-lift transition-[height] duration-300"
          style={{ height: abierto ? "88%" : BARRA }}
        >
          <div
            role="button"
            tabIndex={0}
            aria-expanded={abierto}
            aria-label={abierto ? "Cerrar lista de propiedades" : "Abrir lista de propiedades"}
            onPointerDown={alBajarDedo}
            onPointerUp={alSoltarDedo}
            onPointerCancel={() => { inicioY.current = null; }}
            onKeyDown={alTeclaBarra}
            className="flex shrink-0 cursor-pointer select-none flex-col items-center justify-center gap-2 bg-white"
            style={{ height: BARRA, touchAction: "none" }}
          >
            <span className="h-1.5 w-12 rounded-full bg-slate-300" aria-hidden="true" />
            <span className="flex items-center gap-2 self-start px-6 text-sm font-bold text-slate-900">
              {textoTotal}
              <FiChevronUp
                size={18}
                aria-hidden="true"
                className={"transition-transform " + (abierto ? "rotate-180" : "")}
              />
            </span>
          </div>

          <div inert={!abierto} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {children}
          </div>
        </section>
      </div>
    </div>
  );
}
