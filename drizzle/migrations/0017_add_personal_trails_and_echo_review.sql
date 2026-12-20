ALTER TABLE public.heritage_sites
  ADD COLUMN category text NOT NULL DEFAULT 'heritage_site',
  ADD COLUMN state text,
  ADD COLUMN district text,
  ADD COLUMN tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN offbeat_score double precision,
  ADD COLUMN avg_visit_minutes integer,
  ADD COLUMN best_time_of_day text,
  ADD COLUMN weekly_off_days text[] NOT NULL DEFAULT '{}',
  ADD COLUMN opening_hours_note text,
  ADD COLUMN dietary_tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN cuisine_tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN spice_level text,
  ADD COLUMN price_band smallint,
  ADD COLUMN accessible boolean,
  ADD COLUMN shopping_categories text[] NOT NULL DEFAULT '{}',
  ADD COLUMN verified boolean NOT NULL DEFAULT false,
  ADD COLUMN short_heritage_note text,
  ADD COLUMN local_phrase_id text,
  ADD COLUMN source_kind text NOT NULL DEFAULT 'virsa_archive';

ALTER TABLE public.heritage_sites
  ADD CONSTRAINT heritage_sites_offbeat_score_range CHECK (offbeat_score IS NULL OR offbeat_score BETWEEN 0 AND 1),
  ADD CONSTRAINT heritage_sites_avg_visit_positive CHECK (avg_visit_minutes IS NULL OR avg_visit_minutes > 0),
  ADD CONSTRAINT heritage_sites_price_band_range CHECK (price_band IS NULL OR price_band BETWEEN 1 AND 3),
  ADD CONSTRAINT heritage_sites_spice_level_allowed CHECK (spice_level IS NULL OR spice_level IN ('mild', 'medium', 'hot'));

COMMENT ON COLUMN public.heritage_sites.verified IS 'False until a human reviewer confirms the place details; existing records are not asserted as independently verified.';
COMMENT ON COLUMN public.heritage_sites.source_kind IS 'Distinguishes existing VIRSA archive records from future community suggestions.';

CREATE TABLE public.generated_trails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  answers jsonb NOT NULL,
  title text NOT NULL,
  tagline text NOT NULL,
  start_place_id uuid REFERENCES public.heritage_sites(id) ON DELETE SET NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'completed')),
  fallback_used boolean NOT NULL DEFAULT false,
  daily_summaries jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT generated_trails_date_range CHECK (end_date >= start_date AND end_date - start_date < 21)
);
CREATE INDEX generated_trails_user_created_idx ON public.generated_trails (user_id, created_at DESC, id);
GRANT SELECT ON public.generated_trails TO authenticated;
GRANT ALL ON public.generated_trails TO service_role;
ALTER TABLE public.generated_trails ENABLE ROW LEVEL SECURITY;
CREATE POLICY generated_trails_owner_select ON public.generated_trails FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.generated_trail_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trail_id uuid NOT NULL REFERENCES public.generated_trails(id) ON DELETE CASCADE,
  place_id uuid NOT NULL REFERENCES public.heritage_sites(id) ON DELETE RESTRICT,
  day_number smallint NOT NULL CHECK (day_number BETWEEN 1 AND 21),
  stop_order smallint NOT NULL CHECK (stop_order BETWEEN 1 AND 10),
  planned_time text NOT NULL,
  travel_minutes_from_previous integer NOT NULL DEFAULT 0 CHECK (travel_minutes_from_previous >= 0),
  why_it_fits text NOT NULL,
  required boolean NOT NULL DEFAULT true,
  heritage_note text,
  safety_note text,
  local_phrase text,
  local_phrase_language text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trail_id, day_number, stop_order)
);
CREATE INDEX generated_trail_stops_trail_day_idx ON public.generated_trail_stops (trail_id, day_number, stop_order);
CREATE INDEX generated_trail_stops_place_id_idx ON public.generated_trail_stops (place_id);
GRANT SELECT ON public.generated_trail_stops TO authenticated;
GRANT ALL ON public.generated_trail_stops TO service_role;
ALTER TABLE public.generated_trail_stops ENABLE ROW LEVEL SECURITY;
CREATE POLICY generated_trail_stops_owner_select ON public.generated_trail_stops FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.generated_trails t WHERE t.id = trail_id AND t.user_id = (select auth.uid()))
);

CREATE TABLE public.generated_trail_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  trail_id uuid NOT NULL REFERENCES public.generated_trails(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'completed')),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, trail_id)
);
CREATE INDEX generated_trail_progress_user_created_idx ON public.generated_trail_progress (user_id, created_at DESC);
CREATE INDEX generated_trail_progress_trail_id_idx ON public.generated_trail_progress (trail_id);
GRANT SELECT ON public.generated_trail_progress TO authenticated;
GRANT ALL ON public.generated_trail_progress TO service_role;
ALTER TABLE public.generated_trail_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY generated_trail_progress_owner_select ON public.generated_trail_progress FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.generated_trail_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES public.generated_trail_stops(id) ON DELETE CASCADE,
  checked_at timestamptz NOT NULL DEFAULT now(),
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  distance_m integer NOT NULL CHECK (distance_m >= 0),
  UNIQUE (user_id, stop_id)
);
CREATE INDEX generated_trail_checkins_user_checked_idx ON public.generated_trail_checkins (user_id, checked_at DESC);
CREATE INDEX generated_trail_checkins_stop_id_idx ON public.generated_trail_checkins (stop_id);
GRANT SELECT ON public.generated_trail_checkins TO authenticated;
GRANT ALL ON public.generated_trail_checkins TO service_role;
ALTER TABLE public.generated_trail_checkins ENABLE ROW LEVEL SECURITY;
CREATE POLICY generated_trail_checkins_owner_select ON public.generated_trail_checkins FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE TABLE public.trail_fun_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  text text NOT NULL,
  state text,
  source text NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.trail_fun_facts TO anon, authenticated;
