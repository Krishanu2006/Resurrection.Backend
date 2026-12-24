-- Phase 5: Persist shareable team invite codes and support transactional joins.

ALTER TABLE public.registeredteams
ADD COLUMN invite_code TEXT UNIQUE;

UPDATE public.registeredteams
SET invite_code = upper(replace(gen_random_uuid()::text, '-', ''))
WHERE invite_code IS NULL;

ALTER TABLE public.registeredteams
ALTER COLUMN invite_code SET NOT NULL;

ALTER TABLE public.registeredteams
ADD CONSTRAINT registeredteams_invite_code_format
CHECK (invite_code ~ '^[A-F0-9]{32}$');

CREATE OR REPLACE FUNCTION public.rpc_create_team(
  p_user_id INT,
  p_name TEXT,
  p_event TEXT
)
RETURNS public.registeredteams
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.users;
  v_team public.registeredteams;
BEGIN
  SELECT * INTO v_user FROM public.users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_user.utype = 'unvalidated' THEN
    RAISE EXCEPTION 'User account must be validated before creating a team' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.registeredteams (name, leader_id, event, status, members, invite_code)
  VALUES (
    btrim(p_name),
    p_user_id,
    p_event,
    'open',
    1,
    upper(replace(gen_random_uuid()::text, '-', ''))
  )
  RETURNING * INTO v_team;

  INSERT INTO public.teammembers (user_id, team_id, event, role)
  VALUES (p_user_id, v_team.id, p_event, 'leader');

  RETURN v_team;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_join_team_by_code(
  p_user_id INT,
  p_invite_code TEXT
)
RETURNS public.teammembers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.users;
  v_team public.registeredteams;
  v_member public.teammembers;
BEGIN
  SELECT * INTO v_user FROM public.users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_user.utype = 'unvalidated' THEN
    RAISE EXCEPTION 'User account must be validated before joining a team' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_team
  FROM public.registeredteams
  WHERE invite_code = upper(btrim(p_invite_code))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team invite code not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_team.status <> 'open' THEN
    RAISE EXCEPTION 'Team is no longer open for joining' USING ERRCODE = '22023';
  END IF;

  IF (v_team.event = 'dd' AND v_team.members >= 4)
    OR (v_team.event = 'hk' AND v_team.members >= 3) THEN
    RAISE EXCEPTION 'Team is full' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.teammembers
    WHERE user_id = p_user_id AND event = v_team.event
  ) THEN
    RAISE EXCEPTION 'User is already on a team for this event' USING ERRCODE = '23505';
  END IF;

  UPDATE public.registeredteams
  SET members = members + 1
  WHERE id = v_team.id;

  INSERT INTO public.teammembers (user_id, team_id, event, role)
  VALUES (p_user_id, v_team.id, v_team.event, 'member')
  RETURNING * INTO v_member;

  RETURN v_member;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_create_team(INT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rpc_join_team_by_code(INT, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.rpc_create_team(INT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_join_team_by_code(INT, TEXT) TO service_role;
