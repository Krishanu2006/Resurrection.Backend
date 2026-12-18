-- Phase 1: Drop legacy profiles table and create Resurrection schema

DROP TABLE IF EXISTS public.profiles CASCADE;

CREATE TABLE public.users (
  id SERIAL PRIMARY KEY,
  auth_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL CHECK (phone ~ '^[0-9]{10}$'),
  mail TEXT UNIQUE NOT NULL CHECK (mail ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  college TEXT NOT NULL,
  utype TEXT NOT NULL DEFAULT 'unvalidated' CHECK (utype IN ('admin', 'validated', 'unvalidated'))
);

CREATE TABLE public.registeredteams (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  leader_id INT NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  event TEXT NOT NULL CHECK (event IN ('dd', 'hk')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'registered')),
  members INT NOT NULL DEFAULT 1 CHECK (members >= 1),
  UNIQUE (id, event),
  CONSTRAINT check_team CHECK (
    CASE
      WHEN status = 'registered' THEN
        CASE
          WHEN event = 'dd' THEN members = 3 OR members = 4
          WHEN event = 'hk' THEN members = 2 OR members = 3
          ELSE true
        END
      WHEN status = 'open' THEN
        CASE
          WHEN event = 'dd' THEN members < 5
          WHEN event = 'hk' THEN members < 4
          ELSE true
        END
      ELSE true
    END
  )
);

CREATE TABLE public.teammembers (
  user_id INT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  team_id INT NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('dd', 'hk')),
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'member')),
  PRIMARY KEY (user_id, team_id),
  UNIQUE (user_id, event),
  FOREIGN KEY (team_id, event) REFERENCES public.registeredteams(id, event) ON DELETE CASCADE
);

CREATE TABLE public.teamrequest (
  id SERIAL PRIMARY KEY,
  tid INT NOT NULL REFERENCES public.registeredteams(id) ON DELETE CASCADE,
  req_from INT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('approved', 'pending', 'rejected')),
  UNIQUE (tid, req_from)
);

CREATE INDEX idx_registeredteams_event_status ON public.registeredteams (event, status);
CREATE INDEX idx_teammembers_team_id ON public.teammembers (team_id);
CREATE INDEX idx_teamrequest_tid_status ON public.teamrequest (tid, status);
CREATE INDEX idx_teamrequest_req_from ON public.teamrequest (req_from);
