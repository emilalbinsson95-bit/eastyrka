CREATE OR REPLACE FUNCTION public.shift_mesocycle(_cycle uuid, _from_week integer, _days integer)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE _athlete uuid; _n integer;
BEGIN
  IF _days = 0 THEN RETURN 0; END IF;
  IF abs(_days) > 365 THEN RAISE EXCEPTION 'Högst ett år åt gången.'; END IF;
  SELECT athlete_id INTO _athlete FROM mesocycles WHERE id = _cycle;
  IF _athlete IS NULL OR NOT public.is_coach_of(auth.uid(), _athlete) THEN RAISE EXCEPTION 'Ingen behörighet.'; END IF;
  IF EXISTS (
    SELECT 1 FROM week_plans wp JOIN planned_sessions ps ON ps.week_plan_id = wp.id
    JOIN planned_exercises pe ON pe.planned_session_id = ps.id
    JOIN training_logs t ON t.planned_exercise_id = pe.id
    WHERE wp.mesocycle_id = _cycle AND wp.week_index >= _from_week
  ) THEN RAISE EXCEPTION 'Veckorna som ska flyttas har redan loggad träning. Välj en senare vecka.'; END IF;
  UPDATE session_schedule_overrides o SET scheduled_date = o.scheduled_date + _days, updated_at = now()
  FROM planned_sessions ps JOIN week_plans wp ON wp.id = ps.week_plan_id
  WHERE o.source_type = 'planned' AND o.source_id = ps.id AND wp.mesocycle_id = _cycle AND wp.week_index >= _from_week;
  UPDATE week_plans SET week_start_date = week_start_date + _days, updated_at = now()
  WHERE mesocycle_id = _cycle AND week_index >= _from_week;
  GET DIAGNOSTICS _n = ROW_COUNT;
  IF _from_week <= 0 THEN UPDATE mesocycles SET start_date = start_date + _days, updated_at = now() WHERE id = _cycle; END IF;
  RETURN _n;
END $$;
REVOKE EXECUTE ON FUNCTION public.shift_mesocycle(uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shift_mesocycle(uuid, integer, integer) TO authenticated, service_role;