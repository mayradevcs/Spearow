import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import type { CatalogGameDto, ShelfEntryDto } from "../../shared/api/types";

interface WorkspaceUiContextValue {
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  paletteInspectGame: CatalogGameDto | null;
  setPaletteInspectGame: (game: CatalogGameDto | null) => void;
  quickLogEntry: ShelfEntryDto | null;
  openQuickLogForEntry: (entry: ShelfEntryDto) => void;
  clearQuickLog: () => void;
}

const WorkspaceUiContext = createContext<WorkspaceUiContextValue | null>(null);

export function WorkspaceUiProvider({ children }: { children: ReactNode }) {
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [paletteInspectGame, setPaletteInspectGame] =
    useState<CatalogGameDto | null>(null);
  const [quickLogEntry, setQuickLogEntry] = useState<ShelfEntryDto | null>(null);

  const openQuickLogForEntry = (entry: ShelfEntryDto) => {
    if (entry.status === "finalizados") return;
    setQuickLogEntry(entry);
  };

  const clearQuickLog = () => {
    setQuickLogEntry(null);
  };

  return (
    <WorkspaceUiContext.Provider
      value={{
        commandPaletteOpen,
        setCommandPaletteOpen,
        paletteInspectGame,
        setPaletteInspectGame,
        quickLogEntry,
        openQuickLogForEntry,
        clearQuickLog,
      }}
    >
      {children}
    </WorkspaceUiContext.Provider>
  );
}

export function useWorkspaceUi(): WorkspaceUiContextValue {
  const ctx = useContext(WorkspaceUiContext);
  if (!ctx) {
    throw new Error(
      "useWorkspaceUi deve ser usado dentro de WorkspaceUiProvider."
    );
  }
  return ctx;
}
