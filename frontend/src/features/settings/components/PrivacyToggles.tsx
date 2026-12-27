import type {
  FriendListVisibility,
  PlayerProfileDto,
} from "../../../shared/api/types";
import { useAccountMutations, type PrivacySettings } from "../api/accountApi";
import { FeedbackMessage, useSubmit } from "./fields";

const OPTIONS: Array<{
  key: Exclude<keyof PrivacySettings, "friendListVisibility">;
  title: string;
  description: string;
}> = [
  {
    key: "isProfilePublic",
    title: "Perfil público",
    description:
      "Qualquer pessoa vê seus favoritos, o que você está jogando, arquétipo e nível. Desligado, quem não é amigo vê só o cabeçalho.",
  },
  {
    key: "isListedInDiscover",
    title: "Aparecer no Descobrir",
    description:
      "Você é sugerido a outros jogadores e aparece nas listas de amigos deles.",
  },
  {
    key: "showActivityToFriends",
    title: "Mostrar estante e diário aos amigos",
    description:
      "Inclui sessões, o que você está jogando e sua atividade no feed. Com o perfil público, visitantes também veem o que você está jogando, e seu nome aparece em “jogando agora” no Início.",
  },
  {
    key: "allowFriendRequests",
    title: "Receber pedidos de amizade",
    description: "Desligado, ninguém consegue enviar um pedido novo.",
  },
];

export function PrivacyToggles({ player }: { player: PlayerProfileDto }) {
  const { updatePrivacy } = useAccountMutations();
  const { isSubmitting, feedback, submit } = useSubmit();
  const {
    isProfilePublic,
    isListedInDiscover,
    showActivityToFriends,
    allowFriendRequests,
    friendListVisibility,
  } = player;

  // Sem o valor real não há o que mostrar: um padrão presumido seria gravado no próximo toque.
  if (
    isListedInDiscover === undefined ||
    showActivityToFriends === undefined ||
    allowFriendRequests === undefined ||
    friendListVisibility === undefined
  ) {
    return (
      <p role="alert" className="text-xs text-rose-300">
        Não foi possível ler suas configurações de privacidade.
      </p>
    );
  }

  const settings: PrivacySettings = {
    isProfilePublic,
    isListedInDiscover,
    showActivityToFriends,
    allowFriendRequests,
    friendListVisibility,
  };

  return (
    <div className="space-y-5">
      {OPTIONS.map((option) => (
        <label key={option.key} className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            role="switch"
            aria-label={option.title}
            checked={settings[option.key]}
            disabled={isSubmitting}
            onChange={(event) => {
              const next = { ...settings, [option.key]: event.target.checked };
              void submit(() => updatePrivacy(next));
            }}
            className="mt-0.5 h-4 w-4 accent-[#10B981]"
          />
          <span>
            <span className="block text-sm font-medium text-zinc-100">
              {option.title}
            </span>
            <span className="block text-xs text-zinc-400">
              {option.description}
            </span>
          </span>
        </label>
      ))}
      <label className="block space-y-1.5">
        <span className="block text-sm font-medium text-zinc-100">
          Quem pode ver sua lista de amigos
        </span>
        <select
          value={settings.friendListVisibility}
          disabled={isSubmitting}
          onChange={(event) => {
            const friendListVisibility = event.target
              .value as FriendListVisibility;
            void submit(() =>
              updatePrivacy({ ...settings, friendListVisibility })
            );
          }}
          className="block w-full rounded-sm border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-zinc-100 focus:border-[#38BDF8]/60 focus:outline-none"
        >
          <option value="Everyone">Todos que veem seu perfil</option>
          <option value="Friends">Só amigos</option>
          <option value="Nobody">Ninguém</option>
        </select>
      </label>
      <FeedbackMessage feedback={feedback} />
    </div>
  );
}
