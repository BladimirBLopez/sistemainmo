import { LuBuilding2, LuChartColumn, LuShieldCheck, LuUsers } from "react-icons/lu";
import Marca from "@/components/panel/Marca";
import { EMPRESA } from "@/lib/empresa";

const PUNTOS = [
  [LuBuilding2, "Inventario, obras y proyectos", "Cada inmueble y cada obra, con fotos y avance al día."],
  [LuChartColumn, "Ventas y cobros en orden", "Cuotas, pagos y comisiones sin planillas sueltas."],
  [LuUsers, "Clientes e inversionistas informados", "Cada uno ve lo suyo desde su celular."]
];

// Pantallas de entrada (entrar, confirmar, contraseña): en
// computadora, la marca a la izquierda y el formulario a la derecha;
// en el celular, solo el formulario.
export default function PantallaAcceso({ etiqueta = "Constructora y bienes raíces", ancho = "max-w-sm", children }) {
  return (
    <main className="min-h-dvh bg-white lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-brand-950 p-12 text-white lg:flex lg:flex-col">
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-gold-500/15 blur-3xl" />

        <a href="/" className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
            <LuBuilding2 size={20} aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block font-display text-lg font-semibold">{EMPRESA.nombre}</span>
            <span className="block text-sm text-brand-200">{EMPRESA.rubro}</span>
          </span>
        </a>

        <div className="relative my-auto max-w-md py-12">
          <h2 className="font-display text-4xl font-semibold leading-tight tracking-tight">
            Todo tu negocio inmobiliario, en un solo lugar.
          </h2>
          <ul className="mt-10 space-y-6">
            {PUNTOS.map(([Icono, titulo, texto]) => (
              <li key={titulo} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-brand-100">
                  <Icono size={19} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold">{titulo}</span>
                  <span className="block text-sm text-brand-200">{texto}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-sm text-brand-200">
          <LuShieldCheck size={16} aria-hidden="true" /> Acceso protegido. Tus datos viajan cifrados.
        </p>
      </aside>

      <section className="flex min-h-dvh flex-col items-center justify-center px-5 py-10 lg:min-h-0">
        <div className={`w-full ${ancho}`}>
          <a href="/" className="mb-8 flex justify-center lg:hidden">
            <Marca etiqueta={etiqueta} />
          </a>
          {children}
        </div>
      </section>
    </main>
  );
}
