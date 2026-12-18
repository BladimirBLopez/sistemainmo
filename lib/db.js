import { neon } from "@neondatabase/serverless";

function crearConexion(variable) {
  let cliente;

  function obtenerCliente() {
    if (!cliente) {
      const url = process.env[variable];

      if (!url) {
        throw new Error(
          `Conexion de base de datos no configurada: ${variable}`
        );
      }

      cliente = neon(url);
    }

    return cliente;
  }

  const conexion = (...args) =>
    obtenerCliente()(...args);

  conexion.query = (...args) =>
    obtenerCliente().query(...args);

  conexion.transaction = (...args) =>
    obtenerCliente().transaction(...args);

  return Object.freeze(conexion);
}

export const sql = crearConexion("DATABASE_URL");

export const sqlAuth =
  crearConexion("DATABASE_AUTH_URL");
