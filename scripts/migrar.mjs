import { Pool } from "@neondatabase/serverless";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const args = process.argv.slice(2);
const forzar = args.includes("--forzar");
const baseline = args.includes("--baseline");
const archivo = args.find((a) => !a.startsWith("--"));
const DIR = "database/migrations";
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function registrar(nombre, texto, modo) {
  await pool.query(
    `INSERT INTO public.migraciones_aplicadas (nombre, checksum, modo)
     VALUES ($1, $2, $3)
     ON CONFLICT (nombre) DO UPDATE
       SET checksum = EXCLUDED.checksum, aplicada_en = now(), modo = EXCLUDED.modo
       WHERE EXCLUDED.modo = 'ejecutada'`,
    [nombre, sha(texto), modo]
  );
}

try {
  await pool.query(`CREATE TABLE IF NOT EXISTS public.migraciones_aplicadas (
    nombre text PRIMARY KEY,
    checksum text NOT NULL,
    aplicada_en timestamptz NOT NULL DEFAULT now(),
    modo text NOT NULL DEFAULT 'ejecutada' CHECK (modo IN ('ejecutada','baseline'))
  )`);
  if (baseline) {
    const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
    for (const f of files) await registrar(f, fs.readFileSync(path.join(DIR, f), "utf8"), "baseline");
    console.log("BASELINE registrado:", files.length);
  } else {
    if (!archivo) throw new Error("uso: migrar.mjs <archivo.sql> [--forzar] | --baseline");
    const nombre = path.basename(archivo);
    const texto = fs.readFileSync(archivo, "utf8");
    const { rows } = await pool.query("SELECT checksum FROM public.migraciones_aplicadas WHERE nombre = $1", [nombre]);
    if (rows.length && !forzar) {
      console.log(rows[0].checksum === sha(texto) ? "YA APLICADA (sin cambios):" : "YA APLICADA pero el archivo CAMBIO (usa --forzar):", nombre);
    } else {
      await pool.query(texto);
      await registrar(nombre, texto, "ejecutada");
      console.log("OK:", archivo);
    }
  }
} finally {
  await pool.end();
}
