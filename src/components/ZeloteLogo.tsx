import { useLocation } from 'react-router-dom';
import '@/styles/zelote-logo.css';

// Mesmo desenho do logo-header.svg (caixa branca, borda e sombra), em HTML para poder animar
export function ZeloteLogo() {
  const { pathname, search } = useLocation();

  return (
    // a key refaz a entrada a cada troca de menu
    <span key={pathname + search} className="zl-logo" role="img" aria-label="Zelote">
      {'ZELOTE'.split('').map((letter, i) => (
        <span key={i} className="zl-slot" style={{ animationDelay: `${120 + i * 55}ms` }} aria-hidden="true">
          <span className="zl-letter">{letter}</span>
        </span>
      ))}
    </span>
  );
}
