import {
  FiGrid, FiHome, FiUsers, FiUserCheck, FiTarget, FiCalendar, FiFileText,
  FiCreditCard, FiBarChart2, FiBriefcase, FiShoppingBag, FiDollarSign,
  FiTruck, FiTrendingUp, FiPieChart
} from "react-icons/fi";

// Menus de los paneles. Un solo lugar para el menu lateral (computadora),
// la barra inferior y la hoja "Mas" (celular), y el boton "Nuevo".
//  - secciones: todo el menu, agrupado.
//  - pestanas: hasta 4 accesos de la barra inferior (la 5.a es "Mas").
//  - crear: atajos del boton "+" / "Nuevo".
//  - alias: rutas que pertenecen a otro item (la ficha de un asesor
//    se abre desde Equipo).

export const MENUS = {
  admin: {
    raiz: "/admin",
    etiqueta: "Administración",
    secciones: [
      {
        titulo: null,
        items: [{ nombre: "Inicio", Icono: FiGrid, href: "/admin" }]
      },
      {
        titulo: "Comercial",
        items: [
          { nombre: "Interesados", Icono: FiTarget, href: "/admin/leads" },
          { nombre: "Visitas", Icono: FiCalendar, href: "/admin/visitas" },
          { nombre: "Contactos", Icono: FiUsers, href: "/admin/clientes" }
        ]
      },
      {
        titulo: "Inventario",
        items: [
          { nombre: "Inmuebles", Icono: FiHome, href: "/admin/propiedades" },
          { nombre: "Proyectos", Icono: FiBriefcase, href: "/admin/proyectos" }
        ]
      },
      {
        titulo: "Ventas y cobros",
        items: [
          { nombre: "Ventas", Icono: FiShoppingBag, href: "/admin/ventas" },
          { nombre: "Cobranza", Icono: FiCreditCard, href: "/admin/cobranza" },
          { nombre: "Contratos", Icono: FiFileText, href: "/admin/contratos" }
        ]
      },
      {
        titulo: "Finanzas",
        items: [
          { nombre: "Finanzas", Icono: FiDollarSign, href: "/admin/finanzas" },
          { nombre: "Inversionistas", Icono: FiTrendingUp, href: "/admin/inversionistas" },
          { nombre: "Reportes", Icono: FiPieChart, href: "/admin/reportes" }
        ]
      },
      {
        titulo: "Obras",
        items: [
          { nombre: "Gastos de obra", Icono: FiDollarSign, href: "/admin/gastos" },
          { nombre: "Proveedores", Icono: FiTruck, href: "/admin/proveedores" }
        ]
      },
      {
        titulo: "Equipo y promoción",
        items: [
          { nombre: "Equipo", Icono: FiUserCheck, href: "/admin/equipo" },
          { nombre: "Comisiones", Icono: FiDollarSign, href: "/admin/comisiones" },
          { nombre: "Marketing", Icono: FiBarChart2, href: "/admin/marketing" }
        ]
      }
    ],
    pestanas: ["/admin", "/admin/leads", "/admin/propiedades", "/admin/ventas"],
    crear: [
      { nombre: "Nuevo interesado", href: "/admin/leads/nuevo", Icono: FiTarget },
      { nombre: "Nuevo contacto", href: "/admin/clientes/nuevo", Icono: FiUsers },
      { nombre: "Nuevo inmueble", href: "/admin/propiedades/nueva", Icono: FiHome },
      { nombre: "Nueva reserva", href: "/admin/ventas/reservar", Icono: FiCalendar },
      { nombre: "Nueva venta", href: "/admin/ventas/vender", Icono: FiShoppingBag }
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
          { nombre: "Inicio", Icono: FiGrid, href: "/agente" },
          { nombre: "Interesados", Icono: FiTarget, href: "/agente/leads" },
          { nombre: "Agenda", Icono: FiCalendar, href: "/agente/visitas" },
          { nombre: "Inmuebles", Icono: FiHome, href: "/agente/propiedades" },
          { nombre: "Contactos", Icono: FiUsers, href: "/agente/clientes" },
          { nombre: "Mis comisiones", Icono: FiDollarSign, href: "/agente/comisiones" }
        ]
      }
    ],
    pestanas: ["/agente", "/agente/leads", "/agente/visitas", "/agente/propiedades"],
    crear: [
      { nombre: "Nuevo interesado", href: "/agente/leads/nuevo", Icono: FiTarget }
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

export const esActivo = (menu, ruta, href) => itemDeRuta(menu, ruta)?.item.href === href;

export const pestanasDe = menu =>
  menu.pestanas.map(h => items(menu).find(i => i.href === h)).filter(Boolean);
