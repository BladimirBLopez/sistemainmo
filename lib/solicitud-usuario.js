const OPERACIONES = Object.freeze({
  login: ["login", 200],
  logout: ["logout", 200],
  registro: ["registro", 202],
  verificarSolicitar: ["verificacion/solicitar", 202],
  verificarConsultar: ["verificacion/consultar", 200],
  verificarConfirmar: ["verificacion/confirmar", 200],
  recuperarSolicitar: ["recuperacion/solicitar", 202],
  recuperarConsultar: ["recuperacion/consultar", 200],
  recuperarConfirmar: ["recuperacion/confirmar", 200]
});

export function extraerTokenEnlace(ubicacion, historial) {
  const fragmento = ubicacion.hash || "";

  if (!fragmento) return null;

  historial.replaceState(
    historial.state,
    "",
    ubicacion.pathname + ubicacion.search
  );

  if (fragmento.length > 256) return null;

  const parametros = new URLSearchParams(
    fragmento.slice(1)
  );

  const entradas = Array.from(parametros.entries());

  if (
    entradas.length !== 1 ||
    entradas[0][0] !== "token"
  ) return null;

  const token = entradas[0][1];

  return /^[A-Za-z0-9_-]{43}$/.test(token)
    ? token
    : null;
}

export async function solicitarUsuario(
  operacion,
  datos = {}
) {
  if (!Object.hasOwn(OPERACIONES, operacion)) {
    return { ok: false, status: 400 };
  }

  const [ruta, esperado] = OPERACIONES[operacion];
  const controlador = new AbortController();

  const timer = setTimeout(
    () => controlador.abort(),
    20000
  );

  try {
    const respuesta = await fetch(
      "/api/auth/usuario/" + ruta,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: controlador.signal,
        body: JSON.stringify(datos)
      }
    );

    if (respuesta.status !== esperado) {
      return {
        ok: false,
        status: respuesta.status
      };
    }

    const cuerpo = await respuesta.json();

    if (operacion.endsWith("Consultar")) {
      return typeof cuerpo?.valido === "boolean"
        ? { ok: true, valido: cuerpo.valido }
        : { ok: false, status: 503 };
    }

    return cuerpo?.ok === true
      ? { ok: true }
      : { ok: false, status: 503 };
  } catch {
    return { ok: false, status: 503 };
  } finally {
    clearTimeout(timer);
  }
}

export function mensajeErrorUsuario(status) {
  switch (status) {
    case 400:
      return "Datos incorrectos o enlace no válido.";
    case 401:
      return "Correo o contraseña incorrectos.";
    case 429:
      return "Demasiados intentos. Intenta más tarde.";
    default:
      return "No se pudo completar la solicitud. Intenta nuevamente.";
  }
}
