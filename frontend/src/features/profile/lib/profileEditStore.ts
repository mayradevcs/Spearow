import { useSyncExternalStore } from "react";

interface EditState {
  editando: boolean;
  nome?: string;
  bio?: string;
  foto?: string;
  plataforma?: string;
  outras?: string[];
}

const INICIAL: EditState = { editando: false };
let estado = INICIAL;
const ouvintes = new Set<() => void>();

function publicar(novo: EditState) {
  estado = novo;
  ouvintes.forEach((avisar) => avisar());
}

export const setEdicao = (parte: Partial<EditState>) => publicar({ ...estado, ...parte });

export const resetEdicao = () => publicar(INICIAL);

export function useEdicao() {
  return useSyncExternalStore(
    (avisar) => {
      ouvintes.add(avisar);
      return () => {
        ouvintes.delete(avisar);
      };
    },
    () => estado
  );
}
