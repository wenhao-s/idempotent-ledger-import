// Deliberately bad: the Supabase client outside the repository.
import { createClient } from "@supabase/supabase-js";

export const client = createClient("http://localhost", "anon");
