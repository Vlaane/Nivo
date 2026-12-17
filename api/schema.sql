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

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS surname text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS communities (
 id serial PRIMARY KEY, owner_id int NOT NULL REFERENCES accounts,
 title text NOT NULL, description text NOT NULL
);
ALTER TABLE communities ADD COLUMN IF NOT EXISTS avatar text;
CREATE TABLE IF NOT EXISTS memberships (
 community_id int REFERENCES communities, member_id int REFERENCES accounts,
 PRIMARY KEY(community_id,member_id)
);
ALTER TABLE posts ADD COLUMN IF NOT EXISTS community_id int REFERENCES communities;
CREATE INDEX IF NOT EXISTS wall_posts ON posts(community_id,id);
CREATE TABLE IF NOT EXISTS stories (
 id serial PRIMARY KEY, author int NOT NULL REFERENCES accounts, text text NOT NULL,
 photo bytea, expires timestamptz NOT NULL DEFAULT now()+interval '24 hours'
);
CREATE INDEX IF NOT EXISTS live_stories ON stories(expires);
CREATE OR REPLACE VIEW post_access AS
 SELECT p.id AS post_id,v.viewer FROM posts p JOIN audience v ON p.author=v.author
 WHERE p.community_id IS NULL
 UNION ALL SELECT p.id,m.member_id FROM posts p JOIN memberships m USING(community_id);
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS avatar text;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS cover text;
CREATE OR REPLACE VIEW names AS
 SELECT id,trim(name||' '||surname) AS name,avatar FROM accounts;

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS public_profile boolean NOT NULL DEFAULT false;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS light_theme boolean NOT NULL DEFAULT true;
ALTER TABLE accounts ALTER COLUMN light_theme SET DEFAULT true;
CREATE INDEX IF NOT EXISTS personal_wall ON posts(author,id) WHERE community_id IS NULL;

ALTER TABLE communities ADD COLUMN IF NOT EXISTS posting text NOT NULL DEFAULT 'all'
 CHECK (posting IN ('all','staff','owner'));
CREATE TABLE IF NOT EXISTS wall_roles (
 community_id int REFERENCES communities ON DELETE CASCADE,
 user_id int REFERENCES accounts,
 role text NOT NULL CHECK (role IN ('moderator','blocked')),
 PRIMARY KEY (community_id,user_id)
);
CREATE OR REPLACE VIEW wall_permissions AS
 SELECT m.community_id,m.member_id,coalesce(r.role,'member') AS role,
 (m.member_id=c.owner_id OR (c.posting='all' AND r.role IS DISTINCT FROM 'blocked')
  OR (c.posting='staff' AND r.role IS NOT DISTINCT FROM 'moderator')) AS can_post
 FROM memberships m JOIN communities c ON c.id=m.community_id
 LEFT JOIN wall_roles r ON r.community_id=m.community_id AND r.user_id=m.member_id;
