-- Read-only regression checks for the live PostgreSQL result extractor.
-- Run with the Lovable Cloud read-query tool; every passed value must be true.
WITH cases(name, attempts, lift, expected) AS (VALUES
  ('lower approved bench', '{"bench":[{"kg":122.5,"success":true},{"kg":127.5,"success":true},{"kg":132.5,"success":true}]}'::jsonb, 'bench', 132.5::numeric),
  ('failed heavier attempt', '{"squat":[{"kg":220,"success":true},{"kg":225,"success":false}]}'::jsonb, 'squat', 220::numeric),
  ('no approved attempt', '{"deadlift":[{"kg":230,"success":false}]}'::jsonb, 'deadlift', NULL::numeric),
  ('ignore invalid kilos', '{"bench":[{"kg":0,"success":true},{"kg":-20,"success":true},{"kg":601,"success":true}]}'::jsonb, 'bench', NULL::numeric),
  ('ignore fourth attempt', '{"squat":[{"kg":200,"success":true},{"kg":210,"success":true},{"kg":220,"success":true},{"kg":240,"success":true}]}'::jsonb, 'squat', 220::numeric),
  ('no RPE estimate', '{"bench":[{"kg":132.5,"success":true,"rpe":8}]}'::jsonb, 'bench', 132.5::numeric)
)
SELECT name, expected, public.competition_best_kg(attempts, lift) AS actual,
  public.competition_best_kg(attempts, lift) IS NOT DISTINCT FROM expected AS passed
FROM cases;