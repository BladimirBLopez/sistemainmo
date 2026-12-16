import bcrypt from "bcryptjs";

const COSTE_BCRYPT = 12;
const MAX_BYTES_PASSWORD = 72;

const HASH_BCRYPT_RE =
  /^\$2[aby]\$(?:0[4-9]|1[0-4])\$[./A-Za-z0-9]{53}$/;

let hashFalsoPromesa;

export function passwordProcesable(password) {
  return (
    typeof password === "string" &&
    password.length > 0 &&
    password.length <= 256 &&
    Buffer.byteLength(password, "utf8") <=
      MAX_BYTES_PASSWORD
  );
}

export function hashPasswordValido(hash) {
  return (
    typeof hash === "string" &&
    HASH_BCRYPT_RE.test(hash)
  );
}

function obtenerHashFalso() {
  if (!hashFalsoPromesa) {
    hashFalsoPromesa = bcrypt.hash(
      "clave-falsa-sistemainmo",
      COSTE_BCRYPT
    ).catch(error => {
      hashFalsoPromesa = undefined;
      throw error;
    });
  }

  return hashFalsoPromesa;
}

export async function generarHashPassword(password) {
  if (!passwordProcesable(password)) {
    throw new Error("Contrasena invalida");
  }

  return bcrypt.hash(
    password,
    COSTE_BCRYPT
  );
}

export async function verificarPassword(
  password,
  hash
) {
  if (!passwordProcesable(password)) {
    return false;
  }

  const hashValido = hashPasswordValido(hash);

  const hashComparado = hashValido
    ? hash
    : await obtenerHashFalso();

  const coincide = await bcrypt.compare(
    password,
    hashComparado
  );

  return hashValido && coincide;
}
