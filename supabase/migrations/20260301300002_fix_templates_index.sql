-- Replace the composite (user_id, use_count DESC) index with a plain (user_id) index.
-- use_count changes on every template use, so including it in the index causes a page
-- write on every increment. Sorting by use_count can be applied at query time without
-- it being in the index.
DROP INDEX IF EXISTS public.idx_templates_user;
CREATE INDEX idx_templates_user ON public.templates (user_id);
