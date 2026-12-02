-- ============================================================================
-- Fase 1: Preparação Multi-Tenant (SaaS) - Organizations
-- Seguro e idempotente: preserva 100% dos dados atuais no Colégio São Judas.
-- ============================================================================

-- 1. Tabela de Organizações (Escolas)
CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  allowed_domains text[] NOT NULL DEFAULT '{}',
  logo_url text,
  primary_color text DEFAULT '#2f6bf0',
  equipment_prefix text NOT NULL DEFAULT 'CHR',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_organizations_slug ON public.organizations (slug);
CREATE INDEX IF NOT EXISTS idx_organizations_domains ON public.organizations USING GIN (allowed_domains);

-- 2. Inserir organização padrão (Colégio São Judas) se ainda não existir
INSERT INTO public.organizations (name, slug, allowed_domains, equipment_prefix)
SELECT
  'Colégio São Judas',
  'saojudas',
  ARRAY['colegiosaojudas.com.br', 'sj.pro.br'],
  'CHR'
WHERE NOT EXISTS (
  SELECT 1 FROM public.organizations WHERE slug = 'saojudas'
);

-- 3. Adicionar organization_id nas tabelas existentes e fazer backfill seguro
DO $$
DECLARE
  v_default_org_id uuid;
  v_tbl text;
  v_tables text[] := ARRAY[
    'profiles',
    'chromebooks',
    'loans',
    'reservations',
    'spaces',
    'inventory_audits',
    'notifications',
    'email_rules'
  ];
BEGIN
  SELECT id INTO v_default_org_id
  FROM public.organizations
  WHERE slug = 'saojudas'
  LIMIT 1;

  FOREACH v_tbl IN ARRAY v_tables LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = v_tbl
    ) THEN
      IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = v_tbl AND column_name = 'organization_id'
      ) THEN
        EXECUTE format(
          'ALTER TABLE public.%I ADD COLUMN organization_id uuid REFERENCES public.organizations(id)',
          v_tbl
        );
      END IF;

      EXECUTE format(
        'UPDATE public.%I SET organization_id = $1 WHERE organization_id IS NULL',
        v_tbl
      ) USING v_default_org_id;

      EXECUTE format(
        'CREATE INDEX IF NOT EXISTS %I ON public.%I (organization_id)',
        'idx_' || v_tbl || '_organization_id',
        v_tbl
      );
    END IF;
  END LOOP;
END $$;

-- 4. Funções auxiliares para Multi-Tenancy
CREATE OR REPLACE FUNCTION public.get_my_organization_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id
  FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.resolve_organization_by_domain(p_email text)
RETURNS TABLE (
  id uuid,
  name text,
  slug text,
  logo_url text,
  primary_color text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.id, o.name, o.slug, o.logo_url, o.primary_color
  FROM public.organizations o
  WHERE o.is_active = true
    AND lower(split_part(trim(p_email), '@', 2)) = ANY(o.allowed_domains)
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_organization_by_domain(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_organization_id() TO authenticated;

-- 5. Onboarding self-service: cria nova escola e vincula o criador como admin
CREATE OR REPLACE FUNCTION public.create_organization_onboarding(
  p_name text,
  p_slug text,
  p_domains text[] DEFAULT '{}'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id uuid;
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  INSERT INTO public.organizations (name, slug, allowed_domains)
  VALUES (trim(p_name), lower(trim(p_slug)), p_domains)
  RETURNING id INTO v_org_id;

  UPDATE public.profiles
  SET organization_id = v_org_id,
      role = 'admin'
  WHERE id = v_user_id;

  RETURN v_org_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_organization_onboarding(text, text, text[]) TO authenticated;

-- 6. RLS na tabela organizations
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own organization" ON public.organizations;
CREATE POLICY "Users can view their own organization"
  ON public.organizations
  FOR SELECT
  TO authenticated
  USING (id = public.get_my_organization_id());

DROP POLICY IF EXISTS "Super admins can manage all organizations" ON public.organizations;
CREATE POLICY "Super admins can manage all organizations"
  ON public.organizations
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );
