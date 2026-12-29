/* Zelote · Balcão Home Styles */
.zh-home {
  font-family: "Manrope", system-ui, sans-serif;
}

.zh-home .font-display,
.zh-home .font-headline,
.zh-home .font-title {
  font-family: "Lato", sans-serif;
}

.zh-home .font-mono {
  font-family: "Source Code Pro", monospace;
}

.material-symbols-outlined {
  display: inline-block;
  width: 1em;
  height: 1em;
  line-height: 1 !important;
  box-sizing: content-box;
  overflow: hidden;
  white-space: nowrap;
  direction: ltr;
  vertical-align: middle;
}

/* Chromebook 18-col slot matrix (9 cols on mobile) */
.slots-grid {
  display: grid;
  grid-template-columns: repeat(var(--cols, 18), minmax(0, 1fr));
  gap: 4px;
}

@media (max-width: 639px) {
  .slots-grid {
    grid-template-columns: repeat(9, minmax(0, 1fr));
  }

  /* Bandeja de equipamentos soltos: limita a altura no mobile para não alongar a página */
  .slots-grid.tray-scroll {
    max-height: 168px;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-right: 2px;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
  }
}

.slot-tile {
  aspect-ratio: 1;
  border-radius: 7px;
  position: relative;
  display: grid;
  place-items: center;
  font-weight: 600;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
  transition: opacity 200ms ease, box-shadow 180ms ease, background 260ms ease, border-color 260ms ease, color 220ms ease, transform 190ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

/* Textura removida de ::before por desempenho em listas grandes; mantém apenas o gradiente sutil */
.slot-tile:not(.st-vago)::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, transparent 48%);
  opacity: 0.6;
}
.dark .slot-tile:not(.st-vago)::before {
  background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.10) 0%, transparent 48%);
  opacity: 0.5;
}

.boot .slot-tile {
  animation: zl-dock 400ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  animation-delay: calc(var(--d, 0ms) * 0.25);
}

.slot-tile:hover,
.slot-tile:focus-visible {
  transform: translateY(-1px) scale(1.08);
  z-index: 10;
  box-shadow: 0 0 0 2px #0F1829;
  outline: none;
}

.slot-tile:active {
  transform: translateY(0) scale(0.96);
  transition-duration: 90ms;
}

.dark .slot-tile:hover,
.dark .slot-tile:focus-visible {
  box-shadow: 0 0 0 2px #E8EDF8;
}

.fleet-detail .slot-tile {
  height: 36px;
  aspect-ratio: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  line-height: 1;
}

.fleet-detail .slot-sub {
  font-size: 8px;
  font-weight: 600;
  opacity: 0.88;
  letter-spacing: -0.02em;
}

