-- Apply to a Supabase project after creating the Prisma application schema.
-- This bucket is private; only the Express backend uses its secret key.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification-proofs', 'verification-proofs', false, 5242880,
        array['image/jpeg', 'image/png', 'application/pdf']::text[])
on conflict (id) do update set public = false,
                               file_size_limit = excluded.file_size_limit,
                               allowed_mime_types = excluded.allowed_mime_types;
