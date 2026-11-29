export const CUESTIONARIOS = [
  {
    id: "1", titulo: "Cuestionario Bolivia Market", resumen: "Negocio, cobros, agentes y prioridades.",
    preguntas: [
      { id: "p1", texto: "1. ¿Venden solo lo que construyen o también propiedades de terceros?", tipo: "opciones", opciones: ["Solo lo que construimos", "También de terceros", "Ambas cosas"] },
      { id: "p2", texto: "2. ¿Qué venden? (puede marcar varias)", tipo: "multiple", opciones: ["Casas", "Departamentos", "Lotes", "Locales", "Oficinas"] },
      { id: "p3", texto: "3. ¿También alquilan?", tipo: "opciones", opciones: ["Solo venta", "Venta y alquiler", "Solo alquiler"] },
      { id: "p4", texto: "4. ¿Tienen proyectos con varias unidades (edificio, urbanización)? ¿Cuántos activos hoy?", tipo: "texto" },
      { id: "p5", texto: "5. ¿Cómo cobran? (puede marcar varias)", tipo: "multiple", opciones: ["Contado", "Cuotas", "Reserva con anticipo", "Crédito bancario"] },
      { id: "p6", texto: "6. ¿Quiere registrar los pagos en el sistema o solo el estado (reservada, vendida)?", tipo: "opciones", opciones: ["Registrar pagos", "Solo el estado", "No estoy seguro"] },
      { id: "p7", texto: "7. ¿Cuántos agentes tendrá y cómo ganan comisión (fija o porcentaje)?", tipo: "texto" },
      { id: "p8", texto: "8. ¿Cada agente ve solo sus prospectos o todos los del equipo?", tipo: "opciones", opciones: ["Solo los suyos", "Todos los del equipo"] },
      { id: "p9", texto: "9. ¿Qué quiere ver primero?", tipo: "opciones", opciones: ["La web para clientes", "Los prospectos", "Las visitas", "Reportes"] },
      { id: "p10", texto: "10. ¿Qué usan hoy para organizarse?", tipo: "opciones", opciones: ["Excel", "WhatsApp", "Cuaderno", "Nada"] },
      { id: "p11", texto: "11. ¿Algo más que quiera que tenga el sistema?", tipo: "texto" }
    ]
  },
  {
    id: "2", titulo: "Cuestionario 2: Pagos y contratos", resumen: "Reservas, cuotas, mora, documentos y crédito bancario.",
    preguntas: [
      { id: "a1", texto: "1. ¿Cuánto es el anticipo de reserva? (monto fijo o porcentaje)", tipo: "texto" },
      { id: "a2", texto: "2. Si el cliente se retira después de reservar, ¿qué pasa con el anticipo?", tipo: "opciones", opciones: ["Se devuelve completo", "Se devuelve parcial", "Se pierde", "Depende del caso"] },
      { id: "a3", texto: "3. ¿Cuántos días dura una reserva?", tipo: "opciones", opciones: ["3 días", "7 días", "15 días", "30 días", "Otro"] },
      { id: "a4", texto: "4. Si venden en cuotas: ¿plazo máximo y cuota inicial mínima?", tipo: "texto" },
      { id: "a5", texto: "5. ¿Las cuotas llevan interés?", tipo: "opciones", opciones: ["Sin interés", "Con interés", "Depende del proyecto"] },
      { id: "a6", texto: "6. ¿Cobran mora por cuota atrasada? ¿Cuánto?", tipo: "texto" },
      { id: "a7", texto: "7. ¿En qué moneda cobran?", tipo: "opciones", opciones: ["Bolivianos", "Dólares", "Ambas"] },
      { id: "a8", texto: "8. ¿Cómo reciben los pagos? (puede marcar varias)", tipo: "multiple", opciones: ["Efectivo", "Transferencia", "QR", "Depósito", "Cheque"] },
      { id: "a9", texto: "9. ¿Qué entregan al cliente por cada pago?", tipo: "multiple", opciones: ["Recibo", "Factura", "Ninguno"] },
      { id: "a10", texto: "10. ¿Qué documentos se generan en una venta? (puede marcar varias)", tipo: "multiple", opciones: ["Minuta", "Contrato privado", "Testimonio", "Folio real", "Plano aprobado"] },
      { id: "a11", texto: "11. En crédito bancario: ¿con qué bancos trabajan y quién hace el seguimiento?", tipo: "texto" },
      { id: "a12", texto: "12. ¿Quién autoriza descuentos o cambios de precio?", tipo: "texto" }
    ]
  },
  {
    id: "3", titulo: "Cuestionario 3: Comisiones y agentes", resumen: "Porcentajes, quién cobra y cuándo.",
    preguntas: [
      { id: "b1", texto: "1. Comisión por venta de propiedad propia: ¿porcentaje o monto fijo? ¿Cuánto?", tipo: "texto" },
      { id: "b2", texto: "2. Comisión por propiedad de terceros: ¿cuánto y quién la paga?", tipo: "texto" },
      { id: "b3", texto: "3. ¿Y por alquileres?", tipo: "texto" },
      { id: "b4", texto: "4. ¿Cuándo se paga la comisión?", tipo: "opciones", opciones: ["Al firmar", "Cuando se cobra el total", "Proporcional a cada cuota", "Otro"] },
      { id: "b5", texto: "5. Si un agente capta y otro vende, ¿cómo se divide?", tipo: "texto" },
      { id: "b6", texto: "6. ¿Habrá agentes externos o solo del equipo?", tipo: "opciones", opciones: ["Solo equipo", "Externos también", "Ambos"] },
      { id: "b7", texto: "7. ¿Los agentes pueden ver el precio mínimo o el costo?", tipo: "opciones", opciones: ["Sí", "No", "Solo algunos"] },
      { id: "b8", texto: "8. ¿Los agentes pueden crear propiedades o necesitan aprobación?", tipo: "opciones", opciones: ["Crean libremente", "Requieren aprobación", "Solo el admin crea"] },
      { id: "b9", texto: "9. ¿Hay metas o bonos por ventas?", tipo: "texto" },
      { id: "b10", texto: "10. Si un cliente no atiende a un agente por días, ¿se reasigna?", tipo: "texto" }
    ]
  },
  {
    id: "4", titulo: "Cuestionario 4: Web para clientes", resumen: "Qué se muestra, cómo contactan y la marca.",
    preguntas: [
      { id: "c1", texto: "1. ¿Qué nombre comercial y colores debe tener la web? (o si tienen logo)", tipo: "texto" },
      { id: "c2", texto: "2. ¿Se muestra el precio en la web?", tipo: "opciones", opciones: ["Siempre", "Solo algunos", "Precio a consultar"] },
      { id: "c3", texto: "3. ¿Qué ubicación se muestra?", tipo: "opciones", opciones: ["Exacta en mapa", "Zona aproximada", "Solo ciudad"] },
      { id: "c4", texto: "4. ¿Cómo quieren que los contacten?", tipo: "multiple", opciones: ["WhatsApp", "Formulario", "Llamada", "Correo"] },
      { id: "c5", texto: "5. ¿Número de WhatsApp y redes sociales que deben aparecer?", tipo: "texto" },
      { id: "c6", texto: "6. ¿Qué debe tener cada ficha? (puede marcar varias)", tipo: "multiple", opciones: ["Fotos", "Video", "Planos", "Recorrido virtual", "Forma de pago", "Avance de obra"] },
      { id: "c7", texto: "7. ¿Qué filtros usan más sus clientes?", tipo: "multiple", opciones: ["Tipo", "Zona", "Precio", "Dormitorios", "Operación", "Proyecto"] },
      { id: "c8", texto: "8. ¿Quieren una página por cada proyecto (preventa, avance)?", tipo: "opciones", opciones: ["Sí", "No", "Solo los grandes"] },
      { id: "c9", texto: "9. ¿Tienen dominio web propio? ¿Cuál?", tipo: "texto" },
      { id: "c10", texto: "10. Mencione 2 o 3 webs inmobiliarias que le gusten", tipo: "texto" }
    ]
  },
  {
    id: "5", titulo: "Cuestionario 5: Proyectos y obra", resumen: "Etapas, avance, costos y proveedores.",
    preguntas: [
      { id: "d1", texto: "1. ¿Qué tipos de proyecto construyen? ¿Cuántos a la vez?", tipo: "texto" },
      { id: "d2", texto: "2. ¿Qué etapas tiene una obra típica? (ej. diseño, cimientos, estructura, acabados)", tipo: "texto" },
      { id: "d3", texto: "3. ¿Cómo miden el avance?", tipo: "opciones", opciones: ["Porcentaje manual", "Por etapas terminadas", "Por costo ejecutado"] },
      { id: "d4", texto: "4. ¿Quieren comparar presupuesto contra gasto real?", tipo: "opciones", opciones: ["Sí", "No", "Más adelante"] },
      { id: "d5", texto: "5. ¿Cómo llevan a proveedores y contratistas hoy?", tipo: "texto" },
      { id: "d6", texto: "6. ¿Venden unidades en preventa (en planos)?", tipo: "opciones", opciones: ["Sí", "No", "A veces"] },
      { id: "d7", texto: "7. ¿Una unidad tiene datos propios? (puede marcar varias)", tipo: "multiple", opciones: ["Piso", "Superficie", "Dormitorios", "Parqueo", "Baulera", "Vista"] },
      { id: "d8", texto: "8. ¿Quién puede ver los costos de obra?", tipo: "opciones", opciones: ["Solo el dueño", "Administración", "Todo el equipo"] },
      { id: "d9", texto: "9. ¿Publicarían fotos de avance de obra para los clientes?", tipo: "opciones", opciones: ["Sí", "No", "Solo a compradores"] },
      { id: "d10", texto: "10. ¿Cuál es el mayor problema que tienen hoy controlando obras?", tipo: "texto" }
    ]
  },
  {
    id: "6", titulo: "Cuestionario 6: IA, reportes y migración", resumen: "Qué hará la IA, reportes y paso desde Excel.",
    preguntas: [
      { id: "e1", texto: "1. ¿Qué tareas quiere que haga la IA? (puede marcar varias)", tipo: "multiple", opciones: ["Redactar descripciones", "Actualizar datos", "Sugerir precios", "Responder clientes", "Resumir reportes"] },
      { id: "e2", texto: "2. Sobre \"mejores opciones del mercado\": ¿comparar con sus propias propiedades o con portales externos?", tipo: "opciones", opciones: ["Solo las nuestras", "Portales externos", "Ambas"] },
      { id: "e3", texto: "3. Cuando la IA proponga cambios, ¿alguien debe aprobarlos antes de guardarse?", tipo: "opciones", opciones: ["Sí, siempre", "Solo cambios de precio", "No es necesario"] },
      { id: "e4", texto: "4. ¿Qué reportes necesita? (puede marcar varias)", tipo: "multiple", opciones: ["Ventas del mes", "Cobros pendientes", "Rendimiento de agentes", "Leads por origen", "Avance de obras", "Inversión en marketing"] },
      { id: "e5", texto: "5. ¿Cada cuánto los revisa?", tipo: "opciones", opciones: ["Diario", "Semanal", "Mensual"] },
      { id: "e6", texto: "6. ¿Qué alertas quiere recibir?", tipo: "multiple", opciones: ["Cuotas vencidas", "Leads sin atender", "Reservas por vencer", "Obras atrasadas"] },
      { id: "e7", texto: "7. ¿Cuántas propiedades y clientes hay hoy en Excel, y qué columnas tienen?", tipo: "texto" },
      { id: "e8", texto: "8. ¿Quiénes usarán el sistema y desde qué dispositivo?", tipo: "texto" }
    ]
  }
];
