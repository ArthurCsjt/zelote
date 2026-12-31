import logger from '@/utils/logger';
import React, { useState, useEffect, useMemo } from 'react';
import { useDatabase, Space } from '@/hooks/useDatabase';
import { useProfileRole } from '@/hooks/use-profile-role';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { 
  Building2, 
  Search, 
  Plus, 
  Edit3, 
  Trash2, 
  Loader2, 
  Sparkles, 
  School, 
  CheckCircle2, 
  Layers, 
  AlertTriangle,
  RotateCcw,
  Sun,
  Moon
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { INITIAL_DEFAULT_SPACES } from '@/services/reservationService';

const PRESET_COLORS = [
  { label: 'Azul Padrão', value: '#3B82F6' },
  { label: 'Verde Google', value: '#3C8527' },
  { label: 'Roxo Maker', value: '#8B5CF6' },
  { label: 'Âmbar Eventos', value: '#F59E0B' },
  { label: 'Rosa Pink', value: '#EC4899' },
  { label: 'Ciano Teal', value: '#14B8A6' },
  { label: 'Grafite', value: '#4B5563' },
];

export const SpacesManagement: React.FC = () => {
  const { getSpaces, createSpace, updateSpace, deleteSpace, seedDefaultSpaces } = useDatabase();
  const { isAdmin } = useProfileRole();

  const [spaces, setSpaces] = useState<Space[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'rooms' | 'special' | 'legacy'>('all');

  // Modais de Criação e Edição
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [spaceToEdit, setSpaceToEdit] = useState<Space | null>(null);

  // Campos do formulário
  const [roomPrefix, setRoomPrefix] = useState('');
  const [turmas, setTurmas] = useState('');
  const [color, setColor] = useState('#3B82F6');
  const [isSaving, setIsSaving] = useState(false);

  // Diálogo de exclusão
  const [spaceToDelete, setSpaceToDelete] = useState<Space | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Sincronização
  const [isSeeding, setIsSeeding] = useState(false);

  const loadSpaces = async () => {
    setLoading(true);
    try {
      const data = await getSpaces();
      setSpaces(data);
    } catch (e) {
      logger.error('Erro ao carregar espaços', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSpaces();
  }, []);

  // Formata o nome composto: "SALA 21 - 5EFMB / 5EFTC" ou "SALA GOOGLE"
  const computedPreviewName = useMemo(() => {
    const p = roomPrefix.trim().toUpperCase();
    const t = turmas.trim().toUpperCase();
    if (p && t) return `${p} - ${t}`;
    if (p) return p;
    if (t) return t;
    return 'Ex: SALA 21 - 5EFMB / 5EFTC';
  }, [roomPrefix, turmas]);

  // Abre modal para criação
  const handleOpenCreate = () => {
    setRoomPrefix('');
    setTurmas('');
    setColor('#3B82F6');
    setIsCreateOpen(true);
  };

  // Abre modal para edição
  const handleOpenEdit = (sp: Space) => {
    setSpaceToEdit(sp);
    setColor(sp.color || '#3B82F6');

    // Tenta separar "SALA X - TURMA Y"
    if (sp.name.includes(' - ')) {
      const [p, ...rest] = sp.name.split(' - ');
      setRoomPrefix(p.trim());
      setTurmas(rest.join(' - ').trim());
    } else {
      setRoomPrefix(sp.name);
      setTurmas('');
    }

    setIsEditOpen(true);
  };

  // Salvar criação
  const handleSaveCreate = async () => {
    const finalName = computedPreviewName.trim();
    if (!finalName || finalName.startsWith('Ex:')) return;

    setIsSaving(true);
    try {
      const created = await createSpace(finalName, color);
      if (created) {
        setIsCreateOpen(false);
        await loadSpaces();
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Salvar edição
  const handleSaveEdit = async () => {
    if (!spaceToEdit) return;
    const finalName = computedPreviewName.trim();
    if (!finalName || finalName.startsWith('Ex:')) return;

    setIsSaving(true);
    try {
      const updated = await updateSpace(spaceToEdit.id, {
        name: finalName,
        color
      });
      if (updated) {
        setIsEditOpen(false);
        setSpaceToEdit(null);
        await loadSpaces();
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Confirmar exclusão
  const handleConfirmDelete = async () => {
    if (!spaceToDelete) return;
    setIsDeleting(true);
    try {
      const ok = await deleteSpace(spaceToDelete.id);
      if (ok) {
        setSpaceToDelete(null);
        await loadSpaces();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  // Sincronizar / Popular salas padrão no banco
  const handleSeedDefaults = async () => {
    setIsSeeding(true);
    try {
      await seedDefaultSpaces();
      await loadSpaces();
    } finally {
      setIsSeeding(false);
    }
  };

  const isSpecialSpace = (name: string) => {
    const upper = name.toUpperCase();
    return (
      upper.includes('GOOGLE') ||
      upper.includes('MAKER') ||
      upper.includes('BIBLIOTECA') ||
      upper.includes('AUDITÓRIO') ||
      upper.includes('LABORATÓRIO') ||
      upper.includes('QUADRA')
    );
  };

  const isLegacyRoom = (name: string) => {
    const upper = name.toUpperCase();
    return upper.startsWith('SALA') && !upper.includes('GOOGLE') && !upper.includes('MAKER') && !name.includes('-');
  };

  // Filtragem inteligente por busca e tipo de ambiente
  const filteredSpaces = useMemo(() => {
    const q = search.toLowerCase().trim();
    return spaces.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q)) return false;
      if (filterType === 'special') return isSpecialSpace(s.name);
      if (filterType === 'rooms') return !isSpecialSpace(s.name);
      if (filterType === 'legacy') return isLegacyRoom(s.name);
      return true;
    });
  }, [spaces, search, filterType]);

  // Estatísticas rápidas
  const stats = useMemo(() => {
    const total = spaces.length;
    const multiTurno = spaces.filter(s => s.name.includes('/')).length;
    const especiais = spaces.filter(s => isSpecialSpace(s.name)).length;
    const salas = total - especiais;
    return { total, salas, multiTurno, especiais };
  }, [spaces]);

  // Identifica quantas salas ainda estão no padrão antigo sem turmas
  const legacyRoomsCount = useMemo(() => {
    return spaces.filter(s => isLegacyRoom(s.name)).length;
  }, [spaces]);

  return (
    <div className="space-y-4">
      {/* CABEÇALHO LIMPO */}
      <div className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-light-primary/10 dark:bg-dark-primary/20 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-light-primary dark:text-dark-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                  Salas de aula e espaços
                </h3>
                <Badge variant="secondary" className="text-[11px] font-semibold">
                  {stats.salas} salas · {stats.especiais} multiuso
                </Badge>
              </div>
              <p className="text-xs opacity-65 mt-0.5">
                Cadastre e organize salas de aula, turmas e espaços multiuso usados no agendamento.
              </p>
            </div>
          </div>

          {/* BOTÕES DE AÇÃO DO TOPO */}
          {isAdmin && (
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                onClick={handleSeedDefaults}
                disabled={isSeeding}
                variant="outline"
                size="sm"
                className="h-9 rounded-xl text-xs font-semibold"
                title="Atualiza todas as salas padrão com suas respectivas turmas e insere espaços multiuso no banco de dados"
              >
                {isSeeding ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <RotateCcw className="w-3.5 h-3.5 mr-1.5" />}
                Sincronizar padrões
              </Button>

              <Button
                type="button"
                onClick={handleOpenCreate}
                size="sm"
                className="h-9 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Nova sala / turma
              </Button>
            </div>
          )}
        </div>

        {/* STATS RÁPIDOS */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-3 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container/60 p-2.5 sm:p-3">
            <span className="text-[11px] font-medium opacity-65 block">Total ativo</span>
            <span className="text-lg sm:text-xl font-bold tabular-nums">{stats.total}</span>
          </div>
          <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container/60 p-2.5 sm:p-3">
            <span className="text-[11px] font-medium opacity-65 block">Dois turnos</span>
            <span className="text-lg sm:text-xl font-bold tabular-nums">{stats.multiTurno}</span>
          </div>
          <div className="rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container/60 p-2.5 sm:p-3">
            <span className="text-[11px] font-medium opacity-65 block">Multiuso</span>
            <span className="text-lg sm:text-xl font-bold tabular-nums">{stats.especiais}</span>
          </div>
        </div>
      </div>

      {/* ALERTA DE ATUALIZAÇÃO NECESSÁRIA (TURMAS NÃO VINCULADAS) */}
      {isAdmin && legacyRoomsCount > 0 && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/[0.06] dark:bg-amber-500/[0.08] p-3.5 sm:p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between animate-in fade-in duration-200">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                {legacyRoomsCount} {legacyRoomsCount === 1 ? 'sala precisa' : 'salas precisam'} de atualização
              </h4>
              <p className="text-xs text-amber-900/80 dark:text-amber-200/80 mt-0.5 leading-relaxed">
                Essas salas estão apenas com o número (ex.: &ldquo;SALA 21&rdquo;). Sincronize para vincular as turmas ativas.
              </p>
            </div>
          </div>
          <Button
            type="button"
            onClick={handleSeedDefaults}
            disabled={isSeeding}
            size="sm"
            className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs whitespace-nowrap shrink-0 self-start sm:self-center flex items-center gap-1.5"
          >
            {isSeeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Vincular turmas
          </Button>
        </div>
      )}

      {/* BARRA DE PESQUISA + FILTROS */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-50" />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar sala (ex: SALA 21) ou turma (ex: 5EFMB)..."
            className="pl-10 pr-20 h-10 rounded-xl border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold opacity-70 hover:opacity-100"
            >
              Limpar
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por tipo de espaço">
          {([
            { id: 'all', label: `Todas (${stats.total})` },
            { id: 'rooms', label: `Salas (${stats.salas})` },
            { id: 'special', label: `Multiuso (${stats.especiais})` },
            ...(legacyRoomsCount > 0 ? [{ id: 'legacy' as const, label: `Desatualizadas (${legacyRoomsCount})` }] : []),
          ]).map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filterType === f.id}
              onClick={() => setFilterType(f.id as typeof filterType)}
              className={cn(
                'h-8 rounded-lg px-3 text-xs font-semibold border transition-colors',
                filterType === f.id
                  ? 'border-light-primary bg-light-primary/10 text-light-primary dark:border-dark-primary dark:bg-dark-primary/20 dark:text-dark-primary'
                  : 'border-light-outline-variant/60 dark:border-dark-outline-variant opacity-75 hover:opacity-100'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* LISTAGEM DE SALAS E TURMAS */}
      {loading ? (
        <div className="p-12 text-center rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-light-primary dark:text-dark-primary" />
          <p className="text-xs font-medium opacity-65">Carregando salas do banco de dados...</p>
        </div>
      ) : filteredSpaces.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low space-y-4">
          <School className="w-10 h-10 opacity-40 mx-auto" />
          <div>
            <h4 className="text-sm font-bold text-foreground">
              {spaces.length === 0 ? "Nenhuma sala cadastrada no banco" : "Nenhuma sala corresponde à pesquisa"}
            </h4>
            <p className="text-xs opacity-65 mt-1 max-w-md mx-auto">
              {spaces.length === 0 
                ? "Clique em 'Sincronizar padrões' acima para carregar automaticamente as salas de aula e espaços multiuso."
                : "Tente buscar por outro número de sala, sigla da turma ou filtro."}
            </p>
          </div>
          {spaces.length === 0 && (
            <Button
              type="button"
              onClick={handleSeedDefaults}
              disabled={isSeeding}
              className="rounded-xl text-xs font-semibold h-10 px-5"
            >
              {isSeeding ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Sparkles className="w-4 h-4 mr-2" />}
              Carregar salas e turmas padrão
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredSpaces.map((sp) => {
            const isSpecial = isSpecialSpace(sp.name);
            const hasMultipleClasses = sp.name.includes('/');
            const needsUpdate = isLegacyRoom(sp.name);

            return (
              <div
                key={sp.id}
                className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 hover:border-light-primary/50 dark:hover:border-dark-primary/50 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: sp.color || '#3B82F6' }}
                      />
                      <span className="text-[11px] font-medium opacity-60 truncate">
                        {isSpecial ? "Espaço multiuso" : "Sala de aula"}
                      </span>
                    </div>

                    {hasMultipleClasses && (
                      <Badge variant="secondary" className="text-[10px] font-semibold px-2 py-0 rounded-full shrink-0">
                        2 turnos
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-sm font-bold tracking-tight text-foreground leading-snug break-words">
                      {sp.name.includes(' - ') ? (
                        <>
                          <span className="text-light-primary dark:text-dark-primary">
                            {sp.name.split(' - ')[0]}
                          </span>
                          <span className="opacity-70 font-medium ml-1.5">
                            · {sp.name.split(' - ').slice(1).join(' - ')}
                          </span>
                        </>
                      ) : (
                        sp.name
                      )}
                    </h4>

                    {needsUpdate && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="w-3 h-3" /> Sem turmas vinculadas
                      </span>
                    )}
                  </div>
                </div>

                {/* AÇÕES DE ADMIN */}
                {isAdmin && (
                  <div className="flex items-center justify-end gap-1.5 pt-2.5 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(sp)}
                      className="px-2.5 py-1 text-xs font-medium rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container flex items-center gap-1 transition-colors"
                    >
                      <Edit3 className="w-3 h-3" />
                      Editar
                    </button>

                    <button
                      type="button"
                      onClick={() => setSpaceToDelete(sp)}
                      className="px-2.5 py-1 text-xs font-medium rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      Excluir
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* DIALOG DE CRIAR SALA / TURMA */}
      {/* ========================================================================= */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="p-5 sm:p-6 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold tracking-tight">
              Cadastrar nova sala / turma
            </DialogTitle>
            <DialogDescription className="text-xs opacity-65">
              Preencha o número ou nome da sala e as turmas associadas.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Número da sala ou espaço <span className="text-red-500">*</span>
              </Label>
              <Input
                type="text"
                value={roomPrefix}
                onChange={(e) => setRoomPrefix(e.target.value)}
                placeholder="Ex: SALA 21, SALA 42 ou SALA MAKER"
                className="h-10 rounded-xl text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Turmas atendidas (opcional)
              </Label>
              <Input
                type="text"
                value={turmas}
                onChange={(e) => setTurmas(e.target.value)}
                placeholder="Ex: 5EFMB / 5EFTC ou 1MDMA ou INTEGRAL"
                className="h-10 rounded-xl text-sm"
              />
              <span className="text-[11px] opacity-60 block">
                Se a sala tiver turmas nos dois períodos, separe por barra: <strong>5EFMB / 5EFTC</strong>
              </span>
            </div>

            {/* SELETOR DE COR */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Cor de destaque
              </Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map(c => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    className={cn(
                      "w-7 h-7 rounded-full transition-all",
                      color === c.value ? "scale-110 ring-2 ring-primary ring-offset-2" : "opacity-80 hover:opacity-100"
                    )}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>
            </div>

            {/* PRÉVIA NO AGENDAMENTO */}
            <div className="p-3 rounded-xl bg-light-primary/5 dark:bg-dark-primary/10 border border-light-primary/20 dark:border-dark-primary/30">
              <span className="text-[11px] font-medium opacity-70 block mb-1">
                Prévia no agendamento
              </span>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="text-sm font-semibold">
                  {computedPreviewName}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              className="rounded-xl text-xs font-semibold"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSaveCreate}
              disabled={isSaving || !computedPreviewName.trim() || computedPreviewName.startsWith('Ex:')}
              className="rounded-xl text-xs font-semibold"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
              Salvar sala
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* DIALOG DE EDITAR SALA / TURMA */}
      {/* ========================================================================= */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="p-5 sm:p-6 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold tracking-tight">
              Editar sala / turma
            </DialogTitle>
            <DialogDescription className="text-xs opacity-65">
              Atualize a identificação ou turmas. Refletirá imediatamente no agendamento.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Número da sala ou espaço <span className="text-red-500">*</span>
              </Label>
              <Input
                type="text"
                value={roomPrefix}
                onChange={(e) => setRoomPrefix(e.target.value)}
                placeholder="Ex: SALA 21"
                className="h-10 rounded-xl text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Turmas atendidas
              </Label>
              <Input
                type="text"
                value={turmas}
                onChange={(e) => setTurmas(e.target.value)}
                placeholder="Ex: 5EFMB / 5EFTC"
                className="h-10 rounded-xl text-sm"
              />
            </div>

            {/* SELETOR DE COR */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Cor de destaque
              </Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map(c => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    className={cn(
                      "w-7 h-7 rounded-full transition-all",
                      color === c.value ? "scale-110 ring-2 ring-primary ring-offset-2" : "opacity-80 hover:opacity-100"
                    )}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>
            </div>

            {/* PRÉVIA NO AGENDAMENTO */}
            <div className="p-3 rounded-xl bg-light-primary/5 dark:bg-dark-primary/10 border border-light-primary/20 dark:border-dark-primary/30">
              <span className="text-[11px] font-medium opacity-70 block mb-1">
                Prévia no agendamento
              </span>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="text-sm font-semibold">
                  {computedPreviewName}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditOpen(false)}
              className="rounded-xl text-xs font-semibold"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSaveEdit}
              disabled={isSaving || !computedPreviewName.trim() || computedPreviewName.startsWith('Ex:')}
              className="rounded-xl text-xs font-semibold"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
              Salvar alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* DIÁLOGO DE CONFIRMAÇÃO DE EXCLUSÃO */}
      {/* ========================================================================= */}
      <AlertDialog open={!!spaceToDelete} onOpenChange={(open) => !open && setSpaceToDelete(null)}>
        <AlertDialogContent className="p-5 sm:p-6 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400 mb-1">
              <AlertTriangle className="w-5 h-5" />
              <AlertDialogTitle className="text-base font-bold">
                Excluir sala / espaço?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs opacity-75 leading-relaxed">
              Tem certeza que deseja excluir o espaço <strong>&ldquo;{spaceToDelete?.name}&rdquo;</strong>? Ele deixará de aparecer nas opções do agendamento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl text-xs font-semibold">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              {isDeleting ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Trash2 className="w-4 h-4 mr-1" />}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
