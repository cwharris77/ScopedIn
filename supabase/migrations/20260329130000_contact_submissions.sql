-- Inbound support & feedback from web forms (inserted only via service role from Next.js API).
CREATE TABLE public.contact_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL CHECK (kind IN ('support', 'feedback')),
  email text,
  body text NOT NULL,
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL
);

CREATE INDEX idx_contact_submissions_created_at ON public.contact_submissions (created_at DESC);
CREATE INDEX idx_contact_submissions_user_id ON public.contact_submissions (user_id);

ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;

-- No policies: anon/authenticated clients cannot read or write; only service role (API) inserts.
