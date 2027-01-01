import { roomKey } from '@/lib/roomClasses';
import { supabase } from '@/integrations/supabase/client';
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

  // Quantos Chromebooks fixos cada sala da planta tem (ligação pelo número da sala)
  const [inPlan, setInPlan] = useState<Record<string, number>>({});
  useEffect(() => {
    (async () => {
      const [rooms, devices] = await Promise.all([
        (supabase.from as any)('rooms').select('id, name').eq('kind', 'sala'),
        (supabase.from as any)('chromebooks').select('room_id'),
      ]);
      const next: Record<string, number> = {};
      for (const r of rooms.data ?? []) next[roomKey(r.name)] = (devices.data ?? []).filter((d: any) => d.room_id === r.id).length;
      setInPlan(next);
    })().catch(() => {});
  }, []);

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
      {/* Barra: busca e ações */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-45 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar sala ou turma"
            aria-label="Buscar sala ou turma"
            className="w-full h-10 pl-9 pr-3 border bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-sm"
            style={{ paddingLeft: 36 }}
          />
        </div>
        {isAdmin && (
          <>
            <button
              type="button"
              onClick={handleSeedDefaults}
              disabled={isSeeding}
              aria-label="Sincronizar padrões"
              title="Sincronizar salas e turmas padrão"
              className="h-10 w-10 shrink-0 grid place-items-center border opacity-80 hover:opacity-100 disabled:opacity-40"
            >
              {isSeeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
            </button>
            <Button type="button" onClick={handleOpenCreate} className="h-10 px-3.5 shrink-0 text-[13px]">
              <Plus className="w-4 h-4 sm:mr-1.5" />
              <span className="max-sm:sr-only">Nova sala</span>
            </Button>
          </>
        )}
      </div>

      {/* Filtros em um seletor discreto */}
      <div role="group" aria-label="Filtrar por tipo de espaço" className="inline-flex max-w-full overflow-x-auto no-scrollbar gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container">
        {([
          { id: 'all', label: 'Todas', count: stats.total },
          { id: 'rooms', label: 'Salas', count: stats.salas },
          { id: 'special', label: 'Multiuso', count: stats.especiais },
          ...(legacyRoomsCount > 0 ? [{ id: 'legacy', label: 'Sem turma', count: legacyRoomsCount }] : []),
        ]).map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filterType === f.id}
            onClick={() => setFilterType(f.id as typeof filterType)}
            className={cn('h-8 shrink-0 px-3 text-xs !border-transparent', filterType === f.id ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high !font-semibold' : 'opacity-65 hover:opacity-100')}
          >
            {f.label} <span className="tabular-nums opacity-60">{f.count}</span>
          </button>
        ))}
      </div>

      {isAdmin && legacyRoomsCount > 0 && (
        <div className="flex items-center gap-2.5 rounded-xl bg-amber-500/10 px-3 py-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="flex-1 min-w-0 text-xs">
            {legacyRoomsCount} {legacyRoomsCount === 1 ? 'sala está' : 'salas estão'} sem turma vinculada.
          </p>
          <button type="button" onClick={handleSeedDefaults} disabled={isSeeding} className="h-8 px-2 shrink-0 !border-transparent text-xs !font-semibold text-amber-700 dark:text-amber-300">
            Vincular turmas
          </button>
        </div>
      )}

      {loading ? (
        <p role="status" className="py-10 flex items-center justify-center gap-2 text-sm opacity-65">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando salas…
        </p>
      ) : filteredSpaces.length === 0 ? (
        <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-light-outline-variant/60 dark:border-dark-outline-variant space-y-3">
          <p className="text-sm opacity-70">{spaces.length === 0 ? 'Nenhuma sala cadastrada.' : 'Nenhuma sala corresponde à busca.'}</p>
          {spaces.length === 0 && isAdmin && (
            <Button type="button" onClick={handleSeedDefaults} disabled={isSeeding} className="h-10 text-[13px]">
              Carregar salas padrão
            </Button>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filteredSpaces.map((sp) => {
            const [title, ...rest] = sp.name.split(' - ');
            const classes = rest.join(' - ');
            const special = isSpecialSpace(sp.name);
            const number = title.match(/\d+/)?.[0];
            return (
              <li key={sp.id} className="group flex items-center gap-3 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-2.5 transition-colors hover:border-light-primary/50 dark:hover:border-dark-primary/50">
                <span
                  className="h-10 w-10 shrink-0 rounded-xl grid place-items-center text-sm font-bold tabular-nums"
                  style={{ backgroundColor: `${sp.color || '#3B82F6'}1f`, color: sp.color || '#3B82F6' }}
                  aria-hidden="true"
                >
                  {!special && number ? number : <Building2 className="w-4 h-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold truncate">{title}</span>
                  <span className={cn('block text-xs truncate', isLegacyRoom(sp.name) ? 'text-amber-600 dark:text-amber-400' : 'opacity-60')}>
                    {classes || (special ? 'Espaço multiuso' : 'Sem turma')}
                    {inPlan[roomKey(sp.name)] !== undefined && ` · na planta: ${inPlan[roomKey(sp.name)]} Chromebook(s)`}
                  </span>
                </span>
                {isAdmin && (
                  <span className="flex shrink-0 sm:opacity-60 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <button type="button" onClick={() => handleOpenEdit(sp)} aria-label={`Editar ${title}`} className="h-10 w-9 grid place-items-center !border-transparent bg-transparent">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => setSpaceToDelete(sp)} aria-label={`Excluir ${title}`} className="h-10 w-9 grid place-items-center !border-transparent bg-transparent hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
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
