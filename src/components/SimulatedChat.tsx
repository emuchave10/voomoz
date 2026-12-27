import React, { useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import { formatMultiplier } from '../utils/gameMath';
import { simulatedPlayer } from '../utils/simulatedPlayers';
import { PlayerAvatar } from './PlayerAvatar';

interface SimulatedChatProps {
  open: boolean;
  onClose: () => void;
  lastCrash: number | null;
}

interface ChatLine {
  id: number;
  bot: number | null;
  text: string;
}

const LOW = ['Esta partiu cedo.', 'Perdi, queria sair em 2x.', 'Nem deu tempo de sair.'];
const MID = ['Saí a meio, ficou equilibrado.', 'Desta vez saí antes.', 'Esperei de mais e perdi.'];
const HIGH = ['Uma ronda alta não torna a próxima mais fácil.', 'Saí muito antes disso.', 'São raras: só cerca de 1 em 10 chega a 10x.'];

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

export const SimulatedChat: React.FC<SimulatedChatProps> = ({ open, onClose, lastCrash }) => {
  const nextId = useRef(2);
  const [lines, setLines] = useState<ChatLine[]>([
    { id: 1, bot: 3, text: 'Olá! Aqui todas as mensagens dos bots são geradas pelo programa.' },
  ]);
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const add = (bot: number | null, text: string) =>
    setLines((prev) => [...prev, { id: nextId.current++, bot, text }].slice(-60));

  useEffect(() => {
    if (lastCrash === null) return;
    const text = pick(lastCrash < 2 ? LOW : lastCrash < 10 ? MID : HIGH);
    add(1 + Math.floor(Math.random() * 20), `${formatMultiplier(lastCrash)}. ${text}`);
  }, [lastCrash]);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: 'end' });
  }, [open, lines.length]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex justify-end" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Chat simulado"
        className="w-full sm:max-w-[380px] h-full bg-[#141516] sm:border-l border-[#2c2e33] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="m-2.5 mb-1 h-[50px] rounded-[14px] bg-[#1e1f22] border border-[#2c2e33] pl-4 pr-2 flex items-center justify-between">
          <h2 className="text-[15px] font-bold text-white">Chat simulado</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar chat"
            className="w-9 h-9 rounded-full bg-[#2a2c30] text-[#c4c8d2] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </header>
        <p className="px-4 py-1.5 text-[12px] text-[#b4b9c4]">Não há pessoas nesta sala. O que escreveres fica só neste ecrã.</p>

        <div className="flex-1 overflow-y-auto game-scroll px-3 py-2 space-y-2.5">
          {lines.map((line) => {
            const bot = line.bot === null ? null : simulatedPlayer(line.bot);
            return (
              <div key={line.id} className={`flex items-end gap-2 ${bot ? '' : 'justify-end'}`}>
                {bot && <PlayerAvatar avatarId={bot.avatarId} initials={bot.initials} bg={bot.avatarBg} size="sm" />}
                <div className={`max-w-[80%] rounded-[14px] px-3 py-2 text-[13.5px] ${bot ? 'bg-[#25272c]' : 'bg-[#8f0024]'}`}>
                  <span className="block text-[11.5px] font-bold text-[#c4c8d2]">{bot ? bot.username : 'Tu'}</span>
                  <span className="text-white break-words">{line.text}</span>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        <form
          className="p-2.5 flex gap-2 border-t border-[#2c2e33]"
          onSubmit={(e) => {
            e.preventDefault();
            const text = draft.trim();
            if (!text) return;
            add(null, text);
            setDraft('');
          }}
        >
          <input
            value={draft}
            maxLength={160}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Escrever mensagem"
            aria-label="Escrever mensagem"
            className="flex-1 min-w-0 h-11 rounded-full bg-[#1e1f22] border border-[#34363d] px-4 text-[16px] text-white placeholder:text-[#9a9da4]"
          />
          <button
            type="submit"
            aria-label="Enviar"
            className="w-11 h-11 rounded-full bg-[#e50539] text-white flex items-center justify-center cursor-pointer"
          >
            <Send className="w-[18px] h-[18px]" />
          </button>
        </form>
      </div>
    </div>
  );
};
