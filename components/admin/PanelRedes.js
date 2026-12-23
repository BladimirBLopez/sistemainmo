"use client";

// Publicar en redes: 1) diseño, 2) texto con IA, 3) dónde publicar.
// Un solo botón publica en Facebook e Instagram a la vez.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import HojaInferior from "@/components/HojaInferior";
import GeneradorVideo from "./GeneradorVideo";
import { EMPRESA } from "@/lib/empresa";

const FORMATOS = [["feed", "Post 4:5"], ["historia", "Historia 9:16"]];
const PLANTILLAS = [["1", "Clásica"], ["2", "Collage"], ["3", "Minimal"]];
const REDES = [["facebook", "Facebook"], ["instagram", "Instagram"]];
const TONOS = [["cercano", "Cercano"], ["formal", "Formal"], ["urgente", "Urgente"]];
const NOMBRE_RED = { facebook: "Facebook", instagram: "Instagram" };
const NOMBRE_FORMATO = { feed: "Post", historia: "Historia" };
const ASPECTO = { feed: "4 / 5", historia: "9 / 16" };
const LIMITE = { facebook: 5000, instagram: 2200 };

async function aJpeg(png) {
  const bmp = await createImageBitmap(png);
  const lienzo = document.createElement("canvas");
  lienzo.width = bmp.width;
  lienzo.height = bmp.height;
  const ctx = lienzo.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(bmp, 0, 0);
  if (bmp.close) bmp.close();
  return new Promise((resolve, reject) =>
    lienzo.toBlob(
      b => (b ? resolve(b) : reject(new Error("No se pudo convertir la imagen."))),
      "image/jpeg",
      0.92
    )
  );
}

function Seccion({ numero, titulo, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-xs text-white">
          {numero}
        </span>
        {titulo}
      </p>
      {children}
    </section>
  );
}

