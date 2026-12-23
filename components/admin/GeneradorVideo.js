"use client";

// Genera en el celular un video vertical (Reel / estado) con las fotos
// de la propiedad: portada con precio, una escena por ambiente,
// características y cierre con WhatsApp. MP4 H.264 1080x1920, 30 fps.
import { createElement, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { LuBedDouble, LuBath, LuCar, LuRuler } from "react-icons/lu";
import { AMBIENTES } from "@/lib/ambientes-fotos";
import { EMPRESA } from "@/lib/empresa";

const W = 1080;
const H = 1920;
const FPS = 30;
const DUR = { intro: 3, foto: 2.5, datos: 3, cierre: 3 };
const CRUCE = 0.4;
const ORO = "#c8923a";
const ORO_CLARO = "#e1c36f";
const AZUL_OSC = "#0a1440";
const FUENTE = 'Inter, "Helvetica Neue", Arial, sans-serif';
const NOMBRE_AMB = Object.fromEntries(AMBIENTES.map(([k, n]) => [k, n]));
const DATO = {
  cama: ["•", "dormitorios", "dormitorio"],
  bano: ["•", "baños", "baño"],
  auto: ["•", "parqueos", "parqueo"],
  area: ["•", "", ""]
};

const ICONO_DATO = { cama: LuBedDouble, bano: LuBath, auto: LuCar, area: LuRuler };

async function iconoImagen(Icono, color) {
  const caja = document.createElement("div");
  const raiz = createRoot(caja);
  flushSync(() => raiz.render(createElement(Icono, { size: 64, color })));
  const svg = caja.innerHTML;
  raiz.unmount();
  return cargarImagen("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
}

function cargarImagen(url) {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => mal(new Error("No se pudo cargar una foto."));
    img.src = url;
  });
}

