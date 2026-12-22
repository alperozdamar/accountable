// The one Supabase client. The settings are put in at build time by vite.config.ts.
import { createClient } from "@supabase/supabase-js";

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_PUBLISHABLE_KEY__: string;

export const supabase = createClient(__SUPABASE_URL__, __SUPABASE_PUBLISHABLE_KEY__);
