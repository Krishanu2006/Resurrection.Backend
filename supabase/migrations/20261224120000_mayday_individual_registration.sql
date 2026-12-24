-- Add one-person Mayday Protocol registrations to the existing registration roster.

ALTER TABLE public.registeredteams
  DROP CONSTRAINT registeredteams_event_check,
  ADD CONSTRAINT registeredteams_event_check
    CHECK (event IN ('dd', 'hk', 'mp')),
  DROP CONSTRAINT check_team,
  ADD CONSTRAINT check_team CHECK (
    CASE
      WHEN status = 'registered' THEN
        CASE
          WHEN event = 'dd' THEN members IN (3, 4)
          WHEN event = 'hk' THEN members IN (2, 3)
          WHEN event = 'mp' THEN members = 1
          ELSE false
        END
      WHEN status = 'open' THEN
        CASE
          WHEN event = 'dd' THEN members < 5
          WHEN event = 'hk' THEN members < 4
          WHEN event = 'mp' THEN members = 1
          ELSE false
        END
      ELSE false
    END
  );

ALTER TABLE public.teammembers
  DROP CONSTRAINT teammembers_event_check,
  ADD CONSTRAINT teammembers_event_check
    CHECK (event IN ('dd', 'hk', 'mp'));

CREATE OR REPLACE FUNCTION public.rpc_register_mayday(p_user_id INT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.users;
  v_team public.registeredteams;
BEGIN
  SELECT * INTO v_user
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_user.utype = 'unvalidated' THEN
    RAISE EXCEPTION 'User account must be validated before registering' USING ERRCODE = '42501';
  END IF;

  SELECT rt.* INTO v_team
  FROM public.registeredteams rt
  JOIN public.teammembers tm ON tm.team_id = rt.id
  WHERE tm.user_id = p_user_id AND tm.event = 'mp'
  FOR UPDATE OF rt;

  IF FOUND THEN
    RETURN jsonb_build_object('team', to_jsonb(v_team), 'created', false);
  END IF;

  INSERT INTO public.registeredteams (name, leader_id, event, status, members, invite_code)
  VALUES (
    'Mayday Protocol - ' || btrim(v_user.name) || ' #' || p_user_id::TEXT,
    p_user_id,
    'mp',
    'registered',
    1,
    upper(replace(gen_random_uuid()::TEXT, '-', ''))
  )
  RETURNING * INTO v_team;

  INSERT INTO public.teammembers (user_id, team_id, event, role)
  VALUES (p_user_id, v_team.id, 'mp', 'leader');

  RETURN jsonb_build_object('team', to_jsonb(v_team), 'created', true);
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_register_mayday(INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_register_mayday(INT) TO service_role;
