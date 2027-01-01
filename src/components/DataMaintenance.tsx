import { SectionTabs } from '@/components/settings/SectionTabs';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { StudentCSVImport } from './StudentCSVImport';
import { TeacherCSVImport } from './TeacherCSVImport';
import { AdvancedSettings } from './AdvancedSettings';
import { Database, Upload, AlertTriangle, GraduationCap, ShieldAlert } from 'lucide-react';

export function DataMaintenance({ emailTest }: { emailTest?: React.ReactNode }) {
  return (
    <SectionTabs
      tabs={[
        { id: 'importar', label: 'Importar dados', content: (
      <section className="rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 space-y-4">
        <header className="space-y-1">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-light-primary dark:text-dark-primary" />
            <h3 className="text-base font-bold">Importação de dados</h3>
          </div>
          <p className="text-xs opacity-65">
            Envie planilhas CSV para cadastrar ou atualizar alunos e professores em massa.
          </p>
        </header>

        <Tabs defaultValue="import-students" className="w-full">
          <TabsList className="flex w-full h-auto justify-start gap-1 overflow-x-auto no-scrollbar rounded-none bg-transparent p-0 border-0 border-b border-light-outline-variant/60 dark:border-dark-outline-variant shadow-none">
            <TabsTrigger value="import-students" className="zs-aba h-11 px-4 shrink-0 -mb-px flex items-center gap-2 bg-transparent shadow-none border-b-2 text-sm opacity-65 data-[state=active]:opacity-100 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:font-semibold data-[state=active]:text-light-primary dark:data-[state=active]:text-dark-primary">
              <Upload className="h-4 w-4" />
              Alunos (CSV)
            </TabsTrigger>
            <TabsTrigger value="import-teachers" className="zs-aba h-11 px-4 shrink-0 -mb-px flex items-center gap-2 bg-transparent shadow-none border-b-2 text-sm opacity-65 data-[state=active]:opacity-100 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:font-semibold data-[state=active]:text-light-primary dark:data-[state=active]:text-dark-primary">
              <GraduationCap className="h-4 w-4" />
              Professores (CSV)
            </TabsTrigger>
          </TabsList>

          <TabsContent value="import-students" className="mt-4">
            <StudentCSVImport />
          </TabsContent>

          <TabsContent value="import-teachers" className="mt-4">
            <TeacherCSVImport />
          </TabsContent>
        </Tabs>
      </section>
        ) },
        { id: 'risco', label: 'Zona de risco', content: (
      <section className="rounded-2xl border border-red-500/30 dark:border-red-500/40 bg-red-500/[0.03] dark:bg-red-500/[0.05] p-4 sm:p-5 space-y-4">
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="text-base font-bold">Operações avançadas</h3>
            </div>
            <p className="text-xs opacity-75">
              Ações críticas e de limpeza de cadastros. Algumas operações são irreversíveis e exigem confirmação reforçada.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-red-600 dark:text-red-400">
            <AlertTriangle className="h-3 w-3" />
            Restrito
          </span>
        </header>

        <AdvancedSettings />
      </section>
        ) },
        ...(emailTest ? [{ id: 'email', label: 'Teste de e-mail', content: emailTest }] : []),
      ]}
    />
  );
}