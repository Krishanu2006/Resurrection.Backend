-- Phase 2: Service role grants and transactional RPC functions

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON TABLE public.users, public.registeredteams, public.teammembers, public.teamrequest TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- 1. Create team + leader membership atomically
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

  INSERT INTO public.registeredteams (name, leader_id, event, status, members)
  VALUES (btrim(p_name), p_user_id, p_event, 'open', 1)
  RETURNING * INTO v_team;

  INSERT INTO public.teammembers (user_id, team_id, event, role)
  VALUES (p_user_id, v_team.id, p_event, 'leader');

  RETURN v_team;
END;
$$;

-- 2. Approve a join request + add member + increment team count atomically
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

-- 3. Add a member directly by leader + increment team count atomically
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

-- 4. Remove a member (by leader or self-leave) + decrement team count atomically
CREATE OR REPLACE FUNCTION public.rpc_remove_team_member(
  p_team_id INT,
  p_actor_user_id INT,
  p_target_user_id INT
)
RETURNS public.registeredteams
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.registeredteams;
BEGIN
  SELECT * INTO v_team FROM public.registeredteams WHERE id = p_team_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_team.leader_id <> p_actor_user_id AND p_actor_user_id <> p_target_user_id THEN
    RAISE EXCEPTION 'Not authorized to remove this member' USING ERRCODE = '42501';
  END IF;

  IF p_target_user_id = v_team.leader_id THEN
    RAISE EXCEPTION 'Team leader cannot be removed; delete the team when members = 1' USING ERRCODE = '22023';
  END IF;

  IF v_team.status <> 'open' THEN
    RAISE EXCEPTION 'Cannot remove members from a registered team' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.teammembers
  WHERE team_id = p_team_id AND user_id = p_target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User is not a member of this team' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.registeredteams
  SET members = members - 1
  WHERE id = p_team_id
  RETURNING * INTO v_team;

  RETURN v_team;
END;
$$;

-- 5. Delete team (only when members = 1) atomically
CREATE OR REPLACE FUNCTION public.rpc_delete_team(
  p_team_id INT,
  p_leader_user_id INT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team public.registeredteams;
BEGIN
  SELECT * INTO v_team FROM public.registeredteams WHERE id = p_team_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_team.leader_id <> p_leader_user_id THEN
    RAISE EXCEPTION 'Only the team leader can delete the team' USING ERRCODE = '42501';
  END IF;

  IF v_team.members <> 1 THEN
    RAISE EXCEPTION 'Team can only be deleted when members count is 1' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.teamrequest WHERE tid = p_team_id;
  DELETE FROM public.teammembers WHERE team_id = p_team_id;
  DELETE FROM public.registeredteams WHERE id = p_team_id;
END;
$$;

-- 6. Delete user (block if leading a team with members > 1; cascade solo teams) atomically
CREATE OR REPLACE FUNCTION public.rpc_delete_user(
  p_user_id INT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.users;
  v_team RECORD;
BEGIN
  SELECT * INTO v_user FROM public.users WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.registeredteams
    WHERE leader_id = p_user_id AND members > 1
  ) THEN
    RAISE EXCEPTION 'Cannot delete user while leading a team that has other members' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.teammembers tm
    JOIN public.registeredteams rt ON rt.id = tm.team_id
    WHERE tm.user_id = p_user_id AND rt.leader_id <> p_user_id AND rt.status = 'registered'
  ) THEN
    RAISE EXCEPTION 'Cannot delete user while part of a registered team' USING ERRCODE = '22023';
  END IF;

  -- Decrement member count on open teams where user is a non-leader member
  FOR v_team IN
    SELECT tm.team_id
    FROM public.teammembers tm
    JOIN public.registeredteams rt ON rt.id = tm.team_id
    WHERE tm.user_id = p_user_id AND rt.leader_id <> p_user_id
    FOR UPDATE OF rt
  LOOP
    DELETE FROM public.teammembers WHERE team_id = v_team.team_id AND user_id = p_user_id;
    UPDATE public.registeredteams SET members = members - 1 WHERE id = v_team.team_id;
  END LOOP;

  -- Cascade delete solo teams led by this user (members = 1)
  FOR v_team IN
    SELECT id FROM public.registeredteams WHERE leader_id = p_user_id AND members = 1 FOR UPDATE
  LOOP
    DELETE FROM public.teamrequest WHERE tid = v_team.id;
    DELETE FROM public.teammembers WHERE team_id = v_team.id;
    DELETE FROM public.registeredteams WHERE id = v_team.id;
  END LOOP;

  DELETE FROM public.teamrequest WHERE req_from = p_user_id;
  DELETE FROM public.users WHERE id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION
  public.rpc_create_team(INT, TEXT, TEXT),
  public.rpc_join_team_from_request(INT, INT),
  public.rpc_add_team_member(INT, INT, INT),
  public.rpc_remove_team_member(INT, INT, INT),
  public.rpc_delete_team(INT, INT),
  public.rpc_delete_user(INT)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  public.rpc_create_team(INT, TEXT, TEXT),
  public.rpc_join_team_from_request(INT, INT),
  public.rpc_add_team_member(INT, INT, INT),
  public.rpc_remove_team_member(INT, INT, INT),
  public.rpc_delete_team(INT, INT),
  public.rpc_delete_user(INT)
TO service_role;
