import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { CartWithSlots } from '@/types/carts';
import { ModalShell } from './ModalShell';
import { toast } from 'sonner';

interface CartQrModalProps {
  carts: CartWithSlots[];
  singleCart?: CartWithSlots | null;
  onClose: () => void;
}

function serializeQrSvg(cart: CartWithSlots): string | null {
  const el = document.getElementById(`qr-svg-${cart.id}`);
  if (!el) return null;
  return new XMLSerializer().serializeToString(el);
}

export const CartQrModal: React.FC<CartQrModalProps> = ({
  carts,
  singleCart,
  onClose,
}) => {
  const downloadSvg = (cart: CartWithSlots) => {
    const svgData = serializeQrSvg(cart);
    if (!svgData) return;
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `etiqueta-${cart.code}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPng = async (cart: CartWithSlots) => {
    const svgData = serializeQrSvg(cart);
    if (!svgData) return;
    const svgUrl = URL.createObjectURL(new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Falha ao converter o QR Code para PNG.'));
        img.src = svgUrl;
      });
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponível neste navegador.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `etiqueta-${cart.code}.png`;
      a.click();
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  };

  if (singleCart) {
    return (
      <ModalShell
        title={`Etiqueta QR · ${singleCart.name}`}
        sub={singleCart.code}
        icon="qr_code_2"
        size="md"
        cancelLabel="Fechar"
        altLabel="Baixar SVG"
        okLabel="Baixar PNG"
        onClose={onClose}
        onAlt={() => downloadSvg(singleCart)}
        onOk={() => {
          void downloadPng(singleCart)
            .then(() => toast.success(`Etiqueta ${singleCart.code} baixada em PNG!`))
            .catch((err: any) => toast.error(err?.message || 'Erro ao baixar PNG.'));
        }}
      >
        <div className="flex flex-col items-center text-center py-3 space-y-4">
          <div className="w-full max-w-[260px] rounded-2xl border border-slate-200 dark:border-dark-outline-variant bg-white p-5 shadow-md flex flex-col items-center gap-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Zelote · {singleCart.name}
            </div>
            <div className="p-2.5 rounded-xl bg-white ring-1 ring-slate-200/80">
              <QRCodeSVG id={`qr-svg-${singleCart.id}`} value={singleCart.code} size={156} />
            </div>
            <span className="inline-flex items-center px-3 py-1 rounded-lg bg-slate-100 border border-slate-200 font-mono text-[13px] font-bold tracking-wider text-slate-900">
              {singleCart.code}
            </span>
            <div className="text-[11px] font-medium text-slate-500 tabular-nums">
              {singleCart.shelves} andares · {singleCart.per_shelf} por andar ({singleCart.shelves * singleCart.per_shelf} vagas)
            </div>
          </div>
          <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs leading-relaxed">
            Cole na lateral do carrinho para abrir a retirada em lote instantaneamente ao bipar.
          </p>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell
      title="Etiquetas QR · Todos os carrinhos"
      sub="Baixe as etiquetas individuais em PNG/SVG ou o pacote completo para impressão."
      icon="qr_code_2"
      size="wide"
      cancelLabel="Fechar"
      okLabel="Baixar todas as etiquetas (SVG)"
      onClose={onClose}
      onOk={() => {
        carts.forEach((c) => downloadSvg(c));
        toast.success('Todas as etiquetas foram baixadas!');
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {carts.map((cart) => (
          <div
            key={cart.id}
            className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/40 dark:bg-dark-surface-container/40 p-4 flex flex-col items-center text-center gap-2.5"
          >
            <div className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface">
              {cart.name}
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-light-outline-variant">
              <QRCodeSVG id={`qr-svg-${cart.id}`} value={cart.code} size={108} />
            </div>
            <span className="px-2 py-0.5 rounded-xs bg-light-surface-container dark:bg-dark-surface-container font-mono text-mono-xs">
              {cart.code}
            </span>
            <div className="font-body text-[11px] text-light-on-surface-variant">
              {cart.shelves} andares · {cart.per_shelf} por andar
            </div>
            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  void downloadPng(cart)
                    .then(() => toast.success(`Etiqueta ${cart.code} baixada em PNG!`))
                    .catch((err: any) => toast.error(err?.message || 'Erro ao baixar PNG.'));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-label text-label-sm hover:border-light-primary"
              >
                <span className="material-symbols-outlined text-[14px]">download</span>
                PNG
              </button>
              <button
                type="button"
                onClick={() => downloadSvg(cart)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-label text-label-sm hover:border-light-primary"
              >
                <span className="material-symbols-outlined text-[14px]">download</span>
                SVG
              </button>
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
};
