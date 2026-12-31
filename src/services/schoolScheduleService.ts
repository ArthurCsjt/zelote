import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { timeSlots } from '@/utils/scheduling';

export interface Lesson { segmento: string; professor: string; email: string; dia: string; inicio: string; fim: string; turma: string; sala: string; disciplina: string }
export const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'];
export const DEFAULT_SLOTS = [...timeSlots];

const ex = (segmento: string, professor: string, dia: string, inicio: string, fim: string, turma: string, sala: string, disciplina: string): Lesson =>
  ({ segmento, professor, email: '', dia, inicio, fim, turma, sala, disciplina });

/** Exemplos mostrados enquanto a escola não envia a própria grade. */
export const SAMPLE_LESSONS: Lesson[] = [
  ex('Infantil', 'Ana Exemplo', 'Segunda', '07h10', '08h00', 'Infantil 4A', 'Sala 2', 'Regência'),
  ex('Infantil', 'Ana Exemplo', 'Segunda', '08h00', '08h50', 'Infantil 4A', 'Sala 2', 'Regência'),
  ex('Fundamental', 'Bruno Exemplo', 'Segunda', '07h10', '08h00', '9EFTA', 'Sala 18', 'Matemática'),
  ex('Fundamental', 'Bruno Exemplo', 'Segunda', '08h00', '08h50', '5EFMB', 'Sala 19', 'Matemática'),
  ex('Fundamental', 'Bruno Exemplo', 'Terça', '10h00', '10h50', '5EFMB', 'Sala 19', 'Matemática'),
  ex('Médio', 'Carla Exemplo', 'Segunda', '10h00', '10h50', '1EMA', 'Sala 21', 'História'),
  ex('Médio', 'Carla Exemplo', 'Terça', '07h10', '08h00', '1EMA', 'Sala 21', 'História'),
  ex('Médio', 'Carla Exemplo', 'Quarta', '08h00', '08h50', '2EMA', 'Sala 22', 'História'),
];

const db = () => (supabase.from as any)('school_schedule');
const missing = (e: any) => ['42P01', 'PGRST205'].includes(e?.code);

export const normalizeTime = (value: string): string | null => {
  const m = value.trim().match(/^([01]?\d|2[0-3])\s*[h:]\s*([0-5]\d)$/i);
  return m ? `${m[1].padStart(2, '0')}h${m[2]}` : null;
};

/** O agendamento lê esta mesma lista: troca o conteúdo sem criar outra. */
const applySlots = (slots: string[]) => timeSlots.splice(0, timeSlots.length, ...slots);

export async function loadSchedule(): Promise<{ slots: string[]; lessons: Lesson[]; ready: boolean }> {
  const { data, error } = await db().select('time_slots, lessons').maybeSingle();
  if (error && !missing(error)) throw error;
  const slots: string[] = data?.time_slots?.length ? data.time_slots : DEFAULT_SLOTS;
  applySlots(slots);
  return { slots: [...slots], lessons: data?.lessons ?? [], ready: !error };
}

export async function saveSchedule(values: { time_slots?: string[]; lessons?: Lesson[] }): Promise<void> {
  const { data, error } = await db().upsert(values, { onConflict: 'organization_id' }).select('organization_id');
  if (error) throw new Error(missing(error) ? 'Falta rodar o SQL da grade no Supabase.' : error.message);
  if (!data?.length) throw new Error('Sem permissão para salvar.');
  if (values.time_slots) applySlots(values.time_slots);
}

/** Carrega os horários da escola; devolve 1 quando terminar, para a tela se redesenhar. */
export function useSchoolSlots(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    loadSchedule().then(() => setVersion(1)).catch(() => {});
  }, []);
  return version;
}

export function parseLessons(text: string): { lessons: Lesson[]; errors: string[] } {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const sep = lines[0]?.includes(';') ? ';' : ',';
  const head = (lines[0] || '').split(sep).map((h) => h.trim().toLowerCase());
  const required = ['professor', 'dia', 'inicio', 'fim', 'turma', 'sala'];
  const absent = required.filter((r) => !head.includes(r));
  if (absent.length) return { lessons: [], errors: [`Faltam as colunas: ${absent.join(', ')}.`] };
  const lessons: Lesson[] = [];
  const errors: string[] = [];
  lines.slice(1).forEach((line, i) => {
    const cells = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
    const get = (k: string) => cells[head.indexOf(k)] || '';
    const dia = DAYS.find((d) => d.toLowerCase().startsWith(get('dia').toLowerCase().slice(0, 3)));
    const inicio = normalizeTime(get('inicio'));
    const fim = normalizeTime(get('fim'));
    if (!get('professor') || !get('turma') || !dia || !inicio || !fim || fim <= inicio) {
      errors.push(`Linha ${i + 2}: confira professor, turma, dia e horários.`);
      return;
    }
    lessons.push({ segmento: get('segmento') || 'Geral', professor: get('professor'), email: get('email'), dia, inicio, fim, turma: get('turma'), sala: get('sala'), disciplina: get('disciplina') });
  });
  return { lessons, errors };
}

/** Maior sequência de aulas sem intervalo no meio. */
export function longestRun(lessons: Lesson[]): number {
  const sorted = [...lessons].sort((a, b) => a.inicio.localeCompare(b.inicio));
  let best = 0;
  let run = 0;
  sorted.forEach((l, i) => {
    run = i && sorted[i - 1].fim === l.inicio ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}
