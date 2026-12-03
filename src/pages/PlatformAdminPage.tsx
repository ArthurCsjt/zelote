import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useProfileRole } from '@/hooks/use-profile-role';
import { toast } from '@/hooks/use-toast';
import type { Organization } from '@/contexts/OrganizationContext';
import { Building2, Loader2, Plus, Power, HelpCircle } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export const PlatformAdminPage: React.FC = () => {
  const navigate = useNavigate();
  const { role, loading: roleLoading } = useProfileRole();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);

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
      <div className="max-w-4xl mx-auto space-y-4 py-4">
        <div className="flex justify-end">
          <Button onClick={() => navigate('/nova-escola')} className="rounded-xl shadow-none border-0">
            <Plus className="h-4 w-4 mr-2" />
            Nova Escola
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
        ) : (
          <div className="grid gap-3">
            {orgs.map((org) => (
              <Card key={org.id} className="rounded-2xl border border-border/70 bg-card shadow-sm">
                <CardHeader className="py-4 flex flex-row items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-bold">{org.name}</CardTitle>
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
                            prefixo: <code>{org.equipment_prefix}</code>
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
                      variant="outline"
                      onClick={() => toggleActive(org)}
                      className="rounded-xl border border-border shadow-none"
                    >
                      <Power className="h-3.5 w-3.5 mr-1" />
                      {org.is_active ? 'Desativar' : 'Ativar'}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0 pb-4 text-xs text-muted-foreground">
                  Domínios: {org.allowed_domains?.length ? org.allowed_domains.join(', ') : 'Nenhum domínio configurado'}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default PlatformAdminPage;
