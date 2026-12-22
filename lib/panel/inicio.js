import "server-only";

import { sql } from "@/lib/db";

// Datos del Inicio del panel (administrador y asesor).
// Todas las fechas se cuentan en hora de Bolivia.

// Periodo elegido arriba del Inicio.
//  - unidad: tramo que se compara (este vs el anterior, hasta el
//    mismo punto: "este mes hasta hoy" vs "el mes pasado hasta el
//    mismo dia").
//  - barras / cantidad: tramos del grafico.
export const PERIODOS = Object.freeze({
  semana: { unidad: "week", barras: "week", cantidad: 8, anterior: "la semana pasada", grafico: "Últimas 8 semanas" },
  mes: { unidad: "month", barras: "month", cantidad: 6, anterior: "el mes pasado", grafico: "Últimos 6 meses" },
  anio: { unidad: "year", barras: "month", cantidad: 12, anterior: "el año pasado", grafico: "Últimos 12 meses" }
});

export const periodoValido = valor =>
  Object.hasOwn(PERIODOS, valor) ? valor : "mes";

const HOY = `(NOW() AT TIME ZONE 'America/La_Paz')::date`;

// Plata que entra: pagos registrados y anticipos de reserva (menos
// devoluciones). El pago de anticipo de una venta que ya vino de una
// reserva no se cuenta dos veces.
const INGRESOS = `
  ingresos AS (
    SELECT pg.fecha_pago AS fecha, pg.moneda, pg.monto
    FROM public.pagos pg
    LEFT JOIN public.cuotas cu ON cu.id = pg.cuota_id
    WHERE pg.estado = 'registrado'
      AND NOT (
        COALESCE(cu.concepto, '') = 'anticipo'
        AND EXISTS (
          SELECT 1
          FROM public.ventas v
          JOIN public.movimientos_reserva mr ON mr.reserva_id = v.reserva_id
          WHERE v.id = pg.venta_id AND mr.tipo = 'ingreso_anticipo'
        )
      )
    UNION ALL
    SELECT mr.fecha_movimiento, mr.moneda,
      CASE WHEN mr.tipo = 'ingreso_anticipo' THEN mr.monto ELSE -mr.monto END
    FROM public.movimientos_reserva mr
    WHERE mr.tipo IN ('ingreso_anticipo', 'devolucion_anticipo')
  )`;

// Plata que sale: gastos de obra, de marketing y comisiones pagadas.
const EGRESOS = `
  egresos AS (
    SELECT fecha, moneda, monto FROM public.proyecto_gastos
    UNION ALL
    SELECT fecha, moneda, monto FROM public.marketing_gastos
    UNION ALL
    SELECT comision_pagada_en, moneda,
      ROUND(precio_total * COALESCE(comision_porcentaje, 0) / 100, 2)
    FROM public.ventas
    WHERE comision_pagada_en IS NOT NULL
      AND estado IN ('activa', 'completada')
      AND COALESCE(comision_porcentaje, 0) > 0
  )`;

// Porcentaje de cambio contra el tramo anterior (null si no se puede
// comparar: sin datos antes).
export function cambio(actual, anterior) {
  const a = Number(actual) || 0;
  const b = Number(anterior) || 0;
  if (b <= 0) return null;
  return Math.round(((a - b) / b) * 100);
}

