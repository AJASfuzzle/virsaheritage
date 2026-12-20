CREATE OR REPLACE FUNCTION public.echo_member_cards(_ids uuid[])
RETURNS TABLE(id uuid, full_name text, avatar_url text, username text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT p.id, p.full_name, p.avatar_url, p.username
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL
    AND p.id = ANY(_ids)
    AND cardinality(_ids) <= 200
    AND (
      p.id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.echo_posts e
        WHERE e.author_id = p.id AND e.status = 'published'
      )
    )
$function$;

CREATE OR REPLACE FUNCTION public.echo_follow_counts(_uid uuid)
RETURNS TABLE(followers bigint, following bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT
    (SELECT count(*) FROM public.echo_follows WHERE following_id = _uid),
    (SELECT count(*) FROM public.echo_follows WHERE follower_id = _uid)
  WHERE auth.uid() = _uid
$function$;

CREATE OR REPLACE FUNCTION public.checkin_at_site(
  _site_id uuid,
  _lat double precision,
  _lng double precision,
  _force boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _site public.heritage_sites%ROWTYPE;
  _dist double precision;
  _earned integer;
  _already boolean;
  _trail_total integer;
  _trail_done integer;
  _new_balance integer;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'auth_required';
  END IF;

  IF _lat IS NULL OR _lat NOT BETWEEN -90 AND 90 OR _lng IS NULL OR _lng NOT BETWEEN -180 AND 180 THEN
    RAISE EXCEPTION 'invalid_coordinates';
  END IF;

  SELECT * INTO _site FROM public.heritage_sites WHERE id = _site_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'site_not_found'; END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.trail_progress WHERE user_id = _uid AND site_id = _site_id
  ) INTO _already;
  IF _already THEN
    SELECT balance INTO _new_balance FROM public.user_coins WHERE user_id = _uid;
    RETURN jsonb_build_object('ok', false, 'reason', 'already_checked_in', 'balance', _new_balance);
  END IF;

  _dist := 2 * 6371000 * asin(sqrt(
    sin(radians((_lat - _site.lat) / 2)) ^ 2 +
    cos(radians(_site.lat)) * cos(radians(_lat)) *
    sin(radians((_lng - _site.lng) / 2)) ^ 2
  ));

  IF _dist > _site.radius_m THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'too_far', 'distance_m', round(_dist)::int, 'required_m', _site.radius_m);
  END IF;

  INSERT INTO public.trail_progress (user_id, site_id, trail_slug, lat, lng, distance_m, method)
  VALUES (_uid, _site_id, _site.trail_slug, _lat, _lng, round(_dist)::int, 'gps');

  _earned := _site.coin_reward;

  UPDATE public.user_coins
  SET balance = balance + _earned, updated_at = now()
  WHERE user_id = _uid
  RETURNING balance INTO _new_balance;

  INSERT INTO public.coin_ledger (user_id, delta, reason, trail_slug, site_id)
  VALUES (_uid, _earned, 'checkin', _site.trail_slug, _site_id);

  INSERT INTO public.achievements (user_id, code) VALUES (_uid, 'first_footsteps')
  ON CONFLICT DO NOTHING;

  SELECT COUNT(*) INTO _trail_total FROM public.heritage_sites WHERE trail_slug = _site.trail_slug;
  SELECT COUNT(*) INTO _trail_done FROM public.trail_progress WHERE user_id = _uid AND trail_slug = _site.trail_slug;

  IF _trail_done = _trail_total THEN
    UPDATE public.user_coins SET balance = balance + 100, updated_at = now()
    WHERE user_id = _uid RETURNING balance INTO _new_balance;
    INSERT INTO public.coin_ledger (user_id, delta, reason, trail_slug)
    VALUES (_uid, 100, 'trail_complete', _site.trail_slug);
    INSERT INTO public.achievements (user_id, code) VALUES (_uid, 'trail_master')
    ON CONFLICT DO NOTHING;
    _earned := _earned + 100;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'earned', _earned,
    'balance', _new_balance,
    'distance_m', round(_dist)::int,
    'trail_done', _trail_done,
    'trail_total', _trail_total,
    'trail_complete', _trail_done = _trail_total
  );
END;
$function$;