export default function PanelRedes({ propiedadId, modo = "admin", alCerrar }) {
  const api = modo === "agente" ? "/api/agente/propiedades" : "/api/admin/propiedades";
  const esAdmin = modo === "admin";

  const [formato, setFormato] = useState("feed");
  const [plantilla, setPlantilla] = useState("1");
  const [intento, setIntento] = useState(0);
  const [cargandoImg, setCargandoImg] = useState(true);
  const [blob, setBlob] = useState(null);
  const [vista, setVista] = useState("");

  const [pestana, setPestana] = useState("facebook");
  const [textos, setTextos] = useState({ facebook: "", instagram: "" });
  const [tono, setTono] = useState("cercano");
  const [generando, setGenerando] = useState("");

  const [destinos, setDestinos] = useState({ facebook: true, instagram: true });
  const [conHistoria, setConHistoria] = useState(false);
  const [trabajando, setTrabajando] = useState("");
  const [resultados, setResultados] = useState([]);
  const [listo, setListo] = useState(false);

  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  const nombre = f => "bolivia-market-" + propiedadId + "-" + f + ".jpg";
  const elegidos = REDES.map(([k]) => k).filter(k => destinos[k]);

  const obtenerDiseno = useCallback(async (f, signal) => {
    const r = await fetch(
      api + "/" + propiedadId + "/diseno?formato=" + f + "&plantilla=" + plantilla,
      { cache: "no-store", signal }
    );
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      throw new Error(d.error || "No se pudo generar la imagen.");
    }
    return aJpeg(await r.blob());
  }, [api, propiedadId, plantilla]);

  useEffect(() => {
    const ctl = new AbortController();
    let url = "";
    (async () => {
      setCargandoImg(true);
      setError("");
      setBlob(null);
      setVista("");
      try {
        const jpg = await obtenerDiseno(formato, ctl.signal);
        if (ctl.signal.aborted) return;
        url = URL.createObjectURL(jpg);
        setBlob(jpg);
        setVista(url);
      } catch (e) {
        if (e?.name !== "AbortError") setError(e?.message || "No se pudo generar la imagen.");
      } finally {
        if (!ctl.signal.aborted) setCargandoImg(false);
      }
    })();
    return () => {
      ctl.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [obtenerDiseno, formato, intento]);

  // Si cambia algo, se puede volver a publicar.
  useEffect(() => {
    setListo(false);
  }, [formato, plantilla, textos, destinos, conHistoria]);

  const cargarTextos = useCallback(async () => {
    try {
      const r = await fetch(api + "/" + propiedadId + "/marketing", { cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.textos) setTextos(t => ({ ...t, ...d.textos }));
    } catch {}
  }, [api, propiedadId]);

  useEffect(() => {
    cargarTextos();
  }, [cargarTextos]);

  async function generar(tipo = "nuevo") {
    if (generando) return;
    setGenerando(tipo);
    setError("");
    setAviso("");
    try {
      const r = await fetch(api + "/" + propiedadId + "/copys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tono,
          largo: tipo === "corto" ? "corto" : "normal",
          anterior: tipo === "otra" ? String(textos[pestana] || "").slice(0, 1500) : ""
        })
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.textos) throw new Error(d.error || "No se pudieron generar los textos.");
      setTextos(t => ({ ...t, ...d.textos }));
      setAviso("Textos listos. Revísalos antes de publicar.");
    } catch (e) {
      setError(e?.message || "No se pudieron generar los textos.");
    } finally {
      setGenerando("");
    }
  }

  function descargar() {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre(formato);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function compartir() {
    if (!blob) return;
    setAviso("");
    const archivo = new File([blob], nombre(formato), { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], text: textos[pestana] || "", title: EMPRESA.nombre });
      } catch (e) {
        if (e?.name !== "AbortError") setAviso("No se pudo compartir. Usa Descargar.");
      }
    } else {
      descargar();
      setAviso("Este navegador no permite compartir archivos; se descargó la imagen.");
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textos[pestana] || "");
      setAviso("Texto copiado.");
    } catch {
      setAviso("No se pudo copiar. Mantén presionado el texto para copiarlo.");
    }
  }

  async function guardarUno(red, f, imagen) {
    const fd = new FormData();
    fd.append("imagen", new File([imagen], nombre(f), { type: "image/jpeg" }));
    fd.append("plataforma", red);
    fd.append("formato", f);
    fd.append("texto", f === "historia" ? "" : (textos[red] || ""));
    const r = await fetch(api + "/" + propiedadId + "/marketing", { method: "POST", body: fd });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.id) throw new Error(d.error || "No se pudo guardar.");
    return String(d.id);
  }

  async function publicarUno(id) {
    const r = await fetch("/api/admin/marketing/contenidos/" + id + "/publicar", { method: "POST" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((d.error || "No se pudo publicar.") + " Quedó guardado en Marketing.");
    return d.url || "";
  }

  // accion: "publicar" | "borrador" | "aprobacion"
  async function ejecutar(accion) {
    if (trabajando || !blob) return;
    setError("");
    setAviso("");
    if (!elegidos.length) { setError("Elige al menos una red."); return; }
    if (formato === "feed") {
      const sinTexto = elegidos.filter(red => !String(textos[red] || "").trim());
      if (sinTexto.length) {
        setError("Falta el texto de " + sinTexto.map(r => NOMBRE_RED[r]).join(" y ") + ".");
        setPestana(sinTexto[0]);
        return;
      }
      const largo = elegidos.find(red => String(textos[red] || "").length > LIMITE[red]);
      if (largo) {
        setError("El texto de " + NOMBRE_RED[largo] + " supera " + LIMITE[largo] + " caracteres.");
        setPestana(largo);
        return;
      }
    }

    setTrabajando(accion);
    setResultados([]);
    const formatos = formato === "feed" && conHistoria ? ["feed", "historia"] : [formato];
    const lista = [];
    try {
      const imagenes = { [formato]: blob };
      if (formatos.includes("historia") && !imagenes.historia)
        imagenes.historia = await obtenerDiseno("historia");

      for (const f of formatos) {
        for (const red of elegidos) {
          const item = { clave: red + "-" + f, red, formato: f, ok: true, url: "", error: "" };
          try {
            const id = await guardarUno(red, f, imagenes[f]);
            if (accion === "publicar") item.url = await publicarUno(id);
          } catch (e) {
            item.ok = false;
            item.error = e?.message || "Error";
          }
          lista.push(item);
          setResultados([...lista]);
        }
      }

      const fallidos = lista.filter(x => !x.ok).length;
      if (!fallidos) setListo(true);
      setAviso(
        fallidos
          ? (lista.length - fallidos) + " de " + lista.length + " listos. Revisa los errores."
          : accion === "publicar" ? "¡Publicado!"
            : accion === "aprobacion" ? "Enviado al administrador para aprobación."
              : "Guardado como borrador en Marketing."
      );
    } catch (e) {
      setError(e?.message || "No se pudo completar.");
    } finally {
      setTrabajando("");
    }
  }

  const chip = activo =>
    "rounded-full px-3 py-1.5 text-sm font-semibold transition " +
    (activo ? "bg-brand-700 text-white" : "border border-slate-300 bg-white text-slate-700");

  const ocupado = !!trabajando;
  const texto = textos[pestana] || "";

  return (
    <HojaInferior
      titulo="Publicar en redes"
      alCerrar={alCerrar}
      acciones={
        esAdmin ? (
          <div className="flex gap-3">
            <button type="button" onClick={() => ejecutar("borrador")}
              disabled={!blob || ocupado || listo} className="btn-ghost flex-1 py-3">
              {trabajando === "borrador" ? "Guardando…" : "Guardar borrador"}
            </button>
            <button type="button" onClick={() => ejecutar("publicar")}
              disabled={!blob || ocupado || listo || !elegidos.length} className="btn-primary flex-[2] py-3">
              {trabajando === "publicar" ? "Publicando…" : listo ? "Publicado ✓" : "Publicar ahora"}
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => ejecutar("aprobacion")}
            disabled={!blob || ocupado || listo || !elegidos.length} className="btn-primary w-full py-3">
            {trabajando ? "Enviando…" : listo ? "Enviado ✓" : "Enviar para aprobación"}
          </button>
        )
      }
    >
      <div className="space-y-4">
        <Seccion numero="1" titulo="Diseño">
          <div className="mb-3 flex flex-wrap gap-2">
            {FORMATOS.map(([v, t]) => (
              <button key={v} type="button" onClick={() => setFormato(v)}
                disabled={ocupado} className={chip(formato === v)}>
                {t}
              </button>
            ))}
            <span className="mx-1 w-px self-stretch bg-slate-200" aria-hidden="true" />
            {PLANTILLAS.map(([v, t]) => (
              <button key={v} type="button" onClick={() => setPlantilla(v)}
                disabled={ocupado} className={chip(plantilla === v)}>
                {t}
              </button>
            ))}
          </div>

          {cargandoImg && (
            <div className="animate-pulse space-y-2">
              <div className="mx-auto h-64 rounded-xl bg-slate-200" style={{ aspectRatio: ASPECTO[formato] }} />
              <p className="text-center text-sm text-slate-500">Generando imagen…</p>
            </div>
          )}
          {vista && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={vista} alt={"Vista previa: " + NOMBRE_FORMATO[formato]}
              className="mx-auto max-h-[44dvh] w-auto max-w-full rounded-xl border border-slate-200 shadow" />
          )}

          <div className="mt-3 flex gap-2">
            <button type="button" onClick={descargar} disabled={!blob} className="btn-ghost flex-1 py-2 text-sm">
              Descargar
            </button>
            <button type="button" onClick={compartir} disabled={!blob} className="btn-ghost flex-1 py-2 text-sm">
              Compartir
            </button>
          </div>
        </Seccion>

        <GeneradorVideo api={api} propiedadId={propiedadId} texto={textos.instagram || ""} />

        <Seccion numero="2" titulo="Texto">
          {formato === "historia" ? (
            <p className="text-sm text-slate-600">
              Las historias se publican solo con la imagen, sin texto. Para publicar con texto, elige Post 4:5.
            </p>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Tono:</span>
                {TONOS.map(([v, t]) => (
                  <button key={v} type="button" onClick={() => setTono(v)} className={chip(tono === v)}>
                    {t}
                  </button>
                ))}
              </div>

              <div className="mb-2 flex border-b border-slate-200" role="tablist">
                {REDES.map(([v, t]) => (
                  <button key={v} type="button" role="tab" aria-selected={pestana === v}
                    onClick={() => setPestana(v)}
                    className={"-mb-px border-b-2 px-4 py-2 text-sm font-bold " +
                      (pestana === v ? "border-brand-700 text-brand-700" : "border-transparent text-slate-500")}>
                    {t}
                  </button>
                ))}
                <span className={"ml-auto self-center text-xs " +
                  (texto.length > LIMITE[pestana] ? "font-bold text-red-600" : "text-slate-400")}>
                  {texto.length}/{LIMITE[pestana]}
                </span>
              </div>

              <textarea
                value={texto}
                onChange={e => {
                  const valor = e.target.value;
                  setTextos(t => ({ ...t, [pestana]: valor }));
                }}
                rows={8}
                maxLength={10000}
                placeholder="Genera el texto con IA o escríbelo aquí."
                className="input"
              />

              <div className="mt-3 grid grid-cols-3 gap-2">
                <button type="button" onClick={() => generar("nuevo")} disabled={!!generando}
                  className="btn-primary py-2 text-sm">
                  {generando === "nuevo" ? "Generando…" : "✨ Generar"}
                </button>
                <button type="button" onClick={() => generar("corto")} disabled={!!generando}
                  className="btn-ghost py-2 text-sm">
                  {generando === "corto" ? "…" : "Más corto"}
                </button>
                <button type="button" onClick={() => generar("otra")} disabled={!!generando || !texto}
                  className="btn-ghost py-2 text-sm">
                  {generando === "otra" ? "…" : "Otra versión"}
                </button>
              </div>
              <button type="button" onClick={copiar} disabled={!texto}
                className="mt-2 text-sm font-semibold text-brand-600 disabled:opacity-40">
                Copiar texto de {NOMBRE_RED[pestana]}
              </button>
            </>
          )}
        </Seccion>

        <Seccion numero="3" titulo="Dónde publicar">
          <div className="grid grid-cols-2 gap-2">
            {REDES.map(([v, t]) => (
              <label key={v}
                className={"flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm font-semibold " +
                  (destinos[v] ? "border-brand-500 bg-brand-50 text-brand-800" : "border-slate-200 text-slate-600")}>
                <input type="checkbox" checked={destinos[v]} disabled={ocupado}
                  onChange={e => setDestinos(d => ({ ...d, [v]: e.target.checked }))}
                  className="h-4 w-4" />
                {t}
              </label>
            ))}
          </div>
          {formato === "feed" && (
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={conHistoria} disabled={ocupado}
                onChange={e => setConHistoria(e.target.checked)} className="h-4 w-4" />
              También como historia (9:16)
            </label>
          )}
          {!esAdmin && (
            <p className="mt-3 text-xs text-slate-500">
              El administrador revisa y publica lo que envías.
            </p>
          )}
        </Seccion>

        {error && (
          <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
            <p>{error}</p>
            {!blob && !cargandoImg && (
              <button type="button" onClick={() => setIntento(n => n + 1)} className="btn-ghost mt-3 px-3 py-1.5">
                Reintentar imagen
              </button>
            )}
          </div>
        )}
        {aviso && <p role="status" className="text-sm font-semibold text-emerald-700">{aviso}</p>}

        {resultados.length > 0 && (
          <ul className="space-y-2">
            {resultados.map(x => (
              <li key={x.clave}
                className={"rounded-xl p-3 text-sm " + (x.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700")}>
                <span className="font-bold">
                  {x.ok ? "✓" : "✗"} {NOMBRE_RED[x.red]} · {NOMBRE_FORMATO[x.formato]}
                </span>
                {x.url && (
                  <a href={x.url} target="_blank" rel="noopener noreferrer" className="ml-2 underline">
                    Ver publicación
                  </a>
                )}
                {x.error && <span className="block text-xs">{x.error}</span>}
              </li>
            ))}
          </ul>
        )}

        {esAdmin && resultados.length > 0 && (
          <Link href="/admin/marketing/contenidos"
            className="block pb-2 text-center text-sm font-semibold text-brand-600 underline">
            Ver en Marketing
          </Link>
        )}
      </div>
    </HojaInferior>
  );
}