function redondeado(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function escribir(ctx, t, x, y, tam, color, maxW = W - 120) {
  ctx.font = "700 " + tam + "px " + FUENTE;
  ctx.fillStyle = color;
  ctx.textBaseline = "alphabetic";
  let s = String(t || "");
  while (s.length > 4 && ctx.measureText(s).width > maxW) s = s.slice(0, -2) + "…";
  ctx.fillText(s, x, y);
}

function pastilla(ctx, t, x, y, tam, fondo, color, derecha = false) {
  ctx.font = "700 " + tam + "px " + FUENTE;
  const w = ctx.measureText(t).width + tam * 1.6;
  const h = tam * 1.9;
  const x0 = derecha ? x - w : x;
  ctx.fillStyle = fondo;
  redondeado(ctx, x0, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.fillText(t, x0 + tam * 0.8, y + h / 2 + 2);
  ctx.textBaseline = "alphabetic";
}

function logo(ctx, x, y, tam) {
  ctx.font = "700 " + tam + "px " + FUENTE;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("BOLIVIA", x, y);
  ctx.fillStyle = ORO;
  ctx.fillRect(x, y + tam * 0.3, tam * 0.9, 4);
  ctx.font = "700 " + Math.round(tam * 0.55) + "px " + FUENTE;
  ctx.fillText("MARKET", x + tam * 1.1, y + tam * 0.55);
}

function degradado(ctx, y0, y1, a0, a1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, "rgba(10,20,64," + a0 + ")");
  g.addColorStop(1, "rgba(10,20,64," + a1 + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, y1 - y0);
}

// Zoom suave (efecto Ken Burns), alternando acercar y alejar.
function foto(ctx, img, p, i) {
  if (!img) {
    ctx.fillStyle = AZUL_OSC;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  const zoom = 1 + 0.1 * (i % 2 ? 1 - p : p);
  const esc = Math.max(W / img.width, H / img.height) * zoom;
  const w = img.width * esc;
  const h = img.height * esc;
  const dx = (W - w) / 2 + (i % 2 ? -1 : 1) * 24 * (p - 0.5);
  ctx.drawImage(img, dx, (H - h) / 2, w, h);
}

function dibujarEscena(ctx, e, t, d) {
  const p = Math.min(1, t / e.dur);
  if (e.tipo === "intro") {
    foto(ctx, e.img, p, 0);
    degradado(ctx, 0, 520, 0.75, 0);
    degradado(ctx, 1050, H, 0, 0.95);
    logo(ctx, 64, 330, 56);
    if (d.operacion) pastilla(ctx, d.operacion, W - 64, 268, 34, ORO, "#ffffff", true);
    if (d.sello) pastilla(ctx, d.sello, W - 64, 350, 34, "#b42318", "#ffffff", true);
    escribir(ctx, d.precio, 64, 1390, 116, ORO_CLARO);
    escribir(ctx, d.linea, 64, 1470, 46, "#ffffff");
    return;
  }
  if (e.tipo === "foto") {
    foto(ctx, e.img, p, e.i);
    degradado(ctx, 0, 460, 0.6, 0);
    degradado(ctx, 1250, H, 0, 0.85);
    logo(ctx, 64, 320, 40);
    pastilla(ctx, NOMBRE_AMB[e.ambiente] || "Interior", 64, 1440, 48, "rgba(10,20,64,0.85)", "#ffffff");
    return;
  }
  if (e.tipo === "datos") {
    foto(ctx, e.img, p, 1);
    ctx.fillStyle = "rgba(10,20,64,0.86)";
    ctx.fillRect(0, 0, W, H);
    escribir(ctx, "Características", 90, 600, 54, ORO_CLARO);
    d.datos.forEach((x, k) => {
      const [ic, plural, singular] = DATO[x.icono] || ["•", "", ""];
      const etiqueta = x.icono === "area" ? x.valor : x.valor + " " + (x.valor === "1" ? singular : plural);
      const im = d.iconosImg?.[x.icono];
      if (im) ctx.drawImage(im, 90, 760 + k * 140 - 60, 64, 64);
      escribir(ctx, (im ? "" : ic + "  ") + etiqueta, im ? 180 : 90, 760 + k * 140, 70, "#ffffff");
    });
    escribir(ctx, d.precio, 90, 1420, 96, ORO_CLARO);
    return;
  }
  // cierre
  ctx.fillStyle = AZUL_OSC;
  ctx.fillRect(0, 0, W, H);
  logo(ctx, 90, 700, 96);
  escribir(ctx, "¿Te interesa?", 90, 1000, 80, "#ffffff");
  escribir(ctx, "Escríbenos por WhatsApp", 90, 1090, 50, "rgba(255,255,255,0.85)");
  if (d.contacto) escribir(ctx, d.contacto, 90, 1200, 64, ORO_CLARO);
}

function armarEscenas(fotos, d) {
  const escenas = [{ tipo: "intro", dur: DUR.intro, img: fotos[0]?.img }];
  fotos.slice(1).forEach((f, i) =>
    escenas.push({ tipo: "foto", dur: DUR.foto, img: f.img, ambiente: f.ambiente, i: i + 1 }));
  if (d.datos.length) escenas.push({ tipo: "datos", dur: DUR.datos, img: fotos[fotos.length - 1]?.img });
  escenas.push({ tipo: "cierre", dur: DUR.cierre });
  let inicio = 0;
  for (const e of escenas) {
    e.inicio = inicio;
    inicio += e.dur;
  }
  return { escenas, total: inicio };
}

export default function GeneradorVideo({ api, propiedadId, texto = "" }) {
  const [estado, setEstado] = useState("");
  const [progreso, setProgreso] = useState(0);
  const [error, setError] = useState("");
  const [video, setVideo] = useState(null);
  const [url, setUrl] = useState("");
  const urlRef = useRef("");

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  const nombre = "bolivia-market-" + propiedadId + "-reel.mp4";

  async function generar() {
    if (estado) return;
    setError("");
    if (typeof window.VideoEncoder === "undefined") {
      setError("Este navegador no puede crear videos. Usa Chrome actualizado o un iPhone con iOS reciente.");
      return;
    }
    setEstado("preparando");
    setProgreso(0);
    try {
      const r = await fetch(api + "/" + propiedadId + "/diseno?datos=video", { cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) throw new Error(d.error || "No se pudieron cargar los datos.");
      if (!d.fotos?.length) throw new Error("La propiedad no tiene fotos para el video.");

      const fotos = [];
      for (const f of d.fotos) {
        try {
          fotos.push({ img: await cargarImagen(f.url), ambiente: f.ambiente });
        } catch {}
      }
      if (!fotos.length) throw new Error("No se pudieron cargar las fotos.");
      d.iconosImg = {};
      for (const x of d.datos || []) {
        if (ICONO_DATO[x.icono] && !d.iconosImg[x.icono]) {
          try { d.iconosImg[x.icono] = await iconoImagen(ICONO_DATO[x.icono], "#e1c36f"); } catch {}
        }
      }

      const { escenas, total } = armarEscenas(fotos, d);
      const lienzo = document.createElement("canvas");
      lienzo.width = W;
      lienzo.height = H;
      const ctx = lienzo.getContext("2d");

      const { Output, Mp4OutputFormat, BufferTarget, CanvasSource } = await import("mediabunny");
      const salida = new Output({
        format: new Mp4OutputFormat({ fastStart: "in-memory" }),
        target: new BufferTarget()
      });
      const fuente = new CanvasSource(lienzo, { codec: "avc", bitrate: 6_000_000 });
      salida.addVideoTrack(fuente, { frameRate: FPS });
      await salida.start();

      setEstado("generando");
      const cuadros = Math.round(total * FPS);
      let k = 0;
      for (let n = 0; n < cuadros; n++) {
        const tiempo = n / FPS;
        while (k < escenas.length - 1 && tiempo >= escenas[k + 1].inicio) k++;
        const e = escenas[k];
        const t = tiempo - e.inicio;
        ctx.globalAlpha = 1;
        if (k > 0 && t < CRUCE) {
          const prev = escenas[k - 1];
          dibujarEscena(ctx, prev, prev.dur, d);
          ctx.globalAlpha = t / CRUCE;
        }
        dibujarEscena(ctx, e, t, d);
        ctx.globalAlpha = 1;
        await fuente.add(tiempo, 1 / FPS);
        if (n % 15 === 0) setProgreso(Math.round((n / cuadros) * 100));
      }

      await salida.finalize();
      const blob = new Blob([salida.target.buffer], { type: "video/mp4" });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      setVideo(blob);
      setUrl(urlRef.current);
      setProgreso(100);
    } catch (e) {
      console.error("video:", e);
      setError(e?.message || "No se pudo crear el video.");
    } finally {
      setEstado("");
    }
  }

  function descargar() {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function compartir() {
    if (!video) return;
    const archivo = new File([video], nombre, { type: "video/mp4" });
    if (navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], text: texto, title: EMPRESA.nombre });
      } catch (e) {
        if (e?.name !== "AbortError") descargar();
      }
    } else {
      descargar();
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-bold text-slate-900">🎬 Video para Reels y estados</p>
      <p className="mt-1 text-xs text-slate-500">
        Video vertical de unos 20 segundos con tus fotos por ambiente. Se crea en tu celular, sin costo.
      </p>

      {url && (
        <video src={url} controls playsInline
          className="mx-auto mt-3 max-h-[50dvh] w-auto max-w-full rounded-xl border border-slate-200" />
      )}

      {estado && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-brand-700 transition-all" style={{ width: progreso + "%" }} />
          </div>
          <p className="mt-1 text-xs text-slate-500" role="status">
            {estado === "preparando" ? "Cargando fotos…" : "Creando video " + progreso + "%… no cierres esta pantalla"}
          </p>
        </div>
      )}

      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="mt-3 grid grid-cols-2 gap-2">
        {url ? (
          <>
            <button type="button" onClick={descargar} className="btn-ghost py-2 text-sm">Descargar</button>
            <button type="button" onClick={compartir} className="btn-primary py-2 text-sm">Compartir</button>
            <button type="button" onClick={generar} disabled={!!estado}
              className="col-span-2 text-sm font-semibold text-brand-600 disabled:opacity-40">
              Volver a crear
            </button>
          </>
        ) : (
          <button type="button" onClick={generar} disabled={!!estado}
            className="btn-primary col-span-2 py-3 text-sm">
            {estado ? "Creando…" : "🎬 Crear video"}
          </button>
        )}
      </div>
    </section>
  );
}
