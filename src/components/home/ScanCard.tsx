import React, { useMemo, useState } from 'react';
import { QrCode, RotateCcw, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { QRCodeReader } from '@/components/QRCodeReader';
import { EquipmentDetails } from './EquipmentDetails';
import type { CartChromebookItem, CartsSnapshot } from '@/types/carts';

interface ScanCardProps {
  snapshot: CartsSnapshot;
  onStartReturn: (chromebookId: string) => void;
  onLocate?: (chromebookId: string | null) => void;
}

interface ScanLookupResult {
  item: CartChromebookItem;
  cartName: string | null;
  cartCode: string | null;
  shelfNumber: number | null;
  drawerNumber: number | null;
}

const STATE_META: Record<
  CartChromebookItem['state'],
  { label: string; dot: string; badge: string }
> = {
  vago: { label: 'Vago', dot: 'bg-slate-500', badge: 'border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300' },
  free: {
    label: 'Disponível',
    dot: 'bg-emerald-500',
    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  loose: {
    label: 'Fora do carrinho',
    dot: 'bg-teal-500',
    badge: 'border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300',
  },
  use: {
    label: 'Emprestado',
    dot: 'bg-blue-500',
    badge: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  },
  warn: {
    label: 'Atraso 24–48h',
    dot: 'bg-amber-500',
    badge: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  crit: {
    label: 'Atraso +48h',
    dot: 'bg-rose-500',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
  maint: {
    label: 'Manutenção',
    dot: 'bg-slate-500',
    badge: 'border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300',
  },
};

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

function resolveSmartCode(raw: string, index: Map<string, ScanLookupResult>): string {
  const clean = normalizeCode(raw);
  if (!clean) return '';
  if (index.has(clean)) return clean;

  // Apenas dígitos: ex.: "12" -> "CHR012", "4" -> "CHR004"
  if (/^\d+$/.test(clean)) {
    const padded = `CHR${clean.padStart(3, '0')}`;
    if (index.has(padded)) return padded;
    const rawChr = `CHR${clean}`;
    if (index.has(rawChr)) return rawChr;
    const match = Array.from(index.keys()).find((k) => {
      const digits = k.replace(/\D/g, '');
      return digits !== '' && Number(digits) === Number(clean);
    });
    if (match) return match;
  }

  // Prefixo CHR sem zeros à esquerda: ex.: "CHR12" -> "CHR012"
  const chrMatch = clean.match(/^CHR[-_]?(\d+)$/);
  if (chrMatch) {
    const padded = `CHR${chrMatch[1].padStart(3, '0')}`;
    if (index.has(padded)) return padded;
  }

  // Fallback: busca parcial por código
  const partial = Array.from(index.keys()).find((k) => k.includes(clean));
  return partial ?? clean;
}

export const ScanCard: React.FC<ScanCardProps> = ({ snapshot, onStartReturn, onLocate }) => {
  const [scannerOpen, setScannerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  const index = useMemo(() => {
    const map = new Map<string, ScanLookupResult>();

    snapshot.carts.forEach((cart) => {
      cart.slots.forEach((slot, idx) => {
        if (!slot) return;
        const shelfNumber = Math.floor(idx / Math.max(1, cart.per_shelf)) + 1;
        const drawerNumber = (idx % Math.max(1, cart.per_shelf)) + 1;
        map.set(normalizeCode(slot.chromebook_id), {
          item: slot,
          cartName: cart.name,
          cartCode: cart.code,
          shelfNumber,
          drawerNumber,
        });
      });
    });

    snapshot.looseItems.forEach((item) => {
      map.set(normalizeCode(item.chromebook_id), {
        item,
        cartName: null,
        cartCode: null,
        shelfNumber: null,
        drawerNumber: null,
      });
    });

    return map;
  }, [snapshot]);

  const result = selectedCode ? index.get(selectedCode) ?? null : null;
  const notFound = Boolean(selectedCode && !result);

  const handleLookup = (raw: string) => {
    const code = resolveSmartCode(raw, index);
    if (!code) return;
    setQuery(code);
    setSelectedCode(code);
    onLocate?.(index.has(code) ? code : null);
  };

  const handleClear = () => {
    setQuery('');
    setSelectedCode(null);
    onLocate?.(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleLookup(query);
  };

  const handleQrScan = (_data: string, code: string) => {
    handleLookup(code);
  };

  const isActiveLoan =
    result &&
    (result.item.state === 'use' ||
      result.item.state === 'warn' ||
      result.item.state === 'crit');

  const meta = result ? STATE_META[result.item.state] : null;

  return (
    <>
      <section
        aria-label="Scan de equipamentos"
        className="bg-white dark:bg-dark-surface-container-low border border-[#C9D4E4] dark:border-dark-outline-variant/80 rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_1px_2px_rgba(15,23,42,0.05),0_8px_24px_-16px_rgba(15,23,42,0.22)] dark:shadow-sm p-4 flex flex-col gap-3 max-sm:p-2.5 max-sm:gap-2"
      >
        <div className="flex items-start justify-between gap-2 max-sm:order-1">
          <div className="min-w-0 max-sm:sr-only">
            <h3 className="font-headline text-[15px] font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface">
              Scan
            </h3>
            <p className="mt-0.5 font-body text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Consulte status, carrinho e posição
            </p>
          </div>

          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[11.5px] font-semibold shadow-sm hover:opacity-95 active:scale-[0.98] transition-all shrink-0 max-sm:w-full max-sm:justify-center max-sm:h-16 max-sm:rounded-2xl max-sm:text-lg max-sm:gap-3 max-sm:[&>svg]:w-7 max-sm:[&>svg]:h-7"
          >
            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ler QR<span className="sm:hidden"> Code</span></span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative flex items-center gap-1.5 max-sm:order-2">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-slate-400 dark:text-dark-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ou digite o código"
              aria-label="Código do equipamento"
              className="w-full h-9 max-sm:h-10 max-sm:border-transparent max-sm:text-center max-sm:px-9 pl-8 pr-8 rounded-lg border border-[#D5DEEB] dark:border-dark-outline-variant/75 bg-[#F4F7FB] dark:bg-dark-surface font-mono text-[12px] uppercase text-slate-900 dark:text-dark-on-surface placeholder:normal-case placeholder:font-body placeholder:text-slate-400 dark:placeholder:text-dark-on-surface-variant/70 focus:bg-white dark:focus:bg-dark-surface focus:border-light-primary/60 dark:focus:border-dark-primary/60 focus:outline-none transition-colors"
            />
            {(query || selectedCode) && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Limpar consulta"
                className="w-6 h-6 grid place-items-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-dark-on-surface absolute right-1.5 top-1/2 -translate-y-1/2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>

        {notFound && (
          <div className="max-sm:order-3 max-sm:basis-full rounded-xl border border-dashed border-amber-500/40 bg-amber-500/10 px-3 py-2.5 font-body text-[12px] text-amber-800 dark:text-amber-200">
            Equipamento <b className="font-mono">{selectedCode}</b> não está nos carrinhos nem entre os avulsos.
            {selectedCode && <div className="mt-2 text-light-on-surface dark:text-dark-on-surface"><EquipmentDetails code={selectedCode} cartLabel={null} /></div>}
          </div>
        )}

        {result && meta && (
          <div className="max-sm:order-3 max-sm:basis-full rounded-xl border border-[#D5DEEB] dark:border-dark-outline-variant/65 bg-[#F4F7FB] dark:bg-dark-surface-container/55 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-bold text-slate-900 dark:text-dark-on-surface truncate">
                {result.item.chromebook_id}
              </span>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border font-label text-[10.5px] font-semibold whitespace-nowrap',
                  meta.badge
                )}
              >
                <span className={cn('w-1.5 h-1.5 rounded-full', meta.dot)} aria-hidden="true" />
                {meta.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11.5px]">
              <div className="rounded-lg border border-[#DCE4F0] dark:border-dark-outline-variant/50 bg-white dark:bg-dark-surface px-2.5 py-1.5">
                <div className="font-label text-[10px] uppercase tracking-wide text-slate-500 dark:text-dark-on-surface-variant">
                  Localização
                </div>
                <div className="font-semibold text-slate-900 dark:text-dark-on-surface truncate">
                  {result.cartName ? `${result.cartName}` : 'Fora do carrinho'}
                </div>
              </div>
              <div className="rounded-lg border border-[#DCE4F0] dark:border-dark-outline-variant/50 bg-white dark:bg-dark-surface px-2.5 py-1.5">
                <div className="font-label text-[10px] uppercase tracking-wide text-slate-500 dark:text-dark-on-surface-variant">
                  Posição
                </div>
                <div className="font-mono font-semibold text-slate-900 dark:text-dark-on-surface truncate">
                  {result.shelfNumber && result.drawerNumber
                    ? `Andar ${result.shelfNumber} · Slot ${String(result.drawerNumber).padStart(2, '0')}`
                    : 'Avulso'}
                </div>
              </div>
            </div>

            <EquipmentDetails
              code={result.item.chromebook_id}
              cartLabel={result.cartName && result.shelfNumber && result.drawerNumber ? `${result.cartName} · Andar ${result.shelfNumber} · Slot ${String(result.drawerNumber).padStart(2, '0')}` : result.cartName}
            />
            {isActiveLoan && (
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#DCE4F0] dark:border-dark-outline-variant/50">
                <div className="min-w-0 font-body text-[11.5px] text-slate-600 dark:text-dark-on-surface-variant truncate">
                  {result.item.borrower_name ? (
                    <>
                      Com <b className="text-slate-900 dark:text-dark-on-surface">{result.item.borrower_name}</b>
                    </>
                  ) : (
                    'Empréstimo ativo'
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onStartReturn(result.item.chromebook_id)}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[11px] font-semibold hover:opacity-95 transition-opacity shrink-0"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Devolver
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <QRCodeReader
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        onScan={handleQrScan}
        title="Scan"
        continuous={false}
      />
    </>
  );
};
