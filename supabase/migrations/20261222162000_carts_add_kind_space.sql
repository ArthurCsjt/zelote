-- Permite diferenciar carrinhos com nichos fixos ('cart') de espaços livres ('space', ex.: CPD, Sala de Informática)
ALTER TABLE public.carts
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'cart'
  CHECK (kind IN ('cart', 'space'));

COMMENT ON COLUMN public.carts.kind IS 'Tipo do local: cart (carrinho com slots fixos) ou space (espaço livre sem grade fixa, como CPD ou Sala de Informática).';
