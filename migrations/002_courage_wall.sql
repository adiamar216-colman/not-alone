CREATE TABLE IF NOT EXISTS courage_wall_posts (
  id BIGSERIAL PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('encouragement', 'compliment', 'brave_moment')),
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS courage_wall_approved_created_idx
  ON courage_wall_posts (status, created_at DESC);
