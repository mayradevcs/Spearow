import { useState, type FormEvent } from "react";
import {
  useAccountMutations,
  useTwoFactorQuery,
  type TwoFactorSetup,
} from "../api/accountApi";
import {
  FeedbackMessage,
  TextField,
  primaryButtonClass,
  useSubmit,
} from "./fields";
import { showNotice } from "../../../shared/lib/notice";

const linkClass =
  "text-xs text-zinc-400 underline underline-offset-4 transition-colors duration-150 hover:text-zinc-100";

type Step = "status" | "password" | "scan" | "codes" | "disable" | "renew";

export function TwoFactorSettings({ required }: { required: boolean }) {
  const status = useTwoFactorQuery();
  const {
    setupTwoFactor,
    enableTwoFactor,
    disableTwoFactor,
    renewRecoveryCodes,
  } = useAccountMutations();
  const { isSubmitting, feedback, setFeedback, submit } = useSubmit();
  const [step, setStep] = useState<Step>("status");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const goTo = (next: Step) => {
    setPassword("");
    setCode("");
    setCopied(false);
    setFeedback(null);
    setStep(next);
  };

  const onSubmit = (action: () => Promise<void>) => (event: FormEvent) => {
    event.preventDefault();
    void submit(action);
  };

  const showCodes = (next: string[]) => {
    setCodes(next);
    goTo("codes");
  };

  const cancel = (
    <button type="button" className={linkClass} onClick={() => goTo("status")}>
      Cancelar
    </button>
  );

  const passwordField = (
    <TextField
      label="Senha atual para as duas etapas"
      type="password"
      autoComplete="current-password"
      value={password}
      onChange={setPassword}
    />
  );

  const codeField = (
    <TextField
      label="Código de 6 dígitos"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      value={code}
      onChange={(value) => setCode(value.replace(/\D/g, ""))}
    />
  );

  if (step === "codes") {
    return (
      <div className="space-y-4">
        <p className="text-sm text-zinc-400">
          Guarde estes códigos. Cada um entra{" "}
          <strong className="text-zinc-100">uma vez</strong> se você ficar sem o
          celular. Eles não aparecem de novo.
        </p>
        <ul className="grid grid-cols-2 gap-x-8 gap-y-1.5 font-mono text-sm text-zinc-100">
          {codes.map((recovery) => (
            <li key={recovery}>{recovery}</li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-5">
          <button type="button" className={primaryButtonClass} onClick={() => goTo("status")}>
            Já guardei
          </button>
          <button
            type="button"
            className={linkClass}
            onClick={() =>
              void navigator.clipboard.writeText(codes.join("\n")).then(
                () => setCopied(true),
                () => showNotice("Não foi possível copiar. Anote os códigos manualmente.")
              )
            }
          >
            {copied ? "Copiados" : "Copiar todos"}
          </button>
        </div>
      </div>
    );
  }

  if (step === "password") {
    return (
      <form
        onSubmit={onSubmit(async () => {
          setSetup(await setupTwoFactor(password));
          goTo("scan");
        })}
        className="space-y-3"
      >
        {passwordField}
        <div className="flex items-center gap-5">
          <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
            Continuar
          </button>
          {cancel}
        </div>
        <FeedbackMessage feedback={feedback} />
      </form>
    );
  }

  if (step === "scan" && setup) {
    return (
      <form
        onSubmit={onSubmit(async () => showCodes((await enableTwoFactor(code)).codes))}
        className="space-y-4"
      >
        <p className="text-sm text-zinc-400">
          Leia o QR com um aplicativo autenticador (Google Authenticator, Aegis,
          1Password...) e digite o código que aparecer.
        </p>
        <img src={setup.qrCodeDataUrl} alt="QR code para o aplicativo autenticador" className="h-44 w-44" />
        <p className="text-xs text-zinc-400">
          Sem câmera? Digite no aplicativo:
          <span className="mt-1 block break-all font-mono text-sm text-zinc-100">
            {setup.secret.match(/.{1,4}/g)?.join(" ")}
          </span>
        </p>
        {codeField}
        <div className="flex items-center gap-5">
          <button type="submit" disabled={isSubmitting || code.length !== 6} className={primaryButtonClass}>
            Ativar
          </button>
          {cancel}
        </div>
        <FeedbackMessage feedback={feedback} />
      </form>
    );
  }

  if (step === "disable" || step === "renew") {
    const disabling = step === "disable";
    return (
      <form
        onSubmit={onSubmit(async () => {
          if (disabling) {
            await disableTwoFactor(password, code);
            goTo("status");
          } else {
            showCodes((await renewRecoveryCodes(password, code)).codes);
          }
        })}
        className="space-y-3"
      >
        <p className="text-sm text-zinc-400">
          {!disabling
            ? "Os códigos antigos param de funcionar."
            : required
              ? "Seu cargo fica suspenso até você ativar de novo."
              : "Sua conta volta a pedir só a senha."}
        </p>
        {passwordField}
        {codeField}
        <div className="flex items-center gap-5">
          <button type="submit" disabled={isSubmitting || code.length !== 6} className={primaryButtonClass}>
            {disabling ? "Desativar" : "Gerar"}
          </button>
          {cancel}
        </div>
        <FeedbackMessage feedback={feedback} />
      </form>
    );
  }

  if (status.isPending) {
    return <p className="text-sm text-zinc-400">Carregando...</p>;
  }

  if (status.isError) {
    return (
      <p role="alert" className="text-sm text-zinc-400">
        Não foi possível carregar.{" "}
        <button type="button" className={linkClass} onClick={() => void status.refetch()}>
          Tentar novamente
        </button>
      </p>
    );
  }

  if (!status.data.enabled) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-zinc-400">
          Ao entrar, além da senha, o Spearow pede um código do seu celular.
          {required && (
            <strong className="mt-1 block text-amber-300">
              Seu cargo exige as duas etapas.
            </strong>
          )}
        </p>
        <button type="button" className={primaryButtonClass} onClick={() => goTo("password")}>
          Ativar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-400">
        <span className="font-semibold text-emerald-300">Ativa.</span> Restam{" "}
        {status.data.recoveryCodesLeft} códigos de recuperação.
      </p>
      <div className="flex flex-wrap items-center gap-5">
        <button type="button" className={primaryButtonClass} onClick={() => goTo("renew")}>
          Gerar novos códigos
        </button>
        <button type="button" className={linkClass} onClick={() => goTo("disable")}>
          Desativar
        </button>
      </div>
    </div>
  );
}
