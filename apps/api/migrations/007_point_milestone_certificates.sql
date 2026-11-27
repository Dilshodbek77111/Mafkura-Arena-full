-- 007_point_milestone_certificates: umumiy ball marralari uchun idempotent sertifikat yozuvlari.
CREATE TABLE user_certificates (
  id               bigserial PRIMARY KEY,
  user_id          integer NOT NULL REFERENCES users(id),
  milestone_points integer NOT NULL CHECK (milestone_points IN (3000, 7500)),
  points_at_issue  integer NOT NULL CHECK (points_at_issue >= milestone_points),
  public_code      uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  issued_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_certificates_user_milestone_key UNIQUE (user_id, milestone_points)
);
CREATE INDEX user_certificates_user_idx ON user_certificates(user_id, issued_at DESC);

CREATE FUNCTION user_certificates_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'user_certificates are append-only' USING ERRCODE = '42501';
END $$;
CREATE TRIGGER user_certificates_no_change BEFORE UPDATE OR DELETE ON user_certificates
  FOR EACH ROW EXECUTE FUNCTION user_certificates_immutable();
CREATE TRIGGER user_certificates_no_truncate BEFORE TRUNCATE ON user_certificates
  FOR EACH STATEMENT EXECUTE FUNCTION user_certificates_immutable();
