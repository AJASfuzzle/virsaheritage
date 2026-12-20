CREATE TABLE public.anonymous_echoes (
  id uuid PRIMARY KEY,
  title text,
  caption text,
  story text,
  media jsonb NOT NULL DEFAULT '[]'::jsonb,
  media_type text NOT NULL DEFAULT 'text',
  category text,
  state text,
  location text,
  tags text[] NOT NULL DEFAULT '{}'::text[],
  likes_count integer NOT NULL DEFAULT 0,
  comments_count integer NOT NULL DEFAULT 0,
  saves_count integer NOT NULL DEFAULT 0,
  submitted_to_library boolean NOT NULL DEFAULT false,
  submitted_to_library_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX anonymous_echoes_created_idx ON public.anonymous_echoes (created_at DESC, id);
CREATE INDEX anonymous_echoes_library_idx ON public.anonymous_echoes (submitted_to_library_at DESC, id) WHERE submitted_to_library = true;
GRANT SELECT ON public.anonymous_echoes TO anon, authenticated;
GRANT ALL ON public.anonymous_echoes TO service_role;
ALTER TABLE public.anonymous_echoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anonymous published echoes are public" ON public.anonymous_echoes FOR SELECT TO anon, authenticated USING (true);