import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";

const DIR = "database/migrations";
const BASE = "20261100_base_esquema.sql";
const AVANCE = "20261128_avance_modo.sql";
const CONSTRUCTORA = "20261128_modulo_constructora.sql";

const sha = texto => crypto
  .createHash("sha256")
  .update(texto)
  .digest("hex");

export function ordenarMigraciones(nombres) {
  const orden = [...nombres].sort();

  if (new Set(orden).size !== orden.length) {
    throw new Error("Migraciones duplicadas");
  }

  const avance = orden.indexOf(AVANCE);
  const constructora = orden.indexOf(CONSTRUCTORA);

  if (avance !== -1 && constructora === -1) {
    throw new Error("Falta migracion constructora");
  }

  if (avance !== -1 && avance < constructora) {
    orden.splice(avance, 1);
    orden.splice(
      orden.indexOf(CONSTRUCTORA) + 1, 0, AVANCE
    );
  }

  return orden;
}

export function prepararMigracion(nombre, original) {
  let texto = original.trim();

  const marcas = [...texto.matchAll(
    /^[ \t]*(BEGIN|COMMIT|ROLLBACK)[ \t]*;/gim
  )];

  const soloComentarios = contenido =>
    contenido.replace(/^[ \t]*--.*$/gm, "").trim() === "";

  if (marcas.length) {
    const primera = marcas[0];
    const ultima = marcas.at(-1);

    if (
      marcas.length !== 2 ||
      primera[1].toUpperCase() !== "BEGIN" ||
      ultima[1].toUpperCase() !== "COMMIT" ||
      !soloComentarios(texto.slice(0, primera.index)) ||
      !soloComentarios(
        texto.slice(ultima.index + ultima[0].length)
      )
    ) {
      throw new Error(
        "Transaccion inesperada: " + nombre
      );
    }

    texto =
      texto.slice(0, primera.index) +
      texto.slice(
        primera.index + primera[0].length,
        ultima.index
      ) +
      texto.slice(ultima.index + ultima[0].length);
  }

  if (nombre === BASE) {
    const lineas = texto.split("\n");

    const unica = l =>
      /^DO \$do\$ BEGIN/i.test(l) &&
      /ADD CONSTRAINT \S+ (PRIMARY KEY|UNIQUE)\s*\(/i.test(l);

    const foranea = l =>
      /^DO \$do\$ BEGIN/i.test(l) &&
      /ADD CONSTRAINT \S+ FOREIGN KEY\s*\(/i.test(l);

    const claves = lineas.filter(unica);
    const restantes = lineas.filter(l => !unica(l));
    const posicion = restantes.findIndex(foranea);

    if (claves.length !== 17 || posicion < 0) {
      throw new Error("Estructura base inesperada");
    }

    restantes.splice(posicion, 0, ...claves);
    texto = restantes.join("\n");
  }

  return texto.trim();
}

export function cargarMigraciones() {
  return ordenarMigraciones(
    fs.readdirSync(DIR).filter(f => f.endsWith(".sql"))
  ).map(nombre => {
    const original = fs.readFileSync(
      path.join(DIR, nombre), "utf8"
    );

    return {
      nombre,
      checksum: sha(original),
      texto: prepararMigracion(nombre, original)
    };
  });
}

export async function aplicar(cliente, migracion) {
  await cliente.query("BEGIN");

  try {
    await cliente.query(`
      CREATE TABLE IF NOT EXISTS
        public.migraciones_aplicadas (
          nombre text PRIMARY KEY,
          checksum text NOT NULL,
          aplicada_en timestamptz NOT NULL DEFAULT now(),
          modo text NOT NULL DEFAULT 'ejecutada'
            CHECK (modo IN ('ejecutada','baseline'))
        )
    `);

    const { rows } = await cliente.query(
      `SELECT checksum
       FROM public.migraciones_aplicadas
       WHERE nombre = $1`,
      [migracion.nombre]
    );

    if (rows.length) {
      if (rows[0].checksum !== migracion.checksum) {
        throw new Error(
          "Checksum diferente: " + migracion.nombre
        );
      }

      await cliente.query("COMMIT");
      console.log("YA REGISTRADA:", migracion.nombre);
      return false;
    }

    if (migracion.nombre === AVANCE) {
      const dependencia = await cliente.query(
        `SELECT 1 FROM public.migraciones_aplicadas
         WHERE nombre = $1`,
        [CONSTRUCTORA]
      );

      if (!dependencia.rows.length) {
        throw new Error("Dependencia no registrada");
      }
    }

    await cliente.query(migracion.texto);

    await cliente.query(
      `INSERT INTO public.migraciones_aplicadas
         (nombre, checksum, modo)
       VALUES ($1, $2, 'ejecutada')`,
      [migracion.nombre, migracion.checksum]
    );

    await cliente.query("COMMIT");
    console.log("OK:", migracion.nombre);
    return true;

  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length !== 1) {
    throw new Error(
      "Uso: migrar.mjs --plan | --todas | archivo.sql"
    );
  }

  const argumento = args[0];

  if (
    argumento.startsWith("--") &&
    !["--plan", "--todas"].includes(argumento)
  ) {
    throw new Error("Opcion no permitida");
  }

  const migraciones = cargarMigraciones();

  if (argumento === "--plan") {
    migraciones.forEach((m,i) =>
      console.log(i+1,m.nombre,m.checksum)
    );
    return;
  }

  const seleccion = argumento === "--todas"
    ? migraciones
    : migraciones.filter(
        m => m.nombre === path.basename(argumento)
      );

  if (!seleccion.length) {
    throw new Error("Migracion desconocida");
  }

  if (!process.env.DATABASE_MIGRATION_URL) {
    throw new Error("DATABASE_MIGRATION_URL no configurada");
  }

  const { Pool } = await import("@neondatabase/serverless");

  const pool = new Pool({
    connectionString: process.env.DATABASE_MIGRATION_URL
  });

  let cliente;
  let bloqueado = false;

  try {
    cliente = await pool.connect();

    await cliente.query(
      "SELECT pg_advisory_lock(82610417)"
    );

    bloqueado = true;

    {
      const { rows: estado } = await cliente.query(`
        SELECT
          to_regclass(
            'public.migraciones_aplicadas'
          ) IS NOT NULL AS historial,
          EXISTS (
            SELECT 1
            FROM pg_catalog.pg_class c
            JOIN pg_catalog.pg_namespace n
              ON n.oid = c.relnamespace
            WHERE n.nspname = 'public'
              AND c.relkind IN ('r','p','v','m','S','f')
              AND c.relname <> 'migraciones_aplicadas'
            UNION ALL
            SELECT 1
            FROM pg_catalog.pg_proc p
            JOIN pg_catalog.pg_namespace n
              ON n.oid = p.pronamespace
            WHERE n.nspname = 'public'
          ) AS esquema
      `);

      let registros = [];

      if (estado[0].historial) {
        const r = await cliente.query(`
          SELECT nombre, checksum, modo
          FROM public.migraciones_aplicadas
        `);
        registros = r.rows;
      }

      const mapa = new Map(
        registros.map(r => [r.nombre,r])
      );

      if (
        (estado[0].esquema && !registros.length) ||
        (!estado[0].esquema && registros.length) ||
        registros.length > migraciones.length ||
        !migraciones.every((m,i) => {
          const r = mapa.get(m.nombre);

          return i < registros.length
            ? r && r.checksum === m.checksum &&
              ["ejecutada", "baseline"].includes(r.modo)
            : !r;
        })
      ) {
        throw new Error(
          "Historial incompatible: reconciliacion requerida"
        );
      }

      if (argumento !== "--todas") {
        const posicion = migraciones.findIndex(
          m => m.nombre === seleccion[0].nombre
        );

        if (posicion > registros.length) {
          throw new Error(
            "Migraciones anteriores pendientes"
          );
        }
      }
    }

    for (const migracion of seleccion) {
      await aplicar(cliente,migracion);
    }

  } finally {
    try {
      if (bloqueado) {
        await cliente.query(
          "SELECT pg_advisory_unlock(82610417)"
        );
      }
    } finally {
      if (cliente) cliente.release();
      await pool.end();
    }
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(
    path.resolve(process.argv[1])
  ).href
) {
  await main();
}
