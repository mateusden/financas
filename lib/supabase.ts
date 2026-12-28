import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
// Só a chave pública vai para o navegador; quem protege os dados é o RLS.
export const supabase = url && key ? createClient(url, key) : null;
