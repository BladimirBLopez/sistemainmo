import { cookies } from "next/headers";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado, Indicadores, Pestanas } from "@/components/ui";
import ListaEquipo from "@/components/admin/equipo/ListaEquipo";
import AgregarPersona from "@/components/admin/equipo/AgregarPersona";
import ListaSolicitudes from "@/components/admin/equipo/ListaSolicitudes";
import ListaAccesosClientes from "@/components/admin/equipo/ListaAccesosClientes";
import { COOKIE_NAME } from "@/lib/auth";
import { obtenerAdministradorCentral } from "@/lib/autorizacion-usuario";
import { listarAccesosClientes, listarEquipo } from "@/lib/equipo";
import { listarSolicitudes } from "@/lib/solicitudes";

export const dynamic = "force-dynamic";

export const metadata = { title: "Equipo | BOLIVIA MARKET" };

const VISTAS = new Set(["equipo", "solicitudes", "clientes"]);

// El middleware ya exige un administrador en /admin.
export default async function EquipoPage({ searchParams }) {
  const p = await searchParams;
  const vista = VISTAS.has(p?.vista) ? p.vista : "equipo";
  const agregar = vista === "equipo" && p?.agregar === "1";

  const token = (await cookies()).get(COOKIE_NAME)?.value;

  const [yo, equipo, solicitudes, clientes] = await Promise.all([
    obtenerAdministradorCentral(token),
    listarEquipo(),
    listarSolicitudes(),
    vista === "clientes" ? listarAccesosClientes() : []
  ]);

  const activos = equipo.filter(m => m.activo);
  const esperando = activos.filter(m => !m.vinculado).length;

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <Encabezado
          titulo="Equipo"
          descripcion="Quién trabaja en el sistema y con qué acceso."
          accion={vista === "equipo" && !agregar ? { href: "/admin/equipo?agregar=1", texto: "Agregar persona" } : null}
        />

        <Indicadores items={[
          { titulo: "Administradores", valor: activos.filter(m => m.rol === "admin").length },
          { titulo: "Asesores activos", valor: activos.filter(m => m.rol === "asesor").length },
          { titulo: "Sin primer ingreso", valor: esperando, tono: esperando ? "alerta" : "neutro" },
          { titulo: "Solicitudes", valor: solicitudes.length, tono: solicitudes.length ? "alerta" : "neutro" }
        ]} />

        <Pestanas
          activa={vista}
          items={[
            ["equipo", "Equipo", "/admin/equipo"],
            ["solicitudes", solicitudes.length ? `Solicitudes (${solicitudes.length})` : "Solicitudes", "/admin/equipo?vista=solicitudes"],
            ["clientes", "Acceso de clientes", "/admin/equipo?vista=clientes"]
          ]}
        />

        {vista === "equipo" && (
          <>
            {agregar && <AgregarPersona />}
            <ListaEquipo miembros={equipo} miUsuarioId={yo?.usuarioId ?? null} />
          </>
        )}

        {vista === "solicitudes" && <ListaSolicitudes solicitudes={solicitudes} />}

        {vista === "clientes" && <ListaAccesosClientes personas={clientes} />}
      </div>
    </PanelShell>
  );
}
