import logo from './logo.json';

// Assinatura "Mapere." do pacote M3, igual à da landing (src/components/Logo.astro).
// No topo o M fica abaixo de 48 px, então entra o rio simplificado do próprio pacote.
export function Logo() {
  return (
    <svg className="logo" viewBox={logo.viewBox} fill="currentColor" role="img" aria-label="Mapere.">
      <path d={logo.simbolo24} transform="translate(1.75 7.5) scale(2.0625)" />
      {logo.letras.map((d) => (
        <path key={d.slice(0, 24)} d={d} />
      ))}
      <path d={logo.ponto} fill="var(--brasa)" />
    </svg>
  );
}