/* Slot semantic states — visual keycap limpo e leve */
.st-free {
  background: linear-gradient(180deg, #E2E8F0 0%, #CBD5E1 100%);
  color: #0F172A;
  border: 1px solid #B6C2D2;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.85),
    0 1px 2px rgba(15, 23, 42, 0.08);
}

.dark .st-free {
  background: linear-gradient(180deg, #353B47 0%, #272B35 100%);
  color: #F1F5F9;
  border: 1px solid #444B59;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.12),
    0 1px 2px rgba(0, 0, 0, 0.35);
}

.st-loose {
  background: linear-gradient(180deg, #5EEAD4 0%, #2DD4BF 100%);
  color: #064E3B;
  border: 1px solid #14B8A6;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    0 1px 2px rgba(13, 148, 136, 0.18);
}

.dark .st-loose {
  background: linear-gradient(180deg, #0D9488 0%, #0F766E 100%);
  color: #ECFEFF;
  border: 1px solid #14B8A6;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.2),
    0 1px 2px rgba(0, 0, 0, 0.35);
}

.st-use {
  background: rgba(37, 99, 235, 0.08);
  color: #1D4ED8;
  border: 1.5px dashed #3B82F6;
}

.dark .st-use {
  background: rgba(59, 130, 246, 0.14);
  color: #93C5FD;
  border: 1.5px dashed #60A5FA;
}

.st-warn {
  background: linear-gradient(180deg, #FEF3C7 0%, #FDE68A 100%);
  color: #78350F;
  border: 1.5px solid #F59E0B;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
}

.dark .st-warn {
  background: rgba(245, 158, 11, 0.22);
  color: #FEF3C7;
  border: 1.5px solid #F59E0B;
}

.st-crit {
  background: linear-gradient(180deg, #FEE2E2 0%, #FECACA 100%);
  color: #7F1D1D;
  border: 1.5px solid #EF4444;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65);
}

.dark .st-crit {
  background: rgba(239, 68, 68, 0.24);
  color: #FEE2E2;
  border: 1.5px solid #F87171;
}

.st-maint {
  background: repeating-linear-gradient(45deg, #94A3B8 0 2px, transparent 2px 5px);
  color: #0F172A;
  border: 1px solid #94A3B8;
}

.dark .st-maint {
  background: repeating-linear-gradient(45deg, #475569 0 2px, transparent 2px 5px);
  color: #E2E8F0;
  border: 1px solid #475569;
}

.st-vago {
  background: rgba(148, 163, 184, 0.06);
  color: transparent;
  border: 1px dashed #B6C2D2;
}

.dark .st-vago {
  border-color: #3A3A42;
}

/* Filter dimming */
#fleet[data-filter="free"] .slot-tile:not(.st-free),
#fleet[data-filter="loose"] .slot-tile:not(.st-loose),
#fleet[data-filter="use"] .slot-tile:not(.st-use),
#fleet[data-filter="warn"] .slot-tile:not(.st-warn),
#fleet[data-filter="crit"] .slot-tile:not(.st-crit),
#fleet[data-filter="maint"] .slot-tile:not(.st-maint),
#fleet[data-filter="vago"] .slot-tile:not(.st-vago) {
  opacity: 0.16;
}

/* Drag, drop & tactile slot animations */
.slot-tile.drag-src {
  background: rgba(76, 111, 245, 0.08) !important;
  border: 1.5px dashed #4C6FF5 !important;
  color: transparent !important;
  box-shadow: none !important;
  transform: scale(0.94);
  opacity: 0.65;
}

.dragging .st-vago {
  border-color: #4C6FF5;
  border-style: dashed;
  background: rgba(76, 111, 245, 0.06);
  animation: zl-slotPulse 1.1s ease-in-out infinite;
}

.slot-tile.drag-over-ok,
.room-chip.drag-over-ok {
  outline: 2px solid #16A34A;
  outline-offset: 2px;
  transform: translateY(-2px) scale(1.14);
  background: rgba(22, 163, 74, 0.14) !important;
  box-shadow: 0 8px 18px -4px rgba(22, 163, 74, 0.45);
  transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 140ms ease;
  z-index: 6;
}

.slot-tile.land {
  animation: zl-land 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.slot-tile.sel-src {
  box-shadow: 0 0 0 2px #4C6FF5, 0 0 0 5px rgba(76, 111, 245, 0.3) !important;
  animation: zl-lift 900ms ease-in-out infinite alternate;
  z-index: 4;
}

@keyframes zl-dock {
  from {
    opacity: 0;
    transform: scale(0.3);
  }
}

@keyframes zl-land {
  0% {
    transform: scale(0.5);
    opacity: 0.3;
  }
  55% {
    transform: scale(1.22);
  }
  100% {
    transform: none;
    opacity: 1;
  }
}

@keyframes zl-lift {
  to {
    transform: translateY(-2px) scale(1.08);
  }
}

@keyframes zl-slotPulse {
  50% {
    opacity: 0.45;
  }
}

.stitch-dot-canvas {
  background-color: #EEF3F9;
  background-image: radial-gradient(rgba(100, 116, 139, 0.30) 1px, transparent 1px);
  background-size: 22px 22px;
}

.dark .stitch-dot-canvas {
  background-color: #15171C;
  background-image: radial-gradient(rgba(148, 163, 184, 0.20) 1px, transparent 1px);
  background-size: 22px 22px;
}

/* Tactile Finish & Inner Top Highlights */
#fleet {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.9),
    0 2px 6px rgba(15, 24, 41, 0.04);
  transition:
    transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1),
    box-shadow 160ms ease,
    border-color 160ms ease;
}
.dark #fleet {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    0 4px 14px rgba(0, 0, 0, 0.35);
}

/* Multi-select toggle animation */
@keyframes multiPulse {
  0% {
    box-shadow: 0 0 0 0 rgba(27, 62, 207, 0.35);
  }
  70% {
    box-shadow: 0 0 0 7px rgba(27, 62, 207, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(27, 62, 207, 0);
  }
}
#btn-multi-toggle {
  transition:
    transform 140ms cubic-bezier(0.2, 0.8, 0.2, 1),
    background-color 160ms ease,
    border-color 160ms ease,
    color 160ms ease;
}
#btn-multi-toggle:active {
  transform: scale(0.95);
}
#btn-multi-toggle[aria-pressed="true"] {
  animation: multiPulse 1.8s ease-out infinite;
}
#btn-multi-toggle[aria-pressed="true"] .material-symbols-outlined {
  transform: scale(1.12);
  transition: transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}

/* Tema Azul Marinho Profundo (Azul) */
html[data-theme="azul"] .stitch-dot-canvas {
  background-color: #0E1729;
  background-image: radial-gradient(rgba(147, 197, 253, 0.22) 1px, transparent 1px);
  background-size: 22px 22px;
}
html[data-theme="azul"] .st-free {
  background: linear-gradient(#3A4B6B, #2C3A55);
  color: #E8EDF8;
  border: 0;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
}
html[data-theme="azul"] .st-loose {
  background: linear-gradient(#23909A, #1A6F7A);
  color: #ECFEFF;
  border: 0;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);
}
html[data-theme="azul"] .st-use {
  background: rgba(76, 111, 245, 0.14);
  color: #A5C0FF;
  border: 1.5px dashed #4C6FF5;
}
html[data-theme="azul"] .st-warn {
  background: rgba(242, 178, 76, 0.28);
  color: #FEF3C7;
  border: 2px solid #F2B24C;
}
html[data-theme="azul"] .st-crit {
  background: rgba(255, 130, 114, 0.28);
  color: #FEE2E2;
  border: 2px solid #FF8272;
}
html[data-theme="azul"] .st-maint {
  background: repeating-linear-gradient(45deg, #3E4E6E 0 2px, transparent 2px 5px);
  color: #E8EDF8;
  border: 1px solid #3E4E6E;
}
html[data-theme="azul"] .st-vago {
  background: transparent;
  color: transparent;
  border: 1.5px dotted #3E4E6E;
}
html[data-theme="azul"] [data-space-box] {
  background-color: #141F36;
  border-color: #2E4268;
}
html[data-theme="azul"] .room-chip {
  background-color: #1D2E4F;
  border-color: #3A5585;
}
html[data-theme="azul"] [data-room-cb] {
  background-color: #162847;
  border-color: #2E7D5B;
  color: #ECFDF5;
}
html[data-theme="azul"] [data-room-cb].room-cb-warn {
  background-color: #4A2E0B;
  border-color: #F2B24C;
  color: #FEF3C7;
}
html[data-theme="azul"] [data-room-cb].room-cb-crit {
  background-color: #5C1A1C;
  border-color: #FF8272;
  color: #FEE2E2;
}
html[data-theme="azul"] [data-room-cb].room-cb-loan {
  background-color: #16336B;
  border-color: #4C6FF5;
  color: #DBEAFE;
}

/* Tema Preto Puro (Black) */
html[data-theme="black"] .stitch-dot-canvas {
  background-color: #090A0D;
  background-image: radial-gradient(rgba(148, 163, 184, 0.16) 1px, transparent 1px);
  background-size: 22px 22px;
}

/* Acabamento tátil nos cartões principais */
section[aria-label="Boas-vindas e marca da instituição"],
aside > section,
#building-map {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.9),
    0 2px 6px rgba(15, 24, 41, 0.04);
  transition:
    transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1),
    box-shadow 160ms ease,
    border-color 160ms ease;
}
.dark section[aria-label="Boas-vindas e marca da instituição"],
.dark aside > section,
.dark #building-map {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    0 4px 14px rgba(0, 0, 0, 0.35);
}
/* Refino do tema claro: contraste profissional entre fundo, cartões e canvas */
html:not(.dark) body,
html:not(.dark) .min-h-screen,
html:not(.dark) .zh-home {
  background-color: #E9EFF7 !important;
  background-image: radial-gradient(ellipse 80% 50% at 50% -10%, rgba(255, 255, 255, 0.72), transparent 70%);
}
html:not(.dark) section[aria-label="Boas-vindas e marca da instituição"],
html:not(.dark) #fleet,
html:not(.dark) aside > section,
html:not(.dark) #building-map,
html:not(.dark) [data-slot="changelog-timeline"] {
  background: #FFFFFF;
  border-color: #C9D4E4;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.95),
    0 1px 2px rgba(15, 23, 42, 0.05),
    0 8px 24px -16px rgba(15, 23, 42, 0.22);
}
html[data-theme="azul"] section[aria-label="Boas-vindas e marca da instituição"],
html[data-theme="azul"] #fleet,
html[data-theme="azul"] aside > section,
html[data-theme="azul"] #building-map {
  background: linear-gradient(180deg, #17223A 0%, #131C2D 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.1),
    0 4px 16px rgba(4, 8, 16, 0.42);
}
html[data-theme="black"] section[aria-label="Boas-vindas e marca da instituição"],
html[data-theme="black"] #fleet,
html[data-theme="black"] aside > section,
html[data-theme="black"] #building-map {
  background: linear-gradient(180deg, #17191F 0%, #121419 100%);
  border-color: #2A2E38;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.07),
    0 4px 18px rgba(0, 0, 0, 0.5);
}

/* Animação e acabamento dos modais */
@keyframes modalIn {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.modal-animate-in {
  animation: modalIn 180ms cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}

/* Acabamento dos modais e campos de formulário */
#modal-box {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.85),
    0 24px 48px -12px rgba(15, 24, 41, 0.24),
    0 8px 16px -4px rgba(15, 24, 41, 0.08);
}
.dark #modal-box {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    0 28px 56px -12px rgba(0, 0, 0, 0.65);
}
#modal-body input:not([type="checkbox"]):not([type="radio"]),
#modal-body select,
#modal-body textarea {
  border-radius: 10px;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}