// Cobrado, ventas e interesados nuevos del periodo, con el tramo
// anterior para la tendencia. Montos por moneda.
// agenteId: ventas e interesados solo de ese asesor (sin cobrado).
export async function resumenPeriodo(periodo, agenteId = null) {
  const { unidad } = PERIODOS[periodoValido(periodo)];
  const filas = await sql.query(`
    WITH par AS (
      SELECT h AS hoy,
        date_trunc($1, h)::date AS ini,
        (date_trunc($1, h) - ('1 ' || $1)::interval)::date AS ini_ant,
        (h - ('1 ' || $1)::interval)::date AS hoy_ant
      FROM (SELECT ${HOY} AS h) x
    ),
    ${INGRESOS}
    SELECT 'cobrado' AS clave, i.moneda,
      COALESCE(SUM(i.monto) FILTER (WHERE i.fecha BETWEEN par.ini AND par.hoy), 0)::text AS actual,
      COALESCE(SUM(i.monto) FILTER (WHERE i.fecha BETWEEN par.ini_ant AND par.hoy_ant), 0)::text AS anterior,
      0 AS n_actual, 0 AS n_anterior
    FROM ingresos i, par
    WHERE i.fecha BETWEEN par.ini_ant AND par.hoy
      AND $2::bigint IS NULL
    GROUP BY i.moneda
    UNION ALL
    SELECT 'ventas', v.moneda,
      COALESCE(SUM(v.precio_total) FILTER (WHERE v.fecha_venta BETWEEN par.ini AND par.hoy), 0)::text,
      COALESCE(SUM(v.precio_total) FILTER (WHERE v.fecha_venta BETWEEN par.ini_ant AND par.hoy_ant), 0)::text,
      COUNT(*) FILTER (WHERE v.fecha_venta BETWEEN par.ini AND par.hoy)::int,
      COUNT(*) FILTER (WHERE v.fecha_venta BETWEEN par.ini_ant AND par.hoy_ant)::int
    FROM public.ventas v, par
    WHERE v.estado IN ('activa', 'completada')
      AND v.fecha_venta BETWEEN par.ini_ant AND par.hoy
      AND ($2::bigint IS NULL OR v.agente_id = $2::bigint)
    GROUP BY v.moneda
    UNION ALL
    SELECT 'interesados', NULL, '0', '0',
      COUNT(*) FILTER (WHERE (l.creado_en AT TIME ZONE 'America/La_Paz')::date BETWEEN par.ini AND par.hoy)::int,
      COUNT(*) FILTER (WHERE (l.creado_en AT TIME ZONE 'America/La_Paz')::date BETWEEN par.ini_ant AND par.hoy_ant)::int
    FROM public.leads l, par
    WHERE $2::bigint IS NULL OR l.agente_id = $2::bigint
  `, [unidad, agenteId]);

  const de = clave => filas.filter(f => f.clave === clave);
  const interesados = de("interesados")[0] ?? { n_actual: 0, n_anterior: 0 };
  return {
    cobrado: de("cobrado"),
    ventas: de("ventas"),
    interesados: { actual: interesados.n_actual, anterior: interesados.n_anterior }
  };
}

// Barras de cobrado y gastos por tramo (semana o mes), por moneda.
export async function flujoPorTramo(periodo) {
  const { barras, cantidad } = PERIODOS[periodoValido(periodo)];
  const filas = await sql.query(`
    WITH par AS (SELECT date_trunc($1, ${HOY})::timestamp AS fin),
    serie AS (
      SELECT generate_series(
        par.fin - ($2::int - 1) * ('1 ' || $1)::interval,
        par.fin, ('1 ' || $1)::interval
      )::date AS ini
      FROM par
    ),
    ${INGRESOS},
    ${EGRESOS},
    mov AS (
      SELECT date_trunc($1, fecha)::date AS ini, moneda, monto AS cobrado, 0::numeric AS gastos FROM ingresos
      UNION ALL
      SELECT date_trunc($1, fecha)::date, moneda, 0, monto FROM egresos
    )
    SELECT to_char(s.ini, 'YYYY-MM-DD') AS ini, m.moneda,
      SUM(m.cobrado)::text AS cobrado, SUM(m.gastos)::text AS gastos
    FROM serie s
    JOIN mov m ON m.ini = s.ini
    GROUP BY 1, 2
    ORDER BY 1
  `, [barras, cantidad]);

  // Todos los tramos, aunque no tengan movimientos.
  const ahora = new Date(new Date().toLocaleString("en-US", { timeZone: "America/La_Paz" }));
  const tramos = [];
  for (let i = cantidad - 1; i >= 0; i--) {
    let d;
    if (barras === "month") {
      d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
    } else {
      d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - ((ahora.getDay() + 6) % 7) - 7 * i);
    }
    tramos.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }

  const monedas = [...new Set(filas.map(f => f.moneda))];
  const series = {};
  for (const moneda of monedas.length ? monedas : ["USD"]) {
    series[moneda] = tramos.map(ini => {
      const f = filas.find(x => x.ini === ini && x.moneda === moneda);
      return { ini, cobrado: Number(f?.cobrado || 0), gastos: Number(f?.gastos || 0) };
    });
  }
  return { tramo: barras, series };
}

