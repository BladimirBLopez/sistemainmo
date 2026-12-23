"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LuBriefcase, LuChevronUp, LuLayoutDashboard, LuHouse, LuLayers, LuList, LuMap,
  LuEllipsis, LuSearch, LuShoppingBag, LuSlidersHorizontal, LuSun, LuTruck
} from "react-icons/lu";
import TarjetaInmueble from "@/components/TarjetaInmueble";
import BotonIngresar from "@/components/BotonIngresar";
import Marca from "@/components/panel/Marca";
import { DEPARTAMENTOS } from "@/lib/captacion-opciones";

const MapaPublico = dynamic(() => import("./MapaPublico"), {
  ssr: false,
  loading: () => <p className="p-6 text-sm text-slate-500">Cargando mapa...</p>
});

const BARRA = 64;

const FICHAS = [
  { valor: "", etiqueta: "Todos", Icono: LuLayoutDashboard },
  { valor: "Casa", etiqueta: "Casas", Icono: LuHouse },
  { valor: "Departamento", etiqueta: "Departamentos", Icono: LuLayers },
  { valor: "Oficina", etiqueta: "Oficinas", Icono: LuBriefcase },
  { valor: "Terreno", etiqueta: "Terrenos", Icono: LuMap },
  { valor: "Galpon", etiqueta: "Galpones", Icono: LuTruck },
  { valor: "Local comercial", etiqueta: "Locales", Icono: LuShoppingBag },
  { valor: "Quinta", etiqueta: "Quintas", Icono: LuSun },
  { valor: "Otro", etiqueta: "Otros", Icono: LuEllipsis }
];

const OPERACIONES = [
  ["", "Todas"],
  ["venta", "Venta"],
  ["alquiler", "Alquiler"],
  ["anticretico", "Anticrético"]
];

