// src/components/QRCodeReader.tsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { AlertTriangle, Check, CameraOff, Flashlight, Keyboard, Loader2, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from './ui/drawer';
import { useIsMobile } from '@/hooks/use-mobile';
import { soundEffects } from '@/utils/audioFeedback';
import { normalizeChromebookId, sanitizeQRCodeData } from '@/utils/security';
import logger from '@/utils/logger';
import { cn } from '@/lib/utils';

export type ScanResult = { ok: boolean; message?: string };

interface QRCodeReaderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** data: conteúdo bruto da etiqueta. code: ID já interpretado. */
  onScan: (data: string, code: string) => void | ScanResult | Promise<void | ScanResult>;
  existingCodes?: string[];
  title?: string;
  /** false: fecha depois da primeira leitura. */
  continuous?: boolean;
  /** false enquanto a tela ainda carrega os dados usados para validar. */
  ready?: boolean;
  onUndo?: (code: string) => void;
}

const ELEMENT_ID = 'qr-code-scanner-container';
// Tempo que o QR precisa sair da imagem para contar como uma nova leitura
const AWAY_MS = 1500;

export function QRCodeReader(props: QRCodeReaderProps) {
  const { open, onOpenChange, title = 'Escanear QR Code', continuous = true, ready = true } = props;
  const isMobile = useIsMobile();

  // A câmera fica ligada entre renderizações: sempre ler as props mais novas daqui
  const propsRef = useRef(props);
  propsRef.current = props;

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const sessionRef = useRef<Set<string>>(new Set());
  const seenRef = useRef<Map<string, number>>(new Map());
  const busyRef = useRef(false);

  const [attempt, setAttempt] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [flash, setFlash] = useState(false);
  const [manual, setManual] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);

  const reject = (text: string) => {
    setFeedback({ ok: false, text });
    soundEffects.triggerWarningFeedback();
  };

  const register = useCallback(async (raw: string, code: string) => {
    if (!code || busyRef.current) return;
    const current = propsRef.current;
    if (current.ready === false) return;

    const isContinuous = current.continuous !== false;
    if (isContinuous && (sessionRef.current.has(code) || current.existingCodes?.includes(code))) {
      reject(`${code} já está na lista`);
      return;
    }

    busyRef.current = true;
    try {
      const result = await current.onScan(raw, code);
      if (result && !result.ok) {
        if (result.message) reject(result.message);
        return;
      }
      soundEffects.triggerSuccessFeedback();
      if (!isContinuous) {
        current.onOpenChange(false);
        return;
      }
      sessionRef.current.add(code);
      setCodes((prev) => [code, ...prev]);
      setFeedback({ ok: true, text: `${code} lido` });
      setFlash(true);
      setTimeout(() => setFlash(false), 500);
    } catch (err) {
      logger.error('Erro ao registrar leitura:', err);
      reject('Não foi possível registrar. Tente de novo.');
    } finally {
      busyRef.current = false;
    }
  }, []);

  // Zera a sessão a cada abertura
  useEffect(() => {
    if (!open) return;
    sessionRef.current.clear();
    seenRef.current.clear();
    setCodes([]);
    setFeedback(null);
    setManual(false);
    setManualCode('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let scanner: Html5Qrcode | null = null;

    const stop = (s: Html5Qrcode) =>
      s.stop().then(() => s.clear()).catch(() => {});

    const start = async () => {
      setIsLoading(true);
      setError('');
      setHasTorch(false);
      setTorchOn(false);
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras?.length) throw new Error('NO_CAMERA');
        // Espera o painel terminar de montar
        for (let i = 0; i < 30 && !document.getElementById(ELEMENT_ID); i++) {
          await new Promise((r) => requestAnimationFrame(r));
        }
        if (cancelled) return;
        const s = new Html5Qrcode(ELEMENT_ID);
        await s.start(
          { facingMode: 'environment' },
          { fps: 12 },
          (text) => {
            const now = Date.now();
            const raw = text.trim();
            const last = seenRef.current.get(raw);
            seenRef.current.set(raw, now);
            // Mesmo QR parado na frente da câmera: ignora
            if (last && now - last < AWAY_MS) return;
            if (propsRef.current.ready === false || busyRef.current) {
              seenRef.current.delete(raw);
              return;
            }
            void register(raw, sanitizeQRCodeData(raw));
          },
          () => {}
        );
        // Fechou enquanto a câmera ligava: desliga
        if (cancelled) {
          await stop(s);
          return;
        }
        scanner = s;
        scannerRef.current = s;
        setIsLoading(false);
        try {
          setHasTorch(s.getRunningTrackCameraCapabilities().torchFeature().isSupported());
        } catch {
          setHasTorch(false);
        }
      } catch (err: any) {
        if (cancelled) return;
        logger.error('Erro ao iniciar scanner:', err);
        setIsLoading(false);
        setManual(true);
        setError(
          err?.message === 'NO_CAMERA'
            ? 'Nenhuma câmera encontrada.'
            : String(err?.name || err).includes('NotAllowed')
              ? 'Permissão de câmera negada. Libere o acesso nas configurações do navegador.'
              : 'Não foi possível abrir a câmera.'
        );
      }
    };

    void start();
    return () => {
      cancelled = true;
      scannerRef.current = null;
      if (scanner) void stop(scanner);
    };
  }, [open, attempt, register]);

  const toggleTorch = async () => {
    try {
      await scannerRef.current?.getRunningTrackCameraCapabilities().torchFeature().apply(!torchOn);
      setTorchOn(!torchOn);
    } catch {
      setHasTorch(false);
    }
  };

  const submitManual = () => {
    const code = normalizeChromebookId(manualCode);
    if (!code) return;
    setManualCode('');
    void register(code, code);
  };

  const undo = (code: string) => {
    propsRef.current.onUndo?.(code);
    sessionRef.current.delete(code);
    setCodes((prev) => prev.filter((c) => c !== code));
    setFeedback({ ok: true, text: `${code} removido` });
  };

  const heading = continuous && codes.length > 0
    ? `${title} · ${codes.length} ${codes.length === 1 ? 'lido' : 'lidos'}`
    : title;
  const help = continuous
    ? 'Aponte para um QR Code de cada vez. O leitor continua aberto.'
    : 'Aponte a câmera para o QR Code.';

  const body = (
    <div className="flex flex-col gap-3">
      {!error && (
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <div
            id={ELEMENT_ID}
            className="w-full h-[min(46dvh,320px)] [&_video]:!w-full [&_video]:!h-full [&_video]:object-cover"
          />
          <div className="absolute inset-0 grid place-items-center pointer-events-none">
            <div
              className={cn(
                'w-44 h-44 rounded-3xl border-[3px] shadow-[0_0_0_999px_rgba(0,0,0,0.35)] transition-colors duration-200',
                flash ? 'border-emerald-400 bg-emerald-400/20' : feedback && !feedback.ok ? 'border-amber-400' : 'border-white/90'
              )}
            />
          </div>
          {(isLoading || !ready) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-white text-xs font-semibold">
              <Loader2 className="h-6 w-6 animate-spin" />
              {isLoading ? 'Abrindo a câmera…' : 'Carregando a lista…'}
            </div>
          )}
          {hasTorch && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-pressed={torchOn}
              aria-label="Lanterna"
              className={cn(
                'absolute top-2 right-2 h-10 w-10 grid place-items-center rounded-full backdrop-blur',
                torchOn ? 'bg-white text-black' : 'bg-black/50 text-white'
              )}
            >
              <Flashlight className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3">
          <CameraOff className="h-5 w-5 text-destructive shrink-0" />
          <div className="text-xs">
            <p>{error}</p>
            <button type="button" className="mt-1 font-semibold underline" onClick={() => setAttempt((a) => a + 1)}>
              Tentar de novo
            </button>
          </div>
        </div>
      )}

      <div aria-live="polite" className="min-h-5 text-center text-[13px] font-semibold">
        {feedback && (
          <span
            className={cn(
              'inline-flex items-center gap-1.5',
              feedback.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
            )}
          >
            {feedback.ok ? <Check className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            {feedback.text}
          </span>
        )}
      </div>

      {codes.length > 0 && (
        <ul className="flex gap-1.5 overflow-x-auto pb-1" data-vaul-no-drag>
          {codes.map((code) => (
            <li
              key={code}
              className="shrink-0 inline-flex items-center gap-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant pl-3 pr-1 h-8 font-mono text-[12px]"
            >
              <span className={cn(!props.onUndo && 'pr-2')}>{code}</span>
              {props.onUndo && (
                <button
                  type="button"
                  onClick={() => undo(code)}
                  aria-label={`Desfazer ${code}`}
                  className="h-6 w-6 grid place-items-center rounded-full opacity-60 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {manual && (
        <div className="flex gap-2">
          <input
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitManual()}
            placeholder="Ex.: 25 ou CHR025"
            aria-label="Código do Chromebook"
            autoFocus
            className="flex-1 min-w-0 h-11 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 font-mono text-base uppercase placeholder:normal-case"
          />
          <button
            type="button"
            onClick={submitManual}
            disabled={!manualCode.trim() || !ready}
            className="h-11 px-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant text-sm font-semibold disabled:opacity-40"
          >
            Adicionar
          </button>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="h-12 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-sm font-semibold active:scale-[0.99] transition-transform"
        >
          {!continuous ? 'Cancelar' : codes.length > 0 ? `Concluir (${codes.length})` : 'Fechar'}
        </button>
        <button
          type="button"
          onClick={() => setManual((m) => !m)}
          className="h-10 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant"
        >
          <Keyboard className="h-4 w-4" />
          {manual ? 'Esconder digitação' : 'Digitar código'}
        </button>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
        <DrawerContent className="max-h-[94dvh] rounded-t-3xl">
          <div className="overflow-y-auto px-4 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)]">
            <DrawerTitle className="text-base">{heading}</DrawerTitle>
            <DrawerDescription className="mt-1 mb-3 text-xs">{help}</DrawerDescription>
            {body}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[92dvh] overflow-y-auto gap-3 p-5 rounded-2xl border shadow-xl">
        <div>
          <DialogTitle className="text-base pr-8">{heading}</DialogTitle>
          <DialogDescription className="mt-1 text-xs">{help}</DialogDescription>
        </div>
        {body}
      </DialogContent>
    </Dialog>
  );
}