#modal-body input:not([type="checkbox"]):not([type="radio"]):focus,
#modal-body select:focus,
#modal-body textarea:focus {
  outline: none;
  border-color: #1B3ECF;
  box-shadow: 0 0 0 3px rgba(27, 62, 207, 0.14);
}
.dark #modal-body input:not([type="checkbox"]):not([type="radio"]):focus,
.dark #modal-body select:focus,
.dark #modal-body textarea:focus {
  border-color: #4C6FF5;
  box-shadow: 0 0 0 3px rgba(76, 111, 245, 0.22);
}
#modal-ok {
  background: linear-gradient(180deg, #274CE0 0%, #1B3ECF 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.28),
    0 2px 6px rgba(27, 62, 207, 0.25);
  transition: transform 120ms ease, filter 140ms ease, box-shadow 140ms ease;
}
#modal-ok:hover {
  filter: brightness(1.07);
}
#modal-ok:active {
  transform: translateY(1px);
}
.dark #modal-ok {
  background: linear-gradient(180deg, #5C7CFF 0%, #4C6FF5 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.3),
    0 2px 10px rgba(76, 111, 245, 0.3);
}

/* Fundo da página nos temas Azul e Preto */
html[data-theme="azul"] body,
html[data-theme="azul"] .min-h-screen {
  background-color: #0C1320 !important;
}
html[data-theme="black"] body,
html[data-theme="black"] .min-h-screen {
  background-color: #000000 !important;
}

