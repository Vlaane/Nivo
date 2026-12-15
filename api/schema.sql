CREATE TABLE IF NOT EXISTS accounts (
 id serial PRIMARY KEY, email text UNIQUE NOT NULL, password_hash text NOT NULL,
 name text NOT NULL DEFAULT 'Участник', bio text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS sessions (
 digest text PRIMARY KEY, owner_id int NOT NULL REFERENCES accounts,
 expires timestamptz NOT NULL DEFAULT now() + interval '7 days'
);
