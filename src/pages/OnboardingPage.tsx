import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useOrganization } from '@/contexts/OrganizationContext';
import { Building2, Loader2, CheckCircle2 } from 'lucide-react';

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshOrganization } = useOrganization();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [domainsText, setDomainsText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleNameChange = (val: string) => {
    setName(val);
    setSlug(slugify(val));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Informe o nome e o identificador (slug) da escola.',
        variant: 'destructive',
      });
      return;
    }

    const domains = domainsText
      .split(',')
      .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean);

    setIsSubmitting(true);
    try {
      const { error } = await (supabase.rpc as any)('create_organization_onboarding', {
        p_name: name.trim(),
        p_slug: slug.trim(),
        p_domains: domains,
      });

      if (error) throw error;

      await refreshOrganization();
      toast({
        title: 'Escola criada com sucesso!',
        description: `${name.trim()} já está pronta para uso.`,
      });
      navigate('/');
    } catch (err: any) {
      toast({
        title: 'Erro ao criar escola',
        description: err?.message || 'Verifique se o identificador já está em uso.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Layout
      title="Nova Escola"
      subtitle="Configure o ambiente da sua instituição no Zelote"
      showBackButton
      onBack={() => navigate('/')}
    >
      <div className="max-w-xl mx-auto py-6">
        <Card className="rounded-2xl border border-border/70 bg-card shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg font-bold">
              <Building2 className="h-5 w-5 text-blue-600" />
              Cadastrar Organização
            </CardTitle>
            <CardDescription>
              Você será definido automaticamente como administrador desta escola.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="org-name">Nome da Escola / Instituição</Label>
                <Input
                  id="org-name"
                  placeholder="Ex: Colégio Exemplo"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="rounded-xl border border-border bg-background shadow-none"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="org-slug">Identificador (Slug para subdomínio)</Label>
                <Input
                  id="org-slug"
                  placeholder="colegio-exemplo"
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                  className="rounded-xl border border-border bg-background shadow-none"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="org-domains">Domínios de e-mail autorizados (separados por vírgula)</Label>
                <Input
                  id="org-domains"
                  placeholder="escola.com.br, prof.escola.com.br"
                  value={domainsText}
                  onChange={(e) => setDomainsText(e.target.value)}
                  className="rounded-xl border border-border bg-background shadow-none"
                />
              </div>

              <Button type="submit" disabled={isSubmitting} className="w-full rounded-xl shadow-none border-0">
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Criando ambiente...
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
    </Layout>
  );
};

export default OnboardingPage;