/* Tema Azul para ChangelogTimeline (Atividade recente) */
html[data-theme="azul"] [data-slot="changelog-timeline"] {
  background: linear-gradient(180deg, #17223A 0%, #131C2D 100%) !important;
  border-color: #2B3D5E !important;
}
html[data-theme="azul"] [data-slot="changelog-timeline"] [data-live-status] {
  background-color: #0F1727 !important;
  border-color: #2B3D5E !important;
}

/* Dock mobile da Home com 6 atalhos: tipografia nítida sem distorção horizontal */
.lg-home-dock [data-liquid-nav-label] {
  font-size: clamp(9px, 2.35vw, 10.5px);
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.1;
  white-space: nowrap;
}

@media (max-width: 360px) {
  .lg-home-dock [data-liquid-nav-label] {
    font-size: 8.5px;
    letter-spacing: -0.03em;
  }
}


/* Bolinhas acendem em volta do mouse (atrás dos carrinhos e das salas) */
.stitch-dot-canvas { isolation: isolate; --luz: #4c6ff5; }
.dark .stitch-dot-canvas { --luz: #9db4ff; }
.stitch-dot-canvas::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background:
    radial-gradient(var(--luz) 1.6px, transparent 2px) 0 0 / 22px 22px,
    radial-gradient(160px circle at var(--mx, 50%) var(--my, 50%), color-mix(in srgb, var(--luz) 14%, transparent), transparent 100%);
  -webkit-mask-image: radial-gradient(160px circle at var(--mx, 50%) var(--my, 50%), #000, transparent 100%);
  mask-image: radial-gradient(160px circle at var(--mx, 50%) var(--my, 50%), #000, transparent 100%);
  opacity: 0;
  transition: opacity 300ms ease;
}
@media (hover: hover) {
  .stitch-dot-canvas:hover::before { opacity: 1; }
}
