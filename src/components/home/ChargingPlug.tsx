import React from 'react';
import '@/styles/zelote-plug.css';

/** Enfeite: cabo na tomada com um pulso leve. Não mede se o carrinho está mesmo carregando. */
export const ChargingPlug = () => (
  <svg className="zl-plug" width="30" height="16" viewBox="0 0 30 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {/* cabo e plugue */}
    <path d="M1 12c5 0 4-4 9-4h3" />
    <rect x="13" y="4.5" width="7" height="7" rx="2" />
    <path d="M20 6.5h3M20 9.5h3" />
    {/* tomada */}
    <rect x="23" y="2.5" width="5.5" height="11" rx="2" />
    {/* energia passando pelo cabo */}
    <path className="zl-plug-pulso" d="M1 12c5 0 4-4 9-4h3" />
  </svg>
);
