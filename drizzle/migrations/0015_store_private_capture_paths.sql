ALTER TABLE public.captures ADD COLUMN image_path text;
COMMENT ON COLUMN public.captures.image_url IS 'DEPRECATED: new captures use image_path and receive short-lived owner-only links';