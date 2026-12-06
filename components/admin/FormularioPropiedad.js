"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { subirFotosPropiedad } from "@/lib/subir-fotos-cliente";
import SelectorUbicacion from "@/components/admin/SelectorUbicacion";
import AvisoCambios from "@/components/AvisoCambios";
import { toast } from "sonner";
import {
  CAMPOS_POR_TIPO,
  OPERACIONES,
  RANGOS_COLUMNAS
} from "@/lib/tipos-propiedad";

const clases = {
  input: "input",
  label: "mb-2 block text-sm font-medium text-slate-700"
};

// =====================================================
// CAMPO DINAMICO
// =====================================================

function CampoDinamico({ def, id, value, onChange }) {
  const etiqueta = def.unidad
    ? `${def.label} (${def.unidad})`
    : def.label;

  const paso = def.decimales > 0
    ? 1 / (10 ** def.decimales)
    : 1;

  return (
    <div className="min-w-0">
      <label htmlFor={id} className={clases.label}>
        {etiqueta}
        {def.obligatorio ? " *" : ""}
      </label>

      {def.tipo === "numero" && (
        <input
          id={id}
          type="number"
          min={def.min ?? 0}
          max={def.max}
          step={paso}
          inputMode="decimal"
          required={Boolean(def.obligatorio)}
          value={value ?? ""}
          onChange={e => onChange(e.target.value)}
          className={clases.input}
        />
      )}

      {def.tipo === "texto" && (
        def.maxLength > 300 ? (
          <textarea
            id={id}
            rows={3}
            maxLength={def.maxLength}
            required={Boolean(def.obligatorio)}
            value={value ?? ""}
            onChange={e => onChange(e.target.value)}
            className={clases.input}
          />
        ) : (
          <input
            id={id}
            type="text"
            maxLength={def.maxLength}
            required={Boolean(def.obligatorio)}
            value={value ?? ""}
            onChange={e => onChange(e.target.value)}
            className={clases.input}
          />
        )
      )}

      {def.tipo === "si_no" && (
        <select
          id={id}
          value={value ?? ""}
          required={Boolean(def.obligatorio)}
          onChange={e => onChange(e.target.value)}
          className={clases.input}
        >
          <option value="">No especificado</option>
          <option value="true">Sí</option>
          <option value="false">No</option>
        </select>
      )}

      {def.tipo === "lista" && !def.multiple && (
        <select
          id={id}
          value={value ?? ""}
          required={Boolean(def.obligatorio)}
          onChange={e => onChange(e.target.value)}
          className={clases.input}
        >
          <option value="">Seleccionar</option>
          {def.opciones.map(opcion => (
            <option key={opcion} value={opcion}>
              {opcion}
            </option>
          ))}
        </select>
      )}

      {def.tipo === "lista" && def.multiple && (
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-3">
          {def.opciones.map(opcion => {
            const seleccionados = Array.isArray(value) ? value : [];

            return (
              <label
                key={opcion}
                className="flex items-center gap-2 text-sm text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={seleccionados.includes(opcion)}
                  onChange={e => {
                    onChange(
                      e.target.checked
                        ? [...seleccionados, opcion]
                        : seleccionados.filter(v => v !== opcion)
                    );
                  }}
                />
                {opcion}
              </label>
            );
          })}
        </div>
      )}

      {def.nota && (
        <p className="mt-1 text-xs text-amber-700">
          {def.nota}
        </p>
      )}
    </div>
  );
}

// =====================================================
// CAMPO VINCULADO A COLUMNA EXISTENTE
// =====================================================

function normalizarNumero(valor) {
  return String(valor || "")
    .trim()
    .replace(/\s+/g, "")
    .replace(",", ".");
}

