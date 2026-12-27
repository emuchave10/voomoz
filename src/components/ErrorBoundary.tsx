import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('App ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0e0e0f] text-white flex items-center justify-center p-6">
          <div className="max-w-sm w-full rounded-2xl bg-[#191a1d] border border-[#2c2e34] p-6 text-center space-y-3">
            <h2 className="text-base font-bold text-white">Algo correu mal</h2>
            <p className="text-xs text-[#9ca3af] leading-relaxed">
              Ocorreu um erro temporário na ligação. Clique abaixo para recarregar o jogo.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full h-10 rounded-xl bg-[#28a909] hover:bg-[#31c40c] text-white text-xs font-extrabold uppercase cursor-pointer"
            >
              Recarregar a página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
