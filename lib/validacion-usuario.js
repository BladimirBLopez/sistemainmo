import { z } from "zod";

const CONTROL_RE = /[\u0000-\u001F\u007F]/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validarNombreUsuario = z.string()
  .trim()
  .refine(
    valor =>
      Array.from(valor).length >= 2 &&
      Array.from(valor).length <= 160 &&
      !CONTROL_RE.test(valor),
    "Nombre completo invalido"
  );

export const validarEmailUsuario = z.string()
  .trim()
  .toLowerCase()
  .max(254)
  .refine(
    valor =>
      EMAIL_RE.test(valor) &&
      !CONTROL_RE.test(valor),
    "Correo electronico invalido"
  );

export const validarPasswordAcceso = z.string()
  .min(1)
  .max(256)
  .refine(
    valor =>
      new TextEncoder().encode(valor).byteLength <= 72 &&
      !valor.includes("\u0000"),
    "Contrasena invalida"
  );

export const validarPasswordNueva =
  validarPasswordAcceso.refine(
    valor => Array.from(valor).length >= 15,
    "La contrasena debe tener al menos 15 caracteres"
  );

export const validarRegistroUsuario = z.strictObject({
  nombre_completo: validarNombreUsuario,
  email: validarEmailUsuario
});

export const validarLoginUsuario = z.strictObject({
  email: validarEmailUsuario,
  password: validarPasswordAcceso
});
