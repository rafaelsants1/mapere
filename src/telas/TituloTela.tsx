import { useEffect, useRef, type ReactNode } from 'react';

// Título da tela. Ao trocar de tela o foco vai para ele, para teclado e leitor de tela
// começarem do topo.
export function TituloTela({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  return (
    <h1 ref={ref} tabIndex={-1} className="titulo">
      {children}
    </h1>
  );
}
