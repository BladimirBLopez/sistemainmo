"use client";

import {
  createElement as h,
  useEffect,
  useRef,
  useState
} from "react";

import {
  validarLoginUsuario,
  validarEmailUsuario,
  validarPasswordNueva
} from "@/lib/validacion-usuario";

import {
  extraerTokenEnlace,
  solicitarUsuario,
  mensajeErrorUsuario
} from "@/lib/solicitud-usuario";

import OpcionesIngreso from "@/components/OpcionesIngreso";
import { CampoClave } from "@/components/FormularioClave";
import { enlaceWhatsappEmpresa, EMPRESA } from "@/lib/empresa";
import PantallaAcceso from "@/components/PantallaAcceso";

export default function AccesoUsuario({
  modalidad,
  correoDisponible,
  googleDisponible = false,
  errorGoogle = "",
  resultadoVinculacion = null
}) {
  const [listo, setListo] = useState(false);
  const [tokenDisponible, setTokenDisponible] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState(
    errorGoogle || ""
  );
  const [terminado, setTerminado] = useState(false);
  // Con Google disponible, el correo y la contraseña quedan
  // plegados: casi todos entran con Google en un toque.
  const [conCorreo, setConCorreo] = useState(false);

  const token = useRef(null);
  const iniciado = useRef(false);
  const bloqueo = useRef(false);


  // modalidad: "acceso" (entrar), "recuperacion" (nueva
  // contrasena) o "sesion" (ya dentro, en Mi cuenta).
  const acceso = modalidad === "acceso";

  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;

    try {
      const capturado = extraerTokenEnlace(
        window.location,
        window.history
      );

      if (!acceso && capturado) {
        token.current = capturado;
        setTokenDisponible(true);
      }
    } catch {
      setError("No se pudo proteger el enlace. Cierra esta página.");
      return;
    }

    setListo(true);
  }, [acceso]);


  async function enviar(evento) {
    evento.preventDefault();

    if (!listo || bloqueo.current) return;

    const formulario = evento.currentTarget;
    const datos = Object.fromEntries(
      new FormData(formulario)
    );

    bloqueo.current = true;
    setOcupado(true);
    setMensaje("");
    setError("");

    try {
      let operacion;
      let cuerpo;

      if (acceso) {
        const v = validarLoginUsuario.safeParse({
          email: datos.email,
          password: datos.password
        });

        if (!v.success) {
          setError("Revisa tus credenciales.");
          return;
        }

        operacion = "login";
        cuerpo = v.data;
      } else if (token.current) {
        const password = validarPasswordNueva.safeParse(
          datos.password
        );

        if (!password.success) {
          setError("Usa al menos 15 caracteres y un máximo de 72 bytes UTF-8.");
          return;
        }

        if (datos.password !== datos.confirmacion) {
          setError("Las contraseñas no coinciden.");
          return;
        }

        cuerpo = {
          token: token.current,
          password: password.data
        };

        operacion = "recuperarConfirmar";
      } else {
        const email = validarEmailUsuario.safeParse(
          datos.email
        );

        if (!email.success) {
          setError("Introduce un correo válido.");
          return;
        }

        operacion = "recuperarSolicitar";
        cuerpo = { email: email.data };
      }

      const resultado = await solicitarUsuario(
        operacion,
        cuerpo
      );

      if (!resultado.ok) {
        setError(mensajeErrorUsuario(resultado.status));
        return;
      }

      formulario.reset();

      if (operacion === "login") {
        window.location.replace("/acceso");
        return;
      } else if (operacion === "recuperarSolicitar") {
        setMensaje(
          "Si corresponde, recibirás un correo con las instrucciones."
        );
      } else {
        token.current = null;
        setTokenDisponible(false);

        setMensaje("Contraseña restablecida correctamente.");
      }

      setTerminado(true);
    } catch {
      setError("No se pudo completar la solicitud.");
    } finally {
      for (const nombre of ["password", "confirmacion"]) {
        const campo = formulario.elements.namedItem(nombre);
        if (campo) campo.value = "";
      }

      bloqueo.current = false;
      setOcupado(false);
    }
  }

  async function salir() {
    if (bloqueo.current) return;

    bloqueo.current = true;
    setOcupado(true);
    setError("");
    setMensaje("");

    try {
      const resultado = await solicitarUsuario("logout");

      if (!resultado.ok) {
        setError(mensajeErrorUsuario(resultado.status));
        return;
      }

      window.location.replace("/acceso");
    } catch {
      setError("No se pudo cerrar la sesión. Intenta nuevamente.");
    } finally {
      bloqueo.current = false;
      setOcupado(false);
    }
  }

  async function vincularGoogle(evento) {
    evento.preventDefault();

    if (!listo || bloqueo.current) return;

    const formulario = evento.currentTarget;
    const password = formulario.elements.namedItem("password");

    bloqueo.current = true;
    setOcupado(true);
    setError("");

    try {
      const respuesta = await fetch("/api/auth/google", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: password.value })
      });

      if (!respuesta.ok) {
        setError(mensajeErrorUsuario(respuesta.status));
        return;
      }

      const datos = await respuesta.json();
      const destino = new URL(datos.destino);

      if (
        destino.origin !== "https://accounts.google.com" ||
        destino.pathname !== "/o/oauth2/v2/auth"
      ) throw new Error("Destino OAuth invalido");

      window.location.assign(destino.href);
    } catch {
      setError("No se pudo iniciar la vinculación.");
    } finally {
      password.value = "";
      bloqueo.current = false;
      setOcupado(false);
    }
  }

  if (modalidad === "sesion") {
    return h("div", { className: "space-y-4" }, h("div", { className: "space-y-3" },
      resultadoVinculacion === "ok" && h("p", {
        role: "status",
        className: "alert alert-ok"
      }, "Google vinculado correctamente."),

      resultadoVinculacion === "error" && h("p", {
        role: "alert",
        className: "alert alert-bad"
      }, "No se pudo vincular Google a esta cuenta."),

      listo && googleDisponible && h("form", {
        method: "post",
        onSubmit: vincularGoogle,
        className: "space-y-3"
      },
        h("label", {
          htmlFor: "password-vinculacion",
          className: "label"
        }, "Confirma tu contraseña para vincular Google"),

        h("input", {
          id: "password-vinculacion",
          name: "password",
          type: "password",
          autoComplete: "current-password",
          maxLength: 256,
          required: true,
          disabled: ocupado,
          className: "input"
        }),

        h("button", {
          type: "submit",
          disabled: ocupado,
          className: "btn-secondary w-full"
        }, "Vincular cuenta Google")
      ),

      error && h("p", {
        role: "alert",
        className: "alert alert-bad"
      }, error),

      h("button", {
        type: "button",
        disabled: ocupado,
        onClick: salir,
        className: "btn-secondary w-full"
      }, ocupado ? "Cerrando..." : "Cerrar sesión")
    ));
  }

  function campo(nombre, etiqueta, tipo, autocomplete, max) {
    return h("div", { key: nombre },
      h("label", {
        htmlFor: nombre,
        className: "label"
      }, etiqueta),
      h("input", {
        id: nombre,
        name: nombre,
        type: tipo,
        autoComplete: autocomplete,
        maxLength: max,
        required: true,
        disabled: ocupado,
        className: "input"
      })
    );
  }

  const campos = [];

  if (acceso) {
    campos.push(
      campo("email", "Correo electrónico", "email", "username", 254),
      h(CampoClave, { key: "password", id: "password", etiqueta: "Contraseña", autoComplete: "current-password" })
    );
  } else if (tokenDisponible) {
    campos.push(
      campo(
        "password", "Nueva contraseña",
        "password", "new-password", 256
      ),
      campo(
        "confirmacion", "Confirmar contraseña",
        "password", "new-password", 256
      )
    );
  } else {
    campos.push(campo(
      "email", "Correo electrónico",
      "email", "email", 254
    ));
  }

  const titulo = acceso ? "Entrar" : "Recuperar contraseña";

  const puedeEnviar =
    listo &&
    !terminado &&
    (
      acceso || tokenDisponible || correoDisponible
    );

  const formulario = puedeEnviar && h("form", {
    key: modalidad + tokenDisponible,
    method: "post",
    onSubmit: enviar,
    className: "space-y-4"
  },
    ...campos,

    tokenDisponible && h("p", {
      className: "help"
    }, "Mínimo 15 caracteres y máximo 72 bytes UTF-8."),

    h("button", {
      type: "submit",
      disabled: ocupado,
      className: "btn-primary w-full"
    }, ocupado ? "Procesando..." : acceso ? "Entrar" : titulo),

    acceso && (correoDisponible
      ? h("a", {
          href: "/recuperar-contrasena",
          rel: "noreferrer",
          className: "block text-center text-sm text-slate-600 hover:text-brand-800"
        }, "Olvidé mi contraseña")
      : h("p", { className: "text-center text-sm text-slate-500" },
          "¿Olvidaste tu contraseña? ",
          h("a", {
            href: enlaceWhatsappEmpresa(`Hola, olvidé mi contraseña de ${EMPRESA.nombre}.`),
            target: "_blank",
            rel: "noopener noreferrer",
            className: "font-medium text-brand-700 hover:underline"
          }, "Pide una nueva por WhatsApp")))
  );

  // Ingreso: una sola puerta. Con Google (la cuenta se crea
  // sola) o, plegado debajo, con el correo y la contraseña que
  // te dio el administrador o que creaste en Mi cuenta.
  const ingreso = acceso && googleDisponible
    ? [
        h(OpcionesIngreso, { key: "g", desactivado: ocupado, motivos: false }),
        formulario && h("div", { key: "o", className: "flex items-center gap-3 text-xs text-slate-400" },
          h("span", { className: "h-px flex-1 bg-slate-200" }),
          "o",
          h("span", { className: "h-px flex-1 bg-slate-200" })),
        formulario && (conCorreo
          ? formulario
          : h("button", {
              key: "c",
              type: "button",
              onClick: () => setConCorreo(true),
              className: "btn-secondary w-full"
            }, "Entrar con correo y contraseña"))
      ]
    : [formulario];

  // Sin envío de correos: recuperar la contraseña es por WhatsApp.
  const recuperarPorWhatsapp = listo && !acceso && !puedeEnviar && !terminado;

  return h(PantallaAcceso, null,
    h("div", { className: "space-y-5" },
      h("div", null,
        h("h1", {
          className: "font-display text-[1.75rem] font-semibold tracking-tight text-slate-900"
        }, acceso ? "Entra a tu cuenta" : titulo),
        h("p", { className: "mt-1 text-sm text-slate-500" },
          acceso
            ? "Si es tu primera vez con Google, tu cuenta se crea sola."
            : "Te ayudamos a volver a entrar.")),

      error && h("p", {
        role: "alert",
        className: "alert alert-bad"
      }, error),

      mensaje && h("p", {
        role: "status",
        className: "alert alert-ok"
      }, mensaje),

      !listo && !error && h("p", { className: "text-sm text-slate-500" }, "Preparando acceso seguro..."),

      ...ingreso,

      recuperarPorWhatsapp && h("div", { className: "space-y-4" },
        h("p", { className: "text-sm text-slate-600" },
          "Escríbenos por WhatsApp desde tu número registrado y te enviamos una contraseña provisoria. Al entrar la cambias por una tuya."),
        h("a", {
          href: enlaceWhatsappEmpresa(`Hola, olvidé mi contraseña de ${EMPRESA.nombre}.`),
          target: "_blank",
          rel: "noopener noreferrer",
          className: "btn-primary w-full"
        }, "Pedir por WhatsApp")),

      listo && acceso && !puedeEnviar && !terminado && !googleDisponible &&
        h("p", { className: "alert alert-warn" },
          "El ingreso no está disponible en este momento. Intenta de nuevo en unos minutos."
        ),

      listo && !acceso && h("a", {
        href: "/acceso",
        rel: "noreferrer",
        className: "block text-center text-sm font-medium text-slate-600 hover:text-brand-800"
      }, "Volver a entrar")
    )
  );
}
