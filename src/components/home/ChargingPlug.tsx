import React from 'react';
import '@/styles/zelote-plug.css';

/** Sinal visual de carrinho na tomada. É um enfeite: não mede a carga de verdade. */
export const ChargingPlug = () => (
  <span className="zl-carga" role="img" aria-label="Carrinho na tomada" title="Carrinho na tomada">
    <span className="zl-bateria" aria-hidden="true">
      <span className="zl-nivel" />
      <svg viewBox="0 0 10 14" width="8" height="11"><path d="M6 0 0 8h4l-1 6 7-9H6z" /></svg>
    </span>
  </span>
);
