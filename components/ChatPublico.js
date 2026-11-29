"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { FiMessageCircle, FiX, FiSend, FiMapPin } from "react-icons/fi";

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP || "59169356292";
const OPERACIONES = [["venta", "Comprar"], ["alquiler", "Alquilar"], ["anticretico", "Anticrético"]];
const TIPOS = ["Casa", "Departamento", "Terreno", "Local comercial", "Oficina"];
const PRESUPUESTOS = {
  venta: { USD: [50000, 100000, 200000], BOB: [350000, 700000, 1400000] },
  alquiler: { USD: [300, 600, 1000], BOB: [2000, 4000, 7000] }
};

const num = n => Number(n).toLocaleString("es-BO");
const precio = (p, m) => `${m === "BOB" ? "Bs" : "USD"} ${Number(p).toLocaleString("es-BO", { maximumFractionDigits: 2 })}`;

export default function ChatPublico({ propiedadId = null, titulo = "" }) {
  const [abierto, setAbierto] = useState(false);
  const [paso, setPaso] = useState(propiedadId ? "datos" : "libre");
  const [f, setF] = useState({ operacion: "", tipo: "", zona: "", moneda: "USD", max: "" });
  const [zonaTxt, setZonaTxt] = useState("");
  const [resultados, setResultados] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [trampa, setTrampa] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [texto, setTexto] = useState("");
  const [charla, setCharla] = useState([]);
  const [pensando, setPensando] = useState(false);

  function reiniciar() {
    setPaso(propiedadId ? "datos" : "libre");
    setF({ operacion: "", tipo: "", zona: "", moneda: "USD", max: "" });
    setZonaTxt(""); setResultados([]); setError(""); setCharla([]); setTexto("");
  }

  async function buscar(filtros) {
    setBuscando(true); setPaso("resultados");
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(filtros)) if (v) q.set(k, String(v));
    try {
      const r = await fetch(`/api/publico/buscar?${q}`, { cache: "no-store" });
      const j = await r.json();
      setResultados(r.ok ? j.resultados : []);
    } catch { setResultados([]); }
    setBuscando(false);
  }

  async function enviarLibre(e) {
    e.preventDefault();
    const m = texto.trim();
    if (!m || pensando) return;
    setPensando(true); setError("");
    const historial = charla.slice(-4);
    setCharla(c => [...c, { rol: "usuario", texto: m }]);
    setTexto("");
    try {
      const r = await fetch("/api/publico/asistente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensaje: m, historial })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.respaldo) { setPaso("operacion"); setPensando(false); return; }
      setCharla(c => [...c, { rol: "asistente", texto: j.respuesta || "" }]);
      setF(prev => ({ ...prev, ...j.filtros }));
      setResultados(j.resultados || []);
    } catch { setPaso("operacion"); }
    setPensando(false);
  }

  function linkWhatsapp() {
    const t = propiedadId
      ? `Hola, me interesa la propiedad: ${titulo}`
      : `Hola, busco ${[f.operacion, f.tipo, f.zona && `en ${f.zona}`].filter(Boolean).join(" ") || "una propiedad"}.`;
    return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(t)}`;
  }

  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true); setError("");
    try {
      const r = await fetch("/api/publico/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre, telefono, web: trampa,
          propiedad_id: propiedadId || undefined,
          tipo_operacion: f.operacion || undefined,
          tipo_inmueble: f.tipo || undefined,
          zona: f.zona || undefined,
          presupuesto_max: f.max ? Number(f.max) : undefined,
          moneda: f.max ? f.moneda : undefined
        })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No se pudo enviar.");
      setPaso("listo");
    } catch (err) { setError(err.message); }
    setEnviando(false);
  }

  const op = f.operacion === "alquiler" ? "alquiler" : "venta";
  const boton = "w-full rounded-xl border border-brand-200 bg-white px-4 py-2.5 text-left text-sm font-medium text-brand-800 transition hover:bg-brand-50";

  return (
    <>
      {!abierto && (
        <button
          onClick={() => setAbierto(true)}
          aria-label="Abrir chat"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-gold-500 px-5 py-3.5 text-sm font-semibold text-white shadow-lift transition hover:bg-gold-600"
        >
          <FiMessageCircle size={20} /> ¿Te ayudamos?
        </button>
      )}

      {abierto && (
        <div className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col overflow-hidden rounded-t-2xl bg-white shadow-lift sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-96 sm:rounded-2xl">
          <header className="flex items-center justify-between bg-brand-950 px-4 py-3 text-white">
            <div className="leading-tight">
              <p className="font-display font-bold">Asistente inmobiliario</p>
              <p className="text-xs text-brand-300">Te ayudo a encontrar tu inmueble</p>
            </div>
            <button onClick={() => setAbierto(false)} aria-label="Cerrar chat" className="rounded-lg p-1.5 hover:bg-white/10">
              <FiX size={20} />
            </button>
          </header>

          <div className="space-y-3 overflow-y-auto p-4">
            {paso === "libre" && (<>
              <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">¡Hola! Cuéntame qué buscas: operación, tipo de inmueble, zona y presupuesto.</p>
              {charla.map((m, i) => (
                <p key={i} className={m.rol === "usuario" ? "ml-8 rounded-xl bg-brand-50 p-3 text-sm text-brand-900" : "mr-8 rounded-xl bg-slate-100 p-3 text-sm text-slate-700"}>{m.texto}</p>
              ))}
              {pensando && <p className="text-sm text-slate-500">Pensando...</p>}
              {resultados.map(p => (
                <Link key={p.id} href={`/propiedad/${p.id}`} className="flex gap-3 rounded-xl border border-slate-200 p-2 transition hover:shadow-soft">
                  <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {p.portada_url && <Image src={p.portada_url} alt={p.titulo} fill sizes="80px" className="object-cover" />}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{p.titulo}</p>
                    <p className="flex items-center gap-1 truncate text-xs text-slate-500"><FiMapPin />{[p.zona, p.ciudad].filter(Boolean).join(", ") || p.tipo}</p>
                    <p className="text-sm font-bold text-gold-700">{precio(p.precio, p.moneda)}</p>
                  </div>
                </Link>
              ))}
              {charla.length > 0 && <button className="btn-primary w-full" onClick={() => setPaso("datos")}>Quiero que me contacten</button>}
              <form onSubmit={enviarLibre} className="flex gap-2">
                <input className="input" maxLength={400} value={texto} onChange={e => setTexto(e.target.value)} placeholder="Ej. Casa en venta en Zona Sur" aria-label="Tu consulta" />
                <button className="btn-primary px-4" disabled={pensando} aria-label="Enviar"><FiSend /></button>
              </form>
              <p className="text-xs text-slate-500">Tu mensaje se procesa con IA de Google. No escribas datos personales aquí; los pedimos aparte.</p>
              <button className="btn-ghost w-full" onClick={() => setPaso("operacion")}>Prefiero usar botones</button>
            </>)}

            {paso === "operacion" && (<>
              <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">¡Hola! ¿Qué estás buscando?</p>
              {OPERACIONES.map(([v, t]) => (
                <button key={v} className={boton} onClick={() => { setF({ ...f, operacion: v }); setPaso("tipo"); }}>{t}</button>
              ))}
            </>)}

            {paso === "tipo" && (<>
              <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">¿Qué tipo de inmueble?</p>
              {TIPOS.map(t => (
                <button key={t} className={boton} onClick={() => { setF({ ...f, tipo: t }); setPaso("zona"); }}>{t}</button>
              ))}
              <button className={boton} onClick={() => { setF({ ...f, tipo: "" }); setPaso("zona"); }}>Cualquiera</button>
            </>)}

            {paso === "zona" && (<>
              <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">¿En qué zona o ciudad?</p>
              <form onSubmit={e => { e.preventDefault(); setF({ ...f, zona: zonaTxt.trim() }); setPaso("moneda"); }} className="flex gap-2">
                <input className="input" maxLength={80} value={zonaTxt} onChange={e => setZonaTxt(e.target.value)} placeholder="Ej. Zona Sur" aria-label="Zona" />
                <button className="btn-primary px-4" aria-label="Continuar"><FiSend /></button>
              </form>
              <button className={boton} onClick={() => { setF({ ...f, zona: "" }); setPaso("moneda"); }}>Cualquier zona</button>
            </>)}

            {paso === "moneda" && (<>
              <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">¿En qué moneda es tu presupuesto?</p>
              <button className={boton} onClick={() => { setF({ ...f, moneda: "USD" }); setPaso("presupuesto"); }}>Dólares (USD)</button>
              <button className={boton} onClick={() => { setF({ ...f, moneda: "BOB" }); setPaso("presupuesto"); }}>Bolivianos (Bs)</button>
              <button className={boton} onClick={() => buscar({ ...f, max: "" })}>Sin límite de presupuesto</button>
            </>)}

            {paso === "presupuesto" && (<>
              <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">¿Cuál es tu presupuesto máximo?</p>
              {PRESUPUESTOS[op][f.moneda].map(m => (
                <button key={m} className={boton} onClick={() => { const nf = { ...f, max: String(m) }; setF(nf); buscar(nf); }}>
                  Hasta {f.moneda === "BOB" ? "Bs" : "USD"} {num(m)}
                </button>
              ))}
              <button className={boton} onClick={() => buscar({ ...f, max: "" })}>Sin límite</button>
            </>)}

            {paso === "resultados" && (<>
              {buscando ? (
                <p className="text-sm text-slate-500">Buscando propiedades...</p>
              ) : resultados.length === 0 ? (
                <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
                  No encontré propiedades con esos datos. Déjanos tu contacto y un asesor te avisará cuando tengamos algo.
                </p>
              ) : (<>
                <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">Encontré estas opciones:</p>
                {resultados.map(p => (
                  <Link key={p.id} href={`/propiedad/${p.id}`} className="flex gap-3 rounded-xl border border-slate-200 p-2 transition hover:shadow-soft">
                    <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                      {p.portada_url && <Image src={p.portada_url} alt={p.titulo} fill sizes="80px" className="object-cover" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{p.titulo}</p>
                      <p className="flex items-center gap-1 truncate text-xs text-slate-500"><FiMapPin />{[p.zona, p.ciudad].filter(Boolean).join(", ") || p.tipo}</p>
                      <p className="text-sm font-bold text-gold-700">{precio(p.precio, p.moneda)}</p>
                    </div>
                  </Link>
                ))}
              </>)}
              {!buscando && (<>
                <button className="btn-primary w-full" onClick={() => setPaso("datos")}>Quiero que me contacten</button>
                <button className="btn-ghost w-full" onClick={reiniciar}>Nueva búsqueda</button>
              </>)}
            </>)}

            {paso === "datos" && (
              <form onSubmit={enviar} className="space-y-3">
                <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
                  {propiedadId ? `Déjanos tus datos y un asesor te contactará sobre "${titulo}".` : "Déjanos tus datos y un asesor te contactará."}
                </p>
                <input className="input" required minLength={2} maxLength={150} value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Tu nombre" aria-label="Nombre" autoComplete="name" />
                <input className="input" required type="tel" maxLength={25} value={telefono} onChange={e => setTelefono(e.target.value)} placeholder="Tu teléfono" aria-label="Teléfono" autoComplete="tel" />
                <input type="text" name="web" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trampa} onChange={e => setTrampa(e.target.value)} style={{ position: "absolute", left: "-9999px", height: 0, width: 0, opacity: 0 }} />
                {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                <button type="submit" disabled={enviando} className="btn-primary w-full">{enviando ? "Enviando..." : "Enviar mis datos"}</button>
                <a href={linkWhatsapp()} target="_blank" rel="noopener noreferrer" className="btn-ghost w-full">Prefiero escribir por WhatsApp</a>
              </form>
            )}

            {paso === "listo" && (<>
              <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">¡Gracias! Recibimos tus datos y un asesor te contactará pronto.</p>
              <a href={linkWhatsapp()} target="_blank" rel="noopener noreferrer" className="btn-primary w-full">Escribir por WhatsApp ahora</a>
              <button className="btn-ghost w-full" onClick={() => { reiniciar(); setNombre(""); setTelefono(""); }}>Nueva búsqueda</button>
            </>)}
          </div>
        </div>
      )}
    </>
  );
}
