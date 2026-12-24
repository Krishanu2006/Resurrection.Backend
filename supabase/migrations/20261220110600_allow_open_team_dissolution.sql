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
  SELECT * INTO v_team
  FROM public.registeredteams
  WHERE id = p_team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_team.leader_id <> p_leader_user_id THEN
    RAISE EXCEPTION 'Only the team leader can delete the team' USING ERRCODE = '42501';
  END IF;

  IF v_team.status IS DISTINCT FROM 'open' THEN
    RAISE EXCEPTION 'Registered teams cannot be deleted' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.teamrequest WHERE tid = p_team_id;
  DELETE FROM public.teammembers WHERE team_id = p_team_id;
  DELETE FROM public.registeredteams WHERE id = p_team_id;
END;
$$;
