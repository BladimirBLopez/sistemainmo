"use client";

import {
  createElement as h,
  useEffect,
  useRef,
  useState
} from "react";

import {
  validarRegistroUsuario,
  validarLoginUsuario,
  validarEmailUsuario,
  validarNombreUsuario,
  validarPasswordNueva
} from "@/lib/validacion-usuario";

import {
  extraerTokenEnlace,
  solicitarUsuario,
  mensajeErrorUsuario
} from "@/lib/solicitud-usuario";

export default function AccesoUsuario({
  modalidad,
  correoDisponible,
  googleDisponible = false,
  errorGoogle = false,
  resultadoVinculacion = null,
  estadoMfa = null,
  adminAutorizado = false
}) {
  const [listo, setListo] = useState(false);
  const [modo, setModo] = useState("login");
  const [tokenDisponible, setTokenDisponible] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState(
    errorGoogle
      ? "No se pudo completar el acceso con Google. Usa tu acceso habitual o intenta nuevamente."
      : ""
  );
  const [terminado, setTerminado] = useState(false);

  const token = useRef(null);
  const iniciado = useRef(false);
  const bloqueo = useRef(false);

  const [mensajeMfa, setMensajeMfa] = useState("");

  const acceso = modalidad === "acceso";
  const verificar = modalidad === "verificacion";
  const prefijo = verificar ? "verificar" : "recuperar";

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


  async function ejecutarMfa(evento, operacion) {
    evento.preventDefault();

    if (
      modalidad !== "sesion" ||
      !estadoMfa ||
      !listo ||
      bloqueo.current
    ) return;

    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    const password = datos.get("password_mfa");

    bloqueo.current = true;
    setOcupado(true);
    setError("");
    setMensajeMfa("");

    async function solicitarMfa(cuerpo) {
      const respuesta = await fetch(
        "/api/auth/usuario/mfa",
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(cuerpo)
        }
      );

      if (!respuesta.ok) {
        throw new Error("MFA_RECHAZADO");
      }

      const resultado = await respuesta.json();

      if (resultado.ok !== true) {
        throw new Error("MFA_RECHAZADO");
      }

      return resultado;
    }

    try {
      const navegador = await import(
        "@simplewebauthn/browser"
      );

      const inicio = {
        accion: "iniciar",
        operacion
      };

      if (
        operacion === "registrar_factor" &&
        typeof password === "string" &&
        password
      ) {
        inicio.password = password;
      }

      const { opciones } = await solicitarMfa(inicio);

      delete inicio.password;
      formulario.reset();

      if (
        !opciones ||
        typeof opciones.challenge !== "string"
      ) {
        throw new Error("MFA_RECHAZADO");
      }

      const respuesta =
        operacion === "registrar_factor"
          ? await navegador.startRegistration({
              optionsJSON: opciones
            })
          : await navegador.startAuthentication({
              optionsJSON: opciones
            });

      await solicitarMfa({
        accion: "completar",
        operacion,
        desafio: opciones.challenge,
        respuesta
      });

      // Tras verificar, /acceso lleva directo al panel.
      window.location.replace("/acceso");
    } catch (error) {
      setMensajeMfa(
        error?.name === "NotAllowedError"
          ? "Verificacion cancelada o no disponible."
          : "No se pudo completar la seguridad del dispositivo."
      );
    } finally {
      formulario.reset();
      bloqueo.current = false;
      setOcupado(false);
    }
  }

  function panelMfa() {
    if (!estadoMfa) return null;

    const operacion = estadoMfa.tieneFactor
      ? "verificar_factor"
      : "registrar_factor";

    return h("section", {
      className: "space-y-3 border-t pt-4"
    },
      h("h2", {
        className: "font-semibold"
      }, "Seguridad de la cuenta"),

      adminAutorizado && h("p", {
        role: "status",
        className: "alert alert-ok"
      }, "Acceso administrativo verificado."),

      mensajeMfa && h("p", {
        role: "alert",
        className: "alert alert-warn"
      }, mensajeMfa),

      h("form", {
        method: "post",
        className: "space-y-3",
        onSubmit: evento => ejecutarMfa(
          evento, operacion
        )
      },
        !estadoMfa.tieneFactor &&
          !estadoMfa.tienePassword &&
          h("p", {
            className: "text-sm text-slate-600"
          }, "Entras con Google: registra tu huella o llave " +
            "dentro de los 10 minutos siguientes a iniciar " +
            "sesión. Si pasó más tiempo, sal y vuelve a entrar."),

        !estadoMfa.tieneFactor &&
          estadoMfa.tienePassword &&
          h("input", {
            name: "password_mfa",
            type: "password",
            autoComplete: "current-password",
            placeholder: "Confirma tu contraseña",
            "aria-label": "Contraseña actual",
            className: "input",
            required: true,
            disabled: ocupado || !listo,
            maxLength: 256
          }),

        h("button", {
          type: "submit",
          className: "btn-secondary w-full",
          disabled: ocupado || !listo
        }, ocupado
          ? "Procesando..."
          : estadoMfa.tieneFactor
            ? "Verificar dispositivo de seguridad"
            : "Registrar dispositivo de seguridad"
        )
      )
    );
  }

  function cambiarModo(nuevo) {
    if (bloqueo.current) return;

    setModo(nuevo);
    setMensaje("");
    setError("");
    setTerminado(false);
  }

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
        if (modo === "registro") {
          const v = validarRegistroUsuario.safeParse({
            nombre_completo: datos.nombre_completo,
            email: datos.email
          });

          if (!v.success) {
            setError("Revisa tu nombre y correo.");
            return;
          }

          operacion = "registro";
          cuerpo = v.data;
        } else {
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
        }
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

        if (verificar) {
          const nombre = validarNombreUsuario.safeParse(
            datos.nombre_completo
          );

          if (!nombre.success) {
            setError("Introduce un nombre válido.");
            return;
          }

          cuerpo.nombre_completo = nombre.data;
        }

        operacion = prefijo + "Confirmar";
      } else {
        const email = validarEmailUsuario.safeParse(
          datos.email
        );

        if (!email.success) {
          setError("Introduce un correo válido.");
          return;
        }

        operacion = prefijo + "Solicitar";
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
      } else if (
        operacion === "registro" ||
        operacion.endsWith("Solicitar")
      ) {
        setMensaje(
          "Si corresponde, recibirás un correo con las instrucciones."
        );
      } else {
        token.current = null;
        setTokenDisponible(false);

        setMensaje(
          verificar
            ? "Cuenta verificada correctamente."
            : "Contraseña restablecida correctamente."
        );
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
    return h("div", { className: "space-y-4" }, panelMfa(), h("div", { className: "space-y-3" },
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
    if (modo === "registro") {
      campos.push(campo(
        "nombre_completo", "Nombre completo",
        "text", "name", 320
      ));
    }

    campos.push(campo(
      "email", "Correo electrónico",
      "email", "username", 254
    ));

    if (modo === "login") {
      campos.push(campo(
        "password", "Contraseña",
        "password", "current-password", 256
      ));
    }
  } else if (tokenDisponible) {
    if (verificar) {
      campos.push(campo(
        "nombre_completo", "Nombre completo",
        "text", "name", 320
      ));
    }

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

  const titulo = acceso
    ? modo === "registro"
      ? "Crear cuenta"
      : "Iniciar sesión"
    : verificar
      ? "Verificar correo"
      : "Recuperar contraseña";

  const puedeEnviar =
    listo &&
    !terminado &&
    (
      acceso
        ? modo === "login" || correoDisponible
        : tokenDisponible || correoDisponible
    );

  return h("main", {
    className: "flex min-h-screen items-center justify-center p-4"
  },
    h("section", { className: "w-full max-w-md space-y-4" },
      h("p", {
        className: "text-center font-bold text-brand-700"
      }, "BOLIVIA MARKET"),

      h("div", { className: "card space-y-4" },
        h("h1", {
          className: "page-title text-center"
        }, titulo),

        error && h("p", {
          role: "alert",
          className: "alert alert-bad"
        }, error),

        mensaje && h("p", {
          role: "status",
          className: "alert alert-ok"
        }, mensaje),

        !listo && !error && h("p", null, "Preparando acceso seguro..."),

        puedeEnviar && h("form", {
          key: modalidad + modo + tokenDisponible,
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
          }, ocupado ? "Procesando..." : titulo)
        ),

        listo && !puedeEnviar && !terminado &&
          h("p", { className: "alert alert-warn" },
            "Esta operación no está disponible actualmente."
          ),

        listo && acceso && googleDisponible &&
          h("a", {
            href: ocupado
              ? undefined
              : "/api/auth/google",
            "aria-disabled": ocupado,
            rel: "noreferrer",
            className: "btn-secondary block w-full text-center"
          }, "Continuar con Google"),

        listo && acceso && correoDisponible &&
          h("button", {
            type: "button",
            disabled: ocupado,
            className: "btn-secondary w-full",
            onClick: () => cambiarModo(
              modo === "login" ? "registro" : "login"
            )
          }, modo === "login"
            ? "Crear una cuenta"
            : "Volver al inicio de sesión"
          ),

        listo && acceso &&
          h("button", {
            type: "button",
            disabled: ocupado,
            className: "btn-secondary w-full",
            onClick: salir
          }, "Cerrar sesión"),

        listo && h("nav", {
          className: "flex flex-col gap-3 text-center text-sm text-brand-700"
        },
          acceso
            ? [
                h("a", {
                  key: "verificar",
                  href: "/verificar-correo",
                  rel: "noreferrer"
                }, "Verificar mi correo"),
                h("a", {
                  key: "recuperar",
                  href: "/recuperar-contrasena",
                  rel: "noreferrer"
                }, "Olvidé mi contraseña")
              ]
            : h("a", {
                href: "/acceso",
                rel: "noreferrer"
              }, "Volver al acceso")
        )
      )
    )
  );
}
