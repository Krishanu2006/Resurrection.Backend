ALTER TABLE public.registeredteams
  DROP CONSTRAINT check_team,
  ADD CONSTRAINT check_team CHECK (
    CASE
      WHEN status = 'registered' THEN
        CASE
          WHEN event = 'dd' THEN members IN (2, 3, 4)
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
