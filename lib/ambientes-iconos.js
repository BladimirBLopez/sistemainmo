import { LuHouse, LuCamera } from "react-icons/lu";
import {
  LuSofa, LuUtensils, LuCookingPot, LuBedDouble, LuBath,
  LuTrees, LuCar, LuMountain, LuBuilding2, LuRuler
} from "react-icons/lu";

export const ICONOS_AMBIENTE = {
  fachada: LuHouse,
  sala: LuSofa,
  comedor: LuUtensils,
  cocina: LuCookingPot,
  dormitorio: LuBedDouble,
  bano: LuBath,
  patio: LuTrees,
  garaje: LuCar,
  vista: LuMountain,
  comunes: LuBuilding2,
  plano: LuRuler,
  otros: LuCamera
};

export function IconoAmbiente({ clave, size = 16, className = "" }) {
  const Icono = ICONOS_AMBIENTE[clave] || LuCamera;
  return <Icono size={size} className={className} aria-hidden="true" />;
}
