-- ============================================================================
-- Módulo de Gestão Física de Carrinhos & Nichos (Sistema Zelote)
-- ============================================================================

-- 1. Tabela de Carrinhos
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  shelves INT NOT NULL DEFAULT 2 CHECK (shelves BETWEEN 1 AND 4),
  per_shelf INT NOT NULL DEFAULT 18 CHECK (per_shelf BETWEEN 1 AND 40),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Semear 3 carrinhos padrão de fábrica
INSERT INTO public.carts (code, name, shelves, per_shelf)
VALUES
  ('CT-101', 'Carrinho A', 2, 18),
  ('CT-102', 'Carrinho B', 2, 18),
  ('CT-103', 'Carrinho C', 2, 18)
ON CONFLICT (code) DO NOTHING;

-- 2. Colunas de nicho físico na tabela chromebooks
ALTER TABLE public.chromebooks
  ADD COLUMN IF NOT EXISTS cart_id UUID REFERENCES public.carts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cart_slot INT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chromebooks_cart_id_cart_slot_key'
  ) THEN
    ALTER TABLE public.chromebooks
      ADD CONSTRAINT chromebooks_cart_id_cart_slot_key UNIQUE (cart_id, cart_slot);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_chromebooks_cart_id ON public.chromebooks (cart_id);

-- 3. Tabela de auditoria de movimentações entre nichos
CREATE TABLE IF NOT EXISTS public.cart_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chromebook_id UUID REFERENCES public.chromebooks(id) ON DELETE CASCADE,
  from_cart_id UUID REFERENCES public.carts(id) ON DELETE SET NULL,
  from_slot INT,
  to_cart_id UUID REFERENCES public.carts(id) ON DELETE SET NULL,
  to_slot INT,
  moved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cart_movements_chromebook ON public.cart_movements (chromebook_id, created_at DESC);

-- 4. RLS e permissões
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read carts" ON public.carts;
CREATE POLICY "Authenticated can read carts"
  ON public.carts FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admins can manage carts" ON public.carts;
CREATE POLICY "Admins can manage carts"
  ON public.carts FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Authenticated can read cart_movements" ON public.cart_movements;
CREATE POLICY "Authenticated can read cart_movements"
  ON public.cart_movements FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can insert cart_movements" ON public.cart_movements;
CREATE POLICY "Authenticated can insert cart_movements"
  ON public.cart_movements FOR INSERT TO authenticated WITH CHECK (true);