// Saldo por cobrar de las ventas activas y cuanto ya se cobro de
// ellas (para el anillo de avance), mas lo vencido.
export async function cartera(agenteId = null) {
  const [saldos, vencidas] = await Promise.all([
    sql`
      SELECT moneda,
        SUM(precio_total)::text AS precio,
        SUM(LEAST(pagado, precio_total))::text AS pagado,
        SUM(GREATEST(precio_total - pagado, 0))::text AS saldo
      FROM (
        SELECT v.moneda, v.precio_total,
          COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
            WHERE pg.venta_id = v.id AND pg.estado = 'registrado'), 0) AS pagado
        FROM public.ventas v
        WHERE v.estado = 'activa'
          AND (${agenteId}::bigint IS NULL OR v.agente_id = ${agenteId}::bigint)
      ) t
      GROUP BY moneda ORDER BY moneda
    `,
    sql`
      SELECT moneda, COUNT(*)::int AS cuotas, SUM(saldo)::text AS total
      FROM (
        SELECT v.moneda,
          cu.monto - COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
            WHERE pg.cuota_id = cu.id AND pg.estado = 'registrado'), 0) AS saldo
        FROM public.cuotas cu
        JOIN public.ventas v ON v.id = cu.venta_id
        WHERE v.estado = 'activa'
          AND cu.vence_en < (NOW() AT TIME ZONE 'America/La_Paz')::date
          AND (${agenteId}::bigint IS NULL OR v.agente_id = ${agenteId}::bigint)
      ) t
      WHERE saldo > 0
      GROUP BY moneda ORDER BY moneda
    `
  ]);
  return { saldos, vencidas };
}

// Reservas activas que vencen en los proximos 3 dias.
export async function reservasPorVencer() {
  const [fila] = await sql`
    SELECT COUNT(*)::int AS n FROM public.reservas
    WHERE estado = 'activa'
      AND vence_en BETWEEN (NOW() AT TIME ZONE 'America/La_Paz')::date
        AND (NOW() AT TIME ZONE 'America/La_Paz')::date + 3
  `;
  return fila?.n || 0;
}

// Inmuebles por estado comercial (para la dona).
export async function inventarioPorEstado() {
  return sql`
    SELECT estado_comercial AS estado, COUNT(*)::int AS n
    FROM public.propiedades
    GROUP BY 1 ORDER BY n DESC
  `;
}

// Ultimos cobros: pagos y anticipos, el mas reciente primero.
export async function ultimosCobros(limite = 5) {
  return sql`
    SELECT * FROM (
      SELECT 'p' || pg.id AS id, pg.fecha_pago::text AS fecha, pg.creado_en,
        pg.monto::text AS monto, pg.moneda,
        c.nombre_completo AS cliente, p.titulo AS propiedad,
        '/admin/ventas/' || v.id AS href
      FROM public.pagos pg
      JOIN public.ventas v ON v.id = pg.venta_id
      JOIN public.clientes c ON c.id = v.cliente_id
      JOIN public.propiedades p ON p.id = v.propiedad_id
      WHERE pg.estado = 'registrado'
      UNION ALL
      SELECT 'r' || mr.id, mr.fecha_movimiento::text, mr.creado_en,
        mr.monto::text, mr.moneda,
        c.nombre_completo, p.titulo,
        '/admin/ventas?vista=reservas'
      FROM public.movimientos_reserva mr
      JOIN public.reservas r ON r.id = mr.reserva_id
      JOIN public.clientes c ON c.id = r.cliente_id
      JOIN public.propiedades p ON p.id = r.propiedad_id
      WHERE mr.tipo = 'ingreso_anticipo'
    ) t
    ORDER BY fecha DESC, creado_en DESC
    LIMIT ${limite}
  `;
}