function CampoColumna({ def, tipo }) {
  const rango = RANGOS_COLUMNAS[tipo]?.[def.key];

  // Enteros con rango definido: selector.
  if (rango) {
    const [desde, hasta] = rango;
    const opciones = Array.from(
      { length: hasta - desde + 1 },
      (_, indice) => desde + indice
    );

    return (
      <div>
        <label htmlFor={def.key} className={clases.label}>
          {def.label}
        </label>

        <select
          id={def.key}
          name={def.key}
          defaultValue=""
          className={clases.input}
        >
          <option value="">No especificado</option>

          {opciones.map(numero => (
            <option key={numero} value={String(numero)}>
              {numero}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const esDecimal = def.decimales > 0;

  return (
    <div>
      <label htmlFor={def.key} className={clases.label}>
        {def.label}
        {def.unidad ? ` (${def.unidad})` : ""}
      </label>

      <input
        id={def.key}
        name={def.key}
        type="text"
        inputMode={esDecimal ? "decimal" : "numeric"}
        autoComplete="off"
        required={Boolean(def.obligatorio)}
        className={clases.input}
        placeholder={esDecimal ? "Ej. 85.5" : "0"}
        onBlur={evento => {
          evento.target.value = normalizarNumero(evento.target.value);
        }}
      />

      {esDecimal && (
        <p className="mt-1 text-xs text-slate-500">
          Solo números, hasta 2 decimales. Ej. 85.5
        </p>
      )}
    </div>
  );
}

// =====================================================
// FORMULARIO PRINCIPAL
// =====================================================

export default function FormularioPropiedad({ proyectos = [] }) {
  const router = useRouter();

  const fotosRef = useRef(null);
  const formRef = useRef(null);
  const pendientesRef = useRef([]);

  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [propiedadId, setPropiedadId] = useState(null);

  const [archivos, setArchivos] = useState([]);
  const [miniaturas, setMiniaturas] = useState([]);
  const [portadaIndex, setPortadaIndex] = useState(0);

  const [tipo, setTipo] = useState("");
  const [detalle, setDetalle] = useState({});

  const [operaciones, setOperaciones] = useState([]);
  const [nuevaOperacion, setNuevaOperacion] = useState("");

  useEffect(() => {
    const urls = archivos.map(archivo =>
      URL.createObjectURL(archivo)
    );

    setMiniaturas(urls);

    return () => {
      urls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [archivos]);

  const campos = CAMPOS_POR_TIPO[tipo] || [];

  const camposColumnas = campos.filter(
    def => def.columna
  );

  const camposDetalle = campos.filter(
    def => !def.columna
  );

  // ===================================================
  // OPERACIONES
  // ===================================================

  function agregarOperacion() {
    if (!nuevaOperacion || operaciones.length >= 3) return;

    if (operaciones.some(
      op => op.tipo_operacion === nuevaOperacion
    )) {
      return;
    }

    setOperaciones(prev => [
      ...prev,
      {
        tipo_operacion: nuevaOperacion,
        precio: "",
        moneda: "",
        es_principal: prev.length === 0,
        activa: true,
        condiciones: {}
      }
    ]);

    setNuevaOperacion("");
  }

  function eliminarOperacion(index) {
    setOperaciones(prev => {
      const eliminada = prev[index];
      const restantes = prev.filter((_, i) => i !== index);

      if (
        eliminada?.es_principal &&
        restantes.length > 0
      ) {
        restantes[0] = {
          ...restantes[0],
          es_principal: true
        };
      }

      return restantes;
    });
  }

  function actualizarOperacion(index, campo, valor) {
    setOperaciones(prev =>
      prev.map((op, i) =>
        i === index
          ? { ...op, [campo]: valor }
          : op
      )
    );
  }

  function seleccionarPrincipal(index) {
    setOperaciones(prev =>
      prev.map((op, i) => ({
        ...op,
        es_principal: i === index
      }))
    );
  }

  function actualizarCondicion(index, campo, valor) {
    setOperaciones(prev =>
      prev.map((op, i) =>
        i === index
          ? {
              ...op,
              condiciones: {
                ...op.condiciones,
                [campo]: valor
              }
            }
          : op
      )
    );
  }

  function actualizarDetalle(campo, valor) {
    setDetalle(prev => ({
      ...prev,
      [campo]: valor
    }));
  }

  // ===================================================
  // ENVIO
  // ===================================================

  async function enviar(evento) {
    evento.preventDefault();

    if (guardando) return;

    setError("");

    if (!propiedadId && operaciones.length === 0) {
      setError("Agrega al menos una operación comercial.");
      return;
    }

    const formatos = new Set([
      "image/jpeg",
      "image/png",
      "image/webp"
    ]);

    const imagenesInvalidas = archivos.some(archivo =>
      !formatos.has(archivo.type) ||
      archivo.size < 1 ||
      archivo.size > 3 * 1024 * 1024
    );

    if (archivos.length > 15 || imagenesInvalidas) {
      setError(
        "Selecciona hasta 15 fotografías JPG, PNG o WebP, de máximo 3 MB cada una."
      );
      return;
    }

    setGuardando(true);

    try {
      let id = propiedadId;

      if (!id) {
        const datos = Object.fromEntries(
          new FormData(evento.currentTarget).entries()
        );

        datos.tipo = tipo;
        datos.operaciones = operaciones;
        datos.detalle = detalle;

        const respuesta = await fetch(
          "/api/admin/propiedades",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify(datos)
          }
        );

        const resultado = await respuesta.json();

        if (!respuesta.ok || !resultado.id) {
          throw new Error(
            resultado.error || "No se pudo guardar la propiedad"
          );
        }

        id = String(resultado.id);
        setPropiedadId(id);

        const elegidas = Array.from(
          fotosRef.current?.files || []
        );

        const portada = elegidas[portadaIndex];

        pendientesRef.current = portada
          ? [
              portada,
              ...elegidas.filter(
                (_, indice) => indice !== portadaIndex
              )
            ]
          : [];
      }

      if (pendientesRef.current.length > 0) {
        const { pendientes } = await subirFotosPropiedad(
          id,
          pendientesRef.current
        );

        pendientesRef.current = pendientes;

        formRef.current?.dispatchEvent(
          new Event("guardado")
        );

        if (pendientes.length > 0) {
          setError(
            `Propiedad ${id} guardada. Faltan ${pendientes.length} fotografías. Pulsa Reintentar fotos.`
          );
          return;
        }
      }

      toast.success("Propiedad creada");

      formRef.current?.dispatchEvent(
        new Event("guardado")
      );

      router.push(`/admin/propiedades/${id}`);
      router.refresh();

    } catch (fallo) {
      const mensaje = fallo instanceof Error
        ? fallo.message
        : "Error al guardar la propiedad";

      toast.error(mensaje);
      setError(mensaje);

    } finally {
      setGuardando(false);
    }
  }

  // ===================================================
  // INTERFAZ
  // ===================================================

  return (
    <form
      ref={formRef}
      onSubmit={enviar}
      className="space-y-5"
    >
      <AvisoCambios />

      {/* IDENTIFICACION */}

      <section className="space-y-4">
        <h3 className="font-bold text-slate-900">
          Información principal
        </h3>

        <div>
          <label htmlFor="titulo" className={clases.label}>
            Título de la propiedad *
          </label>

          <input
            id="titulo"
            name="titulo"
            required
            maxLength={150}
            placeholder="Ej. Casa moderna en Equipetrol"
            className={clases.input}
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
            disabled={Boolean(propiedadId)}
            onChange={e => {
              setTipo(e.target.value);
              setDetalle({});
            }}
            className={clases.input}
          >
            <option value="">Seleccionar tipo</option>

            {Object.keys(CAMPOS_POR_TIPO).map(nombre => (
              <option key={nombre} value={nombre}>
                {nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="descripcion" className={clases.label}>
            Descripción
          </label>

          <textarea
            id="descripcion"
            name="descripcion"
            rows={4}
            maxLength={4000}
            placeholder="Describe las características del inmueble"
            className={clases.input}
          />
        </div>
      </section>

      {/* OPERACIONES COMERCIALES */}

      <section className="space-y-4 rounded-xl border border-slate-200 p-4">
        <div>
          <h3 className="font-bold text-slate-900">
            Operaciones comerciales
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Un inmueble puede ofrecerse en venta, alquiler y anticrético.
            Cada operación tiene su propio precio y condiciones.
          </p>
        </div>

        {operaciones.map((op, index) => {
          const definicion = OPERACIONES.find(
            item => item.value === op.tipo_operacion
          );

          if (!definicion) return null;

          return (
            <div
              key={op.tipo_operacion}
              className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900">
                  {definicion.label}
                </h4>

                <button
                  type="button"
                  onClick={() => eliminarOperacion(index)}
                  disabled={Boolean(propiedadId)}
                  className="text-sm font-semibold text-red-600 hover:text-red-800"
                >
                  Eliminar
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={`precio-${index}`}
                    className={clases.label}
                  >
                    Precio *
                  </label>

                  <input
                    id={`precio-${index}`}
                    type="number"
                    min="0.01"
                    max="999999999999"
                    step="0.01"
                    required
                    value={op.precio}
                    disabled={Boolean(propiedadId)}
                    onChange={e =>
                      actualizarOperacion(
                        index,
                        "precio",
                        e.target.value
                      )
                    }
                    placeholder="Ej. 85000"
                    className={clases.input}
                  />
                </div>

                <div>
                  <label
                    htmlFor={`moneda-${index}`}
                    className={clases.label}
                  >
                    Moneda *
                  </label>

                  <select
                    id={`moneda-${index}`}
                    required
                    value={op.moneda}
                    disabled={Boolean(propiedadId)}
                    onChange={e =>
                      actualizarOperacion(
                        index,
                        "moneda",
                        e.target.value
                      )
                    }
                    className={clases.input}
                  >
                    <option value="">Seleccionar</option>
                    <option value="BOB">Bolivianos (Bs)</option>
                    <option value="USD">Dólares (USD)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <h5 className="text-sm font-semibold text-slate-800">
                  Condiciones de la operación
                </h5>

                {definicion.condiciones.map(def => (
                  <CampoDinamico
                    key={def.key}
                    id={`op-${index}-${def.key}`}
                    def={def}
                    value={op.condiciones[def.key]}
                    onChange={valor =>
                      actualizarCondicion(
                        index,
                        def.key,
                        valor
                      )
                    }
                  />
                ))}
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white p-3 text-sm">
                <input
                  type="radio"
                  name="operacion_principal"
                  checked={op.es_principal}
                  disabled={Boolean(propiedadId)}
                  onChange={() => seleccionarPrincipal(index)}
                />

                <span className="font-medium">
                  Establecer como operación principal
                </span>
              </label>
            </div>
          );
        })}

        {!propiedadId && operaciones.length < 3 && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={nuevaOperacion}
              onChange={e => setNuevaOperacion(e.target.value)}
              className={clases.input}
            >
              <option value="">Seleccionar operación</option>

              {OPERACIONES.filter(op =>
                !operaciones.some(
                  existente =>
                    existente.tipo_operacion === op.value
                )
              ).map(op => (
                <option key={op.value} value={op.value}>
                  {op.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={agregarOperacion}
              disabled={!nuevaOperacion}
              className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              Agregar operación
            </button>
          </div>
        )}

        {operaciones.length === 0 && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            Debes agregar al menos una operación comercial.
          </p>
        )}

        {operaciones.length > 0 &&
          !operaciones.some(op => op.es_principal) && (
            <p className="text-sm text-red-600">
              Selecciona una operación principal.
            </p>
          )}
      </section>

      {/* PROYECTO */}

      {proyectos.length > 0 && (
        <div>
          <label htmlFor="proyecto_id" className={clases.label}>
            Proyecto (opcional)
          </label>

          <select
            id="proyecto_id"
            name="proyecto_id"
            defaultValue=""
            className={clases.input}
          >
            <option value="">Sin proyecto</option>

            {proyectos.map(p => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* UBICACION */}

      <SelectorUbicacion />

      {/* CARACTERISTICAS EN COLUMNAS EXISTENTES */}

      <section className="space-y-4 rounded-xl border border-slate-200 p-4">
        <div>
          <h3 className="font-bold text-slate-900">
            Características del inmueble
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Los campos cambian automáticamente según el tipo de inmueble.
          </p>
        </div>

        {!tipo && (
          <p className="text-sm text-slate-500">
            Selecciona primero el tipo de inmueble.
          </p>
        )}

        {tipo && campos.length === 0 && (
          <p className="text-sm text-slate-500">
            Este tipo todavía no tiene características específicas configuradas.
          </p>
        )}

        {camposColumnas.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {camposColumnas.map(def => (
              <CampoColumna
                key={`${tipo}-${def.key}`}
                def={def}
                tipo={tipo}
              />
            ))}
          </div>
        )}

        {camposDetalle.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {camposDetalle.map(def => (
              <CampoDinamico
                key={def.key}
                id={`detalle-${def.key}`}
                def={def}
                value={detalle[def.key]}
                onChange={valor =>
                  actualizarDetalle(def.key, valor)
                }
              />
            ))}
          </div>
        )}

        {tipo && campos.some(
          def => def.unidad === "m²"
        ) && (
          <p className="text-xs text-slate-500">
            Las superficies se expresan en metros cuadrados.
          </p>
        )}
      </section>

      {/* FOTOGRAFIAS */}

      <section className="space-y-3">
        <h3 className="font-bold text-slate-900">
          Fotografías de la propiedad
        </h3>

        <input
          ref={fotosRef}
          id="fotos"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={guardando || Boolean(propiedadId)}
          onChange={evento => {
            setArchivos(
              Array.from(evento.target.files || [])
            );
            setPortadaIndex(0);
          }}
          className="w-full rounded-xl border border-slate-300 p-3"
        />

        <p className="text-xs text-slate-500">
          Hasta 15 fotografías JPG, PNG o WebP.
          Máximo 3 MB por fotografía.
        </p>

        {miniaturas.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {miniaturas.map((src, indice) => (
              <label
                key={src}
                className="cursor-pointer rounded-xl border border-slate-200 p-2"
              >
                <Image
                  src={src}
                  alt={`Fotografía ${indice + 1}`}
                  width={200}
                  height={140}
                  unoptimized
                  className="h-28 w-full rounded-lg object-cover"
                />

                <span className="mt-2 flex items-center gap-2 text-xs">
                  <input
                    type="radio"
                    checked={portadaIndex === indice}
                    onChange={() => setPortadaIndex(indice)}
                    disabled={guardando || Boolean(propiedadId)}
                  />
                  Elegir portada
                </span>
              </label>
            ))}
          </div>
        )}
      </section>

      <p className="text-sm text-slate-500">
        {propiedadId
          ? `Propiedad ${propiedadId} guardada. Solo faltan fotografías pendientes.`
          : "La propiedad se registrará como publicada y disponible."}
      </p>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={guardando}
        className="w-full rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
      >
        {guardando
          ? "Procesando..."
          : propiedadId
            ? "Reintentar fotografías"
            : "Guardar propiedad"}
      </button>
    </form>
  );
}
