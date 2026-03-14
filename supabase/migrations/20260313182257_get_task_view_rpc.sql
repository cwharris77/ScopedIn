-- get_task_view: returns all data needed for the task detail page in a single
-- round trip instead of the 2-3 sequential round trips the client was making.
--
-- Returns NULL when the task doesn't exist or doesn't belong to the caller.
-- SECURITY INVOKER (the default) means RLS is enforced on every table accessed.

CREATE OR REPLACE FUNCTION public.get_task_view(p_task_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    CASE WHEN t.id IS NULL THEN NULL
    ELSE jsonb_build_object(
      'task',     to_jsonb(t),
      'tags',     COALESCE((
                    SELECT jsonb_agg(to_jsonb(tg))
                    FROM public.tags tg
                    WHERE tg.id IN (
                      SELECT tt.tag_id FROM public.task_tags tt WHERE tt.task_id = p_task_id
                    )
                  ), '[]'::jsonb),
      'sessions', COALESCE((
                    SELECT jsonb_agg(to_jsonb(s) ORDER BY s.started_at)
                    FROM public.task_sessions s
                    WHERE s.task_id = p_task_id
                  ), '[]'::jsonb),
      'project',  (
                    SELECT to_jsonb(p)
                    FROM public.projects p
                    WHERE p.id = t.project_id
                  ),
      'siblings', CASE WHEN t.project_id IS NULL THEN '[]'::jsonb
                  ELSE COALESCE((
                    SELECT jsonb_agg(jsonb_build_object('id', sb.id, 'name', sb.name, 'status', sb.status))
                    FROM (
                      SELECT sb.id, sb.name, sb.status
                      FROM public.tasks sb
                      WHERE sb.project_id = t.project_id
                        AND sb.id <> p_task_id
                      ORDER BY sb.created_at DESC
                      LIMIT 8
                    ) sb
                  ), '[]'::jsonb)
                  END
    )
    END
  FROM public.tasks t
  WHERE t.id = p_task_id;
$$;

REVOKE EXECUTE ON FUNCTION public.get_task_view(uuid) FROM anon;
GRANT  EXECUTE ON FUNCTION public.get_task_view(uuid) TO authenticated;
