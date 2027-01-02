import logger from '@/utils/logger';
import { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";
import { toast } from "@/hooks/use-toast";
import { Search, Filter, Edit3, QrCode, CheckCircle, AlertCircle, XCircle, Clock, RefreshCw, Download, Trash2, MapPin, FileText, Loader2, AlertTriangle, Printer, ListChecks, X, Factory } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "./ui/pagination";
import { useProfileRole } from "@/hooks/use-profile-role";
import { supabase } from "@/integrations/supabase/client";
import { useDatabase } from "@/hooks/useDatabase";
import type { Chromebook } from "@/types/database";
import { GlassCard } from "./ui/GlassCard";
import { ChromebookEditDialog } from "./ChromebookEditDialog";
import { ChromebookDeleteDialog } from "./ChromebookDeleteDialog";
import Papa from 'papaparse';
import { useNavigate } from "react-router-dom";
import { usePrintContext } from "@/contexts/PrintContext";
import { Checkbox } from "./ui/checkbox"; // NOVO IMPORT
import { cn } from "@/lib/utils"; // IMPORTAÇÃO CORRIGIDA

// Interface para o estado interno do formulário de edição (mantida para consistência)
interface ChromebookDataExtended extends Chromebook {
  classroom?: string;
  manufacturer?: string;
  is_deprovisioned?: boolean;
}

interface ChromebookInventoryProps {
  onBack?: () => void;
  onGenerateQrCode: (chromebookId: string) => void;
}

export function ChromebookInventory({ onBack, onGenerateQrCode }: ChromebookInventoryProps) {
  const { isAdmin } = useProfileRole();
  const { getChromebooks, updateChromebook } = useDatabase();
  const navigate = useNavigate();
  const { printItems, addItemToPrint, removeItemFromPrint, clearPrintItems } = usePrintContext(); // USANDO NOVAS FUNÇÕES

  const [chromebooks, setChromebooks] = useState<ChromebookDataExtended[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [classroomFilter, setClassroomFilter] = useState<string>('all');
  const [manufacturerFilter, setManufacturerFilter] = useState<string>('all');

  // Estados para Diálogos
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingChromebook, setEditingChromebook] = useState<ChromebookDataExtended | null>(null);
  const [chromebookToDelete, setChromebookToDelete] = useState<ChromebookDataExtended | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10); // ALTERADO: Agora é um estado
  const [isFetching, setIsFetching] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Função para carregar Chromebooks
  const fetchChromebooks = useCallback(async () => {
    setIsFetching(true);
    try {
      const data = await getChromebooks();
      setChromebooks(data as ChromebookDataExtended[]);
    } catch (e) {
      // O toast de erro já é tratado no useDatabase
    } finally {
      setIsFetching(false);
    }
  }, [getChromebooks]);

  // Load Chromebooks from Supabase on component mount
  useEffect(() => {
    fetchChromebooks();
  }, [fetchChromebooks]);

  // Real-time synchronization
  useEffect(() => {
    const channel = supabase
      .channel('chromebooks-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chromebooks'
        },
        (payload) => {
          logger.info('Realtime change received:', payload);

          if (payload.eventType === 'INSERT') {
            setChromebooks(prev => [payload.new as ChromebookDataExtended, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setChromebooks(prev =>
              prev.map(cb =>
                cb.id === payload.new.id ? payload.new as ChromebookDataExtended : cb
              )
            );
          } else if (payload.eventType === 'DELETE') {
            setChromebooks(prev =>
              prev.filter(cb => cb.id !== payload.old.id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Listas dinâmicas extraídas do inventário para filtros
  const availableClassrooms = useMemo(() => {
    const rooms = new Set<string>();
    chromebooks.forEach(cb => {
      if (cb.classroom && cb.classroom.trim()) {
        rooms.add(cb.classroom.trim());
      } else if (cb.location && cb.location.trim()) {
        rooms.add(cb.location.trim());
      }
    });
    return Array.from(rooms).sort((a, b) => a.localeCompare(b));
  }, [chromebooks]);

  const availableManufacturers = useMemo(() => {
    const brands = new Set<string>();
    chromebooks.forEach(cb => {
      if (cb.manufacturer && cb.manufacturer.trim()) {
        brands.add(cb.manufacturer.trim());
      }
    });
    return Array.from(brands).sort((a, b) => a.localeCompare(b));
  }, [chromebooks]);

  // Filter Chromebooks based on search term, status, classroom and manufacturer with intelligent scoring
  const filteredChromebooks = useMemo(() => {
    let filtered = chromebooks;

    // 1. Filtrar por status
    if (statusFilter !== 'all') {
      if (statusFilter === 'emprestado_fixo') {
        filtered = filtered.filter(cb => cb.status === 'emprestado' || cb.status === 'fixo');
      } else if (statusFilter === 'indisponiveis') {
        filtered = filtered.filter(cb => cb.status === 'manutencao' || cb.status === 'fora_uso');
      } else {
        filtered = filtered.filter(cb => cb.status === statusFilter);
      }
    }

    // 2. Filtrar por sala/localização
    if (classroomFilter !== 'all') {
      filtered = filtered.filter(cb => {
        const room = (cb.classroom || cb.location || '').trim().toLowerCase();
        return room === classroomFilter.trim().toLowerCase();
      });
    }

    // 3. Filtrar por fabricante
    if (manufacturerFilter !== 'all') {
      filtered = filtered.filter(cb => {
        return (cb.manufacturer || '').trim().toLowerCase() === manufacturerFilter.trim().toLowerCase();
      });
    }

    // 4. Se não houver termo de busca, retorna a lista filtrada
    if (!searchTerm.trim()) return filtered;

    const lowerCaseSearch = searchTerm.toLowerCase();
    const isNumeric = /^\d+$/.test(searchTerm);

    // 5. Aplicar sistema de pontuação (scoring)
    return filtered
      .map(cb => {
        let score = 0;
        const idLower = cb.chromebook_id.toLowerCase();
        const searchable = `${cb.chromebook_id} ${cb.model} ${cb.serial_number} ${cb.patrimony_number} ${cb.manufacturer} ${cb.location} ${cb.classroom}`.toLowerCase();

        // Pontuação baseada no ID
        if (idLower === lowerCaseSearch) {
          score += 100; // Match exato
        } else if (isNumeric) {
          const idMatch = idLower.match(/\d+/);
          const idNumber = idMatch ? parseInt(idMatch[0], 10) : null;
          if (idNumber === parseInt(searchTerm, 10)) {
            score += 90; // Match numérico (ex: "1" em "CHR001")
          } else if (idLower.includes(lowerCaseSearch)) {
            score += 70;
          }
        } else if (idLower.startsWith(lowerCaseSearch)) {
          score += 85;
        } else if (idLower.includes(lowerCaseSearch)) {
          score += 70;
        }

        // Pontuação baseada em outros campos
        if (searchable.includes(lowerCaseSearch) && score === 0) {
          score += isNumeric ? 10 : 30;
        } else if (searchable.includes(lowerCaseSearch)) {
          score += 5;
        }

        return { ...cb, score };
      })
      .filter(cb => (cb as any).score > 0)
      .sort((a, b) => (b as any).score - (a as any).score || a.chromebook_id.localeCompare(b.chromebook_id));
  }, [chromebooks, searchTerm, statusFilter, classroomFilter, manufacturerFilter]);

  // Calculate pagination
  const totalPages = Math.ceil(filteredChromebooks.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedChromebooks = filteredChromebooks.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  // Reset pagination when filters or itemsPerPage change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, classroomFilter, manufacturerFilter, itemsPerPage]);

  // Get status information for display
  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'disponivel':
        return {
          color: 'text-green-600 bg-green-50 dark:text-success dark:bg-success-bg/30',
          icon: CheckCircle,
          label: 'Disponível'
        };
      case 'emprestado':
        return {
          color: 'text-purple-600 bg-purple-50 dark:text-purple-400 dark:bg-purple-900/30',
          icon: Clock,
          label: 'Emprestado'
        };
      case 'fixo':
        return {
          color: 'text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-900/30',
          icon: MapPin,
          label: 'Fixo'
        };
      case 'manutencao':
        return {
          color: 'text-red-600 bg-red-50 dark:text-error dark:bg-error-bg/30',
          icon: AlertTriangle,
          label: 'Manutenção'
        };
      case 'fora_uso':
        return {
          color: 'text-gray-600 bg-gray-200 dark:text-muted-foreground dark:bg-muted/30',
          icon: XCircle,
          label: 'Inativo'
        };
      case 'emprestado_fixo':
        return {
          color: 'text-purple-700 bg-purple-100 dark:text-purple-300 dark:bg-purple-950/60',
          icon: Clock,
          label: 'Emprestados + Fixos'
        };
      case 'indisponiveis':
        return {
          color: 'text-red-700 bg-red-100 dark:text-red-300 dark:bg-red-950/60',
          icon: AlertTriangle,
          label: 'Indisponíveis'
        };
      default:
        return {
          color: 'text-gray-600 bg-gray-50 dark:text-muted-foreground dark:bg-muted/30',
          icon: XCircle,
          label: 'Desconhecido'
        };
    }
  };

  // Handle status change
  const handleStatusChange = async (chromebookId: string, newStatus: string) => {
    if (newStatus === 'emprestado') {
      toast({
        title: "Atenção",
        description: "Para emprestar um Chromebook, use a seção de Empréstimos",
        variant: "destructive",
      });
      return;
    }

    if ((newStatus === 'fixo' || newStatus === 'fora_uso') && !isAdmin) {
      toast({ title: 'Permissão negada', description: 'Apenas administradores podem marcar como Fixo ou Inativo.', variant: 'destructive' });
      return;
    }

    const success = await updateChromebook(chromebookId, {
      status: newStatus as any,
    });

    if (success) {
      toast({
        title: "Status atualizado",
        description: `Status do Chromebook alterado para ${getStatusInfo(newStatus).label}`,
      });
    }
  };

  // Handle edit click
  const handleEditClick = (chromebook: ChromebookDataExtended) => {
    setEditingChromebook(chromebook);
    setIsEditDialogOpen(true);
  };

  // Handle delete click
  const handleDeleteClick = (chromebook: ChromebookDataExtended) => {
    if (!isAdmin) {
      toast({ title: 'Permissão negada', description: 'Apenas administradores podem excluir equipamentos.', variant: 'destructive' });
      return;
    }
    setChromebookToDelete(chromebook);
    setIsDeleteDialogOpen(true);
  };

  // Função de callback para o diálogo de exclusão
  const handleDeleteSuccess = () => {
    // O Real-time já cuida da atualização, mas limpamos o estado do modal
    setChromebookToDelete(null);
  };

  // Função para exportar dados para CSV
  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      // 1. Buscar todos os dados (sem paginação ou filtros de UI)
      const allData = await getChromebooks();

      if (allData.length === 0) {
        toast({ title: "Atenção", description: "Nenhum dado para exportar.", variant: "info" });
        return;
      }

      // 2. Preparar os dados para exportação (garantindo que todos os campos estejam presentes)
      const dataToExport = allData.map(cb => ({
        id: cb.id,
        chromebook_id: cb.chromebook_id,
        model: cb.model,
        manufacturer: cb.manufacturer || '',
        serial_number: cb.serial_number || '',
        patrimony_number: cb.patrimony_number || '',
        status: cb.status,
        condition: cb.condition || '',
        location: cb.location || '',
        classroom: cb.classroom || '',
        is_deprovisioned: cb.is_deprovisioned ? 'Sim' : 'Não',
        created_at: cb.created_at,
        updated_at: cb.updated_at,
      }));

      // 3. Converter para CSV
      const csv = Papa.unparse(dataToExport);

      // 4. Criar e baixar o arquivo
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inventario_chromebooks_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);

      toast({ title: "Sucesso", description: "Inventário exportado para CSV." });

    } catch (e: any) {
      logger.error('Erro ao exportar CSV:', e);
      toast({ title: "Erro de Exportação", description: "Falha ao gerar o arquivo CSV.", variant: "destructive" });
    } finally {
      setIsExporting(false);
    }
  };

  // NOVO: Handler para impressão em lote (USANDO NOVA ABORDAGEM)
  const handleBatchPrint = () => {
    if (printItems.length === 0) {
      toast({ title: "Atenção", description: "Selecione pelo menos um Chromebook para imprimir.", variant: "info" });
      return;
    }

    // 1. Salva os itens selecionados no LocalStorage
    localStorage.setItem('print_queue', JSON.stringify(printItems));

    // 2. Abre a rota de impressão em uma nova aba
    window.open('/print-preview', '_blank');

    // 3. Limpa a seleção local (opcional, mas boa prática)
    clearPrintItems();
  };

  // Lógica de seleção de item
  const isItemSelected = (chromebookId: string) => printItems.some(item => item.id === chromebookId);

  const handleToggleItem = (chromebook: ChromebookDataExtended) => {
    if (isItemSelected(chromebook.id)) {
      removeItemFromPrint(chromebook.id);
    } else {
      addItemToPrint(chromebook);
    }
  };

  // Lógica de seleção de todos os itens da página
  const handleToggleAllOnPage = () => {
    const allOnPageSelected = paginatedChromebooks.every(cb => isItemSelected(cb.id));

    if (allOnPageSelected) {
      // Desseleciona todos da página
      paginatedChromebooks.forEach(cb => removeItemFromPrint(cb.id));
    } else {
      // Seleciona todos da página
      paginatedChromebooks.forEach(cb => {
        if (!isItemSelected(cb.id)) {
          addItemToPrint(cb);
        }
      });
    }
  };

  // Verifica se todos os itens da página estão selecionados
  const isAllOnPageSelected = paginatedChromebooks.length > 0 && paginatedChromebooks.every(cb => isItemSelected(cb.id));


  const hasActiveFilters = statusFilter !== 'all' || classroomFilter !== 'all' || manufacturerFilter !== 'all' || searchTerm.trim() !== '';

  const handleClearFilters = () => {
    setStatusFilter('all');
    setClassroomFilter('all');
    setManufacturerFilter('all');
    setSearchTerm('');
  };

  const STATUS = [
    { id: 'disponivel', label: 'Disponíveis', one: 'Disponível', dot: 'bg-emerald-500' },
    { id: 'emprestado', label: 'Emprestados', one: 'Emprestado', dot: 'bg-blue-500' },
    { id: 'fixo', label: 'Em sala', one: 'Fixo em sala', dot: 'bg-violet-500' },
    { id: 'manutencao', label: 'Manutenção', one: 'Manutenção', dot: 'bg-amber-500' },
    { id: 'fora_uso', label: 'Fora de uso', one: 'Fora de uso', dot: 'bg-slate-400' },
  ];
  const countOf = (id: string) => chromebooks.filter((c) => c.status === id).length;
  const statusOf = (id: string) => STATUS.find((x) => x.id === id) ?? { one: id, dot: 'bg-slate-400' };
  const PANEL = 'rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low';
  const CONTROL = 'h-10 rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 text-sm';
  const ICON_BTN = 'h-10 w-10 sm:h-9 sm:w-9 grid place-items-center rounded-lg opacity-70 hover:opacity-100 hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high disabled:opacity-30';
  const where = (c: ChromebookDataExtended) => c.classroom || c.location || '';

  const rowActions = (c: ChromebookDataExtended) => (
    <div className="flex items-center justify-end gap-0.5">
      <a href={`/equipamento/${encodeURIComponent(c.chromebook_id)}`} className={ICON_BTN} aria-label={`Prontuário de ${c.chromebook_id}`} title="Prontuário">
        <FileText className="h-4 w-4" />
      </a>
      <button type="button" className={ICON_BTN} onClick={() => onGenerateQrCode(c.chromebook_id)} aria-label={`QR Code de ${c.chromebook_id}`} title="QR Code">
        <QrCode className="h-4 w-4" />
      </button>
      <button type="button" className={ICON_BTN} onClick={() => handleEditClick(c)} aria-label={`Editar ${c.chromebook_id}`} title="Editar">
        <Edit3 className="h-4 w-4" />
      </button>
      {isAdmin && (
        <button type="button" className={cn(ICON_BTN, 'hover:text-red-600')} onClick={() => handleDeleteClick(c)} aria-label={`Excluir ${c.chromebook_id}`} title="Excluir">
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  const statusPicker = (c: ChromebookDataExtended) => (
    <label className="inline-flex items-center gap-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container pl-2.5 pr-1">
      <span className={cn('h-2 w-2 rounded-full', statusOf(c.status).dot)} aria-hidden="true" />
      <select
        aria-label={`Status de ${c.chromebook_id}`}
        value={c.status}
        onChange={(e) => handleStatusChange(c.id, e.target.value)}
        className="h-8 bg-transparent text-xs font-semibold focus:outline-none cursor-pointer"
      >
        {STATUS.map((x) => (
          <option key={x.id} value={x.id} disabled={x.id === 'emprestado' && c.status !== 'emprestado'} className="text-black">{x.one}</option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-3">
      {/* Saúde do parque: a barra e os filtros são clicáveis */}
      <section className={cn(PANEL, 'p-4 space-y-3')} aria-label="Resumo por status">
        <div className="flex items-end justify-between gap-3">
          <p>
            <span className="text-4xl font-bold tabular-nums">{chromebooks.length}</span>
            <span className="ml-2 text-sm opacity-60">equipamentos</span>
          </p>
          <p className="text-sm opacity-70 tabular-nums">
            {chromebooks.length ? Math.round((countOf('disponivel') / chromebooks.length) * 100) : 0}% disponíveis
          </p>
        </div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-light-surface-container dark:bg-dark-surface-container">
          {STATUS.map((x) => countOf(x.id) > 0 && (
            <button key={x.id} type="button" aria-label={`${x.label}: ${countOf(x.id)}`} title={`${x.label}: ${countOf(x.id)}`}
              onClick={() => setStatusFilter(statusFilter === x.id ? 'all' : x.id)}
              className={cn('h-full transition-opacity', x.dot, statusFilter !== 'all' && statusFilter !== x.id && 'opacity-25')}
              style={{ width: `${(countOf(x.id) / chromebooks.length) * 100}%` }} />
          ))}
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {[{ id: 'all', label: 'Todos', dot: '' }, ...STATUS].map((x) => (
            <button key={x.id} type="button" aria-pressed={statusFilter === x.id} onClick={() => setStatusFilter(x.id)}
              className={cn('h-9 shrink-0 inline-flex items-center gap-2 rounded-full border px-3 text-[13px]',
                statusFilter === x.id
                  ? 'border-light-primary dark:border-dark-primary bg-light-primary/10 dark:bg-dark-primary/20 font-semibold'
                  : 'border-light-outline-variant/60 dark:border-dark-outline-variant')}>
              {x.dot && <span className={cn('h-2 w-2 rounded-full', x.dot)} aria-hidden="true" />}
              {x.label}
              <span className="tabular-nums opacity-55">{x.id === 'all' ? chromebooks.length : countOf(x.id)}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Busca, filtros e ações */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-3 h-4 w-4 opacity-45" />
          <input type="search" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar ID, patrimônio, modelo, série ou sala" aria-label="Buscar equipamento"
            className={cn(CONTROL, 'w-full pl-9')} />
        </div>
        <select aria-label="Sala ou local" value={classroomFilter} onChange={(e) => setClassroomFilter(e.target.value)} className={cn(CONTROL, 'max-sm:flex-1')}>
          <option value="all">Todas as salas</option>
          {availableClassrooms.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <select aria-label="Fabricante" value={manufacturerFilter} onChange={(e) => setManufacturerFilter(e.target.value)} className={cn(CONTROL, 'max-sm:flex-1')}>
          <option value="all">Todos os fabricantes</option>
          {availableManufacturers.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <button type="button" onClick={fetchChromebooks} disabled={isFetching || isExporting} className={cn(CONTROL, 'w-10 !px-0 grid place-items-center')} aria-label="Atualizar" title="Atualizar">
          <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
        </button>
        <button type="button" onClick={handleExportCSV} disabled={isExporting || isFetching} className={cn(CONTROL, 'inline-flex items-center gap-2 font-semibold')}>
          {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
          Exportar
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 px-1 text-xs opacity-70">
        <p role="status">{filteredChromebooks.length} de {chromebooks.length}</p>
        {hasActiveFilters && <button type="button" onClick={handleClearFilters} className="h-8 font-semibold text-light-primary dark:text-dark-primary">Limpar filtros</button>}
      </div>

      {/* Lista */}
      {!paginatedChromebooks.length ? (
        <p className={cn(PANEL, 'py-12 text-center text-sm opacity-70')}>
          {isFetching ? 'Carregando…' : hasActiveFilters ? 'Nenhum resultado para esses filtros.' : 'Inventário vazio.'}
        </p>
      ) : (
        <>
          <div className={cn(PANEL, 'hidden md:block overflow-x-auto')}>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs opacity-60 border-b border-light-outline-variant/50 dark:border-dark-outline-variant">
                  <th className="w-12 px-4 py-3"><Checkbox checked={isAllOnPageSelected} onCheckedChange={handleToggleAllOnPage} aria-label="Selecionar página" /></th>
                  <th className="px-3 py-3 font-semibold">Equipamento</th>
                  <th className="px-3 py-3 font-semibold">Patrimônio</th>
                  <th className="px-3 py-3 font-semibold">Série</th>
                  <th className="px-3 py-3 font-semibold">Local</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {paginatedChromebooks.map((c) => (
                  <tr key={c.id} className={cn('border-b last:border-0 border-light-outline-variant/30 dark:border-dark-outline-variant/50 transition-colors hover:bg-light-surface-container/50 dark:hover:bg-dark-surface-container/60', isItemSelected(c.id) && 'bg-light-primary/5 dark:bg-dark-primary/10')}>
                    <td className="px-4 py-2.5"><Checkbox checked={isItemSelected(c.id)} onCheckedChange={() => handleToggleItem(c)} aria-label={`Selecionar ${c.chromebook_id}`} /></td>
                    <td className="px-3 py-2.5">
                      <span className="block font-mono font-semibold">{c.chromebook_id}</span>
                      <span className="block text-xs opacity-60">{[c.manufacturer, c.model].filter(Boolean).join(' · ')}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs">{c.patrimony_number || '—'}</td>
                    <td className="px-3 py-2.5 font-mono text-xs">{c.serial_number || '—'}</td>
                    <td className="px-3 py-2.5 text-xs">{where(c) || '—'}</td>
                    <td className="px-3 py-2.5">{statusPicker(c)}</td>
                    <td className="px-4 py-2.5">{rowActions(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Celular: um cartão por equipamento */}
          <ul className="md:hidden space-y-2">
            {paginatedChromebooks.map((c) => (
              <li key={c.id} className={cn(PANEL, 'p-3 space-y-2')}>
                <div className="flex items-start gap-3">
                  <Checkbox className="mt-1" checked={isItemSelected(c.id)} onCheckedChange={() => handleToggleItem(c)} aria-label={`Selecionar ${c.chromebook_id}`} />
                  <div className="min-w-0 flex-1">
                    <p className="font-mono font-semibold">{c.chromebook_id}</p>
                    <p className="text-xs opacity-60 truncate">{[c.model, c.patrimony_number && `Pat. ${c.patrimony_number}`, where(c)].filter(Boolean).join(' · ')}</p>
                  </div>
                  {statusPicker(c)}
                </div>
                {rowActions(c)}
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Paginação */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label className="inline-flex items-center gap-2 text-xs opacity-70">
          Por página
          <select value={itemsPerPage} onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }} className={cn(CONTROL, 'h-9')}>
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        {totalPages > 1 && (
          <div className="inline-flex items-center gap-2">
            <button type="button" className={cn(CONTROL, 'disabled:opacity-40')} disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)}>Anterior</button>
            <span className="tabular-nums text-xs opacity-70">{currentPage} / {totalPages}</span>
            <button type="button" className={cn(CONTROL, 'disabled:opacity-40')} disabled={currentPage >= totalPages} onClick={() => setCurrentPage((p) => p + 1)}>Próxima</button>
          </div>
        )}
      </div>

      {/* Ações da seleção */}
      {printItems.length > 0 && (
        <div className="fixed inset-x-0 bottom-20 sm:bottom-5 z-40 flex justify-center px-3 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-high/95 backdrop-blur-xl shadow-lg p-1.5 pl-4 text-sm animate-in fade-in slide-in-from-bottom-2">
            <span className="font-semibold tabular-nums">{printItems.length} selecionados</span>
            <button type="button" onClick={clearPrintItems} className="h-9 px-3 rounded-full text-xs font-semibold opacity-70">Limpar</button>
            <button type="button" onClick={handleBatchPrint} className="h-9 px-4 inline-flex items-center gap-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-xs font-semibold">
              <Printer className="h-4 w-4" /> Imprimir etiquetas
            </button>
          </div>
        </div>
      )}

      <ChromebookEditDialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen} chromebook={editingChromebook} />
      <ChromebookDeleteDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen} chromebook={chromebookToDelete} onDeleteSuccess={handleDeleteSuccess} />
    </div>
  );
}
