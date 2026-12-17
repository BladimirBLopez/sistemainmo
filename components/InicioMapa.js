"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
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
const BARRA = 64;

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

function etiquetaOperacion(valor) {
  return OPERACIONES.find(([clave]) => clave === valor)?.[1] || valor;
}

function formatoPrecio(precio, moneda) {
  if (precio == null) return "Consultar precio";

  const numero = Number(precio);
  if (!Number.isFinite(numero)) return "Consultar precio";

  const valor = numero.toLocaleString("es-BO", {
    maximumFractionDigits: 2
  });

  return `${moneda === "BOB" ? "Bs" : moneda || ""} ${valor}`;
}

export default function InicioMapa({ q = "", operacion = "", tipo = "", filtros = {}, total = 0, propiedadesIniciales = [], children }) {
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
    (totalActual === 1 ? " propiedad" : " propiedades");

  return (
    <div className="flex h-screen flex-col bg-white" style={{ height: "100dvh" }}>
      <header className="relative z-40 border-b border-slate-200 bg-white shadow-soft">
        {menu && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Cerrar menú"
            onClick={() => setMenu("")}
            className="fixed inset-0 cursor-default"
          />
        )}

        <div className="flex items-center gap-2 px-4 py-3 lg:px-8">
          <Link href="/" className="mr-auto text-lg font-black tracking-tight text-slate-900 sm:text-2xl">
            <span className="block font-display">
              BOLIVIA MARKET<span className="text-brand-600">.</span>
            </span>
            <span className="hidden text-[10px] font-medium uppercase tracking-widest text-slate-500 sm:block">
              Bienes raíces · Constructoras · Inversiones
            </span>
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
            placeholder="Ciudad, zona o propiedad"
            className="min-w-0 flex-1 border-0 bg-transparent p-1 text-sm text-slate-900 focus:border-transparent focus:outline-none focus:ring-0"
          />
          <div className="relative">
            <button
              type="button"
              aria-label="Filtros avanzados"
              aria-expanded={menu === "filtros"}
              onClick={() => setMenu(menu === "filtros" ? "" : "filtros")}
              className={
                "flex h-10 w-10 items-center justify-center rounded-full border " +
                ((operacion || filtrosActivos)
                  ? "border-brand-500 bg-brand-50 text-brand-700"
                  : "border-slate-200 bg-white text-slate-700")
              }
            >
              <FiSliders size={18} />
            </button>
            {menu === "filtros" && (
              <div className="fixed inset-x-3 top-24 z-50 max-h-[75dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px]">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Filtros avanzados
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
                      className="rounded-xl bg-slate-900 px-3 py-3 text-sm font-bold text-white"
                    >
                      Aplicar filtros
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </form>

        <form
          id="filtros-inmobiliarios"
          onSubmit={aplicarFiltros}
        />

        <nav
          aria-label="Operación inmobiliaria"
          className="flex items-center gap-1.5 overflow-x-auto px-4 pb-3"
        >
          {OPERACIONES.map(([valor, etiqueta]) => (
            <Link
              key={valor}
              href={hrefDe({ operacion: valor })}
              scroll={false}
              aria-current={operacion === valor ? "true" : undefined}
              className={
                "shrink-0 rounded-lg px-3 py-2 text-xs font-bold transition " +
                (operacion === valor
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200")
              }
            >
              {valor === "venta" ? "Comprar" :
               valor === "alquiler" ? "Alquilar" : etiqueta}
            </Link>
          ))}
        </nav>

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

      <div className="relative min-h-0 flex-1 overflow-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(380px,38%)]">
        <div className="absolute inset-x-0 top-0 bottom-[64px] isolate lg:relative lg:inset-auto lg:min-w-0">
          <MapaPublico
            operacion={operacion}
            tipo={tipo}
            busqueda={q}
            moneda={filtros.moneda}
            minimo={filtros.min}
            maximo={filtros.max}
            dormitorios={filtros.dormitorios}
            banos={filtros.banos}
            superficie={filtros.superficie}
            onResultados={recibirResultadosMapa}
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
            <span className="flex items-center gap-2 self-start px-6 text-sm font-bold text-slate-900">
              {textoTotal}
              <FiChevronUp
                size={18}
                aria-hidden="true"
                className={"transition-transform " + (abierto ? "rotate-180" : "")}
              />
            </span>
          </div>

          <div className="hidden border-b border-slate-200 bg-white px-6 py-4 lg:block">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-600">
              Explora Bolivia
            </p>
            <p className="mt-1 font-display text-xl font-bold text-slate-900">
              {textoTotal}
            </p>
          </div>
          <div className={"min-h-0 flex-1 overflow-y-auto overscroll-contain " +
            (abierto ? "visible" : "invisible lg:visible")}>
            <section className="px-4 py-4">
              {agrupacion.length > 0 && (
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">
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
                <p className="text-xs font-semibold uppercase tracking-widest text-brand-600">
                  {usarZona ? "Área visible" : "Inventario publicado"}
                </p>

                <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
                  Encuentra tu próximo inmueble
                </h2>

                <p className="mt-2 text-xs text-slate-500">
                  {Math.min(limiteVisible, propiedades.length)} de {totalActual} propiedades
                </p>
              </div>
              )}

              <div className={"mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 " +
                (agrupacion.length ? "hidden" : "")}>
                {[
                  ["zona", "En el mapa"],
                  ["general", "Inventario general"]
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
                        ? "bg-white text-slate-900 shadow-sm"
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
                  <Link href="/" className="mt-4 inline-block text-sm font-bold text-brand-600">
                    Restablecer búsqueda
                  </Link>
                </div>
              ) : (
                <div className={
                  agrupacion.length === 1
                    ? "bm-seleccion-panel"
                    : "grid gap-4 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2"
                }>
            {propiedades.slice(0, limiteVisible).map(propiedad => (
              <article
                key={String(propiedad.id)}
                id={"inmueble-" + propiedad.id}
                className={
                  "overflow-hidden rounded-2xl border bg-white transition " +
                  (seleccionada === String(propiedad.id)
                    ? "border-brand-600 ring-2 ring-brand-200"
                    : "border-slate-200")
                }
              >
              <Link
                href={`/propiedad/${propiedad.id}`}
                className="group block overflow-hidden"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                  {propiedad.portada_url ? (
                    <Image
                      src={propiedad.portada_url}
                      alt={propiedad.titulo}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-slate-400">
                      Sin fotografía
                    </div>
                  )}

                  <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-sm">
                    {etiquetaOperacion(propiedad.tipo_operacion)}
                  </span>
                </div>

                <div className="p-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {propiedad.tipo}
                  </p>

                  <h3 className="mt-2 line-clamp-2 text-lg font-bold text-slate-900">
                    {propiedad.titulo}
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    {[propiedad.zona, propiedad.ciudad, propiedad.departamento]
                      .filter(Boolean).join(", ") || "Ubicación no registrada"}
                  </p>

                  <p className="mt-3 text-2xl font-extrabold text-slate-900">
                    {formatoPrecio(propiedad.precio, propiedad.moneda)}

                  </p>

                  <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
                    {propiedad.dormitorios != null && (
                      <span>{propiedad.dormitorios} dormitorios</span>
                    )}
                    {propiedad.banos != null && (
                      <span>{propiedad.banos} baños</span>
                    )}
                    {propiedad.parqueos != null && (
                      <span>{propiedad.parqueos} parqueos</span>
                    )}
                  </div>

                  <p className="mt-4 text-sm font-bold text-brand-600">
                    Ver propiedad →
                  </p>
                </div>
              </Link>

              {propiedad.lat != null && propiedad.lng != null && (
                <button
                  type="button"
                  onClick={() => seleccionarTarjeta(String(propiedad.id))}
                  className="mx-4 mb-4 rounded-xl border border-brand-200 px-4 py-2 text-xs font-bold text-brand-700 hover:bg-brand-50"
                >
                  Ver en el mapa
                </button>
              )}

              {(propiedad.lat == null || propiedad.lng == null) && (
                <p className="mx-4 mb-4 text-xs text-slate-500">
                  Ubicación cartográfica no disponible
                </p>
              )}
              </article>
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

            {children}
          </div>
        </section>
      </div>
    </div>
  );
}
