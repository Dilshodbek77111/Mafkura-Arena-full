-- 011_streak: 24 soatlik 5 savolli kundalik streak va 15 kunlik freeze limiti
CREATE TABLE streak_profiles (
  user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak integer NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  freeze_cycle_started_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE streak_activities (
  id bigserial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL,
  deadline_at timestamptz NOT NULL,
  completed_at timestamptz,
  status text NOT NULL DEFAULT 'IN_PROGRESS'
    CHECK (status IN ('IN_PROGRESS','COMPLETED','MANUAL_FROZEN','AUTO_FROZEN','MISSED')),
  answered_count integer NOT NULL DEFAULT 0 CHECK (answered_count BETWEEN 0 AND 5),
  streak_after integer NOT NULL DEFAULT 0 CHECK (streak_after >= 0),
  CONSTRAINT streak_activity_deadline CHECK (deadline_at > started_at)
);
CREATE INDEX streak_activities_user_idx ON streak_activities(user_id, started_at DESC);
CREATE INDEX streak_activities_deadline_idx ON streak_activities(status, deadline_at);
CREATE UNIQUE INDEX streak_activities_one_per_window
  ON streak_activities(user_id, started_at);

CREATE TABLE streak_questions (
  id bigserial PRIMARY KEY,
  activity_id bigint NOT NULL REFERENCES streak_activities(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position BETWEEN 1 AND 5),
  question_id integer NOT NULL REFERENCES questions(id),
  snapshot jsonb NOT NULL,
  answer_text text,
  is_correct boolean,
  answered_at timestamptz,
  CONSTRAINT streak_questions_activity_position_key UNIQUE(activity_id, position)
);
CREATE INDEX streak_questions_question_idx ON streak_questions(question_id);

CREATE TABLE streak_freeze_uses (
  id bigserial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_id bigint NOT NULL UNIQUE REFERENCES streak_activities(id),
  cycle_index integer NOT NULL CHECK (cycle_index >= 0),
  use_type text NOT NULL CHECK (use_type IN ('MANUAL','AUTO')),
  used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX streak_freeze_uses_user_cycle_idx ON streak_freeze_uses(user_id, cycle_index);


CREATE FUNCTION streak_question_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.snapshot IS DISTINCT FROM OLD.snapshot THEN
    RAISE EXCEPTION 'streak question snapshot is immutable' USING ERRCODE = '42501';
  END IF;
  IF OLD.answered_at IS NOT NULL AND
     (NEW.answer_text IS DISTINCT FROM OLD.answer_text OR NEW.is_correct IS DISTINCT FROM OLD.is_correct OR NEW.answered_at IS DISTINCT FROM OLD.answered_at) THEN
    RAISE EXCEPTION 'streak question answer is immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER streak_question_guard_trg BEFORE UPDATE ON streak_questions FOR EACH ROW EXECUTE FUNCTION streak_question_guard();

CREATE FUNCTION streak_freeze_uses_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'streak_freeze_uses is append-only' USING ERRCODE = '42501';
END $$;
CREATE TRIGGER streak_freeze_uses_no_change BEFORE UPDATE OR DELETE ON streak_freeze_uses FOR EACH ROW EXECUTE FUNCTION streak_freeze_uses_immutable();
CREATE TRIGGER streak_freeze_uses_no_truncate BEFORE TRUNCATE ON streak_freeze_uses FOR EACH STATEMENT EXECUTE FUNCTION streak_freeze_uses_immutable();

CREATE UNIQUE INDEX streak_activities_one_in_progress_per_user
  ON streak_activities(user_id) WHERE status='IN_PROGRESS';
CREATE UNIQUE INDEX streak_questions_unique_question_per_activity
  ON streak_questions(activity_id,question_id);
