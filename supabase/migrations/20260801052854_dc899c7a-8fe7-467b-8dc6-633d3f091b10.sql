DROP VIEW IF EXISTS public.schedule_entries_public;

CREATE TABLE public.room_fixed_slots (
  entry_id uuid PRIMARY KEY REFERENCES public.schedule_entries(id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  day_idx integer NOT NULL,
  period_id text NOT NULL REFERENCES public.periods(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.room_fixed_slots TO authenticated;
GRANT ALL ON public.room_fixed_slots TO service_role;

ALTER TABLE public.room_fixed_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY room_fixed_slots_select_all ON public.room_fixed_slots
  FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION private.sync_room_fixed_slot()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.room_fixed_slots WHERE entry_id = OLD.id;
    RETURN OLD;
  END IF;

  IF NEW.room_id IS NULL THEN
    DELETE FROM public.room_fixed_slots WHERE entry_id = NEW.id;
  ELSE
    INSERT INTO public.room_fixed_slots (entry_id, room_id, day_idx, period_id, label, updated_at)
    VALUES (NEW.id, NEW.room_id, NEW.day_idx, NEW.period_id, NEW.label, now())
    ON CONFLICT (entry_id) DO UPDATE
      SET room_id = EXCLUDED.room_id,
          day_idx = EXCLUDED.day_idx,
          period_id = EXCLUDED.period_id,
          label = EXCLUDED.label,
          updated_at = now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_room_fixed_slot
AFTER INSERT OR UPDATE OR DELETE ON public.schedule_entries
FOR EACH ROW EXECUTE FUNCTION private.sync_room_fixed_slot();

INSERT INTO public.room_fixed_slots (entry_id, room_id, day_idx, period_id, label)
SELECT e.id, e.room_id, e.day_idx, e.period_id, e.label
FROM public.schedule_entries e
WHERE e.room_id IS NOT NULL
ON CONFLICT (entry_id) DO NOTHING;

DROP POLICY IF EXISTS schedule_entries_select_self ON public.schedule_entries;
CREATE POLICY schedule_entries_select ON public.schedule_entries FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR private.has_role(auth.uid(), 'admin')
    OR (room_id IS NOT NULL AND private.is_room_manager(auth.uid(), room_id))
  );