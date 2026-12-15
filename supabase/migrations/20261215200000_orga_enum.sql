-- New group role "orga" (organisers). Kept in its own migration because a new
-- enum value cannot be used in the transaction that creates it.
alter type public.group_role add value if not exists 'orga';
