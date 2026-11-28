-- 009_achievements: permanent user achievement badges.
CREATE TABLE user_achievements (
  id bigserial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id),
  achievement_code text NOT NULL CHECK (achievement_code IN ('PERFECT_TEN')),
  earned_at timestamptz NOT NULL DEFAULT now(),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT user_achievements_user_code_key UNIQUE (user_id, achievement_code)
);
CREATE INDEX user_achievements_user_idx ON user_achievements(user_id, earned_at DESC);

CREATE FUNCTION user_achievements_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'user_achievements are append-only' USING ERRCODE = '42501';
END $$;
CREATE TRIGGER user_achievements_no_change BEFORE UPDATE OR DELETE ON user_achievements
  FOR EACH ROW EXECUTE FUNCTION user_achievements_immutable();
CREATE TRIGGER user_achievements_no_truncate BEFORE TRUNCATE ON user_achievements
  FOR EACH STATEMENT EXECUTE FUNCTION user_achievements_immutable();
