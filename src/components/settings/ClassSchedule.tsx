import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import * as api from '@/services/schoolScheduleService';

const CARD = 'rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low';
const BTN = 'h-10 px-3.5 inline-flex items-center justify-center border text-[13px] !font-semibold cursor-pointer';

/** Grade de aulas (todos consultam) e horários do agendamento (administradores editam). */
export const ClassSchedule: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const [tab, setTab] = useState<'grade' | 'horarios'>('grade');
  const [slots, setSlots] = useState<string[]>(api.DEFAULT_SLOTS);
  const [lessons, setLessons] = useState<api.Lesson[]>([]);
  const [ready, setReady] = useState(true);
  const [teacher, setTeacher] = useState('');
  const [preview, setPreview] = useState<{ lessons: api.Lesson[]; errors: string[] } | null>(null);
  const [newTime, setNewTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [search, setSearch] = useState('');
  const [cell, setCell] = useState<api.Lesson | null>(null);
  const [extraTeacher, setExtraTeacher] = useState('');

  useEffect(() => {
    api.loadSchedule().then(
      (r) => { setSlots(r.slots); setLessons(r.lessons); setReady(r.ready); },
      () => toast.error('Não foi possível carregar a grade.')
    );
  }, []);

  const sample = lessons.length === 0;
  const all = sample ? api.SAMPLE_LESSONS : lessons;
  const teachers = useMemo(() => Array.from(new Set([...all.map((l) => l.professor), ...(extraTeacher ? [extraTeacher] : [])])).sort(), [all, extraTeacher]);
  const current = teachers.includes(teacher) ? teacher : teachers[0];
  const mine = all.filter((l) => l.professor === current);
  // Na edição aparecem todos os horários, para dar para incluir aula nas vagas
  const rows = Array.from(new Set([...mine.map((l) => l.inicio), ...(editing ? slots : [])])).sort();
  const shown = teachers.filter((t) => t.toLowerCase().includes(search.trim().toLowerCase()));
  const initials = (name: string) => name.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase();

  const openCell = (dia: string, inicio: string, lesson?: api.Lesson) => {
    const next = slots[slots.indexOf(inicio) + 1] ?? inicio;
    setCell(lesson ? { ...lesson } : { segmento: mine[0]?.segmento ?? 'Geral', professor: current, email: '', dia, inicio, fim: next, turma: '', sala: '', disciplina: mine[0]?.disciplina ?? '' });
  };

  const commit = (lesson: api.Lesson, remove = false) => {
    const rest = all.filter((l) => !(l.professor === lesson.professor && l.dia === lesson.dia && l.inicio === lesson.inicio));
    const next = remove ? rest : [...rest, lesson];
    if (!remove) {
      if (!lesson.turma.trim() || !lesson.sala.trim()) return void toast.error('Preencha turma e sala.');
      if (!api.normalizeTime(lesson.fim) || api.normalizeTime(lesson.fim)! <= lesson.inicio) return void toast.error('Confira o horário final.');
      lesson.fim = api.normalizeTime(lesson.fim)!;
    }
    void save({ lessons: next }, remove ? 'Aula removida' : 'Aula salva', () => { setLessons(next); setCell(null); });
  };

  const downloadModel = () => {
    const cols = ['segmento', 'professor', 'email', 'dia', 'inicio', 'fim', 'turma', 'sala', 'disciplina'] as const;
    const csv = '\uFEFF' + [cols.join(';'), ...api.SAMPLE_LESSONS.map((l) => cols.map((c) => l[c]).join(';'))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo_grade_horaria.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const addTeacher = () => {
    const name = search.trim();
    if (!name) return;
    setExtraTeacher(name);
    setTeacher(name);
    setSearch('');
    setEditing(true);
  };

  const save = async (values: Parameters<typeof api.saveSchedule>[0], done: string, after: () => void) => {
    setBusy(true);
    try {
      await api.saveSchedule(values);
      after();
      toast.success(done);
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  };

  const addSlot = () => {
    const time = api.normalizeTime(newTime);
    if (!time) return void toast.error('Use o formato 07h10.');
    if (slots.includes(time)) return void toast.error(`${time} já existe.`);
    setSlots([...slots, time].sort());
    setNewTime('');
  };

  return (
    <div className="space-y-3">
      {isAdmin && (
        <div role="tablist" className="inline-flex gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container">
          {([['grade', 'Grade dos professores'], ['horarios', 'Horários do agendamento']] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className={cn('h-9 px-3 text-[13px] !border-transparent', tab === id ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high !font-semibold' : 'opacity-65')}>
              {label}
            </button>
          ))}
        </div>
      )}

      {!ready && isAdmin && <p role="status" className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs">Para salvar, rode o SQL da grade no Supabase. Por enquanto, a tela mostra exemplos.</p>}

      {tab === 'grade' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar professor" aria-label="Buscar professor"
              className="flex-1 min-w-[160px] h-10 border bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 text-sm" />
            {isAdmin && (
              <>
                <button type="button" aria-pressed={editing} onClick={() => setEditing((v) => !v)}
                  className={cn(BTN, editing && 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary')}>
                  {editing ? 'Concluir' : 'Editar'}
                </button>
                <button type="button" onClick={downloadModel} className={BTN}>Baixar modelo</button>
                <label className={BTN}>
                  Enviar planilha
                  <input type="file" accept=".csv,text/csv" className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) setPreview(api.parseLessons(await file.text()));
                    }} />
                </label>
              </>
            )}
          </div>

          <div role="group" aria-label="Professores" className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {shown.map((t) => (
              <button key={t} type="button" aria-pressed={t === current} onClick={() => { setTeacher(t); setCell(null); }}
                className={cn('h-10 shrink-0 inline-flex items-center gap-2 pl-1.5 pr-3.5 border !rounded-full text-[13px]',
                  t === current ? '!font-semibold bg-light-primary/10 dark:bg-dark-primary/20 !border-light-primary dark:!border-dark-primary' : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low')}>
                <span className="h-7 w-7 rounded-full grid place-items-center text-[11px] font-bold bg-light-primary/15 dark:bg-dark-primary/25" aria-hidden="true">{initials(t)}</span>
                {t}
              </button>
            ))}
            {!shown.length && (isAdmin
              ? <button type="button" onClick={addTeacher} className={BTN}>Adicionar “{search.trim()}”</button>
              : <span className="text-sm opacity-60 py-2">Nenhum professor encontrado.</span>)}
          </div>

          {editing && <p className="text-xs opacity-65">Toque em uma aula para alterar, ou em uma vaga para incluir. Para um professor novo, digite o nome na busca.</p>}

          {cell && editing && (
            <div className={cn(CARD, 'p-3 space-y-2')}>
              <p className="text-sm font-semibold">{cell.professor} · {cell.dia} · {cell.inicio}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {([['turma', 'Turma'], ['sala', 'Sala'], ['disciplina', 'Disciplina'], ['fim', 'Termina (08h00)']] as const).map(([key, label]) => (
                  <label key={key} className="text-xs space-y-1">
                    <span className="opacity-65">{label}</span>
                    <input value={cell[key]} onChange={(e) => setCell({ ...cell, [key]: e.target.value })} className="w-full h-10 border bg-transparent px-2.5 text-sm" />
                  </label>
                ))}
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={busy} onClick={() => commit({ ...cell })} className={cn(BTN, 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary')}>Salvar</button>
                <button type="button" onClick={() => setCell(null)} className={BTN}>Cancelar</button>
                {all.some((l) => l.professor === cell.professor && l.dia === cell.dia && l.inicio === cell.inicio) && (
                  <button type="button" disabled={busy} onClick={() => commit(cell, true)} className={cn(BTN, 'ml-auto text-red-600')}>Remover</button>
                )}
              </div>
            </div>
          )}

          {preview && (
            <div className={cn(CARD, 'p-3 space-y-2 text-sm')}>
              <p><b>{preview.lessons.length}</b> aulas lidas{preview.errors.length ? `, ${preview.errors.length} com problema` : ''}. Salvar substitui a grade atual.</p>
              {preview.errors.slice(0, 5).map((e) => <p key={e} className="text-xs text-amber-600">{e}</p>)}
              <div className="flex gap-2">
                <button type="button" disabled={busy || !preview.lessons.length} className={BTN}
                  onClick={() => save({ lessons: preview.lessons }, 'Grade salva', () => { setLessons(preview.lessons); setPreview(null); })}>Salvar grade</button>
                <button type="button" className={BTN} onClick={() => setPreview(null)}>Cancelar</button>
              </div>
            </div>
          )}

          {sample && <p className="text-xs opacity-60">Exemplos. A grade da escola aparecerá aqui quando for enviada.</p>}

          <div className={cn(CARD, 'overflow-x-auto')}>
            <table className="w-full min-w-[560px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant text-xs opacity-70">
                  <th scope="col" className="px-3 py-2 w-16">Aula</th>
                  {api.DAYS.map((d) => <th scope="col" key={d} className="px-2 py-2">{d}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((time) => (
                  <tr key={time} className="border-b last:border-0 border-light-outline-variant/30 dark:border-dark-outline-variant/50">
                    <th scope="row" className="px-3 py-2 font-mono font-semibold">{time}</th>
                    {api.DAYS.map((d) => {
                      const l = mine.find((x) => x.dia === d && x.inicio === time);
                      return (
                        <td key={d} className="px-2 py-1.5 align-top">
                          {editing ? (
                            <button type="button" onClick={() => openCell(d, time, l)} aria-label={`${l ? 'Editar' : 'Incluir'} aula de ${d} às ${time}`}
                              className={cn('w-full min-h-11 px-2 py-1 text-left border !border-dashed', l && 'bg-light-primary/10 dark:bg-dark-primary/15')}>
                              {l ? (<><span className="block font-semibold">{l.turma}</span><span className="block text-[11.5px] opacity-70">{l.sala}</span></>) : <span className="block text-center opacity-50">+</span>}
                            </button>
                          ) : l ? (
                            <div className="rounded-lg bg-light-primary/10 dark:bg-dark-primary/15 px-2 py-1">
                              <span className="block font-semibold">{l.turma}</span>
                              <span className="block text-[11.5px] opacity-70">{l.sala}{l.disciplina ? ` · ${l.disciplina}` : ''}</span>
                            </div>
                          ) : <span className="opacity-30">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            {api.DAYS.map((d) => {
              const day = mine.filter((l) => l.dia === d);
              if (!day.length) return null;
              const run = api.longestRun(day);
              return <span key={d} className={cn(CARD, 'px-3 py-1.5')}><b>{d}:</b> {day.length} {day.length === 1 ? 'aula' : 'aulas'}{run > 1 ? `, ${run} seguidas` : ''}</span>;
            })}
          </div>
        </>
      )}

      {tab === 'horarios' && isAdmin && (
        <div className={cn(CARD, 'p-3 space-y-3')}>
          <p className="text-xs opacity-65">São os horários que aparecem no agendamento. Ao remover um, as reservas já feitas nele deixam de aparecer na agenda.</p>
          <ul className="flex flex-wrap gap-2">
            {slots.map((t) => (
              <li key={t} className="inline-flex items-center gap-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container pl-3 font-mono text-sm">
                {t}
                <button type="button" aria-label={`Remover ${t}`} disabled={slots.length === 1} onClick={() => setSlots(slots.filter((x) => x !== t))} className="h-9 w-8 !border-transparent bg-transparent">×</button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <input value={newTime} onChange={(e) => setNewTime(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addSlot()} placeholder="07h10" aria-label="Novo horário" className="w-28 h-10 border bg-transparent px-3 font-mono" />
            <button type="button" onClick={addSlot} className={BTN}>Adicionar</button>
            <button type="button" disabled={busy} onClick={() => save({ time_slots: slots }, 'Horários salvos', () => {})} className={cn(BTN, 'ml-auto bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary')}>Salvar horários</button>
          </div>
        </div>
      )}
    </div>
  );
};
