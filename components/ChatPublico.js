"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { LuMessageCircle, LuX, LuSend, LuMapPin } from "react-icons/lu";
import { dinero, precioPublico } from "@/lib/formato";
import { enlaceWhatsappEmpresa } from "@/lib/empresa";

const OPERACIONES = [["venta", "Comprar"], ["alquiler", "Alquilar"], ["anticretico", "Anticrético"]];
const TIPOS = ["Casa", "Departamento", "Terreno", "Local comercial", "Oficina"];
const PRESUPUESTOS = {
  venta: { USD: [50000, 100000, 200000], BOB: [350000, 700000, 1400000] },
  alquiler: { USD: [300, 600, 1000], BOB: [2000, 4000, 7000] }
};

const utmGuardados = () => {
  try { return JSON.parse(sessionStorage.getItem("utm-inmo") || "{}"); } catch { return {}; }
};
const horaAhora = () => new Date().toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" });

// sobreBarra: la pagina tiene barra inferior en el celular; el boton va encima.
export default function ChatPublico({ propiedadId = null, proyectoId = null, titulo = "", ocultarLanzador = false, modoMapa = false, sobreBarra = false }) {
  const [abierto, setAbierto] = useState(false);
  const [paso, setPaso] = useState("libre");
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
  const [contacto, setContacto] = useState({ nombre: "", telefono: "" });
  const [registrado, setRegistrado] = useState(false);
  const [elegida, setElegida] = useState("");
  const listaChat = useRef(null);
  useEffect(() => {
    const el = listaChat.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [charla, resultados, pensando, paso]);
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const u = {};
      for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
        const v = (q.get(k) || "").trim().slice(0, 100);
        if (v) u[k] = v;
      }
      if (Object.keys(u).length) sessionStorage.setItem("utm-inmo", JSON.stringify(u));
    } catch {}
  }, []);
  const [listo, setListo] = useState(false);
  useEffect(() => {
    try {
      const g = JSON.parse(sessionStorage.getItem("chat-inmo") || "null");
      if (g) {
        if (Array.isArray(g.charla)) setCharla(g.charla);
        if (g.f) setF(g.f);
        if (g.contacto) setContacto(g.contacto);
        if (g.registrado) setRegistrado(true);
        if (g.elegida) setElegida(String(g.elegida));
      }
    } catch {}
    setListo(true);
  }, []);
  useEffect(() => {
    if (!listo) return;
    try { sessionStorage.setItem("chat-inmo", JSON.stringify({ charla: charla.slice(-30), f, contacto, registrado, elegida })); } catch {}
  }, [listo, charla, f, contacto, registrado, elegida]);

  useEffect(() => {
    const abrir = e => { setAbierto(true); if (e?.detail?.paso) setPaso(e.detail.paso); };
    window.addEventListener("abrir-chat-inmo", abrir);
    return () => window.removeEventListener("abrir-chat-inmo", abrir);
  }, []);

  function reiniciar() {
    setPaso("libre");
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

  async function enviarLibre(e, extra) {
    if (e && e.preventDefault) e.preventDefault();
    const m = (extra?.texto || texto).trim();
    const idSel = extra?.id ? String(extra.id) : extra?.limpiar ? "" : elegida;
    if (extra?.id) setElegida(String(extra.id));
    if (extra?.limpiar) setElegida("");
    if (!m || pensando) return;
    setPensando(true); setError("");
    const historial = charla.slice(-8).map(x => ({ rol: x.rol, texto: (String(x.texto || "") + (x.props?.length ? ` [Mostré: ${x.props.map(p => p.titulo).join(" | ")}]` : "")).slice(0, 400) }));
    setCharla(c => [...c, { rol: "usuario", texto: m, hora: horaAhora() }]);
    setTexto("");
    try {
      const r = await fetch("/api/publico/asistente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mensaje: m, historial, filtros: f, contacto,
          propiedad_id: idSel || (propiedadId ? String(propiedadId) : undefined),
          ya_registrado: registrado, web: trampa, utm: utmGuardados()
        })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.respaldo) {
        setCharla(c => [...c, { rol: "asistente", texto: `Disculpa, tuve un problema técnico${j.codigo ? ` (código ${j.codigo})` : ""}. Intenta de nuevo en un momento o escríbenos por WhatsApp.`, props: [] }]);
        setPensando(false); return;
      }
      setCharla(c => [...c, { rol: "asistente", texto: j.respuesta || "", props: j.resultados || [], hora: horaAhora() }]);
      if (j.filtros) setF(prev => ({ ...prev, ...j.filtros }));
      if (j.contacto) setContacto(j.contacto);
      if (j.lead_creado) { setRegistrado(true); setElegida(""); }
    } catch { setCharla(c => [...c, { rol: "asistente", texto: "Disculpa, se cortó la conexión. Intenta de nuevo o escríbenos por WhatsApp.", props: [] }]); }
    setPensando(false);
  }

  function linkWhatsapp() {
    const t = propiedadId
      ? `Hola, me interesa la propiedad: ${titulo}`
      : `Hola, busco ${[f.operacion, f.tipo, f.zona && `en ${f.zona}`].filter(Boolean).join(" ") || "una propiedad"}.`;
    return enlaceWhatsappEmpresa(t);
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
          nombre, telefono, web: trampa, utm: utmGuardados(),
          propiedad_id: propiedadId || undefined,
          proyecto_id: proyectoId || undefined,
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

  const ultimoBot = [...charla].reverse().find(x => x.rol === "asistente")?.texto.toLowerCase() || "";
  const pideTel = !contacto.telefono && /whatsapp|n[uú]mero|tel[eé]fono/.test(ultimoBot);
  const pideNombre = !pideTel && !contacto.nombre && ultimoBot.includes("nombre");
  const op = f.operacion === "alquiler" ? "alquiler" : "venta";
  const boton = "w-full rounded-xl border border-brand-200 bg-white px-4 py-2.5 text-left text-sm font-medium text-brand-800 transition hover:bg-brand-50";

  return (
    <>
      {!abierto && !ocultarLanzador && (
        <button
          onClick={() => setAbierto(true)}
          aria-label="Abrir chat"
          className={
            "fixed right-5 z-50 flex items-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-lift transition hover:bg-slate-800 " +
            (modoMapa ? "bottom-28 lg:bottom-6" : sobreBarra ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))] lg:bottom-5" : "bottom-5")
          }
        >
          <LuMessageCircle size={20} />
          <span className={modoMapa ? "hidden lg:inline" : ""}>
            ¿Te ayudamos?
          </span>
        </button>
      )}

      {abierto && (
        <div className="fixed bottom-4 right-[5vw] z-50 flex max-h-[80vh] w-[90vw] max-w-sm flex-col overflow-hidden rounded-2xl border border-[#d1d7db] bg-white shadow-2xl sm:bottom-6 sm:right-6">
          <header className="flex items-center gap-3 bg-slate-900 px-3 py-3 text-white"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#c9a24b] text-xs font-bold text-[#1a0505]">BM</div>
            <div className="flex-1 leading-tight">
              <p className="text-sm font-semibold leading-tight">Asistente inmobiliario</p>
              <p className="text-[11px] leading-tight text-white/70">{pensando ? "escribiendo..." : "en línea"}</p>
            </div>
            <button onClick={() => setAbierto(false)} aria-label="Cerrar chat" className="rounded-lg p-1.5 hover:bg-white/10">
              <LuX size={20} />
            </button>
          </header>

          <div className={paso === "libre" ? "overflow-hidden" : "space-y-3 overflow-y-auto p-4"}>
            {paso === "libre" && (
              <div className="flex flex-col">
                <div ref={listaChat} className="h-[50vh] space-y-2 overflow-y-auto bg-[#e5ddd5] p-3 sm:h-96" style={{ backgroundImage: "radial-gradient(circle at 15% 20%, rgba(0,0,0,0.035) 1.5px, transparent 1.5px), radial-gradient(circle at 55% 65%, rgba(0,0,0,0.035) 1.5px, transparent 1.5px)", backgroundSize: "60px 60px, 80px 80px" }}>
                  <p className="mr-auto w-fit max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-sm text-slate-800 shadow-sm">
                    {propiedadId
                      ? `¡Hola! 👋 Veo que te interesa "${titulo}". ¿Quieres saber algo o que un asesor te contacte?`
                      : "¡Hola! 👋 Soy el asistente virtual. Cuéntame qué buscas y te ayudo a encontrarlo."}
                  </p>
                  {charla.map((m, i) => (
                    <div key={i} className="space-y-2">
                      <p className={m.rol === "usuario"
                        ? "ml-auto w-fit max-w-[85%] rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 text-sm text-slate-800 shadow-sm"
                        : "mr-auto w-fit max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-sm text-slate-800 shadow-sm"}>{m.texto}{m.hora && <span className="mt-0.5 block text-right text-[10px] text-slate-500">{m.hora}</span>}</p>
                      {(m.props || []).map(p => (
                        <div key={p.id} className="mr-auto w-[92%] max-w-[300px] overflow-hidden rounded-2xl rounded-tl-sm bg-white shadow-sm">
                          <div className="relative h-32 w-full bg-slate-100">
                            {p.portada_url && <Image src={p.portada_url} alt={p.titulo} fill sizes="300px" className="object-cover" />}
                            <span className="absolute left-2 top-2 rounded-full bg-brand-700 px-2 py-0.5 text-[11px] font-semibold text-white">{[p.tipo, p.tipo_operacion].filter(Boolean).join(" en ")}</span>
                          </div>
                          <div className="space-y-1 p-3">
                            <p className="truncate text-sm font-semibold text-slate-900">{p.titulo}</p>
                            <p className="flex items-center gap-1 truncate text-xs text-slate-500"><LuMapPin />{[p.zona, p.ciudad].filter(Boolean).join(", ") || p.tipo}</p>
                            <p className="text-base font-bold text-brand-700">{precioPublico(p.precio, p.moneda)}</p>
                            <div className="mt-1 flex gap-2">
                              <button type="button" disabled={pensando} onClick={() => enviarLibre(null, { texto: `Me interesa: ${p.titulo}`.slice(0, 400), id: p.id })} className="flex-1 rounded-full bg-[#00a884] px-3 py-2 text-center text-xs font-semibold text-white disabled:opacity-50">{String(elegida) === String(p.id) ? "Elegida ✓" : "Me interesa"}</button>
                              <Link href={`/propiedad/${p.id}`} target="_blank" rel="noopener noreferrer" className="flex-1 rounded-full border border-brand-700 px-3 py-2 text-center text-xs font-semibold text-brand-700">Ver detalles</Link>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                  {pensando && <p className="mr-auto w-fit rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-sm italic text-slate-500 shadow-sm">escribiendo…</p>}
                </div>
                {elegida && (
                  <button type="button" disabled={pensando} onClick={() => enviarLibre(null, { texto: "Quiero ver otras opciones", limpiar: true })} className="bg-[#f0f2f5] px-3 pt-2 text-left text-xs font-semibold text-[#00a884] disabled:opacity-50">Ver otras opciones</button>
                )}
                <form onSubmit={enviarLibre} className="flex items-center gap-2 bg-[#f0f2f5] p-2">
                  <input type="text" name="web" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trampa} onChange={e => setTrampa(e.target.value)} style={{ position: "absolute", left: "-9999px", height: 0, width: 0, opacity: 0 }} />
                  <input className="min-w-0 flex-1 rounded-full border-0 bg-white px-4 py-2 text-sm" maxLength={400} value={texto} onChange={e => setTexto(e.target.value)} placeholder={pideTel ? "Tu número de WhatsApp" : pideNombre ? "Tu nombre" : "Escribe un mensaje"} aria-label="Tu mensaje" />
                  <button disabled={pensando} aria-label="Enviar" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00a884] text-white disabled:opacity-50"><LuSend /></button>
                </form>
              </div>
            )}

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
                <button className="btn-primary px-4" aria-label="Continuar"><LuSend /></button>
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
                  Hasta {dinero(m, f.moneda)}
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
                      <p className="flex items-center gap-1 truncate text-xs text-slate-500"><LuMapPin />{[p.zona, p.ciudad].filter(Boolean).join(", ") || p.tipo}</p>
                      <p className="text-sm font-bold text-brand-700">{precioPublico(p.precio, p.moneda)}</p>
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
                <button type="button" onClick={() => setPaso("libre")} className="btn-ghost w-full">Prefiero preguntar al asistente</button>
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
