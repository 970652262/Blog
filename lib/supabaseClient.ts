"use client";
import { createClient } from '@supabase/supabase-js';

// Browser-side Supabase client (requires env vars to be set).
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabaseClient = createClient(url, key);
