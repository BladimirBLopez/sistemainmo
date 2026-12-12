import { FiHome, FiCamera } from "react-icons/fi";
import {
  LuSofa, LuUtensils, LuCookingPot, LuBedDouble, LuBath,
  LuTrees, LuCar, LuMountain, LuBuilding2, LuRuler
} from "react-icons/lu";

export const ICONOS_AMBIENTE = {
  fachada: FiHome,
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
  otros: FiCamera
};

export function IconoAmbiente({ clave, size = 16, className = "" }) {
  const Icono = ICONOS_AMBIENTE[clave] || FiCamera;
  return <Icono size={size} className={className} aria-hidden="true" />;
}
