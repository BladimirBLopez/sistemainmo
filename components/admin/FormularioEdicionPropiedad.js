"use client";

import { toast } from "sonner";
import AvisoCambios from "@/components/AvisoCambios";

import { useRef, useState } from "react";
import AsistenteGemini from "@/components/admin/AsistenteGemini";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SelectorUbicacion from "@/components/admin/SelectorUbicacion";
import {
  OPERACIONES,
  CAMPOS_POR_TIPO,
  TIPOS
} from "@/lib/tipos-propiedad";
import {
  FiHome,
  FiMapPin,
  FiGrid,
  FiSettings,
  FiSave,
  FiArrowLeft,
  FiInfo
} from "react-icons/fi";

const secciones = [
  { id: "datos", nombre: "Datos", icono: FiHome },
  { id: "ubicacion", nombre: "Ubicación", icono: FiMapPin },
  { id: "detalles", nombre: "Detalles", icono: FiGrid },
  { id: "estado", nombre: "Estado", icono: FiSettings }
];

const columnasGenericas = [
  { key: "dormitorios", label: "Dormitorios", decimales: 0 },
  { key: "banos", label: "Baños", decimales: 0 },
  { key: "parqueos", label: "Parqueos", decimales: 0 },
  { key: "superficie_terreno_m2", label: "Terreno", decimales: 2, unidad: "m²" },
  { key: "superficie_construida_m2", label: "Construcción", decimales: 2, unidad: "m²" }
];

const clases = {
  input: "w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100",
  label: "mb-2 block text-sm font-semibold text-slate-700"
};

const seccionPorCampo = {
  titulo: "datos",
  tipo: "datos",
  tipo_operacion: "datos",
  precio: "datos",
  moneda: "datos",
  descripcion: "datos",
  proyecto_id: "datos",
  departamento: "ubicacion",
  ciudad: "ubicacion",
  zona: "ubicacion",
  direccion_privada: "ubicacion",
  geo_place_id: "ubicacion",
  latitud: "ubicacion",
  longitud: "ubicacion",
  dormitorios: "detalles",
  banos: "detalles",
  parqueos: "detalles",
  superficie_terreno_m2: "detalles",
  superficie_construida_m2: "detalles",
  estado_publicacion: "estado",
  estado_comercial: "estado"
};

// ---------- utilidades de campos dinámicos ----------

const aTexto = (def, v) => {
  if (def.tipo === "lista" && def.multiple) {
    return Array.isArray(v) ? v : [];
  }
  return v == null ? "" : String(v);
};

const desdeTexto = (def, v) => {
  if (def.tipo === "lista" && def.multiple) {
    return Array.isArray(v) ? v : [];
  }
  if (v == null || v === "") return null;
  if (def.tipo === "numero") return String(v).trim().replace(",", ".");
  return v;
};

const construir = (defs, estado) =>
  Object.fromEntries(
    defs.map(def => [def.key, desdeTexto(def, estado?.[def.key])])
  );

function estadoInicialOperaciones(p) {
  const lista = Array.isArray(p.operaciones) && p.operaciones.length
    ? p.operaciones
    : [{
        tipo_operacion: p.tipo_operacion || "venta",
        precio: p.precio,
        moneda: p.moneda || "BOB",
        es_principal: true,
        activa: true,
        condiciones: {}
      }];

  const estado = {};

  for (const op of OPERACIONES) {
    const e = lista.find(x => x.tipo_operacion === op.value);

    estado[op.value] = {
      incluida: Boolean(e),
      activa: e ? e.activa !== false : true,
      precio: e ? String(e.precio ?? "") : "",
      moneda: e?.moneda || "BOB",
      condiciones: Object.fromEntries(
        op.condiciones.map(d => [d.key, aTexto(d, e?.condiciones?.[d.key])])
      )
    };
  }

  const principal =
    lista.find(x => x.es_principal)?.tipo_operacion ||
    lista[0].tipo_operacion;

  return { estado, principal };
}

