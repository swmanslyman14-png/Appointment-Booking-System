-- Link identities without changing existing booking identifiers or deleting legacy data.
ALTER TABLE public.users ADD COLUMN auth_id UUID;
CREATE UNIQUE INDEX users_auth_id_key ON public.users(auth_id);
ALTER TABLE public.users ALTER COLUMN password_hash DROP NOT NULL;
-- Access is mediated by the Express API and Prisma. Deny direct Data API access.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.specialties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointment_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
