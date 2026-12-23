"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LuCircleCheck, LuImage, LuX } from "react-icons/lu";
import { TIPOS } from "@/lib/tipos-propiedad";
import { DEPARTAMENTOS } from "@/lib/captacion-opciones";
import { normalizarNumero } from "@/lib/normalizar-numero";
import { subirFotosPropiedad } from "@/lib/fotos/subir-desde-navegador";
import { EMPRESA } from "@/lib/empresa";

const MAX_FOTOS = 8;

const OPERACIONES = [
  ["venta", "Vender"],
  ["alquiler", "Alquilar"],
  ["anticretico", "Anticrético"]
];

const NOMBRE_TIPO = { Galpon: "Galpón" };

// Tipos sin ambientes interiores.
const SIN_AMBIENTES = new Set(["Terreno"]);

function numero(valor) {
  const limpio = normalizarNumero(valor);
  return limpio === "" ? null : Number(limpio);
}

function Opciones({ nombre, opciones, valor, cambiar }) {
  return (
    <div role="radiogroup" aria-label={nombre} className="flex flex-wrap gap-2">
      {opciones.map(([v, etiqueta]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={valor === v}
          onClick={() => cambiar(v)}
          className={valor === v ? "chip-activo !px-4 !py-2 !text-sm" : "chip !px-4 !py-2 !text-sm"}
        >
          {etiqueta}
        </button>
      ))}
    </div>
  );
}

