import {
  LuLayoutDashboard, LuHouse, LuUsers, LuUserCheck, LuTarget, LuCalendar, LuFileText,
  LuCreditCard, LuChartColumn, LuBriefcase, LuShoppingBag, LuDollarSign,
  LuTruck, LuTrendingUp, LuChartPie
} from "react-icons/lu";

// Menus de los paneles. Un solo lugar para el menu lateral (computadora),
// la barra inferior y la hoja "Mas" (celular), y el boton "Nuevo".
//  - secciones: todo el menu, agrupado.
//  - pestanas: hasta 4 accesos de la barra inferior (la 5.a es "Mas").
//  - crear: atajos del boton "+" / "Nuevo".
//  - color: tono del icono en la hoja "Mas" (por seccion o por item).
//  - alias: rutas que pertenecen a otro item (la ficha de un asesor
//    se abre desde Equipo).

export const MENUS = {
  admin: {
    raiz: "/admin",
    etiqueta: "Administración",
    secciones: [
      {
        titulo: null,
        items: [{ nombre: "Inicio", Icono: LuLayoutDashboard, href: "/admin" }]
      },
      {
        titulo: "Comercial",
        color: "bg-sky-50 text-sky-600",
        items: [
          { nombre: "Interesados", Icono: LuTarget, href: "/admin/leads" },
          { nombre: "Visitas", Icono: LuCalendar, href: "/admin/visitas" },
          { nombre: "Contactos", Icono: LuUsers, href: "/admin/clientes" }
        ]
      },
      {
        titulo: "Inventario",
        color: "bg-emerald-50 text-emerald-600",
        items: [
          { nombre: "Inmuebles", Icono: LuHouse, href: "/admin/propiedades" },
          { nombre: "Proyectos", Icono: LuBriefcase, href: "/admin/proyectos" }
        ]
      },
      {
        titulo: "Ventas y cobros",
        color: "bg-amber-50 text-amber-600",
        items: [
          { nombre: "Ventas", Icono: LuShoppingBag, href: "/admin/ventas" },
          { nombre: "Cobranza", Icono: LuCreditCard, href: "/admin/cobranza" },
          { nombre: "Contratos", Icono: LuFileText, href: "/admin/contratos" }
        ]
      },
      {
        titulo: "Finanzas",
        color: "bg-violet-50 text-violet-600",
        items: [
          { nombre: "Finanzas", Icono: LuDollarSign, href: "/admin/finanzas" },
          { nombre: "Inversionistas", Icono: LuTrendingUp, href: "/admin/inversionistas" },
          { nombre: "Reportes", Icono: LuChartPie, href: "/admin/reportes" }
        ]
      },
      {
        titulo: "Obras",
        color: "bg-orange-50 text-orange-600",
        items: [
          { nombre: "Gastos de obra", Icono: LuDollarSign, href: "/admin/gastos" },
          { nombre: "Proveedores", Icono: LuTruck, href: "/admin/proveedores" }
        ]
      },
      {
        titulo: "Equipo y promoción",
        color: "bg-rose-50 text-rose-600",
        items: [
          { nombre: "Equipo", Icono: LuUserCheck, href: "/admin/equipo" },
          { nombre: "Comisiones", Icono: LuDollarSign, href: "/admin/comisiones" },
          { nombre: "Marketing", Icono: LuChartColumn, href: "/admin/marketing" }
        ]
      }
    ],
    pestanas: ["/admin", "/admin/leads", "/admin/propiedades", "/admin/ventas"],
    crear: [
      { nombre: "Nuevo interesado", href: "/admin/leads/nuevo", Icono: LuTarget },
      { nombre: "Nuevo contacto", href: "/admin/clientes/nuevo", Icono: LuUsers },
      { nombre: "Nuevo inmueble", href: "/admin/propiedades/nueva", Icono: LuHouse },
      { nombre: "Nueva reserva", href: "/admin/ventas/reservar", Icono: LuCalendar },
      { nombre: "Nueva venta", href: "/admin/ventas/vender", Icono: LuShoppingBag }
    ],
    alias: { "/admin/equipo": ["/admin/agentes"] }
  },

  agente: {
    raiz: "/agente",
    etiqueta: "Asesor",
    secciones: [
      {
        titulo: null,
        items: [
          { nombre: "Inicio", Icono: LuLayoutDashboard, href: "/agente" },
          { nombre: "Interesados", Icono: LuTarget, href: "/agente/leads" },
          { nombre: "Agenda", Icono: LuCalendar, href: "/agente/visitas" },
          { nombre: "Inmuebles", Icono: LuHouse, href: "/agente/propiedades" },
          { nombre: "Contactos", Icono: LuUsers, href: "/agente/clientes", color: "bg-sky-50 text-sky-600" },
          { nombre: "Mis comisiones", Icono: LuDollarSign, href: "/agente/comisiones", color: "bg-emerald-50 text-emerald-600" }
        ]
      }
    ],
    pestanas: ["/agente", "/agente/leads", "/agente/visitas", "/agente/propiedades"],
    crear: [
      { nombre: "Nuevo interesado", href: "/agente/leads/nuevo", Icono: LuTarget }
    ],
    alias: {}
  }
};

const items = menu => menu.secciones.flatMap(s => s.items);

// El item del menu al que pertenece una ruta (el de href mas largo).
export function itemDeRuta(menu, ruta = "") {
  let mejor = null;
  for (const item of items(menu)) {
    const hrefs = [item.href, ...(menu.alias[item.href] ?? [])];
    for (const h of hrefs) {
      const coincide = h === menu.raiz ? ruta === h : ruta === h || ruta.startsWith(`${h}/`);
      if (coincide && (!mejor || h.length > mejor.largo)) mejor = { item, largo: h.length, base: h };
    }
  }
  return mejor;
}

// Seccion del menu a la que pertenece un item ("Comercial"...).
export function seccionDe(menu, item) {
  return menu.secciones.find(s => s.items.includes(item))?.titulo ?? null;
}

export const esActivo = (menu, ruta, href) => itemDeRuta(menu, ruta)?.item.href === href;

export const pestanasDe = menu =>
  menu.pestanas.map(h => items(menu).find(i => i.href === h)).filter(Boolean);