GRANT ALL ON public.trail_fun_facts TO service_role;
ALTER TABLE public.trail_fun_facts ENABLE ROW LEVEL SECURITY;
CREATE POLICY trail_fun_facts_verified_public_read ON public.trail_fun_facts FOR SELECT TO anon, authenticated USING (verified = true);

INSERT INTO public.trail_fun_facts (text, state, source, verified) VALUES
  ('Living root bridges in Meghalaya are grown from the roots of rubber fig trees and take decades to mature.', 'Meghalaya', 'to be verified by team', false),
  ('Brihadeeswarar Temple in Thanjavur was completed around 1010 CE under Rajaraja I.', 'Tamil Nadu', 'to be verified by team', false),
  ('India''s constitution recognises 22 scheduled languages.', NULL, 'to be verified by team', false),
  ('Hampi was the capital of the Vijayanagara Empire and is a UNESCO World Heritage Site.', 'Karnataka', 'to be verified by team', false),
  ('Chettinad cooking is known for unusual spices such as kalpasi, or black stone flower.', 'Tamil Nadu', 'to be verified by team', false),
  ('The Bhimbetka rock shelters in Madhya Pradesh hold paintings thousands of years old.', 'Madhya Pradesh', 'to be verified by team', false);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'verified_artisan')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
CREATE INDEX user_roles_user_role_idx ON public.user_roles (user_id, role);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_roles_owner_select ON public.user_roles FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

ALTER TABLE public.echo_posts
  ADD COLUMN post_type text NOT NULL DEFAULT 'traveller_post' CHECK (post_type IN ('artisan_story', 'traveller_post')),
  ADD COLUMN moderation_status text NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN featured boolean NOT NULL DEFAULT false;
CREATE INDEX echo_posts_moderation_created_idx ON public.echo_posts (moderation_status, created_at DESC);
CREATE INDEX echo_posts_featured_created_idx ON public.echo_posts (featured, created_at DESC);

CREATE OR REPLACE FUNCTION public.enforce_echo_publication_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _admin boolean := false;
  _artisan boolean := false;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF _uid IS NOT NULL THEN
    SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role = 'admin') INTO _admin;
    SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role = 'verified_artisan') INTO _artisan;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.post_type = 'artisan_story' AND NOT (_admin OR _artisan) THEN
      RAISE EXCEPTION 'Only verified artisans or administrators can submit artisan stories';
    END IF;
    IF NOT _admin THEN
      NEW.featured := false;
      NEW.moderation_status := 'pending';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.post_type IS DISTINCT FROM OLD.post_type AND NOT (_admin OR (_artisan AND NEW.post_type = 'artisan_story')) THEN
    RAISE EXCEPTION 'Post type cannot be changed by this account';
  END IF;
  IF NEW.moderation_status IS DISTINCT FROM OLD.moderation_status AND NOT _admin THEN
    RAISE EXCEPTION 'Only administrators can change review status';
  END IF;
  IF NEW.featured IS DISTINCT FROM OLD.featured AND NOT _admin THEN
    RAISE EXCEPTION 'Only administrators can feature a post';
  END IF;
  IF NEW.post_type = 'artisan_story' AND NOT (_admin OR _artisan) THEN
    RAISE EXCEPTION 'Only verified artisans or administrators can publish artisan stories';
  END IF;
  IF NEW.status = 'published' AND OLD.status <> 'published' AND NOT _admin THEN
    NEW.moderation_status := 'pending';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.enforce_echo_publication_review() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER echo_publication_review_guard
BEFORE INSERT OR UPDATE ON public.echo_posts
FOR EACH ROW EXECUTE FUNCTION public.enforce_echo_publication_review();

DROP POLICY "Anyone reads published echoes" ON public.echo_posts;
CREATE POLICY "Anyone reads approved published echoes" ON public.echo_posts
  FOR SELECT TO anon, authenticated USING (status = 'published' AND moderation_status = 'approved');

CREATE OR REPLACE VIEW public.echo_published_feed WITH (security_invoker = true) AS
SELECT e.id,
       e.author_id,
       e.title,
       e.caption,
       e.story,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('type', CASE WHEN item.value ->> 'type' = ANY (ARRAY['image', 'video']) THEN item.value ->> 'type' ELSE 'image' END) ORDER BY item.ordinality)
                 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(e.media) = 'array' THEN e.media ELSE '[]'::jsonb END) WITH ORDINALITY AS item(value, ordinality)), '[]'::jsonb) AS media,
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
       e.status,
       e.post_type,
       e.moderation_status,
       e.featured
FROM public.echo_posts e
WHERE e.status = 'published' AND e.moderation_status = 'approved'
  AND NOT EXISTS (SELECT 1 FROM public.anonymous_echoes a WHERE a.id = e.id)
UNION ALL
SELECT a.id,
       NULL::uuid AS author_id,
       a.title,
       a.caption,
       a.story,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('type', CASE WHEN item.value ->> 'type' = ANY (ARRAY['image', 'video']) THEN item.value ->> 'type' ELSE 'image' END) ORDER BY item.ordinality)
                 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(a.media) = 'array' THEN a.media ELSE '[]'::jsonb END) WITH ORDINALITY AS item(value, ordinality)), '[]'::jsonb) AS media,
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
       'published'::text AS status,
       'traveller_post'::text AS post_type,
       'approved'::text AS moderation_status,
       false AS featured
FROM public.anonymous_echoes a;
GRANT SELECT ON public.echo_published_feed TO anon, authenticated;