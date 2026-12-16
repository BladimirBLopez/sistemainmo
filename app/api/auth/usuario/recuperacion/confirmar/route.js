import {
  crearPostTokenUsuario
} from "@/lib/http-tokens-usuario";

export const runtime = "nodejs";
export const maxDuration = 60;

export const POST = crearPostTokenUsuario(
  "recuperacion",
  "confirmar"
);
