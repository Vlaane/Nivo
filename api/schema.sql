CREATE TABLE IF NOT EXISTS accounts (
 id serial PRIMARY KEY, email text UNIQUE NOT NULL, password_hash text NOT NULL,
 name text NOT NULL DEFAULT 'Участник', bio text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS sessions (
 digest text PRIMARY KEY, owner_id int NOT NULL REFERENCES accounts,
 expires timestamptz NOT NULL DEFAULT now() + interval '7 days'
);

CREATE TABLE IF NOT EXISTS friends (
 id serial PRIMARY KEY, sender int NOT NULL REFERENCES accounts,
 recipient int NOT NULL REFERENCES accounts, accepted boolean NOT NULL DEFAULT false,
 CHECK(sender<>recipient)
);
CREATE UNIQUE INDEX IF NOT EXISTS pair ON friends(least(sender,recipient),greatest(sender,recipient));
CREATE TABLE IF NOT EXISTS posts (
 id serial PRIMARY KEY, author int NOT NULL REFERENCES accounts, text text NOT NULL,
 photo bytea, request_id uuid NOT NULL, fingerprint text NOT NULL, UNIQUE(author,request_id)
);
-- The original creation time of older posts is unknown.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS created_at timestamptz;
ALTER TABLE posts ALTER COLUMN created_at SET DEFAULT now();
CREATE TABLE IF NOT EXISTS likes (
 post int REFERENCES posts, author int REFERENCES accounts, PRIMARY KEY(post,author)
);
CREATE TABLE IF NOT EXISTS comments (
 id serial PRIMARY KEY, post int NOT NULL REFERENCES posts,
 author int NOT NULL REFERENCES accounts, text text NOT NULL
);
CREATE INDEX IF NOT EXISTS thread ON comments(post,id);
CREATE OR REPLACE VIEW audience AS
 SELECT id AS viewer,id AS author FROM accounts
 UNION ALL SELECT sender,recipient FROM friends WHERE accepted
 UNION ALL SELECT recipient,sender FROM friends WHERE accepted;

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS verified_at timestamptz;
CREATE TABLE IF NOT EXISTS email_challenges (
    email text PRIMARY KEY,
    challenge uuid UNIQUE NOT NULL,
    password_hash text NOT NULL,
    code_hash text NOT NULL,
    issued timestamptz NOT NULL DEFAULT now(),
    attempts int NOT NULL DEFAULT 0
);

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT '';
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS occupation text NOT NULL DEFAULT '';
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS interests text NOT NULL DEFAULT '';
