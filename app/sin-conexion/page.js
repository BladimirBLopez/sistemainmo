import { LuWifiOff } from "react-icons/lu";
import BotonReintentar from "./BotonReintentar";

export const dynamic = "force-static";

export const metadata = {
  title: "Sin conexión",
  robots: { index: false, follow: false }
};

// Se muestra cuando la app instalada se abre sin internet.
export default function SinConexion() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-white px-6 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <LuWifiOff size={26} aria-hidden="true" />
      </span>
      <h1 className="mt-5 font-display text-xl font-semibold text-slate-900">No hay conexión a internet</h1>
      <p className="mt-2 max-w-xs text-sm text-slate-600">
        Revisa tus datos o tu wifi. Cuando vuelva la conexión, toca el botón para seguir donde estabas.
      </p>
      <BotonReintentar />
    </main>
  );
}
