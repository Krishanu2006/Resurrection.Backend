CREATE SEQUENCE public.participant_id_seq START WITH 1;
CREATE SEQUENCE public.dd_registration_id_seq START WITH 1;
CREATE SEQUENCE public.hk_registration_id_seq START WITH 1;
CREATE SEQUENCE public.mp_registration_id_seq START WITH 1;
CREATE SEQUENCE public.dd_participant_id_seq START WITH 1;
CREATE SEQUENCE public.hk_participant_id_seq START WITH 1;
CREATE SEQUENCE public.mp_participant_id_seq START WITH 1;

ALTER TABLE public.users
  ADD COLUMN participant_id TEXT;

ALTER TABLE public.registeredteams
  ADD COLUMN registration_id TEXT;

ALTER TABLE public.teammembers
  ADD COLUMN participant_event_id TEXT;

UPDATE public.users
SET participant_id =
  rpad(left(regexp_replace(upper(name), '[^A-Z]', '', 'g'), 4), 4, 'X')
  || 'RES2K27-' || lpad(nextval('public.participant_id_seq')::TEXT, 5, '0')
WHERE participant_id IS NULL;

UPDATE public.registeredteams
SET registration_id = CASE event
  WHEN 'dd' THEN 'DSDRES2K27-' || lpad(nextval('public.dd_registration_id_seq')::TEXT, 5, '0')
  WHEN 'hk' THEN 'HABRES2K27-' || lpad(nextval('public.hk_registration_id_seq')::TEXT, 5, '0')
  WHEN 'mp' THEN 'MDPRES2K27-' || lpad(nextval('public.mp_registration_id_seq')::TEXT, 5, '0')
END
WHERE registration_id IS NULL;

UPDATE public.teammembers
SET participant_event_id = CASE event
  WHEN 'dd' THEN 'DSDRES2K27-' || lpad(nextval('public.dd_participant_id_seq')::TEXT, 5, '0')
  WHEN 'hk' THEN 'HABRES2K27-' || lpad(nextval('public.hk_participant_id_seq')::TEXT, 5, '0')
  WHEN 'mp' THEN 'MDPRES2K27-' || lpad(nextval('public.mp_participant_id_seq')::TEXT, 5, '0')
END
WHERE participant_event_id IS NULL;

ALTER TABLE public.users
  ALTER COLUMN participant_id SET NOT NULL,
  ADD CONSTRAINT users_participant_id_key UNIQUE (participant_id);

ALTER TABLE public.registeredteams
  ALTER COLUMN registration_id SET NOT NULL,
  ADD CONSTRAINT registeredteams_registration_id_key UNIQUE (registration_id);

ALTER TABLE public.teammembers
  ALTER COLUMN participant_event_id SET NOT NULL,
  ADD CONSTRAINT teammembers_participant_event_id_key UNIQUE (participant_event_id);

CREATE OR REPLACE FUNCTION public.assign_participant_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_prefix TEXT;
BEGIN
  IF NEW.participant_id IS NULL THEN
    v_prefix := left(regexp_replace(upper(NEW.name), '[^A-Z]', '', 'g'), 4);
    IF v_prefix = '' THEN
      v_prefix := 'USER';
    ELSE
      v_prefix := rpad(v_prefix, 4, 'X');
    END IF;
    NEW.participant_id := v_prefix || 'RES2K27-'
      || lpad(nextval('public.participant_id_seq')::TEXT, 5, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_team_registration_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.registration_id IS NULL THEN
    NEW.registration_id := CASE NEW.event
      WHEN 'dd' THEN 'DSDRES2K27-' || lpad(nextval('public.dd_registration_id_seq')::TEXT, 5, '0')
      WHEN 'hk' THEN 'HABRES2K27-' || lpad(nextval('public.hk_registration_id_seq')::TEXT, 5, '0')
      WHEN 'mp' THEN 'MDPRES2K27-' || lpad(nextval('public.mp_registration_id_seq')::TEXT, 5, '0')
      ELSE NULL
    END;
    IF NEW.registration_id IS NULL THEN
      RAISE EXCEPTION 'Unsupported competition event: %', NEW.event USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_event_participant_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.participant_event_id IS NULL THEN
    NEW.participant_event_id := CASE NEW.event
      WHEN 'dd' THEN 'DSDRES2K27-' || lpad(nextval('public.dd_participant_id_seq')::TEXT, 5, '0')
      WHEN 'hk' THEN 'HABRES2K27-' || lpad(nextval('public.hk_participant_id_seq')::TEXT, 5, '0')
      WHEN 'mp' THEN 'MDPRES2K27-' || lpad(nextval('public.mp_participant_id_seq')::TEXT, 5, '0')
      ELSE NULL
    END;
    IF NEW.participant_event_id IS NULL THEN
      RAISE EXCEPTION 'Unsupported competition event: %', NEW.event USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER users_assign_participant_id
  BEFORE INSERT ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.assign_participant_id();

CREATE TRIGGER registeredteams_assign_registration_id
  BEFORE INSERT ON public.registeredteams
  FOR EACH ROW EXECUTE FUNCTION public.assign_team_registration_id();

CREATE TRIGGER teammembers_assign_participant_event_id
  BEFORE INSERT ON public.teammembers
  FOR EACH ROW EXECUTE FUNCTION public.assign_event_participant_id();

GRANT USAGE, SELECT ON SEQUENCE
  public.participant_id_seq,
  public.dd_registration_id_seq,
  public.hk_registration_id_seq,
  public.mp_registration_id_seq,
  public.dd_participant_id_seq,
  public.hk_participant_id_seq,
  public.mp_participant_id_seq
TO service_role;
