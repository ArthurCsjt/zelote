-- ============================================================================
-- Adiciona suporte a Rede/Mantenedora (parent_organization_id) e dados
-- institucionais/fiscais/contato opcionais na tabela organizations.
-- ============================================================================

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS parent_organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS cnpj text,
  ADD COLUMN IF NOT EXISTS cep text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS manager_name text,
  ADD COLUMN IF NOT EXISTS manager_role text,
  ADD COLUMN IF NOT EXISTS manager_email text;

CREATE INDEX IF NOT EXISTS idx_organizations_parent_id
  ON public.organizations (parent_organization_id);
