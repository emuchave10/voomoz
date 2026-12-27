import React, { useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import {
  AppConfigData,
  HTTP_URL_PATTERN,
  isValidPhoneInput,
  normalizePhoneInput,
  submitPhoneRegistration,
} from '../services/firestoreService';

interface PartnerModalProps {
  open: boolean;
  onClose: () => void;
  balance: number;
  config: AppConfigData;
  sessionId: string;
  device: string;
  registeredPhone: string | null;
  onRegistered: (phone: string) => void;
}

/**
 * Apresentação da casa parceira. Os avisos são fixos no código de propósito:
 * não podem ser substituídos por textos do painel de administração.
 */
export const PartnerModal: React.FC<PartnerModalProps> = ({
  open,
  onClose,
  balance,
  config,
  sessionId,
  device,
  registeredPhone,
  onRegistered,
}) => {
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const partnerUrl = HTTP_URL_PATTERN.test(config.registrationUrl) ? config.registrationUrl : '';
  const extraUrl = HTTP_URL_PATTERN.test(config.secondaryButtonUrl) ? config.secondaryButtonUrl : '';

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = normalizePhoneInput(phone);
    const normalized = trimmed.startsWith('+') ? trimmed : normalizePhoneInput(`+258 ${trimmed}`);
    if (!isValidPhoneInput(trimmed)) {
      setError('Introduz um número válido (ex.: 84 123 4567).');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await submitPhoneRegistration({ sessionId, phone: normalized, balanceAtRegistration: balance, device });
      onRegistered(normalized);
    } catch {
      setError('Não foi possível guardar o número. Tenta novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/75 flex items-center justify-center p-3.5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[380px] my-auto rounded-[22px] bg-[#1a1b1f] border border-white/10 p-5 space-y-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-3.5 top-3.5 w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-[#b4bac8] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <p className="text-[11.5px] font-bold text-[#ffb238]">Publicidade · +18</p>
          <h2 id="partner-title" className="mt-1 pr-8 text-[19px] font-extrabold text-white leading-snug">
            Criar conta na casa parceira
          </h2>
        </div>

        <ul className="space-y-2 text-[13px] text-[#d3d8e3] leading-relaxed list-disc pl-4">
          <li>
            O saldo desta demo é virtual. <strong className="text-white">Não pode ser levantado</strong> nem
            transferido para a casa parceira.
          </li>
          <li>Ganhar aqui não significa ganhar com dinheiro real. O jogo tem vantagem da casa e podes perder tudo o que depositares.</li>
          <li>Podemos receber uma comissão se te registares através deste link.</li>
        </ul>

        {partnerUrl ? (
          <a
            href={partnerUrl}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="w-full h-12 rounded-[14px] bg-[#0b7f75] hover:bg-[#0d9488] text-white font-bold text-[14.5px] flex items-center justify-center gap-2"
          >
            Visitar a casa parceira
            <ExternalLink className="w-4 h-4" />
          </a>
        ) : (
          <p className="rounded-[14px] bg-[#23252a] px-3 py-3 text-center text-[13px] text-[#c5cad6]">
            De momento não há casa parceira disponível.
          </p>
        )}

        {config.secondaryButtonText.trim() && extraUrl && (
          <a
            href={extraUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-[#dde1eb] font-semibold text-[12.5px] flex items-center justify-center"
          >
            {config.secondaryButtonText}
          </a>
        )}

        {registeredPhone ? (
          <p className="text-[12.5px] text-[#c5cad6]">Contacto guardado: {registeredPhone}</p>
        ) : (
          <form onSubmit={handlePhoneSubmit} className="border-t border-white/10 pt-3.5 space-y-2.5">
            <label htmlFor="partner-phone" className="block text-[12.5px] font-semibold text-white">
              Queres que te contactemos? (opcional)
            </label>
            <div className="flex gap-2">
              <input
                id="partner-phone"
                type="tel"
                autoComplete="tel"
                maxLength={20}
                placeholder="84 000 0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="flex-1 min-w-0 h-10 rounded-xl bg-[#111216] border border-white/15 px-3 text-[13.5px] text-white placeholder:text-[#7b8292] focus:outline-none focus:border-[#0fb5a6]"
              />
              <button
                type="submit"
                disabled={!consent || submitting}
                className="h-10 px-4 rounded-xl bg-[#2c2f37] hover:bg-[#383c46] disabled:opacity-50 text-white text-[13px] font-bold cursor-pointer disabled:cursor-not-allowed"
              >
                {submitting ? 'A enviar' : 'Enviar'}
              </button>
            </div>
            <label className="flex items-start gap-2 text-[12px] text-[#b4bac8] leading-snug">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5"
              />
              Tenho 18 anos ou mais e aceito ser contactado por telefone ou WhatsApp sobre a casa parceira.
            </label>
            {error && <p className="text-[12px] text-[#ff7b88]">{error}</p>}
          </form>
        )}
      </div>
    </div>
  );
};
