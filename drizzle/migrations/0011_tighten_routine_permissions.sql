REVOKE ALL ON FUNCTION public.checkin_at_site(uuid, double precision, double precision, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkin_at_site(uuid, double precision, double precision, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.redeem_reward(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_reward(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.echo_comments_count_trg() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.echo_likes_count_trg() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.echo_saves_count_trg() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.echo_posts_touch() SET search_path = '';