from supabase import create_client, Client
from config import SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

# Client using the anonymous key -- used for user-context requests
# where the caller's JWT is set via headers to enforce RLS
supabase_client: Client = create_client(SUPABASE_URL, SUPABASE_ANON_KEY)

# Admin client using the service role key -- bypasses RLS
# Used for operations that need elevated privileges (e.g. storage uploads,
# admin queries, report generation)
supabase_admin: Client = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
