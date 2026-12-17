import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { REMEMBER_COOKIE, sessionOptions } from "@/lib/session";

/** Per-request Supabase client carrying the signed-in staff session (cookies). RLS does the authorization. */
export async function db(opts?: { remember?: boolean }) {
  const store = await cookies();
  const remember = opts?.remember ?? store.get(REMEMBER_COOKIE)?.value === "1";
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, sessionOptions(options, remember)));
        } catch {
          /* called from a Server Component: the proxy refreshes the session */
        }
      },
    },
  });
}
