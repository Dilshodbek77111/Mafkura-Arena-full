-- 008_ten_day_cycles: user-selected 10-pack cycle and immutable tier certificates.
CREATE TABLE ten_day_cycles (
  id bigserial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id),
  seq integer NOT NULL CHECK (seq > 0),
  starts_at timestamptz NOT NULL,
  active_ends_at timestamptz NOT NULL,
  rest_ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','REST','COMPLETED')),
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ten_day_cycles_user_seq_key UNIQUE(user_id, seq),
  CONSTRAINT ten_day_cycles_dates_check CHECK (active_ends_at > starts_at AND rest_ends_at > active_ends_at)
);
CREATE INDEX ten_day_cycles_user_idx ON ten_day_cycles(user_id, seq DESC);

CREATE TABLE cycle_pack_selections (
  cycle_id bigint NOT NULL REFERENCES ten_day_cycles(id) ON DELETE CASCADE,
  pack_id integer NOT NULL REFERENCES question_packs(id),
  slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 10),
  locked_at timestamptz,
  PRIMARY KEY(cycle_id, pack_id),
  CONSTRAINT cycle_pack_selections_slot_key UNIQUE(cycle_id, slot)
);
CREATE INDEX cycle_pack_selections_pack_idx ON cycle_pack_selections(pack_id);

ALTER TABLE quiz_attempts ADD COLUMN cycle_id bigint REFERENCES ten_day_cycles(id);
CREATE INDEX quiz_attempts_cycle_idx ON quiz_attempts(cycle_id);

CREATE TABLE cycle_certificates (
  id bigserial PRIMARY KEY,
  cycle_id bigint NOT NULL UNIQUE REFERENCES ten_day_cycles(id),
  user_id integer NOT NULL REFERENCES users(id),
  correct_count integer NOT NULL CHECK (correct_count BETWEEN 0 AND 300),
  total_questions integer NOT NULL DEFAULT 300 CHECK (total_questions = 300),
  accuracy_basis_points integer NOT NULL CHECK (accuracy_basis_points BETWEEN 0 AND 10000),
  tier text NOT NULL CHECK (tier IN ('GOLD','SILVER','BRONZE')),
  public_code uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cycle_certificates_user_idx ON cycle_certificates(user_id, issued_at DESC);

CREATE FUNCTION cycle_certificates_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'cycle_certificates are append-only' USING ERRCODE = '42501';
END $$;
CREATE TRIGGER cycle_certificates_no_change BEFORE UPDATE OR DELETE ON cycle_certificates
  FOR EACH ROW EXECUTE FUNCTION cycle_certificates_immutable();
CREATE TRIGGER cycle_certificates_no_truncate BEFORE TRUNCATE ON cycle_certificates
  FOR EACH STATEMENT EXECUTE FUNCTION cycle_certificates_immutable();

CREATE FUNCTION cycle_pack_selections_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'cycle pack selections are immutable' USING ERRCODE = '42501';
END $$;
CREATE TRIGGER cycle_pack_selections_no_change BEFORE UPDATE OR DELETE ON cycle_pack_selections
  FOR EACH ROW EXECUTE FUNCTION cycle_pack_selections_immutable();
CREATE TRIGGER cycle_pack_selections_no_truncate BEFORE TRUNCATE ON cycle_pack_selections
  FOR EACH STATEMENT EXECUTE FUNCTION cycle_pack_selections_immutable();

CREATE FUNCTION ten_day_cycle_definition_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.seq IS DISTINCT FROM OLD.seq
     OR NEW.starts_at IS DISTINCT FROM OLD.starts_at OR NEW.active_ends_at IS DISTINCT FROM OLD.active_ends_at
     OR NEW.rest_ends_at IS DISTINCT FROM OLD.rest_ends_at THEN
    RAISE EXCEPTION 'ten day cycle definition is immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER ten_day_cycle_definition_guard_trg BEFORE UPDATE ON ten_day_cycles
  FOR EACH ROW EXECUTE FUNCTION ten_day_cycle_definition_guard();
