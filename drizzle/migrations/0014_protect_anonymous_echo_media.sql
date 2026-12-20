CREATE TABLE public.anonymous_echo_media (
  post_id uuid NOT NULL REFERENCES public.anonymous_echoes(id) ON DELETE CASCADE,
  media_index integer NOT NULL CHECK (media_index >= 0),
  object_path text NOT NULL,
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  PRIMARY KEY (post_id, media_index)
);
REVOKE ALL ON TABLE public.anonymous_echo_media FROM anon, authenticated;
GRANT ALL ON TABLE public.anonymous_echo_media TO service_role;
ALTER TABLE public.anonymous_echo_media ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.anonymous_echo_media IS 'Private storage paths for public Echoes retained after account deletion; access only through publication-checked server routes.';

CREATE VIEW public.echo_published_feed WITH (security_invoker = true) AS
SELECT
  e.id,
  e.author_id,
  e.title,
  e.caption,
  e.story,
  COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'type', CASE WHEN item.value->>'type' IN ('image', 'video') THEN item.value->>'type' ELSE 'image' END
      ) ORDER BY item.ordinality
    )
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(e.media) = 'array' THEN e.media ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS item(value, ordinality)
  ), '[]'::jsonb) AS media,
  e.media_type,
  e.category,
  e.state,
  e.location,
  COALESCE(e.tags, '{}'::text[]) AS tags,
  e.likes_count,
  e.comments_count,
  e.saves_count,
  e.submitted_to_library,
  e.submitted_to_library_at,
  e.created_at,
  e.updated_at,
  e.status
FROM public.echo_posts e
WHERE e.status = 'published'
  AND NOT EXISTS (SELECT 1 FROM public.anonymous_echoes a WHERE a.id = e.id)
UNION ALL
SELECT
  a.id,
  NULL::uuid AS author_id,
  a.title,
  a.caption,
  a.story,
  COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'type', CASE WHEN item.value->>'type' IN ('image', 'video') THEN item.value->>'type' ELSE 'image' END
      ) ORDER BY item.ordinality
    )
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(a.media) = 'array' THEN a.media ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS item(value, ordinality)
  ), '[]'::jsonb) AS media,
  a.media_type,
  a.category,
  a.state,
  a.location,
  COALESCE(a.tags, '{}'::text[]) AS tags,
  0 AS likes_count,
  0 AS comments_count,
  0 AS saves_count,
  a.submitted_to_library,
  a.submitted_to_library_at,
  a.created_at,
  a.created_at AS updated_at,
  'published'::text AS status
FROM public.anonymous_echoes a;
GRANT SELECT ON public.echo_published_feed TO anon, authenticated;