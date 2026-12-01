import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { Chromebook } from '@/types/database';
import { cn } from '@/lib/utils';

interface QRCodeStickerProps {
  item: Chromebook;
  className?: string;
}

export const QRCodeSticker: React.FC<QRCodeStickerProps> = ({ item, className }) => {
  // Para leitura ultra-rápida, usamos apenas o ID no QR Code. 
  // O sistema busca o restante dos dados no banco ao escanear.
  const qrData = item.chromebook_id;

  return (
    <div
      className={cn(
        // Estilos de tela (Simulação do tamanho real)
        "p-2 border border-gray-300 flex flex-row items-center justify-between bg-white shadow-sm overflow-hidden gap-1",
        // Estilos de impressão: 3x3cm, sem arredondamento, layout compacto
        "print:w-[3cm] print:h-[3cm] print:p-2 print:border print:border-gray-400 print:rounded-none print:shadow-none print:break-inside-avoid print:bg-white print:text-black",
        className
      )}
      // Dimensões na tela proporcionais ao tamanho de impressão (3x3cm)
      style={{ width: '120px', height: '120px' }}
      data-sticker-id={item.chromebook_id}
    >
      {/* Lado Esquerdo: QR Code */}
      <div className="flex-shrink-0 flex items-center justify-center">
        <QRCodeSVG
          value={qrData}
          size={78}
          level="M"
          includeMargin={false}
          bgColor="#FFFFFF"
          fgColor="#000000"
          style={{ width: '78px', height: '78px' }}
        />
      </div>

      {/* Lado Direito: ID deitada (de cima para baixo) */}
      <div className="flex-1 flex items-center justify-center min-w-0 h-full">
        <h3 className="text-[13px] font-black text-gray-900 leading-none print:text-black whitespace-nowrap [writing-mode:vertical-rl]">
          {item.chromebook_id}
        </h3>
      </div>
    </div>
  );
};