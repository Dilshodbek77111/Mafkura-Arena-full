-- 010_complaints: foydalanuvchi javob bahosiga e'tiroz bildirishi va admin ko'rib chiqishi
ALTER TABLE quiz_answers ADD CONSTRAINT quiz_answers_attempt_id_id_key UNIQUE (attempt_id,id);
ALTER TABLE quiz_attempts ADD CONSTRAINT quiz_attempts_id_user_id_key UNIQUE (id,user_id);
CREATE TABLE answer_complaints (
  id              bigserial PRIMARY KEY,
  user_id         integer NOT NULL REFERENCES users(id),
  attempt_id      integer NOT NULL,
  answer_id       integer NOT NULL,
  FOREIGN KEY (attempt_id,user_id) REFERENCES quiz_attempts(id,user_id),
  FOREIGN KEY (attempt_id,answer_id) REFERENCES quiz_answers(attempt_id,id),
  reason_code     text NOT NULL CHECK (reason_code IN ('ANSWER_VARIANT','QUESTION_AMBIGUOUS','ANSWER_KEY_ERROR','OTHER')),
  message         text NOT NULL CHECK (length(message) BETWEEN 10 AND 1500),
  status          text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  reviewed_by     integer REFERENCES admins(id),
  reviewed_at     timestamptz,
  review_reason   text,
  points_awarded  integer NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  penalty_refunded integer NOT NULL DEFAULT 0 CHECK (penalty_refunded >= 0),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT answer_complaints_answer_once UNIQUE (answer_id),
  CONSTRAINT answer_complaints_review_consistency CHECK (
    (status='PENDING' AND reviewed_by IS NULL AND reviewed_at IS NULL) OR
    (status IN ('APPROVED','REJECTED') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
  )
);
CREATE INDEX answer_complaints_queue_idx ON answer_complaints(status, created_at) WHERE status='PENDING';
CREATE INDEX answer_complaints_user_idx ON answer_complaints(user_id, created_at DESC);
