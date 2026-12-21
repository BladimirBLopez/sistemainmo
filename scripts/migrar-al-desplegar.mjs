// Se ejecuta en cada despliegue de Vercel, antes de compilar.
// Solo en produccion y solo si DATABASE_MIGRATION_URL esta
// configurada: aplica las migraciones pendientes con
// scripts/migrar.mjs. Si una falla, el despliegue se detiene
// y queda publicada la version anterior.
import { spawnSync } from "node:child_process";

if (process.env.VERCEL_ENV !== "production") {
  console.log("Migraciones: se omiten fuera de produccion.");
  process.exit(0);
}

if (!process.env.DATABASE_MIGRATION_URL) {
  console.log("Migraciones: DATABASE_MIGRATION_URL no configurada, se omiten.");
  process.exit(0);
}

const r = spawnSync(process.execPath, ["scripts/migrar.mjs", "--todas"], {
  stdio: "inherit"
});

process.exit(r.status ?? 1);