export default function FormularioPublicar({ nombre, email }) {
  const [tipo, setTipo] = useState("Casa");
  const [operacion, setOperacion] = useState("venta");
  const [moneda, setMoneda] = useState("USD");
  const [fotos, setFotos] = useState([]);
  const [estado, setEstado] = useState("formulario");
  const [mensaje, setMensaje] = useState("");
  const [campoError, setCampoError] = useState("");
  const [enviada, setEnviada] = useState(null);

  // Libera las vistas previas al salir de la pagina.
  const fotosRef = useRef(fotos);
  fotosRef.current = fotos;
  useEffect(() => () => fotosRef.current.forEach(f => URL.revokeObjectURL(f.url)), []);

  function agregarFotos(evento) {
    const nuevas = Array.from(evento.target.files || [])
      .filter(f => f.type.startsWith("image/"))
      .slice(0, MAX_FOTOS - fotos.length)
      .map(archivo => ({ archivo, url: URL.createObjectURL(archivo) }));
    setFotos(actuales => [...actuales, ...nuevas]);
    evento.target.value = "";
  }

  function quitarFoto(indice) {
    URL.revokeObjectURL(fotos[indice].url);
    setFotos(actuales => actuales.filter((_, i) => i !== indice));
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (estado === "enviando") return;

    const f = new FormData(evento.currentTarget);
    const ambientes = !SIN_AMBIENTES.has(tipo);

    const datos = {
      tipo,
      tipo_operacion: operacion,
      moneda,
      precio: numero(f.get("precio")),
      departamento: f.get("departamento"),
      ciudad: String(f.get("ciudad") || ""),
      zona: String(f.get("zona") || ""),
      direccion: String(f.get("direccion") || ""),
      dormitorios: ambientes ? numero(f.get("dormitorios")) : null,
      banos: ambientes ? numero(f.get("banos")) : null,
      parqueos: ambientes ? numero(f.get("parqueos")) : null,
      superficie_terreno_m2: numero(f.get("superficie_terreno_m2")),
      superficie_construida_m2: ambientes ? numero(f.get("superficie_construida_m2")) : null,
      descripcion: String(f.get("descripcion") || ""),
      telefono: String(f.get("telefono") || ""),
      acepta: f.get("acepta") === "si"
    };

    setEstado("enviando");
    setMensaje("");
    setCampoError("");

    try {
      const respuesta = await fetch("/api/cliente/propiedades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
      });
      const r = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        setCampoError(r.campo || "");
        throw new Error(r.error || "No se pudo enviar. Intenta de nuevo.");
      }

      let fotosFallidas = 0;

      if (fotos.length) {
        setMensaje(`Subiendo fotos (0 de ${fotos.length})...`);
        const resultado = await subirFotosPropiedad(r.id, fotos.map(x => x.archivo), {
          modo: "propietario",
          alProgreso: ({ actual, total }) => setMensaje(`Subiendo fotos (${actual} de ${total})...`)
        });
        fotosFallidas = resultado?.pendientes?.length || 0;
      }

      setEnviada({ id: r.id, fotosFallidas });
      setEstado("listo");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (fallo) {
      setMensaje(fallo instanceof Error ? fallo.message : "No se pudo enviar.");
      setEstado("formulario");
    }
  }

  if (estado === "listo") {
    return (
      <section className="card space-y-3 text-center">
        <LuCircleCheck className="mx-auto text-emerald-500" size={44} aria-hidden="true" />
        <h2 className="font-display text-xl font-bold text-slate-900">¡Recibimos tu propiedad!</h2>
        <p className="text-sm text-slate-600">
          Un asesor te contactará para verificarla. Puedes seguir su estado en tu portal.
        </p>
        {enviada?.fotosFallidas > 0 && (
          <p className="alert alert-warn text-left">
            {enviada.fotosFallidas} foto(s) no se pudieron subir. El asesor las tomará en la visita.
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/cliente" className="btn-primary px-6">Ver mis propiedades</Link>
          <button type="button" onClick={() => location.reload()} className="btn-ghost px-6">
            Publicar otra
          </button>
        </div>
      </section>
    );
  }

  const ambientes = !SIN_AMBIENTES.has(tipo);
  const invalido = campo => (campoError === campo ? "true" : undefined);
  const ocupado = estado === "enviando";

  return (
    <form onSubmit={enviar} className="space-y-5">
      <p className="text-sm text-slate-600">
        Hola <strong>{nombre}</strong> ({email}). Completa los datos de tu inmueble:
      </p>

      <section className="card space-y-4">
        <h2 className="font-display font-bold text-slate-900">1. ¿Qué quieres hacer?</h2>
        <Opciones nombre="Operación" opciones={OPERACIONES} valor={operacion} cambiar={setOperacion} />

        <div>
          <p className="label">Tipo de inmueble</p>
          <Opciones
            nombre="Tipo de inmueble"
            opciones={TIPOS.map(t => [t, NOMBRE_TIPO[t] || t])}
            valor={tipo}
            cambiar={setTipo}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor="precio" className="label">Precio *</label>
            <input id="precio" name="precio" inputMode="decimal" required maxLength={20}
              placeholder="Ej: 120.000" className="input" aria-invalid={invalido("precio")} />
          </div>
          <div>
            <p className="label">Moneda</p>
            <Opciones nombre="Moneda" opciones={[["USD", "Dólares"], ["BOB", "Bolivianos"]]} valor={moneda} cambiar={setMoneda} />
          </div>
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="font-display font-bold text-slate-900">2. ¿Dónde está?</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="departamento" className="label">Departamento *</label>
            <select id="departamento" name="departamento" required defaultValue="Santa Cruz" className="input">
              {DEPARTAMENTOS.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ciudad" className="label">Ciudad *</label>
            <input id="ciudad" name="ciudad" required minLength={2} maxLength={80}
              placeholder="Ej: Santa Cruz de la Sierra" className="input" aria-invalid={invalido("ciudad")} />
          </div>
          <div>
            <label htmlFor="zona" className="label">Zona o barrio *</label>
            <input id="zona" name="zona" required minLength={2} maxLength={120}
              placeholder="Ej: Equipetrol" className="input" aria-invalid={invalido("zona")} />
          </div>
        </div>
        <div>
          <label htmlFor="direccion" className="label">Dirección exacta (opcional)</label>
          <input id="direccion" name="direccion" maxLength={200} className="input"
            placeholder="Calle y número. No se muestra al público." />
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="font-display font-bold text-slate-900">3. Características</h2>
        <div className={"grid gap-3 " + (ambientes ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-1 sm:grid-cols-2")}>
          {ambientes && [["dormitorios", "Dormitorios"], ["banos", "Baños"], ["parqueos", "Parqueos"]].map(([n, e]) => (
            <div key={n}>
              <label htmlFor={n} className="label">{e}</label>
              <input id={n} name={n} type="number" min={0} max={50} inputMode="numeric" className="input" />
            </div>
          ))}
          <div>
            <label htmlFor="superficie_terreno_m2" className="label">Terreno (m²)</label>
            <input id="superficie_terreno_m2" name="superficie_terreno_m2" inputMode="decimal" className="input" />
          </div>
          {ambientes && (
            <div>
              <label htmlFor="superficie_construida_m2" className="label">Construido (m²)</label>
              <input id="superficie_construida_m2" name="superficie_construida_m2" inputMode="decimal" className="input" />
            </div>
          )}
        </div>
        <div>
          <label htmlFor="descripcion" className="label">Descripción (opcional)</label>
          <textarea id="descripcion" name="descripcion" rows={3} maxLength={2000} className="input"
            placeholder="Lo más importante: estado, extras, documentos al día..." />
        </div>
      </section>

      <section className="card space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display font-bold text-slate-900">4. Fotos (opcional)</h2>
          <span className="text-xs text-slate-500">{fotos.length} de {MAX_FOTOS}</span>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {fotos.map((f, i) => (
            <div key={f.url} className="relative aspect-square overflow-hidden rounded-xl bg-slate-100">
              <img src={f.url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
              <button type="button" onClick={() => quitarFoto(i)} aria-label={`Quitar foto ${i + 1}`}
                className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white">
                <LuX size={12} />
              </button>
            </div>
          ))}
          {fotos.length < MAX_FOTOS && (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 text-slate-400 hover:border-brand-400 hover:text-brand-600">
              <LuImage size={20} aria-hidden="true" />
              <span className="text-[10px] font-semibold">Agregar</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={agregarFotos} className="sr-only" />
            </label>
          )}
        </div>
        <p className="text-xs text-slate-500">Si no tienes fotos buenas, el asesor las tomará en la visita.</p>
      </section>

      <section className="card space-y-4">
        <h2 className="font-display font-bold text-slate-900">5. Contacto</h2>
        <div>
          <label htmlFor="telefono" className="label">Teléfono o WhatsApp *</label>
          <input id="telefono" name="telefono" type="tel" required maxLength={25}
            placeholder="Ej: 70012345" className="input" aria-invalid={invalido("telefono")} />
        </div>
        <label className="flex items-start gap-3 text-sm text-slate-700">
          <input type="checkbox" name="acepta" value="si" required className="mt-0.5 h-5 w-5 shrink-0 rounded" />
          <span>
            Acepto que {EMPRESA.nombre} me contacte para verificar la propiedad y acordar las
            condiciones de venta o alquiler.
          </span>
        </label>
      </section>

      {mensaje && (
        <p role={ocupado ? "status" : "alert"} className={"alert " + (ocupado ? "alert-info" : "alert-warn")}>
          {mensaje}
        </p>
      )}

      <button type="submit" disabled={ocupado} className="btn-primary w-full py-3.5 text-base">
        {ocupado ? "Enviando..." : "Enviar para revisión"}
      </button>
    </form>
  );
}
