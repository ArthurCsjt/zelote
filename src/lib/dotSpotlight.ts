// Luz que acompanha o mouse no fundo pontilhado dos carrinhos e das salas.
// Um único ouvinte para a página inteira; só atualiza duas variáveis de CSS, sem renderizar o React.
import '@/styles/zelote-bolinhas.css';

if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const canvas = (e.target as Element | null)?.closest?.<HTMLElement>('.stitch-dot-canvas');
      if (!canvas) return;
      const box = canvas.getBoundingClientRect();
      canvas.style.setProperty('--mx', `${e.clientX - box.left}px`);
      canvas.style.setProperty('--my', `${e.clientY - box.top}px`);
    },
    { passive: true }
  );
}
export {};
