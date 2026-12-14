-- Per-IP rate limit for the anonymous appraisal upload endpoint.

CREATE TABLE public.appraisal_upload_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX appraisal_upload_attempts_ip_hash_created_at_idx
  ON public.appraisal_upload_attempts (ip_hash, created_at DESC);
CREATE INDEX appraisal_upload_attempts_created_at_idx
  ON public.appraisal_upload_attempts (created_at);

REVOKE ALL ON public.appraisal_upload_attempts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.appraisal_upload_attempts TO service_role;

ALTER TABLE public.appraisal_upload_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY appraisal_upload_attempts_service_only
  ON public.appraisal_upload_attempts
  FOR ALL TO public USING (false) WITH CHECK (false);

-- Records one upload attempt and reports whether it is within the limit.
-- Returns false, without recording, once the caller has reached p_limit
-- attempts inside the window.
CREATE OR REPLACE FUNCTION public.record_appraisal_upload_attempt(
  p_ip_hash text,
  p_limit integer DEFAULT 10,
  p_window_seconds integer DEFAULT 3600
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  IF p_ip_hash IS NULL OR length(p_ip_hash) = 0 OR p_limit < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'invalid_arguments';
  END IF;

  -- Serialise checks for the same address so parallel uploads cannot exceed the limit.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_ip_hash, 0));

  DELETE FROM public.appraisal_upload_attempts
   WHERE created_at < now() - interval '24 hours';

  SELECT count(*) INTO v_count
    FROM public.appraisal_upload_attempts
   WHERE ip_hash = p_ip_hash
     AND created_at > now() - make_interval(secs => p_window_seconds);

  IF v_count >= p_limit THEN
    RETURN false;
  END IF;

  INSERT INTO public.appraisal_upload_attempts (ip_hash) VALUES (p_ip_hash);
  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_appraisal_upload_attempt(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_appraisal_upload_attempt(text, integer, integer) TO service_role;