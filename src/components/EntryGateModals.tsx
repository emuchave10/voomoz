import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Compass,
  Copy,
  ExternalLink,
  FileText,
  MoreHorizontal,
  ShieldCheck,
} from 'lucide-react';

interface EntryGateModalsProps {
  onEntryComplete: () => void;
}

interface InAppBrowserInfo {
  isInApp: boolean;
  appName: 'Instagram' | 'Facebook' | null;
  isAndroid: boolean;
  isIOS: boolean;
}

type EntryStage = 'AGE_18' | 'TERMS_GATE' | 'DONE';
type LegalDocView = null | 'TERMS' | 'PRIVACY';

function detectSocialInAppBrowser(): InAppBrowserInfo {
  if (typeof navigator === 'undefined') {
    return { isInApp: false, appName: null, isAndroid: false, isIOS: false };
  }
  const ua = navigator.userAgent || '';
  const isInstagram = /Instagram/i.test(ua);
  const isFacebook = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);

  return {
    isInApp: isInstagram || isFacebook,
    appName: isInstagram ? 'Instagram' : isFacebook ? 'Facebook' : null,
    isAndroid,
    isIOS,
  };
}

export const EntryGateModals: React.FC<EntryGateModalsProps> = ({ onEntryComplete }) => {
  const browserInfo = useMemo(() => detectSocialInAppBrowser(), []);

  const [stage, setStage] = useState<EntryStage>(() => {
    if (typeof window === 'undefined') return 'DONE';
    try {
      const enteredThisSession = window.sessionStorage.getItem('voomoz_entry_done_v4') === 'true';
      if (enteredThisSession) return 'DONE';
      return 'AGE_18';
    } catch {
      return 'AGE_18';
    }
  });

  const [legalDoc, setLegalDoc] = useState<LegalDocView>(null);
  const [underAgeBlocked, setUnderAgeBlocked] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const androidChromeIntentUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const stripped = window.location.href.replace(/^https?:\/\//i, '');
    return `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(window.location.href)};end`;
  }, []);

  useEffect(() => {
    if (stage === 'DONE') onEntryComplete();
  }, [stage, onEntryComplete]);

  const handleCopyUrl = () => {
    try {
      void navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  // Step 1 -> Step 2 (Maior de 18 -> Termos)
  const handleConfirm18 = () => {
    setLegalDoc(null);
    setUnderAgeBlocked(false);
    setStage('TERMS_GATE');
  };

  // Step 2 -> Step 3 (Termos -> Processamento)
  const handleAcceptTermsAndStart = () => {
    setLegalDoc(null);
    try {
      window.sessionStorage.setItem('voomoz_entry_done_v4', 'true');
    } catch {
      // ignore storage limits
    }
    setStage('DONE');
  };

  // Priority 1: Always require redirecting out of Facebook / Instagram in-app browser
  if (browserInfo.isInApp) {
    return (
      <div
        className="fixed inset-0 z-[95] bg-[#060709] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Abrir no navegador"
      >
        <div className="w-full max-w-[348px] rounded-[24px] bg-[#16171d] border border-white/10 shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden">
          <div className="h-[3px] w-full bg-gradient-to-r from-[#d97706] via-[#fbbf24] to-[#d97706]" />

          <div className="p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-[#f59e0b]/15 border border-[#f59e0b]/35 flex items-center justify-center text-[#fbbf24]">
                <Compass className="w-5 h-5" />
              </span>
              <div className="leading-tight">
                <h2 className="text-[16px] font-bold text-white tracking-tight">
                  Abrir no navegador
                </h2>
                <p className="text-[11.5px] text-[#8e96a8]">
                  {browserInfo.appName} · 18+
                </p>
              </div>
            </div>

            <p className="text-[12.5px] text-[#bfc6d4] leading-relaxed">
              Para melhor desempenho e compatibilidade, abra esta página no{' '}
              <strong className="text-white">
                {browserInfo.isIOS ? 'Safari' : 'Google Chrome'}
              </strong>
              .
            </p>

            <div className="border-y border-white/[0.08] py-3 space-y-2 text-[12px] text-[#c5ccd9]">
              <div className="flex items-center gap-2.5">
                <span className="font-game-balance text-[11px] font-bold text-[#fbbf24] w-4 shrink-0">
                  01
                </span>
                <p>
                  Toque em <MoreHorizontal className="inline w-4 h-4 text-white align-middle" /> no
                  canto superior.
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="font-game-balance text-[11px] font-bold text-[#fbbf24] w-4 shrink-0">
                  02
                </span>
                <p>
                  Escolha{' '}
                  <strong className="text-white">
                    {browserInfo.isIOS ? 'Abrir no Safari' : 'Abrir no navegador'}
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {browserInfo.isAndroid && androidChromeIntentUrl && (
                <a
                  href={androidChromeIntentUrl}
                  className="w-full h-11 rounded-xl bg-[#d90429] hover:bg-[#ef1339] text-white font-extrabold text-[14px] flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(217,4,41,0.34)] transition-colors"
                >
                  <span>Continuar no Chrome</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}

              <button
                type="button"
                onClick={handleCopyUrl}
                className={`w-full h-11 rounded-xl font-bold text-[13.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  browserInfo.isAndroid
                    ? 'bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-white'
                    : 'bg-[#d90429] hover:bg-[#ef1339] text-white'
                }`}
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-[#fbbf24]" />
                    <span>Link copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copiar link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Reusable Legal Document View (Full Terms of Use or Privacy Policy)
  const renderLegalDocumentCard = () => {
    const isTerms = legalDoc === 'TERMS';
    return (
      <div className="relative w-full max-w-[380px] rounded-[24px] bg-[#15161c] border border-white/10 shadow-[0_24px_70px_rgba(0,0,0,0.88)] overflow-hidden">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#d97706] via-[#fbbf24] to-[#d97706]" />

        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isTerms ? (
              <FileText className="w-4 h-4 text-[#fbbf24]" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[#fbbf24]" />
            )}
            <h3 className="text-[15px] font-extrabold text-white tracking-tight">
              {isTerms ? 'Termos de Uso (+18)' : 'Política de Privacidade'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setLegalDoc(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11.5px] font-semibold text-[#d2d7e2] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar
          </button>
        </div>

        <div className="p-5 max-h-[62vh] overflow-y-auto game-scroll space-y-3 text-left text-[12.5px] text-[#c4c9d6] leading-relaxed">
          {isTerms ? (
            <>
              <div className="rounded-xl bg-[#1d1f26] border border-white/[0.06] p-3">
                <p className="font-bold text-white">1. Restrição de Idade (+18)</p>
                <p className="mt-1">
                  O acesso a esta plataforma é permitido exclusivamente a pessoas com idade igual ou
                  superior a 18 anos.
                </p>
              </div>
              <div className="rounded-xl bg-[#1d1f26] border border-white/[0.06] p-3">
                <p className="font-bold text-white">2. Créditos Virtuais</p>
                <p className="mt-1">
                  O saldo de <strong className="text-white">1,000.00 MZN</strong> exibido no jogo é
                  virtual e serve apenas para teste e entretenimento. Créditos virtuais não
                  têm valor monetário e <strong className="text-white">não podem ser levantados</strong>.
                </p>
              </div>
              <div className="rounded-xl bg-[#1d1f26] border border-white/[0.06] p-3">
                <p className="font-bold text-white">3. Apostas com Dinheiro Real</p>
                <p className="mt-1">
                  Para apostar com fundos reais e efetuar levantamentos por M-Pesa ou e-Mola, é
                  necessário criar uma conta diretamente na casa de apostas parceira. Confirme que a operadora tem licença,
                  e leia os respetivos termos e limites. Este site contém links de afiliado e pode
                  receber uma comissão pelos registos.
                </p>
              </div>
              <div className="rounded-xl bg-[#1d1f26] border border-white/[0.06] p-3">
                <p className="font-bold text-white">4. Jogo Responsável e Aleatoriedade</p>
                <p className="mt-1">
                  Cada ronda é independente e aleatória, com as mesmas probabilidades quer aposte quer não.
                  O retorno teórico da demo é de 97%, por isso a longo prazo o jogador perde.
                  Jogue com moderação e nunca arrisque valores destinados às suas necessidades básicas.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl bg-[#1d1f26] border border-white/[0.06] p-3">
                <p className="font-bold text-white">1. Dados Recolhidos</p>
                <p className="mt-1">
                  Recolhemos apenas o número de telemóvel quando preenchido voluntariamente pelo
                  utilizador, além do tipo de dispositivo e do saldo virtual da sessão. Se ativar as
                  notificações, guardamos o identificador necessário para as enviar.
                </p>
              </div>
              <div className="rounded-xl bg-[#1d1f26] border border-white/[0.06] p-3">
                <p className="font-bold text-white">2. Finalidade de Utilização</p>
                <p className="mt-1">
                  O número é usado apenas para o contacto que autorizou sobre a casa parceira. Os
                  restantes dados servem para estatísticas de utilização.
                </p>
              </div>
              <div className="rounded-xl bg-[#1d1f26] border border-white/[0.06] p-3">
                <p className="font-bold text-white">3. Segurança e Controlo</p>
                <p className="mt-1">
                  Nunca solicitamos palavras-passe bancárias, PIN do M-Pesa ou PIN do e-Mola. Pode
                  limpar os dados locais do navegador a qualquer momento.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-[#121318]">
          <button
            type="button"
            onClick={() => setLegalDoc(null)}
            className="w-full h-10 rounded-xl bg-[#272a33] hover:bg-[#323642] text-white text-[13px] font-bold transition-colors cursor-pointer"
          >
            Fechar e Voltar
          </button>
        </div>
      </div>
    );
  };

  // STEP 1: Maior de 18 anos (18+ Age Gate)
  if (stage === 'AGE_18') {
    return (
      <div
        className="fixed inset-0 z-[90] bg-[#060709] flex items-center justify-center p-4 overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Aviso maiores de 18 anos"
      >
        <div className="relative w-full max-w-[362px] rounded-[24px] bg-[#15161c] border border-white/10 shadow-[0_24px_70px_rgba(0,0,0,0.88)] overflow-hidden">
          {/* Warm Gold Top Edge Line + Soft Top Radial Aura */}
          <div className="h-[3px] w-full bg-gradient-to-r from-[#d97706] via-[#fbbf24] to-[#d97706]" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.22),transparent_72%)]"
          />

          <div className="relative px-6 py-7 flex flex-col items-center text-center">
            {/* Circular 18+ Emblem (Gold Theme) */}
            <div className="w-16 h-16 rounded-full bg-[#2b2212] border border-[#926218] flex items-center justify-center shadow-[0_0_24px_rgba(245,158,11,0.22)]">
              <span className="font-game-balance text-[23px] font-extrabold text-[#fbbf24] tracking-tight">
                18+
              </span>
            </div>

            <h2 className="mt-5 text-[21px] font-extrabold text-white leading-tight tracking-tight text-balance">
              Jogo apenas para maiores de 18 anos
            </h2>

            {underAgeBlocked ? (
              <div className="mt-4 w-full space-y-4">
                <div className="rounded-xl bg-[#2a151b] border border-[#e50539]/40 p-3.5 text-[12.5px] text-[#f2cfd6] leading-relaxed">
                  O acesso é permitido apenas a maiores de 18 anos. Por favor, feche esta página.
                </div>
                <button
                  type="button"
                  onClick={() => setUnderAgeBlocked(false)}
                  className="w-full h-10 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-[#d5dae6] text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  Voltar
                </button>
              </div>
            ) : (
              <>
                <p className="mt-3.5 text-[13.5px] text-[#c2c7d4] leading-relaxed">
                  Este jogo é destinado exclusivamente a pessoas com 18 anos ou mais. Confirma a
                  tua idade para avançar para os termos de utilização.
                </p>

                <button
                  type="button"
                  onClick={handleConfirm18}
                  className="mt-6 w-full h-[50px] rounded-[14px] bg-[#d90429] hover:bg-[#ef1339] active:scale-[0.985] text-white font-extrabold text-[15.5px] tracking-wide shadow-[0_0_28px_rgba(217,4,41,0.42)] transition-all cursor-pointer"
                >
                  Tenho 18 anos ou mais
                </button>

                <button
                  type="button"
                  onClick={() => setUnderAgeBlocked(true)}
                  className="mt-3 w-full h-[46px] rounded-[14px] bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[#d0d5e0] font-semibold text-[14px] transition-colors cursor-pointer"
                >
                  Não tenho 18 anos / sair
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // STEP 2: Termos e Condições (antes do Processamento)
  if (stage === 'TERMS_GATE') {
    return (
      <div
        className="fixed inset-0 z-[90] bg-[#060709] flex items-center justify-center p-4 overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Termos e Condições"
      >
        {legalDoc ? (
          renderLegalDocumentCard()
        ) : (
          <div className="relative w-full max-w-[362px] rounded-[24px] bg-[#15161c] border border-white/10 shadow-[0_24px_70px_rgba(0,0,0,0.88)] overflow-hidden">
            <div className="h-[3px] w-full bg-gradient-to-r from-[#d97706] via-[#fbbf24] to-[#d97706]" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.22),transparent_72%)]"
            />

            <div className="relative px-6 py-6 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-full bg-[#2b2212] border border-[#926218] flex items-center justify-center shadow-[0_0_24px_rgba(245,158,11,0.22)]">
                <ShieldCheck className="w-7 h-7 text-[#fbbf24]" />
              </div>

              <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#2a2112] border border-[#855814] text-[#fbbf24] text-[11.5px] font-extrabold tracking-[0.08em] uppercase">
                <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
                <span>DEMO · +18</span>
              </div>

              <h2 className="mt-4 text-[21px] font-extrabold text-white leading-tight tracking-tight">
                Termos e Condições
              </h2>

              <p className="mt-1.5 text-[14px] font-bold text-[#fbbf24]">
                Demo com 1,000 MZN virtuais
              </p>

              <p className="mt-3 text-[13px] text-[#c3c8d4] leading-relaxed">
                O saldo de <strong className="text-white">1,000.00 MZN</strong> é virtual, não tem
                valor monetário e não pode ser levantado. Ao continuar, concorda com os nossos{' '}
                <button
                  type="button"
                  onClick={() => setLegalDoc('TERMS')}
                  className="text-[#fbbf24] hover:text-[#fcd34d] underline underline-offset-2 cursor-pointer font-semibold"
                >
                  termos de uso
                </button>{' '}
                e{' '}
                <button
                  type="button"
                  onClick={() => setLegalDoc('PRIVACY')}
                  className="text-[#fbbf24] hover:text-[#fcd34d] underline underline-offset-2 cursor-pointer font-semibold"
                >
                  política de privacidade
                </button>
                .
              </p>

              <button
                type="button"
                onClick={handleAcceptTermsAndStart}
                className="mt-5 w-full h-[52px] rounded-[14px] bg-[#d90429] hover:bg-[#ef1339] active:scale-[0.985] text-white font-extrabold text-[15.5px] tracking-wide shadow-[0_0_30px_rgba(217,4,41,0.45)] transition-all cursor-pointer"
              >
                Concordo e abrir a demo
              </button>

              <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#7a808f]">
                <span>© VooMoz</span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setLegalDoc('TERMS')}
                  className="hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  Termos
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setLegalDoc('PRIVACY')}
                  className="hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  Privacidade
                </button>
              </div>
              <p className="mt-2 text-[10px] text-[#585e6b] leading-relaxed">
                Este site não faz parte do Facebook ou da Meta Platforms, Inc. Não é patrocinado,
                afiliado nem endossado pelo Facebook.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
};
