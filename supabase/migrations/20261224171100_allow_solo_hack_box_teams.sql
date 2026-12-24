ALTER TABLE public.registeredteams
  DROP CONSTRAINT check_team,
  ADD CONSTRAINT check_team CHECK (
    CASE
      WHEN status = 'registered' THEN
        CASE
          WHEN event = 'dd' THEN members IN (2, 3, 4)
          WHEN event = 'hk' THEN members IN (1, 2)
          WHEN event = 'mp' THEN members = 1
          ELSE false
        END
      WHEN status = 'open' THEN
        CASE
          WHEN event = 'dd' THEN members < 5
          WHEN event = 'hk' THEN members IN (1, 2)
          WHEN event = 'mp' THEN members = 1
          ELSE false
        END
      ELSE false
    END
  );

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
    OR (v_team.event = 'hk' AND v_team.members >= 2) THEN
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

CREATE OR REPLACE FUNCTION public.rpc_add_team_member(
  p_team_id INT,
  p_leader_user_id INT,
  p_target_user_id INT
)
RETURNS public.teammembers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.registeredteams;
  v_target public.users;
  v_member public.teammembers;
BEGIN
  SELECT * INTO v_team FROM public.registeredteams WHERE id = p_team_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_team.leader_id <> p_leader_user_id THEN
    RAISE EXCEPTION 'Only the team leader can add members' USING ERRCODE = '42501';
  END IF;

  IF v_team.status <> 'open' THEN
    RAISE EXCEPTION 'Cannot add members to a registered team' USING ERRCODE = '22023';
  END IF;

  IF (v_team.event = 'dd' AND v_team.members >= 4)
    OR (v_team.event = 'hk' AND v_team.members >= 2) THEN
    RAISE EXCEPTION 'Team is full' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_target FROM public.users WHERE id = p_target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target user not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_target.utype = 'unvalidated' THEN
    RAISE EXCEPTION 'Target user account must be validated' USING ERRCODE = '42501';
  END IF;

  UPDATE public.registeredteams
  SET members = members + 1
  WHERE id = p_team_id;

  INSERT INTO public.teammembers (user_id, team_id, event, role)
  VALUES (p_target_user_id, p_team_id, v_team.event, 'member')
  RETURNING * INTO v_member;

  UPDATE public.teamrequest
  SET status = 'approved'
  WHERE tid = p_team_id AND req_from = p_target_user_id AND status = 'pending';

  RETURN v_member;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_join_team_from_request(
  p_request_id INT,
  p_leader_user_id INT
)
RETURNS public.teammembers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.teamrequest;
  v_team public.registeredteams;
  v_member public.teammembers;
BEGIN
  SELECT * INTO v_req FROM public.teamrequest WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team request not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending requests can be approved' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_team FROM public.registeredteams WHERE id = v_req.tid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_team.leader_id <> p_leader_user_id THEN
    RAISE EXCEPTION 'Only the team leader can approve requests' USING ERRCODE = '42501';
  END IF;

  IF v_team.status <> 'open' THEN
    RAISE EXCEPTION 'Team is no longer open for joining' USING ERRCODE = '22023';
  END IF;

  IF (v_team.event = 'dd' AND v_team.members >= 4)
    OR (v_team.event = 'hk' AND v_team.members >= 2) THEN
    RAISE EXCEPTION 'Team is full' USING ERRCODE = '22023';
  END IF;

  UPDATE public.teamrequest
  SET status = 'approved'
  WHERE id = p_request_id;

  UPDATE public.registeredteams
  SET members = members + 1
  WHERE id = v_team.id;

  INSERT INTO public.teammembers (user_id, team_id, event, role)
  VALUES (v_req.req_from, v_team.id, v_team.event, 'member')
  RETURNING * INTO v_member;

  RETURN v_member;
END;
$$;
