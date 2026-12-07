import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useProfileRole } from '@/hooks/use-profile-role';
import { toast } from '@/hooks/use-toast';
import { DEFAULT_ORG_SETTINGS, type Organization } from '@/contexts/OrganizationContext';
import { Building2, Loader2, Power, HelpCircle, Pencil, X, CheckCircle2, Upload, FileDown, Users, GraduationCap } from 'lucide-react';
import Papa from 'papaparse';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import '@/components/scheduling/reservation-dialog.css';

export const PlatformAdminPage: React.FC = () => {
  const navigate = useNavigate();
  const { role, loading: roleLoading } = useProfileRole();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [editName, setEditName] = useState('');
  const [editDomains, setEditDomains] = useState('');
  const [editPrefix, setEditPrefix] = useState('');
  const [editUsePrefix, setEditUsePrefix] = useState(true);
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editEquipLabel, setEditEquipLabel] = useState('Chromebook');
  const [editFeaturedRoom, setEditFeaturedRoom] = useState('Sala Google');
  const [editEnableMinecraft, setEditEnableMinecraft] = useState(true);
  const [editTimeSlots, setEditTimeSlots] = useState('');
  const [editParentId, setEditParentId] = useState('');
  const [editLegalName, setEditLegalName] = useState('');
  const [editCnpj, setEditCnpj] = useState('');
  const [editCep, setEditCep] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editState, setEditState] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editContactEmail, setEditContactEmail] = useState('');
  const [editManagerName, setEditManagerName] = useState('');
  const [editManagerRole, setEditManagerRole] = useState('');
  const [editManagerEmail, setEditManagerEmail] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newDomains, setNewDomains] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const [expandedCsvOrgId, setExpandedCsvOrgId] = useState<string | null>(null);
  const [csvTarget, setCsvTarget] = useState<'students' | 'teachers'>('students');
  const [isImportingCsv, setIsImportingCsv] = useState(false);
  const [csvResult, setCsvResult] = useState<{ count: number; target: 'students' | 'teachers' } | null>(null);

  const downloadCsvTemplate = (target: 'students' | 'teachers') => {
    const content =
      target === 'students'
        ? 'nome,email,ra,turma\nJoão Silva,joao.silva@escola.com.br,12345,9A\nMaria Souza,maria.souza@escola.com.br,12346,9B\n'
        : 'nome,email,materia\nProf. Carlos Lima,carlos.lima@escola.com.br,Matemática\nProfa. Ana Paula,ana.paula@escola.com.br,Português\n';
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = target === 'students' ? 'modelo_alunos.csv' : 'modelo_professores.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFile = (file: File | undefined) => {
    if (!file) return;
    setIsImportingCsv(true);
    setCsvResult(null);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const rows = (results.data as Record<string, string>[]).filter((r) =>
            Object.values(r).some((v) => String(v || '').trim() !== '')
          );

          if (rows.length === 0) {
            toast({ title: 'Arquivo vazio', description: 'Nenhuma linha válida encontrada no CSV.', variant: 'destructive' });
            setIsImportingCsv(false);
            return;
          }

          if (csvTarget === 'students') {
            const payload = rows
              .map((r) => ({
                name: (r.nome || r.name || r.Nome || '').trim(),
                email: (r.email || r.Email || r['e-mail'] || '').trim().toLowerCase(),
                ra: (r.ra || r.RA || r.matricula || '').trim(),
                turma: (r.turma || r.Turma || r.sala || '').trim(),
              }))
              .filter((r) => r.name && r.email);

            if (payload.length === 0) {
              throw new Error('Colunas obrigatórias não encontradas (nome, email).');
            }

            const { error } = await (supabase.from as any)('students').insert(payload);
            if (error) throw error;

            setCsvResult({ count: payload.length, target: 'students' });
            toast({ title: 'Importação concluída', description: `${payload.length} aluno(s) adicionado(s).` });
          } else {
            const payload = rows
              .map((r) => ({
                name: (r.nome || r.name || r.Nome || '').trim(),
                email: (r.email || r.Email || r['e-mail'] || '').trim().toLowerCase(),
                materia: (r.materia || r.Materia || r.disciplina || '').trim() || null,
              }))
              .filter((r) => r.name && r.email);

            if (payload.length === 0) {
              throw new Error('Colunas obrigatórias não encontradas (nome, email).');
            }

            const { error } = await (supabase.from as any)('teachers').insert(payload);
            if (error) throw error;

            setCsvResult({ count: payload.length, target: 'teachers' });
            toast({ title: 'Importação concluída', description: `${payload.length} professor(es) adicionado(s).` });
          }
        } catch (err: any) {
          toast({
            title: 'Erro na importação',
            description: err?.message || 'Verifique o formato do arquivo CSV.',
            variant: 'destructive',
          });
        } finally {
          setIsImportingCsv(false);
        }
      },
      error: (err) => {
        toast({ title: 'Erro ao ler CSV', description: err.message, variant: 'destructive' });
        setIsImportingCsv(false);
      },
    });
  };

  const slugify = (value: string) =>
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newSlug.trim()) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Informe o nome e o identificador (slug) da escola.',
        variant: 'destructive',
      });
      return;
    }

    const domains = newDomains
      .split(',')
      .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean);

    setIsCreating(true);
    try {
      const { data, error } = await (supabase.from as any)('organizations')
        .insert({
          name: newName.trim(),
          slug: newSlug.trim(),
          allowed_domains: domains,
        })
        .select('*')
        .single();

      if (error) throw error;

      if (data) {
        setOrgs((prev) => [data as Organization, ...prev]);
      }
      setNewName('');
      setNewSlug('');
      setNewDomains('');
      toast({
        title: 'Escola criada com sucesso!',
        description: `${newName.trim()} adicionada à lista.`,
      });
    } catch (err: any) {
      toast({
        title: 'Erro ao criar escola',
        description: err?.message || 'Verifique se o identificador já está em uso.',
        variant: 'destructive',
      });
    } finally {
      setIsCreating(false);
    }
  };

  const loadOrganizations = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await (supabase.from as any)('organizations')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setOrgs((data || []) as Organization[]);
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar escolas',
        description: err?.message || 'Verifique se a migration multi-tenant foi aplicada.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role === 'super_admin') {
      loadOrganizations();
    }
  }, [role, loadOrganizations]);

  const toggleActive = async (org: Organization) => {
    try {
      const { error } = await (supabase.from as any)('organizations')
        .update({ is_active: !org.is_active })
        .eq('id', org.id);
      if (error) throw error;
      setOrgs((prev) => prev.map((o) => (o.id === org.id ? { ...o, is_active: !o.is_active } : o)));
      toast({
        title: org.is_active ? 'Escola desativada' : 'Escola ativada',
        description: org.name,
      });
    } catch (err: any) {
      toast({ title: 'Erro ao atualizar status', description: err?.message, variant: 'destructive' });
    }
  };

  const openEditDialog = (org: Organization) => {
    const s = { ...DEFAULT_ORG_SETTINGS, ...(org.settings || {}) };
    setEditingOrg(org);
    setEditName(org.name);
    setEditDomains((org.allowed_domains || []).join(', '));
    const currentPrefix = org.equipment_prefix ?? 'CHR';
    setEditUsePrefix(currentPrefix.trim().length > 0);
    setEditPrefix(currentPrefix);
    setEditLogoUrl(org.logo_url || '');
    setEditEquipLabel(s.equipment_label);
    setEditFeaturedRoom(s.featured_room_name);
    setEditEnableMinecraft(s.enable_minecraft);
    setEditTimeSlots(s.time_slots.join(', '));
    setEditParentId(org.parent_organization_id || '');
    setEditLegalName(org.legal_name || '');
    setEditCnpj(org.cnpj || '');
    setEditCep(org.cep || '');
    setEditAddress(org.address || '');
    setEditCity(org.city || '');
    setEditState(org.state || '');
    setEditPhone(org.phone || '');
    setEditContactEmail(org.contact_email || '');
    setEditManagerName(org.manager_name || '');
    setEditManagerRole(org.manager_role || '');
    setEditManagerEmail(org.manager_email || '');
  };

  const handleCepChange = async (value: string) => {
    setEditCep(value);
    const digits = value.replace(/\D/g, '');
    if (digits.length === 8) {
      try {
        const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
        const data = await res.json();
        if (!data.erro) {
          const street = [data.logradouro, data.bairro].filter(Boolean).join(', ');
          if (street) setEditAddress(street);
          if (data.localidade) setEditCity(data.localidade);
          if (data.uf) setEditState(data.uf);
        }
      } catch {
        // Falha silenciosa se offline
      }
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrg || !editName.trim()) return;

    const domains = editDomains
      .split(',')
      .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean);

    const prefix = editUsePrefix ? editPrefix.trim().toUpperCase() : '';
    const logoUrl = editLogoUrl.trim() || null;
    const equipLabel = editEquipLabel.trim() || 'Equipamento';
    const slots = editTimeSlots
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const updatedSettings = {
      ...DEFAULT_ORG_SETTINGS,
      ...(editingOrg.settings || {}),
      equipment_label: equipLabel,
      equipment_label_plural: `${equipLabel}s`,
      featured_room_name: editFeaturedRoom.trim() || 'Sala Destaque',
      enable_minecraft: editEnableMinecraft,
      time_slots: slots.length > 0 ? slots : DEFAULT_ORG_SETTINGS.time_slots,
    };

    const institutionalPayload = {
      parent_organization_id: editParentId || null,
      legal_name: editLegalName.trim() || null,
      cnpj: editCnpj.trim() || null,
      cep: editCep.trim() || null,
      address: editAddress.trim() || null,
      city: editCity.trim() || null,
      state: editState.trim().toUpperCase() || null,
      phone: editPhone.trim() || null,
      contact_email: editContactEmail.trim() || null,
      manager_name: editManagerName.trim() || null,
      manager_role: editManagerRole.trim() || null,
      manager_email: editManagerEmail.trim() || null,
    };

    setIsSaving(true);
    try {
      const { error } = await (supabase.from as any)('organizations')
        .update({
          name: editName.trim(),
          allowed_domains: domains,
          equipment_prefix: prefix,
          logo_url: logoUrl,
          settings: updatedSettings,
          ...institutionalPayload,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingOrg.id);

      if (error) throw error;

      setOrgs((prev) =>
        prev.map((o) =>
          o.id === editingOrg.id
            ? {
                ...o,
                name: editName.trim(),
                allowed_domains: domains,
                equipment_prefix: prefix,
                logo_url: logoUrl,
                settings: updatedSettings,
                ...institutionalPayload,
              }
            : o
        )
      );
      toast({ title: 'Escola atualizada', description: editName.trim() });
      setEditingOrg(null);
    } catch (err: any) {
      toast({ title: 'Erro ao salvar alterações', description: err?.message, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  if (roleLoading) {
    return (
      <Layout title="Painel SaaS" subtitle="Carregando..." showBackButton onBack={() => navigate('/')}>
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
      </Layout>
    );
  }

  if (role !== 'super_admin') {
    return (
      <Layout title="Painel SaaS" subtitle="Acesso restrito" showBackButton onBack={() => navigate('/')}>
        <div className="p-8 text-center font-bold text-red-500 uppercase">Acesso Negado</div>
      </Layout>
    );
  }

  return (
    <Layout
      title="Painel Master SaaS"
      subtitle="Gerenciamento global de escolas e organizações"
      showBackButton
      onBack={() => navigate('/')}
    >
      <div className="max-w-6xl mx-auto py-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Coluna Esquerda: Lista de Escolas */}
          <div className="lg:col-span-7 space-y-3">
            {loading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
            ) : (
              <div className="grid gap-3">
                {orgs.map((org) => (
                  <Card key={org.id} className="rounded-2xl border border-border/70 bg-card shadow-sm">
                    <CardHeader className="py-4 flex flex-row items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <CardTitle className="text-base font-bold truncate">{org.name}</CardTitle>
                          <TooltipProvider delayDuration={150}>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-0.5">
                              <span className="inline-flex items-center gap-1">
                                slug: <code>{org.slug}</code>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <button type="button" className="text-muted-foreground hover:text-foreground inline-flex items-center" aria-label="O que é slug?">
                                      <HelpCircle className="h-3.5 w-3.5" />
                                    </button>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs text-xs">
                                    Identificador único da escola em formato de URL (ex: saojudas.zelote.app).
                                  </TooltipContent>
                                </Tooltip>
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                prefixo: <code>{org.equipment_prefix || '—'}</code>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <button type="button" className="text-muted-foreground hover:text-foreground inline-flex items-center" aria-label="O que é prefixo?">
                                      <HelpCircle className="h-3.5 w-3.5" />
                                    </button>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs text-xs">
                                    Prefixo padrão das etiquetas/IDs dos equipamentos da escola (ex: CHR001, TAB001).
                                  </TooltipContent>
                                </Tooltip>
                              </span>
                            </div>
                          </TooltipProvider>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={org.is_active ? 'default' : 'secondary'}
                          className="rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-none border-0"
                        >
                          {org.is_active ? 'Ativa' : 'Inativa'}
                        </Badge>
                        <Button
                          size="sm"
                          variant={expandedCsvOrgId === org.id ? 'default' : 'outline'}
                          onClick={() => {
                            setExpandedCsvOrgId((prev) => (prev === org.id ? null : org.id));
                            setCsvResult(null);
                          }}
                          className="rounded-xl border border-border shadow-none"
                          title="Importar alunos ou professores via CSV"
                        >
                          <Upload className="h-3.5 w-3.5 mr-1" />
                          Importar CSV
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditDialog(org)}
                          className="rounded-xl border border-border shadow-none"
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" />
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleActive(org)}
                          className="rounded-xl border border-border shadow-none"
                        >
                          <Power className="h-3.5 w-3.5 mr-1" />
                          {org.is_active ? 'Desativar' : 'Ativar'}
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0 pb-4 text-xs text-muted-foreground space-y-4">
                      <div>
                        Domínios: {org.allowed_domains?.length ? org.allowed_domains.join(', ') : 'Nenhum domínio configurado'}
                      </div>

                      {expandedCsvOrgId === org.id && (
                        <div className="pt-3 border-t border-border/60 space-y-4 text-foreground">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant={csvTarget === 'students' ? 'default' : 'outline'}
                              onClick={() => { setCsvTarget('students'); setCsvResult(null); }}
                              className="rounded-xl shadow-none"
                            >
                              <GraduationCap className="h-4 w-4 mr-1.5" />
                              Importação de Alunos via CSV
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant={csvTarget === 'teachers' ? 'default' : 'outline'}
                              onClick={() => { setCsvTarget('teachers'); setCsvResult(null); }}
                              className="rounded-xl shadow-none"
                            >
                              <Users className="h-4 w-4 mr-1.5" />
                              Importação de Professores via CSV
                            </Button>
                          </div>

                          <div className="rounded-xl border border-border/70 bg-muted/30 p-3 flex items-center justify-between gap-3 flex-wrap">
                            <div>
                              <p className="text-xs font-bold">Arquivo Template</p>
                              <p className="text-[11px] text-muted-foreground">
                                Baixe o modelo se tiver dúvidas sobre as colunas.
                              </p>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => downloadCsvTemplate(csvTarget)}
                              className="rounded-xl shadow-none"
                            >
                              <FileDown className="h-3.5 w-3.5 mr-1.5" />
                              Baixar Template
                            </Button>
                          </div>

                          <div
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault();
                              handleCsvFile(e.dataTransfer.files?.[0]);
                            }}
                            className="rounded-xl border-2 border-dashed border-border hover:border-primary/60 transition-colors p-5 text-center space-y-2 bg-background"
                          >
                            <p className="text-xs font-bold">Selecione o seu arquivo</p>
                            <p className="text-[11px] text-muted-foreground">
                              Arraste e solte o CSV ou clique aqui
                            </p>
                            <label className="inline-block">
                              <input
                                type="file"
                                accept=".csv,text/csv"
                                className="hidden"
                                disabled={isImportingCsv}
                                onChange={(e) => {
                                  handleCsvFile(e.target.files?.[0]);
                                  e.target.value = '';
                                }}
                              />
                              <span className="inline-flex items-center justify-center rounded-xl border border-border bg-card hover:bg-accent px-3 py-1.5 text-xs font-semibold cursor-pointer">
                                {isImportingCsv ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                    Importando...
                                  </>
                                ) : (
                                  'Procurar no Computador'
                                )}
                              </span>
                            </label>

                            {csvResult && (
                              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-3 py-1 text-xs font-semibold">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {csvResult.count}{' '}
                                {csvResult.target === 'students' ? 'aluno(s)' : 'professor(es)'} adicionado(s) com sucesso!
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Coluna Direita: Cadastrar Nova Organização */}
          <div className="lg:col-span-5">
            <Card className="rounded-2xl border border-border/70 bg-card shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg font-bold">
                  <Building2 className="h-5 w-5 text-blue-600" />
                  Cadastrar Organização
                </CardTitle>
                <CardDescription>
                  Adicione uma nova escola ao Zelote sem sair desta tela.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateOrg} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="new-org-name">Nome da Escola / Instituição</Label>
                    <Input
                      id="new-org-name"
                      placeholder="Ex: Colégio Exemplo"
                      value={newName}
                      onChange={(e) => {
                        setNewName(e.target.value);
                        setNewSlug(slugify(e.target.value));
                      }}
                      className="rounded-xl border border-border bg-background shadow-none"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-org-slug">Identificador (Slug para subdomínio)</Label>
                    <Input
                      id="new-org-slug"
                      placeholder="colegio-exemplo"
                      value={newSlug}
                      onChange={(e) => setNewSlug(slugify(e.target.value))}
                      className="rounded-xl border border-border bg-background shadow-none"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-org-domains">Domínios de e-mail autorizados (separados por vírgula)</Label>
                    <Input
                      id="new-org-domains"
                      placeholder="escola.com.br, prof.escola.com.br"
                      value={newDomains}
                      onChange={(e) => setNewDomains(e.target.value)}
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                  <Button type="submit" disabled={isCreating} className="w-full rounded-xl shadow-none border-0">
                    {isCreating ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Criando escola...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                        Criar Escola
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <Dialog open={!!editingOrg} onOpenChange={(open) => !open && setEditingOrg(null)}>
        <DialogContent className="ag-modal p-0 border-0 bg-transparent shadow-none sm:max-w-[520px] [&>button]:hidden">
          <form onSubmit={handleSaveEdit} className="ag-card w-full max-h-[88dvh]">
            <div className="ag-head">
              <div>
                <DialogTitle className="ag-title">Editar Organização</DialogTitle>
                <span className="ag-pill">{editingOrg?.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrg(null)}
                className="ag-close"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="ag-scroll">
              <div className="ag-sec space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-org-name">Nome da Escola</Label>
                  <Input
                    id="edit-org-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="rounded-xl border border-border bg-background shadow-none"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-org-domains">Domínios autorizados (separados por vírgula)</Label>
                  <Input
                    id="edit-org-domains"
                    value={editDomains}
                    onChange={(e) => setEditDomains(e.target.value)}
                    placeholder="escola.com.br, sj.pro.br"
                    className="rounded-xl border border-border bg-background shadow-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-org-logo">URL da Logo (opcional)</Label>
                  <Input
                    id="edit-org-logo"
                    value={editLogoUrl}
                    onChange={(e) => setEditLogoUrl(e.target.value)}
                    placeholder="https://..."
                    className="rounded-xl border border-border bg-background shadow-none"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Aparece no canto superior esquerdo do cabeçalho (barra azul), substituindo a logo padrão do Zelote.
                  </p>
                </div>
              </div>

              <div className="ag-sec space-y-3">
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editUsePrefix}
                      onChange={(e) => setEditUsePrefix(e.target.checked)}
                      className="rounded"
                    />
                    <span>Adotar prefixo nas etiquetas/IDs dos equipamentos</span>
                  </label>
                  <p className="text-[11px] text-muted-foreground">
                    Se desmarcado, os equipamentos usarão apenas numeração (ex: 001, 046). Se marcado, usa o prefixo antes do número (ex: CHR001, TAB001).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {editUsePrefix && (
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-org-prefix">Prefixo</Label>
                      <Input
                        id="edit-org-prefix"
                        value={editPrefix}
                        onChange={(e) => setEditPrefix(e.target.value)}
                        placeholder="Ex: CHR, TAB, NOT"
                        className="rounded-xl border border-border bg-background shadow-none"
                      />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-org-equip">Nome do equipamento</Label>
                    <Input
                      id="edit-org-equip"
                      value={editEquipLabel}
                      onChange={(e) => setEditEquipLabel(e.target.value)}
                      placeholder="Chromebook"
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-org-room">Sala destaque (filtro)</Label>
                  <Input
                    id="edit-org-room"
                    value={editFeaturedRoom}
                    onChange={(e) => setEditFeaturedRoom(e.target.value)}
                    placeholder="Sala Google"
                    className="rounded-xl border border-border bg-background shadow-none"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Aparece como botão de filtro rápido na barra superior da tela de Agendamento, ao lado de &quot;Todos&quot; e &quot;Minha Grade&quot;.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-org-slots">Horários das aulas (separados por vírgula)</Label>
                  <textarea
                    id="edit-org-slots"
                    rows={3}
                    value={editTimeSlots}
                    onChange={(e) => setEditTimeSlots(e.target.value)}
                    placeholder="07h10, 08h00, 08h50..."
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm shadow-none focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Define as linhas de horários exibidas na grade semanal do Agendamento.
                  </p>
                </div>
                <div className="space-y-1 pt-1">
                  <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editEnableMinecraft}
                      onChange={(e) => setEditEnableMinecraft(e.target.checked)}
                      className="rounded"
                    />
                    <span>Habilitar opção Minecraft nas reservas</span>
                  </label>
                  <p className="text-[11px] text-muted-foreground pl-6">
                    Se a escola possuir parceria/licença do Minecraft Education, ativa essa opção no formulário de agendamento.
                  </p>
                </div>
              </div>

              <div className="ag-sec space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Dados Institucionais &amp; Rede (Opcional)
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-org-parent">Rede / Mantenedora</Label>
                  <select
                    id="edit-org-parent"
                    value={editParentId}
                    onChange={(e) => setEditParentId(e.target.value)}
                    className="w-full h-10 rounded-xl border border-border bg-background px-3 text-sm"
                  >
                    <option value="">Unidade independente (sem mantenedora)</option>
                    {orgs
                      .filter((o) => o.id !== editingOrg?.id)
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-org-legal">Razão Social</Label>
                    <Input
                      id="edit-org-legal"
                      value={editLegalName}
                      onChange={(e) => setEditLegalName(e.target.value)}
                      placeholder="Associação Educacional..."
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-org-cnpj">CNPJ</Label>
                    <Input
                      id="edit-org-cnpj"
                      value={editCnpj}
                      onChange={(e) => setEditCnpj(e.target.value)}
                      placeholder="00.000.000/0001-00"
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-org-cep">CEP (auto-preenche)</Label>
                    <Input
                      id="edit-org-cep"
                      value={editCep}
                      onChange={(e) => handleCepChange(e.target.value)}
                      placeholder="00000-000"
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="edit-org-addr">Endereço</Label>
                    <Input
                      id="edit-org-addr"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      placeholder="Rua, número, bairro"
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="edit-org-city">Cidade</Label>
                    <Input
                      id="edit-org-city"
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-org-state">UF</Label>
                    <Input
                      id="edit-org-state"
                      maxLength={2}
                      value={editState}
                      onChange={(e) => setEditState(e.target.value)}
                      placeholder="SP"
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-org-phone">Telefone / WhatsApp</Label>
                    <Input
                      id="edit-org-phone"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="(11) 99999-9999"
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-org-cemail">E-mail institucional</Label>
                    <Input
                      id="edit-org-cemail"
                      value={editContactEmail}
                      onChange={(e) => setEditContactEmail(e.target.value)}
                      placeholder="ti@escola.com.br"
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-org-mname">Gestor (Nome)</Label>
                    <Input
                      id="edit-org-mname"
                      value={editManagerName}
                      onChange={(e) => setEditManagerName(e.target.value)}
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-org-mrole">Cargo</Label>
                    <Input
                      id="edit-org-mrole"
                      value={editManagerRole}
                      onChange={(e) => setEditManagerRole(e.target.value)}
                      placeholder="Coord. de TI"
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-org-memail">E-mail do Gestor</Label>
                    <Input
                      id="edit-org-memail"
                      value={editManagerEmail}
                      onChange={(e) => setEditManagerEmail(e.target.value)}
                      className="rounded-xl border border-border bg-background shadow-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="ag-foot">
              <button type="submit" disabled={isSaving} className="ag-primary">
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Salvar Alterações
              </button>
              <button type="button" onClick={() => setEditingOrg(null)} className="ag-secondary">
                Cancelar
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
};

export default PlatformAdminPage;
