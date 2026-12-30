import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

export interface BannerPeekProps {
  place: "catalog" | "shelf";
  banner: string;
  title: string;
  coverUrl: string;
  onClose: () => void;
}

export function BannerPeek({ place, banner, title, coverUrl, onClose }: BannerPeekProps) {
  const catalog = place === "catalog";

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <Dialog.Content aria-describedby={undefined} className={`fixed left-1/2 top-[8vh] z-50 w-[calc(100%-1.5rem)] -translate-x-1/2 overflow-hidden border border-white/10 bg-[#111622] focus:outline-none ${catalog ? "max-w-4xl rounded-xl" : "max-w-2xl"}`}>
          <div className={`relative flex flex-col justify-end px-5 pb-4 sm:px-6 ${catalog ? "h-28 sm:h-[clamp(6.5rem,17vh,14rem)]" : "h-36"}`}>
            <img src={banner} alt="" className="absolute inset-0 h-full w-full object-cover object-[center_25%]" />
            <div className="absolute inset-0 bg-black/35" />
            <Dialog.Title className={catalog ? "relative text-2xl font-bold text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.9)] sm:text-3xl" : "sr-only"}>
              {title}
            </Dialog.Title>
            <Dialog.Close aria-label="Fechar" className="absolute right-3 top-3 rounded-lg bg-[#161C2B] p-2 text-zinc-300 hover:text-white">
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>
          {!catalog && (
            <div className="flex gap-4 px-5 py-4">
              <img src={coverUrl} alt="" className="aspect-[3/4] w-28 shrink-0 rounded-md object-cover" />
              <p className="text-xl font-bold leading-snug text-zinc-100">{title}</p>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