function CampoDinamico({ def, valor, onChange, id }) {
  const etiqueta = def.label + (def.unidad ? ` (${def.unidad})` : "");
  let control;

  if (def.tipo === "numero") {
    control = (
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={def.min ?? 0}
        max={def.max}
        step={def.decimales > 0 ? "0.01" : "1"}
        value={valor}
        onChange={e => onChange(e.target.value)}
        className={clases.input}
      />
    );
  } else if (def.tipo === "texto") {
    control = (
      <input
        id={id}
        type="text"
        maxLength={def.maxLength ?? 120}
        value={valor}
        onChange={e => onChange(e.target.value)}
        className={clases.input}
      />
    );
  } else if (def.tipo === "si_no") {
    control = (
      <select
        id={id}
        value={valor}
        onChange={e => onChange(e.target.value)}
        className={clases.input}
      >
        <option value="">Sin indicar</option>
        <option value="true">Sí</option>
        <option value="false">No</option>
      </select>
    );
  } else if (def.tipo === "lista" && def.multiple) {
    control = (
      <div className="flex flex-wrap gap-2">
        {def.opciones.map(op => {
          const marcado = valor.includes(op);
          return (
            <label
              key={op}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold ${
                marcado
                  ? "border-brand-500 bg-brand-50 text-brand-700"
                  : "border-slate-300 text-slate-600"
              }`}
            >
              <input
                type="checkbox"
                className="mr-1.5"
                checked={marcado}
                onChange={() =>
                  onChange(
                    marcado ? valor.filter(x => x !== op) : [...valor, op]
                  )
                }
              />
              {op}
            </label>
          );
        })}
      </div>
    );
  } else if (def.tipo === "lista") {
    control = (
      <select
        id={id}
        value={valor}
        onChange={e => onChange(e.target.value)}
        className={clases.input}
      >
        <option value="">Sin indicar</option>
        {def.opciones.map(op => (
          <option key={op} value={op}>{op}</option>
        ))}
      </select>
    );
  } else {
    return null;
  }

  return (
    <div>
      <label htmlFor={id} className={clases.label}>{etiqueta}</label>
      {control}
    </div>
  );
}

// ---------- formulario ----------

export default function FormularioEdicionPropiedad({ propiedad, modo = "admin", proyectos = [] }) {
  const router = useRouter();
  const formRef = useRef(null);

  const [seccion, setSeccion] = useState("datos");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const [tipo, setTipo] = useState(propiedad.tipo);
  const [inicio] = useState(() => estadoInicialOperaciones(propiedad));
  const [ops, setOps] = useState(inicio.estado);
  const [principal, setPrincipal] = useState(inicio.principal);
  const [detalle, setDetalle] = useState(propiedad.detalle ?? {});

  const defsTipo = CAMPOS_POR_TIPO[tipo] || [];
  const defsDetalle = defsTipo.filter(d => !d.columna);
  const defsColumnas = defsTipo.length
    ? defsTipo.filter(d => d.columna)
    : columnasGenericas;

  function cambiarOp(valor, cambios) {
    setOps(prev => ({ ...prev, [valor]: { ...prev[valor], ...cambios } }));
  }

  function cambiarCondicion(valor, clave, v) {
    setOps(prev => ({
      ...prev,
      [valor]: {
        ...prev[valor],
        condiciones: { ...prev[valor].condiciones, [clave]: v }
      }
    }));
  }

  function alternarIncluida(valor, marcada) {
    const siguiente = { ...ops, [valor]: { ...ops[valor], incluida: marcada } };
    setOps(siguiente);

    if (!marcada && principal === valor) {
      const otra = OPERACIONES.find(
        o => o.value !== valor && siguiente[o.value].incluida
      );
      if (otra) setPrincipal(otra.value);
    }
    if (marcada && !siguiente[principal]?.incluida) {
      setPrincipal(valor);
    }
  }

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    setError("");

    const datos = Object.fromEntries(
      new FormData(evento.currentTarget).entries()
    );

    const obligatorios = [
      ["titulo", "el título", "datos"],
      ["tipo", "el tipo de inmueble", "datos"],
      ["estado_publicacion", "el estado de publicación", "estado"],
      ["estado_comercial", "el estado comercial", "estado"]
    ];

    for (const [campo, etiqueta, destino] of obligatorios) {
      if (!String(datos[campo] ?? "").trim()) {
        setSeccion(destino);
        setError(`Debes completar ${etiqueta}.`);
        return;
      }
    }

    const incluidas = OPERACIONES.filter(o => ops[o.value].incluida);

    if (!incluidas.length) {
      setSeccion("datos");
      setError("Selecciona al menos una operación.");
      return;
    }

    if (!ops[principal]?.incluida || !ops[principal].activa) {
      setSeccion("datos");
      setError("La operación principal debe estar incluida y activa.");
      return;
    }

    for (const o of incluidas) {
      const n = Number(String(ops[o.value].precio).replace(",", "."));
      if (!Number.isFinite(n) || n <= 0) {
        setSeccion("datos");
        setError(`Introduce un precio válido para ${o.label}.`);
        return;
      }
    }

    const operaciones = incluidas.map(o => ({
      tipo_operacion: o.value,
      precio: String(ops[o.value].precio).trim().replace(",", "."),
      moneda: ops[o.value].moneda,
      es_principal: o.value === principal,
      activa: ops[o.value].activa,
      condiciones: construir(o.condiciones, ops[o.value].condiciones)
    }));

    const cuerpo = { ...datos, operaciones, detalle: construir(defsDetalle, detalle) };
    delete cuerpo.tipo_operacion;
    delete cuerpo.precio;
    delete cuerpo.moneda;

    setGuardando(true);

    try {
      const baseApi = modo === "agente" ? "/api/agente/propiedades" : "/api/admin/propiedades";

      const respuesta = await fetch(`${baseApi}/${propiedad.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo)
      });

      const resultado = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        const msg = resultado.error || "";
        const simple = msg.match(/^Dato invalido:\s*(.+)$/);

        if (simple && seccionPorCampo[simple[1]]) {
          setSeccion(seccionPorCampo[simple[1]]);
        } else if (msg.includes("operaciones")) {
          setSeccion("datos");
        } else if (msg.includes("detalle")) {
          setSeccion("detalles");
        }

        throw new Error(msg || "No se pudieron guardar los cambios.");
      }

      toast.success("Cambios guardados");
      formRef.current?.dispatchEvent(new Event("guardado"));
      router.replace(`${modo === "agente" ? "/agente/propiedades" : "/admin/propiedades"}?ficha=${propiedad.id}`);
      router.refresh();
    } catch (fallo) {
      toast.error(
        fallo instanceof Error
          ? fallo.message
          : "No se pudieron guardar los cambios."
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={guardar}
      noValidate
      className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <input type="hidden" name="tipo_operacion" value={principal} readOnly />
      <input type="hidden" name="precio" value={ops[principal]?.precio ?? ""} readOnly />
      <input type="hidden" name="moneda" value={ops[principal]?.moneda ?? "BOB"} readOnly />

      <header className="border-b border-slate-100 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
              Editar inmueble
            </h2>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Actualiza la información de tu propiedad.
            </p>
          </div>

          <span className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
            ID #{propiedad.id}
          </span>
        </div>

        <nav
          role="tablist"
          aria-label="Secciones de edición"
          className="mt-5 grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1"
        >
          {secciones.map(({ id, nombre, icono: Icono }) => {
            const activo = seccion === id;
            return (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={activo}
                aria-controls={`panel-${id}`}
                onClick={() => { setSeccion(id); setError(""); }}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2.5 text-[11px] font-semibold transition sm:flex-row sm:gap-2 sm:px-3 sm:text-sm ${
                  activo
                    ? "bg-white text-brand-700 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icono size={17} />
                <span>{nombre}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <div className="p-4 sm:p-6">

        {/* 1. DATOS */}
        <section
          id="panel-datos"
          role="tabpanel"
          aria-labelledby="tab-datos"
          hidden={seccion !== "datos"}
          className="space-y-5"
        >
          <div>
            <h3 className="font-bold text-slate-900">Información principal</h3>
            <p className="mt-1 text-xs text-slate-500">
              Identificación, operaciones y precios.
            </p>
          </div>

          <div>
            <label htmlFor="titulo" className={clases.label}>
              Nombre del inmueble *
            </label>
            <input
              id="titulo"
              name="titulo"
              required
              maxLength={150}
              defaultValue={propiedad.titulo}
              className={clases.input}
              placeholder="Ej. Casa moderna en venta"
            />
          </div>

          <div>
            <label htmlFor="tipo" className={clases.label}>
              Tipo de inmueble *
            </label>
            <select
              id="tipo"
              name="tipo"
              required
              value={tipo}
              onChange={e => setTipo(e.target.value)}
              className={clases.input}
            >
              {TIPOS.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {/* OPERACIONES */}
          <div className="space-y-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Operaciones *</h4>
              <p className="mt-1 text-xs text-slate-500">
                Marca las que ofrece el inmueble y elige la principal.
              </p>
            </div>

            {OPERACIONES.map(op => {
              const e = ops[op.value];
              return (
                <div
                  key={op.value}
                  className={`rounded-xl border p-3 sm:p-4 ${
                    e.incluida ? "border-brand-300 bg-brand-50/30" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={e.incluida}
                        onChange={ev => alternarIncluida(op.value, ev.target.checked)}
                      />
                      {op.label}
                    </label>

                    {e.incluida && (
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <input
                          type="radio"
                          name="operacion_principal"
                          checked={principal === op.value}
                          onChange={() => setPrincipal(op.value)}
                        />
                        Principal
                      </label>
                    )}
                  </div>

                  {e.incluida && (
                    <div className="mt-3 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor={`precio-${op.value}`} className={clases.label}>
                            Precio *
                          </label>
                          <input
                            id={`precio-${op.value}`}
                            type="number"
                            inputMode="decimal"
                            min="0.01"
                            step="0.01"
                            value={e.precio}
                            onChange={ev => cambiarOp(op.value, { precio: ev.target.value })}
                            className={clases.input}
                            placeholder="0.00"
                          />
                        </div>

                        <div>
                          <label htmlFor={`moneda-${op.value}`} className={clases.label}>
                            Moneda *
                          </label>
                          <select
                            id={`moneda-${op.value}`}
                            value={e.moneda}
                            onChange={ev => cambiarOp(op.value, { moneda: ev.target.value })}
                            className={clases.input}
                          >
                            <option value="BOB">Bolivianos (Bs)</option>
                            <option value="USD">Dólares (USD)</option>
                          </select>
                        </div>
                      </div>

                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <input
                          type="checkbox"
                          checked={e.activa}
                          onChange={ev => cambiarOp(op.value, { activa: ev.target.checked })}
                        />
                        Operación activa
                      </label>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {op.condiciones.map(def => (
                          <CampoDinamico
                            key={def.key}
                            id={`cond-${op.value}-${def.key}`}
                            def={def}
                            valor={e.condiciones[def.key] ?? aTexto(def, null)}
                            onChange={v => cambiarCondicion(op.value, def.key, v)}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div>
            <label htmlFor="descripcion" className={clases.label}>
              Descripción
            </label>
            <textarea
              id="descripcion"
              name="descripcion"
              rows={5}
              maxLength={4000}
              defaultValue={propiedad.descripcion ?? ""}
              className={clases.input}
              placeholder="Describe las características y ventajas del inmueble..."
            />
          </div>

          {modo === "admin" && (
            <div>
              <label htmlFor="proyecto_id" className={clases.label}>
                Proyecto (opcional)
              </label>
              <select
                id="proyecto_id"
                name="proyecto_id"
                defaultValue={propiedad.proyecto_id || ""}
                className={clases.input}
              >
                <option value="">Sin proyecto</option>
                {proyectos.map(p => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </div>
          )}

          <AsistenteGemini
            propiedadId={propiedad.id}
            modo={modo}
            formRef={formRef}
          />
        </section>

        {/* 2. UBICACIÓN */}
        <section
          id="panel-ubicacion"
          role="tabpanel"
          aria-labelledby="tab-ubicacion"
          hidden={seccion !== "ubicacion"}
          className="space-y-5"
        >
          <div>
            <h3 className="font-bold text-slate-900">Ubicación del inmueble</h3>
            <p className="mt-1 text-xs text-slate-500">
              Información geográfica y dirección.
            </p>
          </div>

          <SelectorUbicacion
            inicial={{
              departamento: propiedad.departamento,
              ciudad: propiedad.ciudad,
              zona: propiedad.zona,
              direccion_privada: propiedad.direccion_privada,
              geo_place_id: propiedad.geo_place_id,
              latitud: propiedad.latitud,
              longitud: propiedad.longitud
            }}
            modo={modo}
          />
        </section>

        {/* 3. CARACTERÍSTICAS */}
        <section
          id="panel-detalles"
          role="tabpanel"
          aria-labelledby="tab-detalles"
          hidden={seccion !== "detalles"}
          className="space-y-5"
        >
          <div>
            <h3 className="font-bold text-slate-900">
              Características: {tipo}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Los campos cambian según el tipo de inmueble.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {defsColumnas.map(def => (
              <div key={tipo + def.key}>
                <label htmlFor={def.key} className={clases.label}>
                  {def.label}{def.unidad ? ` (${def.unidad})` : ""}
                </label>
                <input
                  id={def.key}
                  name={def.key}
                  type="number"
                  min="0"
                  step={def.decimales > 0 ? "0.01" : "1"}
                  defaultValue={propiedad[def.key] ?? ""}
                  className={clases.input}
                  placeholder="0"
                />
              </div>
            ))}
          </div>

          {defsDetalle.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {defsDetalle.map(def => (
                <CampoDinamico
                  key={tipo + def.key}
                  id={`det-${def.key}`}
                  def={def}
                  valor={aTexto(def, detalle[def.key])}
                  onChange={v => setDetalle(prev => ({ ...prev, [def.key]: v }))}
                />
              ))}
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <FiInfo className="mt-0.5 shrink-0" size={16} />
            <p>
              Las superficies se expresan en metros cuadrados.
              Puedes dejar vacíos los campos que no correspondan.
            </p>
          </div>
        </section>

        {/* 4. PUBLICACIÓN */}
        <section
          id="panel-estado"
          role="tabpanel"
          aria-labelledby="tab-estado"
          hidden={seccion !== "estado"}
          className="space-y-5"
        >
          <div>
            <h3 className="font-bold text-slate-900">
              Publicación y situación comercial
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Controla la visibilidad y disponibilidad del inmueble.
            </p>
          </div>

          <div>
            <label htmlFor="estado_publicacion" className={clases.label}>
              Estado de publicación *
            </label>
            <select
              id="estado_publicacion"
              name="estado_publicacion"
              required
              defaultValue={propiedad.estado_publicacion}
              className={clases.input}
            >
              <option value="borrador">Borrador</option>
              <option value="pendiente">Pendiente</option>
              <option value="publicada">Publicada</option>
              <option value="oculta">Oculta</option>
            </select>
          </div>

          <div>
            <label htmlFor="estado_comercial" className={clases.label}>
              Estado comercial *
            </label>
            <select
              id="estado_comercial"
              name="estado_comercial"
              required
              defaultValue={propiedad.estado_comercial}
              className={clases.input}
            >
              <option value="disponible">Disponible</option>
              <option value="reservada">Reservada</option>
              <option value="vendida">Vendida</option>
              <option value="alquilada">Alquilada</option>
              <option value="anticretada">Anticretada</option>
              <option value="retirada">Retirada</option>
            </select>
          </div>
        </section>

      </div>

      <footer className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        {error && (
          <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          <Link
            href={`${modo === "agente" ? "/agente/propiedades" : "/admin/propiedades"}?ficha=${propiedad.id}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FiArrowLeft size={17} />
            <span>Volver</span>
          </Link>

          <button
            type="submit"
            disabled={guardando}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiSave size={17} />
            {guardando ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </footer>
      <AvisoCambios />
    </form>
  );
}
