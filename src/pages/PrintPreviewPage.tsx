import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Printer, QrCode, AlertTriangle, ListChecks, Loader2, X, Download } from 'lucide-react';
import type { Chromebook } from '@/types/database';
import { QRCodeSticker } from '@/components/QRCodeSticker';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { GlassCard } from '@/components/ui/GlassCard';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import logger from '@/utils/logger';
import JSZip from 'jszip';

// Este componente não deve usar useNavigate ou usePrintContext, pois está em uma nova aba.

export const PrintPreviewPage: React.FC = () => {
  const [printItems, setPrintItems] = useState<Chromebook[]>([]);
  // Alterando o tipo de estado para 2 ou 4, conforme solicitado
  const [columns, setColumns] = useState<2 | 4>(4);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);

  // 1. Recuperação de Dados (Sem Auto-Print)
  useEffect(() => {
    try {
      const queue = localStorage.getItem('print_queue');
      const data: Chromebook[] = queue ? JSON.parse(queue) : [];
      setPrintItems(data);
    } catch (e) {
      logger.error('Erro ao carregar fila de impressão', e);
      setPrintItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPNGs = async () => {
    if (printItems.length === 0 || isDownloading) return;
    setIsDownloading(true);

    try {
      const zip = new JSZip();

      for (const item of printItems) {
        // Encontra o elemento do adesivo correspondente
        const container = document.querySelector(`[data-sticker-id="${item.chromebook_id}"]`);
        if (!container) continue;

        const svgElement = container.querySelector('svg');
        if (!svgElement) continue;

        // Cria um canvas em alta resolução (aspecto 1:1 - 3x3cm, ex: 1200x1200)
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 1200;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        // 1. Fundo Branco + Borda de Corte visível (referência para gráfica/CorelDRAW)
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = '#4B5563'; // gray-600
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

        // 2. Renderizar QR Code SVG (escalado sem suavização para máxima nitidez)
        const qrSize = 780;
        const qrX = 80;
        const qrY = (canvas.height - qrSize) / 2;

        await new Promise<void>((resolve, reject) => {
          try {
            const svgClone = svgElement.cloneNode(true) as SVGSVGElement;
            svgClone.setAttribute('width', String(qrSize));
            svgClone.setAttribute('height', String(qrSize));
            const svgString = new XMLSerializer().serializeToString(svgClone);
            const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(svgBlob);
            const img = new Image();
            img.onload = () => {
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
              ctx.imageSmoothingEnabled = true;
              URL.revokeObjectURL(url);
              resolve();
            };
            img.onerror = (e) => {
              URL.revokeObjectURL(url);
              reject(e);
            };
            img.src = url;
          } catch (err) {
            reject(err);
          }
        });

        // 3. Renderizar ID deitada (de cima para baixo, +90°) na lateral direita
        const rightMargin = 80;
        const areaStartX = qrX + qrSize + 30;
        const areaEndX = canvas.width - rightMargin;
        const centerX = (areaStartX + areaEndX) / 2;
        const centerY = canvas.height / 2;
        const maxTextLength = qrSize;

        ctx.fillStyle = '#111827'; // gray-900
        let idFontSize = 140;
        ctx.font = `900 ${idFontSize}px Inter, system-ui, -apple-system, sans-serif`;
        const idWidth = ctx.measureText(item.chromebook_id).width;
        if (idWidth > maxTextLength) {
          idFontSize = Math.floor(idFontSize * (maxTextLength / idWidth));
          ctx.font = `900 ${idFontSize}px Inter, system-ui, -apple-system, sans-serif`;
        }

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.chromebook_id, 0, 0);
        ctx.restore();

        // Converte o canvas para Blob PNG
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob((b) => resolve(b), 'image/png');
        });

        if (blob) {
          zip.file(`qrcode_${item.chromebook_id}.png`, blob);
        }
      }

      // Gera o arquivo ZIP e faz o download
      const content = await zip.generateAsync({ type: 'blob' });
      const zipUrl = URL.createObjectURL(content);

      const link = document.createElement('a');
      link.href = zipUrl;
      link.download = `qrcodes_${new Date().toISOString().split('T')[0]}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(zipUrl);

    } catch (error) {
      logger.error('Erro ao gerar PNGs de alta resolução', error);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleClose = () => {
    // Limpa o localStorage e fecha a aba
    localStorage.removeItem('print_queue');
    window.close();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4 text-lg text-muted-foreground">Preparando etiquetas...</p>
      </div>
    );
  }

  // 2. Verificação de Dados (Debug Visual)
  if (printItems.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-4">
        <GlassCard className="w-full max-w-md text-center p-8 space-y-4">
          <AlertTriangle className="h-12 w-12 text-destructive mx-auto" />
          <h1 className="text-xl font-bold text-foreground">Nenhum Item Selecionado</h1>
          <p className="text-muted-foreground">
            A fila de impressão está vazia. Por favor, volte ao inventário e selecione os itens.
          </p>
          <Button onClick={handleClose} className="w-full bg-primary hover:bg-primary/90">
            <ArrowLeft className="w-5 h-5 mr-2" />
            Fechar Janela
          </Button>
        </GlassCard>
      </div>
    );
  }

  // Classes dinâmicas para o grid
  const gridClass = columns === 2
    ? 'grid-cols-2'
    : 'grid-cols-4';

  const printGridClass = columns === 2 ? 'print:grid-cols-2' : 'print:grid-cols-4';

  return (
    // Container principal com estilos de fundo limpos
    <div className="min-h-screen bg-gray-50 text-black p-8 print:p-0 print:bg-white">

      {/* --- CONTROLES (Não aparecem na impressão) --- */}
      <div className="max-w-5xl mx-auto mb-8 bg-gray-900 text-white p-6 rounded-xl shadow-lg print:hidden flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Printer size={24} /> Configuração de Impressão
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            {printItems.length} itens selecionados. Ajuste as colunas antes de imprimir.
          </p>
        </div>

        <div className="flex items-center gap-4">
          {/* Seletor de Colunas */}
          <div className="flex items-center gap-2 bg-gray-800 p-1 rounded-lg">
            <button
              onClick={() => setColumns(2)}
              className={`px-3 py-1.5 rounded-md text-sm transition-all ${columns === 2 ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
                }`}
            >
              2 Colunas
            </button>
            <button
              onClick={() => setColumns(4)}
              className={`px-3 py-1.5 rounded-md text-sm transition-all ${columns === 4 ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'
                }`}
            >
              4 Colunas
            </button>
          </div>

          <button
            onClick={handleDownloadPNGs}
            disabled={isDownloading}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 text-white px-6 py-2 rounded-lg font-semibold flex items-center gap-2 transition-colors disabled:opacity-75"
          >
            {isDownloading ? (
              <>
                <Loader2 size={18} className="animate-spin" /> Gerando ZIP...
              </>
            ) : (
              <>
                <Download size={18} /> Baixar PNGs
              </>
            )}
          </button>

          <button
            onClick={handlePrint}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-semibold flex items-center gap-2 transition-colors"
          >
            <Printer size={18} /> Imprimir Agora
          </button>

          <button
            onClick={handleClose} // Fecha a aba
            className="bg-red-500/10 hover:bg-red-500/20 text-red-500 p-2 rounded-lg transition-colors"
            title="Fechar Janela"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* --- ÁREA DE IMPRESSÃO --- */}
      {/* Usando max-w-none para garantir que o container ocupe a largura total do papel na impressão */}
      <div id="print-area" className="max-w-5xl mx-auto bg-white p-4 shadow-sm print:shadow-none print:m-0 print:w-full">
        {/* O segredo está aqui: classes dinâmicas que funcionam no print */}
        <div
          className={cn(
            "grid gap-4",
            gridClass,
            // Aplicando as classes de impressão diretamente no container
            "print:grid print:gap-2",
            printGridClass
          )}
        >
          {printItems.map((item) => (
            <QRCodeSticker key={item.id} item={item} />
          ))}
        </div>
      </div>

      {/* CSS Global para forçar o layout de impressão */}
      <style>{`
        @media print {
          @page { margin: 0.5cm; size: auto; }
          body { -webkit-print-color-adjust: exact; }
          
          /* Força o reset do layout principal do SPA */
          body, html, #root {
            height: auto !important;
            overflow: visible !important;
            background: white !important;
            color: black !important;
          }
          
          /* Garante que o conteúdo da área de impressão seja visível */
          #print-area, #print-area * {
            visibility: visible;
          }
          
          /* Remove margens e padding do corpo na impressão */
          body {
            margin: 0;
            padding: 0;
          }
        }
      `}</style>
    </div>
  );
};