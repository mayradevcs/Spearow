import { useState, type ChangeEvent, type CSSProperties, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, ImageUp } from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import { QUERY_KEYS } from "../../../shared/api/queryKeys";
import type { CatalogGameDto } from "../../../shared/api/types";
import { PROFILE_PLATFORMS } from "../../../shared/constants/platforms";
import { shrinkImage } from "../../../shared/lib/shrinkImage";
import { PlatformIcon } from "../../../shared/ui/PlatformIcon";

const LABEL = "font-hud-mono text-[0.6875rem] uppercase leading-5 tracking-wider text-zinc-400";
const MAX_BANNER_LENGTH = 450_000;
const RELEASE_PLATFORMS = PROFILE_PLATFORMS.filter((p) => !["Emulador", "Portátil", "Retrô"].includes(p));
const HOURS = [
  ["mainStoryHours", "História", "mainStoryMinutes"],
  ["explorerHours", "Explorar", "explorerMinutes"],
  ["completionistHours", "Platina", "completionistMinutes"],
] as const;

interface CorrectGameFormProps {
  game: CatalogGameDto;
  direct: boolean;
  onBannerPick: (url: string) => void;
  onBack: () => void;
  onClose: () => void;
}

export function CorrectGameForm({ game, direct, onBannerPick, onBack, onClose }: CorrectGameFormProps) {
  const { apiClient } = useAuth();
  const queryClient = useQueryClient();
  const initialHours = HOURS.map(([, , key]) => (game[key] ? String(Math.round(game[key] / 60)) : ""));
  const [hours, setHours] = useState(initialHours);
  const [platforms, setPlatforms] = useState<string[]>(game.officialPlatforms);
  const [cover, setCover] = useState<string>();
  const [banner, setBanner] = useState<string>();
  const [imageError, setImageError] = useState(false);
  const [note, setNote] = useState("");

  const options = [...new Set<string>([...RELEASE_PLATFORMS, ...game.officialPlatforms])];
  const added = platforms.filter((p) => !game.officialPlatforms.includes(p));
  const removed = game.officialPlatforms.filter((p) => !platforms.includes(p));
  const changedHours = HOURS.flatMap(([field], i) =>
    Number(hours[i]) > 0 && hours[i] !== initialHours[i] ? [[field, Number(hours[i])] as const] : []
  );
  const changed = changedHours.length + added.length + removed.length + (cover ? 1 : 0) + (banner ? 1 : 0) > 0;

  const send = useMutation({
    mutationFn: () =>
      apiClient.post<{ applied: boolean }>("/api/games/corrections", {
        igdbId: game.igdbId,
        ...Object.fromEntries(changedHours),
        addPlatforms: added,
        removePlatforms: removed,
        coverDataUrl: cover,
        bannerDataUrl: banner,
        note: note.trim() || undefined,
      }),
    onSuccess: () =>
      Promise.all(
        [QUERY_KEYS.staff, QUERY_KEYS.catalog, QUERY_KEYS.discoverGames, QUERY_KEYS.shelf].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey })
        )
      ),
  });

  const chooseCover = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageError(false);
    try {
      setCover(await shrinkImage(file, 528, 704));
    } catch {
      setImageError(true);
    }
  };

  const chooseBanner = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageError(false);
    try {
      const full = await shrinkImage(file, 1600, 900);
      const picked = full.length > MAX_BANNER_LENGTH ? await shrinkImage(file, 1280, 720) : full;
      setBanner(picked);
      onBannerPick(picked);
    } catch {
      setImageError(true);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (changed) send.mutate();
  };

  if (send.data) {
    return (
      <div className="space-y-4 px-6 py-10 text-center">
        <p role="status" className="text-lg font-bold text-white">{send.data.applied ? "Jogo atualizado" : "Correção enviada"}</p>
        <p className="text-sm text-zinc-400">{send.data.applied ? "Já vale para todo mundo." : "Ela aparece no jogo depois que um admin aprovar."}</p>
        <button type="button" onClick={send.data.applied ? onClose : onBack} className="text-sm text-[#7DD3FC]">
          {send.data.applied ? "Fechar" : "Voltar para a ficha"}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-x-6 gap-y-4 px-5 py-4 sm:grid-cols-[170px_1fr] sm:px-6">
      <label className="group relative block aspect-[3/4] w-full max-w-[170px] cursor-pointer self-start overflow-hidden rounded-lg border border-dashed border-[#8B5CF6]">
        {(cover ?? game.coverUrl) && <img src={cover ?? game.coverUrl} alt="" className="h-full w-full object-cover" />}
        <span className="font-hud-mono absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-black/85 py-2 text-xs text-white group-hover:bg-[#8B5CF6]">
          <ImageUp className="h-3.5 w-3.5" /> Trocar capa
        </span>
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void chooseCover(e)} />
      </label>

      <div className="flex min-w-0 flex-col gap-4">
        <div>
          <p className={`${LABEL} mb-2`}>Banner</p>
          <label className="group relative block h-24 cursor-pointer overflow-hidden rounded-sm border border-dashed border-[#8B5CF6]">
            {(banner ?? game.bannerUrl) && <img src={banner ?? game.bannerUrl ?? undefined} alt="" className="h-full w-full object-cover object-[center_25%]" />}
            <span className="font-hud-mono absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-black/85 py-2 text-xs text-white group-hover:bg-[#8B5CF6]">
              <ImageUp className="h-3.5 w-3.5" /> Trocar banner
            </span>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void chooseBanner(e)} />
          </label>
        </div>
        <div>
          <p className={`${LABEL} mb-1`}>Tempo para zerar</p>
          <div className="font-hud-mono flex flex-wrap gap-x-8 gap-y-2">
            {HOURS.map(([field, name], i) => (
              <label key={field} className="text-xs text-zinc-300">
                <span className="flex items-baseline gap-1 text-2xl font-medium text-white">
                  <input inputMode="numeric" value={hours[i]} placeholder="–" onChange={(e) => setHours((h) => h.map((v, j) => (j === i ? e.target.value.replace(/\D/g, "").slice(0, 4) : v)))} className="w-16 border-b border-white/25 bg-transparent focus:border-[#8B5CF6] focus:outline-none" />
                  h
                </span>
                {name}
              </label>
            ))}
          </div>
        </div>

        <div className="border-t border-white/[0.12] pt-3">
          <p className={`${LABEL} mb-2`}>Plataformas</p>
          <div className="flex flex-wrap gap-2">
            {options.map((platform) => {
              const marked = platforms.includes(platform);
              return (
                <button key={platform} type="button" aria-pressed={marked} onClick={() => setPlatforms(marked ? platforms.filter((p) => p !== platform) : [...platforms, platform])} className={`hud-cut-sm font-hud-mono inline-flex h-8 items-center gap-1.5 px-3 text-xs ${marked ? "bg-[#8B5CF6] font-semibold text-white" : "bg-white/[0.04] text-zinc-500 hover:text-white"}`}>
                  <PlatformIcon platform={platform} className="h-4 w-4 shrink-0" />
                  {platform}
                  {marked && <Check className="h-3.5 w-3.5" />}
                </button>
              );
            })}
          </div>
        </div>

        {!direct && (
          <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} aria-label="De onde veio a informação" placeholder="De onde veio a informação? (opcional)" className="border-b border-white/[0.12] bg-transparent py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#8B5CF6] focus:outline-none" />
        )}
        {imageError && <p role="alert" className="text-sm text-rose-300">Não foi possível ler essa imagem.</p>}
        {send.error && <p role="alert" className="text-sm text-rose-300">{send.error.message}</p>}

        <div className="flex items-center justify-end gap-4">
          <button type="button" onClick={onBack} className="font-hud-mono text-xs text-zinc-400 hover:text-white">Cancelar</button>
          <button type="submit" disabled={!changed || send.isPending} style={{ "--cor": "#C4B5FD" } as CSSProperties} className="botao-principal font-hud-mono px-5 py-2 text-xs font-semibold disabled:opacity-40">
            {direct ? "Salvar no jogo" : "Enviar para aprovação"}
          </button>
        </div>
      </div>
    </form>
  );
}
