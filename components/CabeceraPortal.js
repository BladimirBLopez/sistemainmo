import Link from "next/link";
import MenuCuenta from "@/components/MenuCuenta";

// Cabecera de los portales de cliente e inversionista.
export default function CabeceraPortal({ espacio }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#e2e6ec] bg-white">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
        <Link href="/" className="whitespace-nowrap font-display text-base font-semibold text-brand-950">
          BOLIVIA MARKET
          <span className="ml-2 font-sans text-xs font-medium text-slate-500">{espacio}</span>
        </Link>
        <MenuCuenta />
      </div>
    </header>
  );
}
