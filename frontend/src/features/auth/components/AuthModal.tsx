import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useAuth } from "../../../app/AuthContext";
import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";
import { AuthTabs } from "./AuthTabs";

export function AuthModal() {
  const { authModalOpen, authModalMode, openAuthModal, closeAuthModal } =
    useAuth();

  const isLogin = authModalMode === "login";

  return (
    <Dialog.Root
      open={authModalOpen}
      onOpenChange={(open) => {
        if (!open) closeAuthModal();
      }}
    >
      <AnimatePresence>
        {authModalOpen && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/10 bg-[#111622] p-6 shadow-2xl focus:outline-none"
              >
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="font-hud-mono text-[0.625rem] uppercase tracking-widest text-[#38BDF8]">
                      [ ACESSO // SPEAROW HUD ]
                    </p>
                    <Dialog.Title className="mt-1 text-xl font-bold tracking-tight text-zinc-100">
                      {isLogin ? "Entrar no Spearow" : "Criar conta no Spearow"}
                    </Dialog.Title>
                    <Dialog.Description className="mt-1 text-xs text-zinc-400">
                      {isLogin
                        ? "Acesse sua estante, sessões registradas e diário de campanhas."
                        : "Crie sua conta e confirme seu e-mail para registrar suas campanhas."}
                    </Dialog.Description>
                  </div>

                  <Dialog.Close
                    aria-label="Fechar modal"
                    className="rounded-lg border border-white/10 bg-[#161C2B] p-1.5 text-zinc-400 transition-colors hover:bg-[#1b2234] hover:text-zinc-100"
                  >
                    <X className="h-4 w-4" />
                  </Dialog.Close>
                </div>

                <AuthTabs active={isLogin ? "login" : "register"} layoutId="auth-modal-tab" onSelect={openAuthModal} />

                {isLogin ? (
                  <LoginForm
                    onSuccess={closeAuthModal}
                    onSwitchToRegister={() => openAuthModal("register")}
                  />
                ) : (
                  <RegisterForm
                    onSwitchToLogin={() => openAuthModal("login")}
                  />
                )}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
