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
import { Building2, Loader2, Plus, Power } from 'lucide-react';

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
          <Button onClick={() => navigate('/nova-escola')}>
            <Plus className="h-4 w-4 mr-2" />
            Nova Escola
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
        ) : (
          <div className="grid gap-3">
            {orgs.map((org) => (
              <Card key={org.id}>
                <CardHeader className="py-3 flex flex-row items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Building2 className="h-5 w-5 text-blue-600" />
                    <div>
                      <CardTitle className="text-base">{org.name}</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        slug: <code>{org.slug}</code> · prefixo: <code>{org.equipment_prefix}</code>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={org.is_active ? 'default' : 'secondary'}>
                      {org.is_active ? 'Ativa' : 'Inativa'}
                    </Badge>
                    <Button size="sm" variant="outline" onClick={() => toggleActive(org)}>
                      <Power className="h-3.5 w-3.5 mr-1" />
                      {org.is_active ? 'Desativar' : 'Ativar'}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0 pb-3 text-xs text-muted-foreground">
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
