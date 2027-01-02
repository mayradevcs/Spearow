import { Link } from "react-router";
import {
  ArrowLeft,
  Database,
  Eye,
  Gamepad2,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { ROUTES } from "../../app/routes/paths";

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      <section className="rounded-xl border border-white/10 bg-[#111622] p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-hud-mono text-[0.6875rem] uppercase tracking-widest text-[#38BDF8]">
            [ PRIVACIDADE // TRANSPARÊNCIA DE DADOS ]
          </p>
          <Link
            to={ROUTES.HOME}
            className="font-hud-mono inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#161C2B] px-3 py-1.5 text-[0.6875rem] text-zinc-300 transition-colors hover:border-[#38BDF8]/50 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Voltar ao início</span>
          </Link>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-100">
            Política de Privacidade e Origem dos Dados
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            O Spearow foi projetado para ser um diário de campanhas enxuto e
            previsível. Abaixo explicamos exatamente quais dados coletamos,
            como eles são protegidos, o que fica visível para outros jogadores e
            de onde vêm as informações do catálogo de jogos.
          </p>
        </div>

        <div className="font-hud-mono flex flex-wrap items-center gap-2 pt-1 text-[0.625rem] uppercase tracking-wider">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-1 text-[#10B981]">
            <ShieldCheck className="h-3 w-3" />
            <span>Sem anúncios ou trackers de terceiros</span>
          </span>
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-[#111622] p-5 sm:p-6 space-y-4">
        <div className="border-l-2 border-[#38BDF8] pl-3">
          <p className="font-hud-mono text-[0.625rem] uppercase tracking-widest text-[#38BDF8]">
            01 // IDENTIDADE E CONTA
          </p>
          <h2 className="mt-0.5 text-xl font-bold text-zinc-100">
            Como tratamos e-mail, username e perfil
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-white/[0.08] bg-[#161C2B] p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <Mail className="h-4 w-4 text-[#38BDF8]" />
              <span>E-mail (uso privado)</span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              Utilizado exclusivamente para criação de conta, confirmação de
              cadastro e acesso à plataforma. Seu e-mail nunca é exibido no
              perfil público, no feed de atividade ou compartilhado com
              terceiros.
            </p>
          </div>

          <div className="rounded-lg border border-white/[0.08] bg-[#161C2B] p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <UserCheck className="h-4 w-4 text-[#10B981]" />
              <span>Username (nickname) e Nome de exibição</span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              Seu <code className="text-zinc-200">@username</code> e nome de
              exibição identificam você no Spearow. Eles aparecem no seu perfil,
              na lista de amigos e nas sessões que você registrar no feed da
              comunidade. Com o perfil público e a atividade visível, seu nome
              também aparece para outros jogadores em “jogando agora”, no Início.
            </p>
          </div>

          <div className="rounded-lg border border-white/[0.08] bg-[#161C2B] p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <Eye className="h-4 w-4 text-[#FBBF24]" />
              <span>Visibilidade e personalização</span>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              Você controla nas configurações do perfil a bio, plataforma
              favorita, título gamer, avatar e se o seu perfil fica público ou
              privado para outros jogadores.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-[#111622] p-5 sm:p-6 space-y-4">
        <div className="border-l-2 border-[#10B981] pl-3">
          <p className="font-hud-mono text-[0.625rem] uppercase tracking-widest text-[#10B981]">
            02 // DIÁRIO DE CAMPANHAS
          </p>
          <h2 className="mt-0.5 text-xl font-bold text-zinc-100">
            Registros de jogos, sessões e checkpoints
          </h2>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#161C2B] p-4 space-y-2.5 text-xs leading-relaxed text-zinc-300">
          <div className="flex items-center gap-2 font-semibold text-zinc-100">
            <Gamepad2 className="h-4 w-4 text-[#10B981]" />
            <span>Dados informados manualmente por você</span>
          </div>
          <p className="text-zinc-400">
            O Spearow não monitora processos do seu computador, não lê bibliotecas
            locais e não executa cronômetros em segundo plano. Armazenamos apenas
            os registros que você decide salvar: jogos na estante, status da
            campanha, plataforma escolhida, ano de conclusão, duração manual das
            sessões e notas curtas de checkpoint (limite de 140 caracteres).
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-[#111622] p-5 sm:p-6 space-y-4">
        <div className="border-l-2 border-[#8B5CF6] pl-3">
          <p className="font-hud-mono text-[0.625rem] uppercase tracking-widest text-[#C084FC]">
            03 // CATÁLOGO E ATRIBUIÇÃO DE DADOS
          </p>
          <h2 className="mt-0.5 text-xl font-bold text-zinc-100">
            De onde vêm os dados de jogos do banco de dados
          </h2>
        </div>

        <div className="rounded-lg border border-[#8B5CF6]/30 bg-[#161C2B] p-4 sm:p-5 space-y-3 text-xs leading-relaxed text-zinc-300">
          <div className="flex items-center gap-2 font-semibold text-zinc-100">
            <Database className="h-4 w-4 text-[#C084FC]" />
            <span>Integração com a IGDB (Internet Game Database)</span>
          </div>
          <p className="text-zinc-400">
            As informações do catálogo de jogos — incluindo títulos, artes de
            capa, ano de lançamento, desenvolvedoras, gêneros, temas,
            plataformas de lançamento, sinopses e estimativas médias de duração
            de campanha — são obtidas exclusivamente pelo nosso servidor através
            da API oficial da{" "}
            <a
              href="https://www.igdb.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#38BDF8] underline underline-offset-4 hover:text-sky-300"
            >
              IGDB (Internet Game Database)
            </a>{" "}
            (serviço mantido pela Twitch).
          </p>
          <p className="text-zinc-400">
            As artes largas usadas no topo e nos destaques do perfil também podem vir do{" "}
            <a
              href="https://www.steamgriddb.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#38BDF8] underline underline-offset-4 hover:text-sky-300"
            >
              SteamGridDB
            </a>
            . Enquanto você escolhe uma arte, seu navegador carrega as opções direto do servidor deles.
          </p>
          <p className="text-zinc-400">
            <strong className="text-zinc-200">
              Sincronização sob demanda (Lazy Sync):
            </strong>{" "}
            as capas são carregadas pelo seu navegador direto do servidor de
            imagens da IGDB. Já as pesquisas passam pelo backend do Spearow com cache temporário em memória, e
            os metadados de um título só são salvos no banco de dados local do
            Spearow quando você adiciona o jogo à sua estante ou registra uma
            sessão para ele.
          </p>
          <p className="font-hud-mono rounded-lg border border-white/[0.08] bg-[#0B0F17] px-3 py-2 text-[0.6875rem] text-zinc-300">
            Atribuição: Dados e imagens de jogos fornecidos por{" "}
            <span className="text-white font-semibold">IGDB.com</span>. Todas as
            marcas, capas e sinopses pertencem aos seus respectivos detentores
            de direitos autorais.
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-[#111622] p-5 sm:p-6 space-y-3">
        <div className="border-l-2 border-zinc-500 pl-3">
          <p className="font-hud-mono text-[0.625rem] uppercase tracking-widest text-zinc-400">
            04 // SEUS DIREITOS
          </p>
          <h2 className="mt-0.5 text-xl font-bold text-zinc-100">
            Controle, alteração e remoção de dados
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-zinc-400">
          Você pode editar seu perfil, gerenciar a estante, editar ou remover
          sessões e ajustar a visibilidade da conta a qualquer momento. Em{" "}
          <strong className="text-zinc-200">Configurações → Conta</strong> é
          possível baixar uma cópia dos seus dados (JSON) e excluir a conta,
          o que apaga permanentemente o perfil, a estante e as sessões. Para
          avisar você por e-mail sobre acessos de um dispositivo novo, gravamos
          no navegador um cookie que o identifica por até um ano.
        </p>
      </section>
    </div>
  );
}
