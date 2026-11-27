-- 005_replay_once: har bir foydalanuvchi bir to'plamni faqat bir marta replay qiladi.
CREATE UNIQUE INDEX quiz_attempts_replay_once
  ON quiz_attempts (user_id, pack_id)
  WHERE kind = 'REPLAY';
