import { normalizarNumero } from "@/lib/normalizar-numero";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import {
  validarPropiedad,
  esquemaDatosDinamicos,
  completarDatosDinamicos
} from "@/lib/validacion-propiedad";
import {
  COLUMNAS_PLANAS,
  RANGOS_COLUMNAS
} from "@/lib/tipos-propiedad";

const ETIQUETAS_COLUMNAS = {
  dormitorios: "Dormitorios",
  banos: "Baños",
  parqueos: "Parqueos",
  superficie_terreno_m2: "Superficie de terreno",
  superficie_construida_m2: "Superficie construida o privada"
};

export const runtime = "nodejs";

const fallo = (error, status = 400) =>
  NextResponse.json({ error }, { status });

function leerJson(valor, defecto) {
  if (valor == null || valor === "") {
    return { ok: true, valor: defecto };
  }

  if (typeof valor !== "string") {
    return { ok: true, valor };
  }

  try {
    return { ok: true, valor: JSON.parse(valor) };
  } catch {
    return { ok: false, valor: null };
  }
}

export async function POST(request) {
  const token = request.cookies.get(COOKIE_NAME)?.value;

  if (!(await verificarSesion(token))) {
    return fallo("No autorizado", 401);
  }

  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return fallo("Origen no permitido", 403);
  }

  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return fallo("Se requiere JSON", 415);
  }

  let datos;

  try {
    const limite = 65536;
    const lector = request.body?.getReader();

    if (!lector) throw new Error("Solicitud vacía");

    const partes = [];
    let total = 0;

    while (true) {
      const { done, value } = await lector.read();
      if (done) break;

      total += value.byteLength;

      if (total > limite) {
        await lector.cancel();
        return fallo("Solicitud demasiado grande", 413);
      }

      partes.push(Buffer.from(value));
    }

    datos = JSON.parse(
      Buffer.concat(partes).toString("utf8")
    );
  } catch {
    return fallo("Datos incorrectos", 400);
  }

  if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
    return fallo("Datos incorrectos", 400);
  }

  const limites = {
    titulo: 150,
    tipo: 60,
    descripcion: 4000,
    departamento: 80,
    ciudad: 100,
    zona: 120,
    direccion_privada: 300,
    geo_place_id: 200
  };

  for (const [campo, maximo] of Object.entries(limites)) {
    const valor = datos[campo];

    if (
      valor != null &&
      (typeof valor !== "string" || valor.length > maximo)
    ) {
      return fallo("Dato inválido: " + campo);
    }
  }

  const limpiar = campo =>
    typeof datos[campo] === "string"
      ? datos[campo].trim() || null
      : null;

  const titulo = limpiar("titulo");
  const tipo = limpiar("tipo");
  const ciudad = limpiar("ciudad");

  if (
    !ciudad ||
    !limpiar("geo_place_id") ||
    datos.latitud == null ||
    datos.latitud === "" ||
    datos.longitud == null ||
    datos.longitud === ""
  ) {
    return fallo(
      "Selecciona una localidad y ubica el inmueble en el mapa"
    );
  }

  if (!titulo || !tipo) {
    return fallo("Título y tipo son obligatorios");
  }

  const tiposPermitidos = new Set([
    "Casa",
    "Departamento",
    "Terreno",
    "Local comercial",
    "Oficina",
    "Galpon",
    "Quinta",
    "Otro"
  ]);

  if (!tiposPermitidos.has(tipo)) {
    return fallo("Tipo de inmueble no permitido");
  }

  if (datos.proyecto_id === undefined) {
    datos.proyecto_id = "";
  }

  // Leer operaciones y características dinámicas.
  const operacionesLeidas = leerJson(datos.operaciones, null);
  const detalleLeido = leerJson(datos.detalle, {});

  if (!operacionesLeidas.ok || !detalleLeido.ok) {
    return fallo("Formato de operaciones o detalles incorrecto");
  }

  // Compatibilidad temporal con el formulario anterior.
  const operacionesEntrada = operacionesLeidas.valor ?? [
    {
      tipo_operacion: datos.tipo_operacion,
      precio: datos.precio,
      moneda: datos.moneda,
      es_principal: true,
      activa: true,
      condiciones: {}
    }
  ];

  const validacionDinamica = esquemaDatosDinamicos(tipo).safeParse(
    completarDatosDinamicos(tipo, {
      operaciones: operacionesEntrada,
      detalle: detalleLeido.valor
    })
  );

  if (!validacionDinamica.success) {
    const issue = validacionDinamica.error.issues[0];

    return fallo(
      "Dato dinámico inválido: " +
      (issue?.path?.join(".") || "datos") +
      ". " +
      (issue?.message || "")
    );
  }

  const { operaciones, detalle } = validacionDinamica.data;

  const principal = operaciones.find(
    operacion => operacion.es_principal
  );

  if (!principal) {
    return fallo("No se encontró la operación principal");
  }

  // Validación de columnas tradicionales.
  // Columnas planas: las que el tipo no muestra llegan ausentes.
  // Se completan con null y se acepta coma decimal.
  const columnas = Object.fromEntries(
    COLUMNAS_PLANAS.map(columna => [
      columna,
      typeof datos[columna] === "string"
        ? normalizarNumero(datos[columna])
        : null
    ])
  );

  const datosBase = {
    ...datos,
    ...columnas,
    tipo_operacion: principal.tipo_operacion,
    precio: String(principal.precio),
    moneda: principal.moneda
  };

  const validacion = validarPropiedad.safeParse(datosBase);

  if (!validacion.success) {
    const campo =
      validacion.error.issues[0]?.path?.[0] || "datos";

    const nombre = ETIQUETAS_COLUMNAS[campo] || campo;

    return fallo(
      String(campo).startsWith("superficie")
        ? nombre + ": escribe solo números, con hasta 2 decimales (ej. 85.5)"
        : nombre + ": valor no válido"
    );
  }

  const caracteristicas = validacion.data;

  for (const [columna, [desde, hasta]] of Object.entries(
    RANGOS_COLUMNAS[tipo] || {}
  )) {
    const valor = caracteristicas[columna];

    if (valor != null && (valor < desde || valor > hasta)) {
      return fallo(
        ETIQUETAS_COLUMNAS[columna] +
        " debe estar entre " + desde + " y " + hasta
      );
    }
  }

  // Una sola sentencia SQL: propiedad y operaciones
  // se registran de forma atómica.
  try {
    const operacionesJson = JSON.stringify(operaciones);
    const detalleJson = JSON.stringify(detalle);

    const [propiedad] = await sql`
      WITH nueva_propiedad AS (
        INSERT INTO public.propiedades (
          titulo,
          tipo,
          descripcion,
          departamento,
          ciudad,
          zona,
          direccion_privada,
          geo_place_id,
          latitud,
          longitud,
          tipo_operacion,
          precio,
          moneda,
          detalle_dinamico,
          estado_publicacion,
          estado_comercial,
          dormitorios,
          banos,
          parqueos,
          superficie_terreno_m2,
          superficie_construida_m2,
          proyecto_id
        )
        VALUES (
          ${titulo},
          ${tipo},
          ${limpiar("descripcion")},
          ${limpiar("departamento")},
          ${ciudad},
          ${limpiar("zona")},
          ${limpiar("direccion_privada")},
          ${caracteristicas.geo_place_id},
          ${caracteristicas.latitud},
          ${caracteristicas.longitud},
          ${principal.tipo_operacion},
          ${String(principal.precio)}::numeric,
          ${principal.moneda},
          ${detalleJson}::jsonb,
          'publicada',
          'disponible',
          ${caracteristicas.dormitorios},
          ${caracteristicas.banos},
          ${caracteristicas.parqueos},
          ${caracteristicas.superficie_terreno_m2},
          ${caracteristicas.superficie_construida_m2},
          ${caracteristicas.proyecto_id}
        )
        RETURNING id
      ),

      nuevas_operaciones AS (
        INSERT INTO public.propiedad_operaciones (
          propiedad_id,
          tipo_operacion,
          precio,
          moneda,
          es_principal,
          activa,
          condiciones
        )
        SELECT
          np.id,
          op.tipo_operacion,
          op.precio,
          op.moneda,
          op.es_principal,
          op.activa,
          op.condiciones
        FROM nueva_propiedad np
        CROSS JOIN jsonb_to_recordset(
          ${operacionesJson}::jsonb
        ) AS op(
          tipo_operacion text,
          precio numeric,
          moneda text,
          es_principal boolean,
          activa boolean,
          condiciones jsonb
        )
        RETURNING propiedad_id
      )

      SELECT np.id
      FROM nueva_propiedad np
      JOIN nuevas_operaciones no
        ON no.propiedad_id = np.id
      LIMIT 1
    `;

    if (!propiedad) {
      return fallo("No se pudo completar el registro", 500);
    }

    return NextResponse.json({
      ok: true,
      id: String(propiedad.id),
      mensaje: "Propiedad y operaciones registradas correctamente"
    }, { status: 201 });

  } catch (e) {
    console.error("Error al registrar propiedad:", e);

    if (e?.code === "23505") {
      return fallo("Existe un registro duplicado", 409);
    }

    if (e?.code === "23503") {
      return fallo("El proyecto seleccionado no existe", 400);
    }

    if (e?.code === "23514") {
      return fallo("Los datos no cumplen las reglas de integridad", 400);
    }

    if (e?.code === "PG014") {
      return fallo("Operación bloqueada por una reserva o venta", 409);
    }

    return fallo("No se pudo registrar la propiedad", 503);
  }
}
