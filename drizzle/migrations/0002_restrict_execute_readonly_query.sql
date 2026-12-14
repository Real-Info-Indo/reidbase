-- Restrict execute_readonly_query to market data only.
-- The function stays SECURITY DEFINER but is owned by a role that can read
-- nothing except public.reid_properties and public.reid_rentals.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'reid_market_reader') THEN
    CREATE ROLE reid_market_reader NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO reid_market_reader;
GRANT SELECT ON public.reid_properties, public.reid_rentals TO reid_market_reader;

-- Both tables have row-level security enabled with no policies, and the new
-- role does not bypass it, so it needs an explicit read policy.
DROP POLICY IF EXISTS reid_properties_market_reader_select ON public.reid_properties;
CREATE POLICY reid_properties_market_reader_select ON public.reid_properties
  FOR SELECT TO reid_market_reader USING (true);

DROP POLICY IF EXISTS reid_rentals_market_reader_select ON public.reid_rentals;
CREATE POLICY reid_rentals_market_reader_select ON public.reid_rentals
  FOR SELECT TO reid_market_reader USING (true);

CREATE OR REPLACE FUNCTION public.execute_readonly_query(query_text TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET statement_timeout = '10s'
AS $$
DECLARE
  result JSONB;
  upper_query TEXT;
BEGIN
  upper_query := UPPER(TRIM(query_text));

  -- Allow SELECT queries and CTE (WITH ... AS ... SELECT) queries only
  IF NOT (upper_query LIKE 'SELECT%' OR upper_query LIKE 'WITH%') THEN
    RAISE EXCEPTION 'Only SELECT queries are allowed';
  END IF;

  -- A single statement only
  IF position(';' in query_text) > 0 THEN
    RAISE EXCEPTION 'Semicolons are not allowed';
  END IF;

  -- Block dangerous keywords
  IF upper_query ~ '(DELETE|DROP|INSERT|UPDATE|ALTER|CREATE|TRUNCATE|GRANT|REVOKE|EXECUTE)' THEN
    RAISE EXCEPTION 'Forbidden SQL operation detected';
  END IF;

  -- Wrap in a 500-row cap so a single call can never dump the full table
  EXECUTE format(
    'SELECT jsonb_agg(row_to_json(t)) FROM (SELECT * FROM (%s) raw LIMIT 500) t',
    query_text
  ) INTO result;

  RETURN COALESCE(result, '[]'::jsonb);
END;
$$;

-- Hand ownership to the restricted role so the query runs with its rights only.
-- Changing owner needs the new owner to hold CREATE on the schema for the
-- duration of the statement; it is removed again straight after.
GRANT reid_market_reader TO CURRENT_USER;
GRANT CREATE ON SCHEMA public TO reid_market_reader;
ALTER FUNCTION public.execute_readonly_query(TEXT) OWNER TO reid_market_reader;
REVOKE CREATE ON SCHEMA public FROM reid_market_reader;

REVOKE EXECUTE ON FUNCTION public.execute_readonly_query(TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.execute_readonly_query(TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION public.execute_readonly_query(TEXT) FROM authenticated;
GRANT  EXECUTE ON FUNCTION public.execute_readonly_query(TEXT) TO service_role;