// Inmuebles mas vistos en la web en los ultimos 30 dias, con su foto
// de portada. agenteId: solo los asignados a ese asesor.
export async function masVistos(agenteId = null, limite = 4) {
  return sql`
    SELECT p.id::text AS id, p.titulo, p.tipo, p.zona, p.ciudad,
      COUNT(*)::int AS vistas,
      (SELECT i.secure_url FROM public.propiedad_imagenes i
        WHERE i.propiedad_id = p.id
        ORDER BY i.es_portada DESC, i.orden, i.id LIMIT 1) AS foto
    FROM public.propiedad_vistas pv
    JOIN public.propiedades p ON p.id = pv.propiedad_id
    WHERE pv.dia >= (NOW() AT TIME ZONE 'America/La_Paz')::date - 30
      AND (${agenteId}::bigint IS NULL OR EXISTS (
        SELECT 1 FROM public.agente_propiedades ap
        WHERE ap.propiedad_id = p.id AND ap.agente_id = ${agenteId}::bigint))
    GROUP BY p.id
    ORDER BY vistas DESC
    LIMIT ${limite}
  `;
}

// Actividades pendientes: las del mes (para marcar el calendario) y
// las proximas desde hoy (con atrasadas: tambien las que ya pasaron).
// agenteId: solo las de sus interesados.
export async function agendaDelMes(agenteId = null, { limite = 4, atrasadas = false } = {}) {
  const [delMes, proximas] = await Promise.all([
    sql`
      SELECT to_char(la.programado_en AT TIME ZONE 'America/La_Paz', 'YYYY-MM-DD') AS dia,
        COUNT(*)::int AS n
      FROM public.lead_actividades la
      JOIN public.leads l ON l.id = la.lead_id
      WHERE la.estado = 'pendiente'
        AND la.programado_en IS NOT NULL
        AND date_trunc('month', la.programado_en AT TIME ZONE 'America/La_Paz')
          = date_trunc('month', NOW() AT TIME ZONE 'America/La_Paz')
        AND (${agenteId}::bigint IS NULL OR l.agente_id = ${agenteId}::bigint)
      GROUP BY 1
    `,
    sql`
      SELECT la.id::text AS id, la.lead_id::text AS lead_id, la.tipo, la.titulo,
        la.programado_en, COALESCE(c.nombre_completo, l.nombre_contacto) AS contacto
      FROM public.lead_actividades la
      JOIN public.leads l ON l.id = la.lead_id
      LEFT JOIN public.clientes c ON c.id = l.cliente_id
      WHERE la.estado = 'pendiente'
        AND la.programado_en IS NOT NULL
        AND (${atrasadas} OR la.programado_en >= date_trunc('day', NOW() AT TIME ZONE 'America/La_Paz') AT TIME ZONE 'America/La_Paz')
        AND (${agenteId}::bigint IS NULL OR l.agente_id = ${agenteId}::bigint)
      ORDER BY la.programado_en
      LIMIT ${limite}
    `
  ]);
  return { dias: Object.fromEntries(delMes.map(d => [d.dia, d.n])), proximas };
}

// Interesados con movimiento reciente.
export async function interesadosRecientes(agenteId = null, limite = 5) {
  return sql`
    SELECT l.id::text AS id, l.nombre_contacto, l.estado, l.actualizado_en,
      l.tipo_operacion, l.tipo_inmueble, l.zona, l.ciudad, l.departamento,
      l.presupuesto_min, l.presupuesto_max, l.moneda
    FROM public.leads l
    WHERE (${agenteId}::bigint IS NULL OR l.agente_id = ${agenteId}::bigint)
    ORDER BY l.actualizado_en DESC
    LIMIT ${limite}
  `;
}
