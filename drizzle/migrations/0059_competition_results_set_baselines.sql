ALTER TABLE public.taper_followups ADD COLUMN result_deadlift_style text CHECK (result_deadlift_style IN ('sumo','conventional'));
COMMENT ON COLUMN public.taper_followups.result_deadlift_style IS 'Deadlift stance captured when meet results are first saved; immutable thereafter.';
CREATE OR REPLACE FUNCTION public.competition_best_kg(_attempts jsonb, _lift text) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT max(CASE WHEN jsonb_typeof(a->'kg')='number' THEN (a->>'kg')::numeric END)
 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(_attempts->_lift)='array' THEN _attempts->_lift ELSE '[]'::jsonb END) WITH ORDINALITY AS x(a,n)
 WHERE n<=3 AND a->'success'='true'::jsonb AND jsonb_typeof(a->'kg')='number' AND CASE WHEN jsonb_typeof(a->'kg')='number' THEN (a->>'kg')::numeric > 0 AND (a->>'kg')::numeric <=600 ELSE false END;
$$;
CREATE OR REPLACE FUNCTION public.capture_competition_result_stance() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.result_deadlift_style IS NOT NULL THEN NEW.result_deadlift_style:=OLD.result_deadlift_style;
 ELSIF public.competition_best_kg(NEW.attempts,'deadlift') IS NOT NULL THEN
   SELECT CASE WHEN deadlift_style='sumo' THEN 'sumo' ELSE 'conventional' END INTO NEW.result_deadlift_style FROM public.athlete_strength_volume_profiles WHERE athlete_id=NEW.athlete_id;
   NEW.result_deadlift_style:=coalesce(NEW.result_deadlift_style,'conventional');
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER capture_competition_result_stance BEFORE INSERT OR UPDATE OF attempts,result_deadlift_style ON public.taper_followups FOR EACH ROW EXECUTE FUNCTION public.capture_competition_result_stance();
CREATE OR REPLACE FUNCTION public.apply_competition_result_baselines() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _lift text; _key text; _kg numeric; _old numeric; _name text; _b record; _found boolean; _at timestamptz:=now();
BEGIN
 IF NEW.competition_date>current_date THEN RETURN NEW; END IF;
 IF auth.uid() IS NOT NULL AND NOT (auth.uid()=NEW.athlete_id OR public.is_coach_of(auth.uid(),NEW.athlete_id)) THEN RAISE EXCEPTION 'Saknar behörighet'; END IF;
 -- Serialize competition-result processing per athlete, including different meets.
 PERFORM 1 FROM public.profiles WHERE id=NEW.athlete_id FOR UPDATE;
 FOREACH _lift IN ARRAY ARRAY['squat','bench','deadlift'] LOOP
   _kg:=public.competition_best_kg(NEW.attempts,_lift);
   IF _kg IS NULL THEN CONTINUE; END IF;
   IF TG_OP='UPDATE' THEN
     _old:=public.competition_best_kg(OLD.attempts,_lift);
     IF _kg IS NOT DISTINCT FROM _old AND OLD.result_deadlift_style IS NOT NULL THEN CONTINUE; END IF;
   END IF;
   IF EXISTS (SELECT 1 FROM public.taper_followups t WHERE t.athlete_id=NEW.athlete_id AND t.competition_date<=current_date AND (t.competition_date,t.mesocycle_id)>(NEW.competition_date,NEW.mesocycle_id) AND public.competition_best_kg(t.attempts,_lift) IS NOT NULL AND (_lift<>'deadlift' OR t.result_deadlift_style IS NULL OR t.result_deadlift_style=NEW.result_deadlift_style)) THEN CONTINUE; END IF;
   _key:=CASE WHEN _lift='deadlift' THEN NEW.result_deadlift_style ELSE _lift END;
   _name:=CASE _key WHEN 'squat' THEN 'Back squat' WHEN 'bench' THEN 'Bench press' WHEN 'sumo' THEN 'Sumo deadlift' ELSE 'Conventional deadlift' END;
   _found:=false;
   FOR _b IN SELECT id,exercise,one_rm_kg FROM public.baselines WHERE athlete_id=NEW.athlete_id AND public.push_lift_for_baseline(exercise)=_key FOR UPDATE LOOP
     _found:=true;
     UPDATE public.baselines SET one_rm_kg=_kg,updated_at=now() WHERE id=_b.id AND one_rm_kg IS DISTINCT FROM _kg;
     UPDATE public.baseline_history SET source='competition',note='Godkänt tävlingsmax '||NEW.competition_date||' · '||NEW.mesocycle_id WHERE athlete_id=NEW.athlete_id AND exercise=_b.exercise AND one_rm_kg=_kg AND recorded_at>=_at;
   END LOOP;
   IF NOT _found THEN
     INSERT INTO public.baselines(athlete_id,exercise,one_rm_kg) VALUES(NEW.athlete_id,_name,_kg) ON CONFLICT(athlete_id,exercise) DO UPDATE SET one_rm_kg=EXCLUDED.one_rm_kg,updated_at=now();
     UPDATE public.baseline_history SET source='competition',note='Godkänt tävlingsmax '||NEW.competition_date||' · '||NEW.mesocycle_id WHERE athlete_id=NEW.athlete_id AND exercise=_name AND one_rm_kg=_kg AND recorded_at>=_at;
   END IF;
   -- Also applies to athlete-saved approved attempts. Never enable push or edit prescriptions.
   UPDATE public.push_state SET plan_e1rm=_kg,miss_streak=0,version=version+1,updated_at=now() WHERE athlete_id=NEW.athlete_id AND lift=_key AND plan_e1rm IS DISTINCT FROM _kg;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.capture_competition_result_stance() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.apply_competition_result_baselines() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER apply_competition_result_baselines AFTER INSERT OR UPDATE OF attempts,result_deadlift_style ON public.taper_followups FOR EACH ROW EXECUTE FUNCTION public.apply_competition_result_baselines();