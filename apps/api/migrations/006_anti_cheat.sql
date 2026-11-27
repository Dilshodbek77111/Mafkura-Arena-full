-- Anti-cheat: tab visibility events and one 40% penalty after the second event.
ALTER TABLE quiz_attempts
  ADD COLUMN cheat_event_count integer NOT NULL DEFAULT 0 CHECK (cheat_event_count BETWEEN 0 AND 2),
  ADD COLUMN penalty_points integer NOT NULL DEFAULT 0 CHECK (penalty_points >= 0),
  ADD COLUMN penalty_applied_at timestamptz;

CREATE TABLE quiz_cheat_events (
  id bigserial PRIMARY KEY,
  attempt_id integer NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_key text NOT NULL UNIQUE,
  event_type text NOT NULL CHECK (event_type IN ('TAB_HIDDEN')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX quiz_cheat_events_attempt_idx ON quiz_cheat_events(attempt_id, created_at);

CREATE FUNCTION quiz_cheat_events_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'quiz_cheat_events are append-only' USING ERRCODE = '42501'; END $$;
CREATE TRIGGER quiz_cheat_events_no_change BEFORE UPDATE OR DELETE ON quiz_cheat_events
  FOR EACH ROW EXECUTE FUNCTION quiz_cheat_events_immutable();
CREATE TRIGGER quiz_cheat_events_no_truncate BEFORE TRUNCATE ON quiz_cheat_events
  FOR EACH STATEMENT EXECUTE FUNCTION quiz_cheat_events_immutable();
