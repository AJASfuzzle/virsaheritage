ALTER TABLE public.generated_trail_stops
  ADD COLUMN checkin_radius_m integer NOT NULL DEFAULT 200 CHECK (checkin_radius_m BETWEEN 25 AND 2000);

CREATE OR REPLACE FUNCTION public.checkin_generated_stop(
  _stop_id uuid,
  _lat double precision,
  _lng double precision
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _trail_id uuid;
  _site_id uuid;
  _trail_slug text;
  _radius integer;
  _required boolean;
  _site_lat double precision;
  _site_lng double precision;
  _distance double precision;
  _new_balance integer;
  _earned integer := 0;
  _rows integer := 0;
  _required_total integer;
  _checked_total integer;
  _progress_status text;
  _trail_title text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  IF _lat IS NULL OR _lat NOT BETWEEN -90 AND 90 OR _lng IS NULL OR _lng NOT BETWEEN -180 AND 180 THEN
    RAISE EXCEPTION 'invalid_coordinates';
  END IF;

  SELECT s.trail_id, s.place_id, s.checkin_radius_m, s.required, h.lat, h.lng, h.trail_slug, t.title
    INTO _trail_id, _site_id, _radius, _required, _site_lat, _site_lng, _trail_slug, _trail_title
  FROM public.generated_trail_stops s
  JOIN public.generated_trails t ON t.id = s.trail_id AND t.user_id = _uid
  JOIN public.heritage_sites h ON h.id = s.place_id
  WHERE s.id = _stop_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'stop_not_found'; END IF;

  SELECT status INTO _progress_status
  FROM public.generated_trail_progress
  WHERE user_id = _uid AND trail_id = _trail_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'trail_progress_not_found'; END IF;

  IF EXISTS (SELECT 1 FROM public.generated_trail_checkins WHERE user_id = _uid AND stop_id = _stop_id) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_checked_in');
  END IF;

  _distance := 2 * 6371000 * asin(sqrt(
    sin(radians((_lat - _site_lat) / 2)) ^ 2
    + cos(radians(_site_lat)) * cos(radians(_lat)) * sin(radians((_lng - _site_lng) / 2)) ^ 2
  ));
  IF _distance > _radius THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'too_far', 'distance_m', round(_distance)::integer, 'required_m', _radius);
  END IF;

  INSERT INTO public.generated_trail_checkins (user_id, stop_id, lat, lng, distance_m)
  VALUES (_uid, _stop_id, _lat, _lng, round(_distance)::integer)
  ON CONFLICT (user_id, stop_id) DO NOTHING;
  GET DIAGNOSTICS _rows = ROW_COUNT;
  IF _rows = 0 THEN RETURN jsonb_build_object('ok', false, 'reason', 'already_checked_in'); END IF;

  INSERT INTO public.trail_progress (user_id, site_id, trail_slug, lat, lng, distance_m, method)
  VALUES (_uid, _site_id, _trail_slug, _lat, _lng, round(_distance)::integer, 'generated_trail')
  ON CONFLICT (user_id, site_id) DO NOTHING;
  GET DIAGNOSTICS _rows = ROW_COUNT;

  IF _rows = 1 THEN
    UPDATE public.user_coins SET balance = balance + 25, updated_at = now()
    WHERE user_id = _uid RETURNING balance INTO _new_balance;
    IF _new_balance IS NULL THEN RAISE EXCEPTION 'coin_account_not_found'; END IF;
    INSERT INTO public.coin_ledger (user_id, delta, reason, trail_slug, site_id)
    VALUES (_uid, 25, 'generated_trail_checkin', 'generated:' || _trail_id::text, _site_id);
    _earned := _earned + 25;
    INSERT INTO public.achievements (user_id, code) VALUES (_uid, 'first_footsteps') ON CONFLICT DO NOTHING;
  ELSE
    SELECT balance INTO _new_balance FROM public.user_coins WHERE user_id = _uid;
  END IF;

  SELECT count(*) INTO _required_total FROM public.generated_trail_stops WHERE trail_id = _trail_id AND required = true;
  SELECT count(*) INTO _checked_total
  FROM public.generated_trail_stops s
  JOIN public.generated_trail_checkins c ON c.stop_id = s.id AND c.user_id = _uid
  WHERE s.trail_id = _trail_id AND s.required = true;

  IF _required AND _required_total > 0 AND _checked_total >= _required_total AND _progress_status <> 'completed' THEN
    UPDATE public.generated_trail_progress
      SET status = 'completed', completed_at = now()
      WHERE user_id = _uid AND trail_id = _trail_id;
    UPDATE public.generated_trails SET status = 'completed' WHERE id = _trail_id AND user_id = _uid;
    UPDATE public.user_coins SET balance = balance + 100, updated_at = now()
      WHERE user_id = _uid RETURNING balance INTO _new_balance;
    INSERT INTO public.coin_ledger (user_id, delta, reason, trail_slug)
      VALUES (_uid, 100, 'generated_trail_complete', 'generated:' || _trail_id::text);
    INSERT INTO public.achievements (user_id, code) VALUES (_uid, 'trail_master') ON CONFLICT DO NOTHING;
    _earned := _earned + 100;
  ELSE
    UPDATE public.generated_trail_progress SET status = 'in_progress', started_at = COALESCE(started_at, now())
      WHERE user_id = _uid AND trail_id = _trail_id AND status = 'assigned';
    UPDATE public.generated_trails SET status = 'in_progress'
      WHERE id = _trail_id AND user_id = _uid AND status = 'assigned';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'earned', _earned,
    'balance', _new_balance,
    'distance_m', round(_distance)::integer,
    'trail_done', _checked_total,
    'trail_total', _required_total,
    'trail_complete', _required_total > 0 AND _checked_total >= _required_total
  );
END;
$function$;
REVOKE ALL ON FUNCTION public.checkin_generated_stop(uuid, double precision, double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkin_generated_stop(uuid, double precision, double precision) TO authenticated, service_role;