// Buscar en el mapa (/mapa). La lista del inicio (/) muestra la
// misma busqueda sin mapa; ambas comparten los mismos filtros.
export default function ExploradorMapa({ q = "", operacion = "", tipo = "", filtros = {}, total = 0, propiedadesIniciales = [], conSesion = false }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [menu, setMenu] = useState("");
  const [resultadosMapa, setResultadosMapa] = useState(null);
  const [seleccionada, setSeleccionada] = useState("");
  const [agrupacion, setAgrupacion] = useState([]);
  const [enfocada, setEnfocada] = useState("");
  const [limiteVisible, setLimiteVisible] = useState(12);
  const [modoListado, setModoListado] = useState("zona");
  const [inventario, setInventario] = useState(propiedadesIniciales);
  const [totalInventario, setTotalInventario] = useState(total);
  const [siguientePagina, setSiguientePagina] = useState(
    propiedadesIniciales.length < total
      ? propiedadesIniciales.length : null
  );
  const [cargandoMas, setCargandoMas] = useState(false);
  const [errorPagina, setErrorPagina] = useState("");
  const paginaRef = useRef(null);
  const [objetivoMapa, setObjetivoMapa] = useState(null);

  useEffect(() => {
    setInventario(propiedadesIniciales);
    setTotalInventario(total);
    setSiguientePagina(
      propiedadesIniciales.length < total
        ? propiedadesIniciales.length : null
    );
    setResultadosMapa(null);
    setAgrupacion([]);
    setSeleccionada("");
    setEnfocada("");
    setLimiteVisible(12);
    setErrorPagina("");
    setCargandoMas(false);
    setObjetivoMapa(null);

    return () => {
      paginaRef.current?.abort();
      paginaRef.current = null;
    };
  }, [propiedadesIniciales, total]);

  async function mostrarMas() {
    if (limiteVisible < propiedades.length) {
      setLimiteVisible(v => v + 12);
      return;
    }

    if (usarZona || siguientePagina == null ||
        paginaRef.current) return;

    const controlador = new AbortController();
    paginaRef.current = controlador;

    const params = new URLSearchParams({
      modo: "general",
      offset: String(siguientePagina)
    });

    for (const [k, v] of Object.entries({
      ...filtros, q, operacion, tipo
    })) {
      if (v != null && v !== "") {
        params.set(k, String(v));
      }
    }

    setCargandoMas(true);
    setErrorPagina("");

    try {
      const r = await fetch(
        "/api/publico/mapa?" + params,
        { signal: controlador.signal }
      );

      if (!r.ok) throw new Error("API");

      const datos = await r.json();

      if (
        controlador.signal.aborted ||
        paginaRef.current !== controlador
      ) return;

      setTotalInventario(Number(datos.total || 0));

      const siguiente = Number(datos.siguiente);

      setSiguientePagina(
        datos.siguiente != null &&
        Number.isInteger(siguiente) &&
        siguiente > siguientePagina
          ? siguiente : null
      );

      if (!Array.isArray(datos.items) ||
          !datos.items.length) {
        setErrorPagina(
          "El inventario cambió. Actualiza la búsqueda."
        );
        return;
      }

      const unicos = new Map(
        inventario.map(p => [String(p.id), p])
      );

      for (const item of datos.items) {
        unicos.set(String(item.id), item);
      }

      if (unicos.size === inventario.length) {
        setErrorPagina(
          "El inventario cambió. Actualiza la búsqueda."
        );
        return;
      }

      setInventario([...unicos.values()]);
      setLimiteVisible(v => v + 12);

    } catch (e) {
      if (e.name !== "AbortError") {
        setErrorPagina(
          "No se pudieron cargar más propiedades."
        );
      }
    } finally {
      if (paginaRef.current === controlador) {
        paginaRef.current = null;
        setCargandoMas(false);
      }
    }
  }

  const usarZona =
    modoListado === "zona" && resultadosMapa !== null;

  const baseListado = usarZona
    ? resultadosMapa.items
    : inventario;

  const idsAgrupados = new Set(agrupacion);
  const propiedades = agrupacion.length
    ? baseListado.filter(p => idsAgrupados.has(String(p.id)))
    : baseListado;

  const totalActual = agrupacion.length
    ? propiedades.length
    : usarZona ? resultadosMapa.total : totalInventario;

  function cerrarSeleccion() {
    setLimiteVisible(12);
    setAgrupacion([]);
    setSeleccionada("");
    setEnfocada("");
    setObjetivoMapa(null);
  }

  // Si el mapa no puede cargar en este dispositivo,
  // se muestra directamente la lista completa.
  function mapaNoDisponible() {
    setModoListado("general");
    setAbierto(true);
  }

  function recibirResultadosMapa(datos) {
    setResultadosMapa(datos);

    const disponibles = new Set(
      datos.items.map(p => String(p.id))
    );

    setAgrupacion(anterior => {
      const vigentes = anterior.filter(
        id => disponibles.has(id)
      );

      return vigentes.length === anterior.length
        ? anterior : vigentes;
    });

    setSeleccionada(anterior =>
      disponibles.has(anterior) ? anterior : ""
    );
  }

  function seleccionarAgrupacion(ids) {
    cerrarSeleccion();
    setAgrupacion([...new Set(ids)]);
    setModoListado("zona");
    setLimiteVisible(12);
    setAbierto(true);
  }

  function seleccionarTarjeta(id) {
    setAgrupacion([]);
    setSeleccionada(id);
    setEnfocada(id);

    const p = propiedades.find(
      item => String(item.id) === id
    );

    if (p) setObjetivoMapa({ ...p });

    setAbierto(false);
  }

  function seleccionarMarcador(id) {
    setAgrupacion([id]);
    setObjetivoMapa(null);
    setEnfocada("");
    setSeleccionada(id);
    setModoListado("zona");
    setAbierto(true);

    setLimiteVisible(12);
  }

  useEffect(() => {
    if (!seleccionada) return;

    if (
      !abierto &&
      !window.matchMedia("(min-width: 1024px)").matches
    ) return;

    document.getElementById(
      "inmueble-" + seleccionada
    )?.scrollIntoView({
      block: "nearest",
      behavior: "smooth"
    });
  }, [seleccionada, abierto, limiteVisible]);
  const inicioY = useRef(null);

  const hrefDe = cambios => {
    const params = new URLSearchParams();
    const valores = { ...filtros, q, operacion, tipo, ...cambios };
    for (const [clave, valor] of Object.entries(valores)) {
      if (valor !== "" && valor != null) {
        params.set(clave, String(valor));
      }
    }
    const texto = params.toString();
    return texto ? "/mapa?" + texto : "/mapa";
  };

  const hrefLista = (() => {
    const params = new URLSearchParams();
    for (const [clave, valor] of Object.entries({ ...filtros, q, operacion, tipo })) {
      if (valor !== "" && valor != null) params.set(clave, String(valor));
    }
    const texto = params.toString();
    return (texto ? "/?" + texto : "/") + "#inmuebles";
  })();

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

  function aplicarFiltros(e) {
    e.preventDefault();

    const datos = new FormData(e.currentTarget);
    const nuevos = Object.fromEntries(datos.entries());

    if (!nuevos.moneda) {
      nuevos.min = "";
      nuevos.max = "";
    }

    if (
      nuevos.min !== "" &&
      nuevos.max !== "" &&
      nuevos.min != null &&
      nuevos.max != null &&
      Number(nuevos.min) > Number(nuevos.max)
    ) {
      window.alert(
        "El precio mínimo no puede superar al máximo."
      );
      return;
    }

    setMenu("");
    router.push(hrefDe(nuevos), { scroll: false });
  }

  const filtrosActivos = [
    filtros.departamento,
    filtros.moneda,
    filtros.min,
    filtros.max,
    filtros.dormitorios,
    filtros.banos,
    filtros.superficie
  ].filter(v => v !== "" && v != null).length;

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

  const textoTotal =
    totalActual.toLocaleString("es-BO") +
    (totalActual === 1 ? " inmueble" : " inmuebles");

  return (
    <div className="flex h-screen flex-col bg-white" style={{ height: "100dvh" }}>
      <header className="relative z-40 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)] shadow-soft">
        {menu && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Cerrar menú"
            onClick={() => setMenu("")}
            className="fixed inset-0 cursor-default"
          />
        )}

        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-4 py-3 lg:flex lg:gap-6 lg:px-6">
          <Link href="/" className="min-w-0 lg:shrink-0">
            <Marca etiqueta="Constructora y bienes raíces" />
          </Link>

          <form
            role="search"
            onSubmit={buscar}
            className="order-last col-span-3 mt-1 flex w-full items-center gap-2 rounded-full border border-slate-300 bg-white py-1.5 pl-4 pr-1.5 shadow-soft lg:order-none lg:mt-0 lg:max-w-2xl lg:flex-1"
          >
            <LuSearch className="shrink-0 text-slate-500" size={18} aria-hidden="true" />
            <input
              key={q}
              name="q"
              type="search"
              defaultValue={q}
              maxLength={100}
              aria-label="Buscar inmuebles"
              placeholder="Zona, barrio o palabra clave"
              className="min-w-0 flex-1 border-0 bg-transparent p-1 text-sm text-brand-950 focus:border-transparent focus:outline-none focus:ring-0"
            />
            <div className="relative">
              <button
                type="button"
                aria-label="Más filtros"
                aria-expanded={menu === "filtros"}
                onClick={() => setMenu(menu === "filtros" ? "" : "filtros")}
                className={
                  "flex h-10 w-10 items-center justify-center rounded-full border " +
                  ((operacion || filtrosActivos)
                    ? "border-brand-500 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-700")
                }
              >
                <LuSlidersHorizontal size={18} />
              </button>
              {menu === "filtros" && (
                <div className="fixed inset-x-3 top-24 z-50 max-h-[75dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px]">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-brand-950">
                      Más filtros
                    </h2>
                    <button
                      type="button"
                      onClick={() => setMenu("")}
                      className="rounded-lg border px-3 py-1 text-sm"
                    >
                      Cerrar
                    </button>
                  </div>

                  <div className="space-y-4">
                    <label className="block text-xs font-semibold text-slate-600">
                      Departamento
                      <select
                        name="departamento"
                        form="filtros-inmobiliarios"
                        defaultValue={filtros.departamento || ""}
                        className="mt-1 w-full rounded-xl border-slate-200 text-sm"
                      >
                        <option value="">Toda Bolivia</option>
                        {DEPARTAMENTOS.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </label>

                    <label className="block text-xs font-semibold text-slate-600">
                      Operación
                      <select
                        name="operacion"
                        form="filtros-inmobiliarios"
                        defaultValue={operacion}
                        className="mt-1 w-full rounded-xl border-slate-200 text-sm"
                      >
                        {OPERACIONES.map(([v, t]) => (
                          <option key={v} value={v}>{t}</option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-xs font-semibold text-slate-600">
                      Moneda
                      <select
                        name="moneda"
                        form="filtros-inmobiliarios"
                        defaultValue={filtros.moneda || ""}
                        className="mt-1 w-full rounded-xl border-slate-200 text-sm"
                      >
                        <option value="">Cualquier moneda</option>
                        <option value="BOB">Bolivianos (Bs)</option>
                        <option value="USD">Dólares (USD)</option>
                      </select>
                    </label>

                    <p className="text-xs text-slate-500">
                      Selecciona una moneda para filtrar por precio.
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      {[
                        ["min", "Precio mínimo"],
                        ["max", "Precio máximo"],
                        ["dormitorios", "Dormitorios mín."],
                        ["banos", "Baños mín."],
                        ["superficie", "Superficie mín. m²"]
                      ].map(([nombre, etiqueta]) => (
                        <label key={nombre} className="block text-xs font-semibold text-slate-600">
                          {etiqueta}
                          <input
                            form="filtros-inmobiliarios"
                            name={nombre}
                            type="number"
                            min="0"
                            step={nombre === "dormitorios" || nombre === "banos" ? "1" : "0.01"}
                            defaultValue={filtros[nombre] ?? ""}
                            placeholder="Sin límite"
                            className="mt-1 w-full rounded-xl border-slate-200 text-sm"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-3 border-t pt-4">
                      <Link
                        href={hrefDe({
                          operacion: "",
                          departamento: "",
                          moneda: "",
                          min: "",
                          max: "",
                          dormitorios: "",
                          banos: "",
                          superficie: ""
                        })}
                        scroll={false}
                        onClick={() => setMenu("")}
                        className="rounded-xl border px-3 py-3 text-center text-sm font-semibold"
                      >
                        Limpiar
                      </Link>

                      <button
                        type="submit"
                        form="filtros-inmobiliarios"
                        className="rounded-xl bg-brand-800 px-3 py-3 text-sm font-bold text-white"
                      >
                        Aplicar filtros
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </form>

          <Link
            href={hrefLista}
            className="btn-primary btn-sm shrink-0 whitespace-nowrap lg:ml-auto"
          >
            <LuList size={14} aria-hidden="true" /> Ver lista
          </Link>

          <BotonIngresar conSesion={conSesion} className="btn-ghost btn-sm shrink-0 whitespace-nowrap" />
        </div>



        <form
          id="filtros-inmobiliarios"
          onSubmit={aplicarFiltros}
        />

        <div className="flex flex-col gap-2.5 pb-3 lg:flex-row lg:items-center lg:gap-4 lg:px-6">
        <nav
          aria-label="Operación inmobiliaria"
          className="mx-4 inline-flex shrink-0 items-center gap-1 self-start overflow-x-auto rounded-xl bg-slate-100 p-1 lg:mx-0"
        >
          {OPERACIONES.map(([valor, etiqueta]) => (
            <Link
              key={valor}
              href={hrefDe({ operacion: valor })}
              scroll={false}
              aria-current={operacion === valor ? "true" : undefined}
              className={
                "shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition " +
                (operacion === valor
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900")
              }
            >
              {valor === "venta" ? "Comprar" :
               valor === "alquiler" ? "Alquilar" : etiqueta}
            </Link>
          ))}
        </nav>

        <nav
          aria-label="Tipo de inmueble"
          className="flex min-w-0 gap-2 overflow-x-auto px-4 [scrollbar-width:none] lg:px-0 [&::-webkit-scrollbar]:hidden"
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
                  "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium " +
                  (activa
                    ? "border-brand-800 bg-brand-800 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50")
                }
              >
                <Icono size={16} aria-hidden="true" />
                {etiqueta}
              </Link>
            );
          })}
        </nav>
        </div>
      </header>

      <div className="relative min-h-0 flex-1 overflow-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(380px,38%)]">
        <div className="absolute inset-x-0 top-0 bottom-[64px] isolate lg:relative lg:inset-auto lg:min-w-0">
          <MapaPublico
            operacion={operacion}
            tipo={tipo}
            busqueda={q}
            departamento={filtros.departamento}
            moneda={filtros.moneda}
            minimo={filtros.min}
            maximo={filtros.max}
            dormitorios={filtros.dormitorios}
            banos={filtros.banos}
            superficie={filtros.superficie}
            onResultados={recibirResultadosMapa}
            onFallo={mapaNoDisponible}
            onSeleccion={seleccionarMarcador}
            onAgrupacion={seleccionarAgrupacion}
            panelIntegrado
            seleccionActiva={seleccionada}
            seleccionada={enfocada}
            objetivoMapa={objetivoMapa}
            propiedadesIniciales={propiedadesIniciales}
          />
        </div>

        <section
          aria-label="Lista de propiedades"
          className="absolute inset-x-0 bottom-0 z-20 flex max-h-[75%] flex-col overflow-hidden rounded-t-3xl border-t border-slate-200 bg-slate-50 shadow-lift transition-[height] duration-300 lg:relative lg:inset-auto lg:!h-full lg:max-h-none lg:rounded-none lg:border-l lg:border-t-0"
          style={{
            height: abierto
              ? agrupacion.length === 1 ? "auto" : "55%"
              : BARRA
          }}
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
            className="flex shrink-0 cursor-pointer select-none flex-col items-center justify-center gap-2 bg-white lg:hidden"
            style={{ height: BARRA, touchAction: "none" }}
          >
            <span className="h-1.5 w-12 rounded-full bg-slate-300" aria-hidden="true" />
            <span className="flex items-center gap-2 self-start px-6 text-sm font-bold text-brand-950">
              {textoTotal}
              <LuChevronUp
                size={18}
                aria-hidden="true"
                className={"transition-transform " + (abierto ? "rotate-180" : "")}
              />
            </span>
          </div>

          <div className={"min-h-0 flex-1 overflow-y-auto overscroll-contain " +
            (abierto ? "visible" : "invisible lg:visible")}>
            <section className="px-4 py-4">
              {agrupacion.length > 0 && (
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-brand-950">
                    {agrupacion.length === 1
                      ? "Propiedad seleccionada"
                      : "Propiedades en esta ubicación"}
                  </p>
                  <button
                    type="button"
                    onClick={cerrarSeleccion}
                    className="rounded-lg border bg-white px-3 py-2 text-xs font-bold"
                  >
                    Ver todas
                  </button>
                </div>
              )}
              {!agrupacion.length && (
              <div className="mb-4">
                <h2 className="section-title">
                  {usarZona ? "En esta zona del mapa" : "Todos los inmuebles"}
                </h2>

                <p className="mt-2 text-xs text-slate-500">
                  {Math.min(limiteVisible, propiedades.length)} de {totalActual} {totalActual === 1 ? "inmueble" : "inmuebles"}
                </p>
              </div>
              )}

              <div className={"mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 " +
                (agrupacion.length ? "hidden" : "")}>
                {[
                  ["zona", "En esta zona"],
                  ["general", "Todos"]
                ].map(([valor, etiqueta]) => (
                  <button
                    key={valor}
                    type="button"
                    aria-pressed={modoListado === valor}
                    onClick={() => {
                      cerrarSeleccion();
                      setModoListado(valor);
                      setLimiteVisible(12);
                    }}
                    className={
                      "rounded-lg px-2 py-2.5 text-xs font-bold " +
                      (modoListado === valor
                        ? "bg-white text-brand-950 shadow-sm"
                        : "text-slate-500")
                    }
                  >
                    {etiqueta}
                  </button>
                ))}
              </div>

              {propiedades.length === 0 ? (
                <div className="rounded-2xl border bg-white p-8 text-center">
                  <h3 className="font-bold text-slate-800">
                    No hay inmuebles en esta búsqueda.
                  </h3>
                  <p className="mt-2 text-sm text-slate-500">
                    Mueve el mapa o modifica los filtros.
                  </p>
                  <Link href="/mapa" className="mt-4 inline-block text-sm font-bold text-brand-600">
                    Quitar filtros
                  </Link>
                </div>
              ) : (
                <div className={
                  agrupacion.length === 1
                    ? "bm-seleccion-panel"
                    : "grid gap-4 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2"
                }>
            {propiedades.slice(0, limiteVisible).map(propiedad => (
              <TarjetaInmueble
                key={String(propiedad.id)}
                p={propiedad}
                destacada={seleccionada === String(propiedad.id)}
                pie={propiedad.lat != null && propiedad.lng != null ? (
                  <button
                    type="button"
                    onClick={() => seleccionarTarjeta(String(propiedad.id))}
                    className="mx-4 mb-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                  >
                    <LuMap size={13} aria-hidden="true" /> Ver en el mapa
                  </button>
                ) : (
                  <p className="mx-4 mb-4 text-xs text-slate-400">Sin ubicación en el mapa</p>
                )}
              />
            ))}
                </div>
              )}

              {(
                limiteVisible < propiedades.length ||
                (!agrupacion.length && !usarZona && siguientePagina != null)
              ) && (
                <button
                  type="button"
                  onClick={mostrarMas}
                  disabled={cargandoMas}
                  className="mt-5 w-full rounded-xl border bg-white py-3 text-sm font-bold text-slate-800"
                >
                  {cargandoMas
                    ? "Cargando..."
                    : "Mostrar más propiedades"}
                </button>
              )}

              {errorPagina && (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  {errorPagina}
                </p>
              )}

              {usarZona && resultadosMapa?.parcial && (
                <p className="mt-4 text-center text-xs text-slate-500">
                  Acerca el mapa para explorar más resultados de esta zona.
                </p>
              )}
            </section>
          </div>
        </section>
      </div>
    </div>
  );
}
