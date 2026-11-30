import fs from "fs"; for (const l of fs.readFileSync(".env.local","utf8").split("\n")) { const m = l.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g,""); }
import { neon } from '@neondatabase/serverless';
const sql = neon(process.env.DATABASE_URL);
const t = await sql`select table_name from information_schema.tables where table_schema='public' order by 1`;
console.log('TABLAS:', t.map(x => x.table_name).join(', '));
const c = await sql`select table_name, column_name, data_type from information_schema.columns where table_schema='public' and table_name in ('propiedades','clientes','agentes') order by table_name, ordinal_position`;
for (const x of c) console.log(x.table_name, x.column_name, x.data_type);
const k = await sql`select conrelid::regclass as tabla, pg_get_constraintdef(oid) as def from pg_constraint where contype='c' and conrelid::regclass::text in ('propiedades')`;
for (const x of k) console.log('CHECK', x.tabla, x.def);
