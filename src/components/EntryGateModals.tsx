import React, { useEffect, useState } from 'react';

export const ENTRY_STORAGE_KEY = 'voomoz_estudo_entrada_v1';

interface EntryGateModalsProps {
  onEntryComplete: () => void;
}

function alreadyEntered(): boolean {
  try {
    return window.sessionStorage.getItem(ENTRY_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export const EntryGateModals: React.FC<EntryGateModalsProps> = ({ onEntryComplete }) => {
  const [done, setDone] = useState(alreadyEntered);
  const [underAge, setUnderAge] = useState(false);

  useEffect(() => {
    if (done) onEntryComplete();
  }, [done, onEntryComplete]);

  if (done) return null;

  const enter = () => {
    try {
      window.sessionStorage.setItem(ENTRY_STORAGE_KEY, 'true');
    } catch {
      // Sem armazenamento, o aviso volta a aparecer na próxima visita.
    }
    setDone(true);
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-[#060709] overflow-y-auto flex p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-title"
    >
      <div className="m-auto w-full max-w-[370px] rounded-[24px] bg-[#1b1c1d] border border-white/10 px-6 py-7 text-center">
        <div className="mx-auto w-16 h-16 rounded-full bg-[#3a0a17] border border-[#e50539] flex items-center justify-center text-[22px] font-extrabold text-white">
          18+
        </div>
        <h1 id="entry-title" className="mt-5 text-[22px] font-extrabold text-white leading-tight">
          Projeto de estudo de um jogo crash
        </h1>
        {underAge ? (
          <>
            <p className="mt-4 text-[14px] text-[#d8dce6]">Este projeto é só para maiores de 18 anos. Fecha esta página.</p>
            <button
              type="button"
              onClick={() => setUnderAge(false)}
              className="mt-5 w-full h-[46px] rounded-[14px] border border-white/15 text-white font-semibold cursor-pointer"
            >
              Voltar
            </button>
          </>
        ) : (
          <>
            <ul className="mt-4 space-y-2 text-left text-[14px] text-[#d8dce6] list-disc pl-5">
              <li>Os 1,000 MZN são virtuais e não podem ser levantados.</li>
              <li>Os outros jogadores e o chat são simulados.</li>
              <li>O site não recolhe dados pessoais.</li>
              <li>Não aceita dinheiro nem leva a casas de apostas.</li>
            </ul>
            <button
              type="button"
              onClick={enter}
              className="mt-6 w-full h-[50px] rounded-[14px] bg-[#e50539] hover:bg-[#f01a4c] text-white font-extrabold text-[15.5px] cursor-pointer"
            >
              Tenho 18 anos ou mais
            </button>
            <button
              type="button"
              onClick={() => setUnderAge(true)}
              className="mt-3 w-full h-[46px] rounded-[14px] border border-white/15 text-[#d8dce6] font-semibold text-[14px] cursor-pointer"
            >
              Não tenho 18 anos
            </button>
          </>
        )}
      </div>
    </div>
  );
};
