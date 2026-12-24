
import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

const createSupabaseProxy = (keyName) => {
  let cachedClient;
  let cachedUrl;
  let cachedKey;

  return new Proxy({}, {
    get(_target, property) {
      const url = env.supabaseUrl;
      const key = env[keyName];
      if (!url || !key) {
        throw new Error(`Missing Supabase configuration: ${keyName}`);
      }

      if (!cachedClient || cachedUrl !== url || cachedKey !== key) {
        cachedUrl = url;
        cachedKey = key;
        cachedClient = createClient(url, key, {
          auth: {
            autoRefreshToken: false,
            persistSession: false,
            detectSessionInUrl: false
          }
        });
      }

      const value = Reflect.get(cachedClient, property, cachedClient);
      return typeof value === "function" ? value.bind(cachedClient) : value;
    }
  });
};

export const supabase = createSupabaseProxy("supabasePublishableKey");
export const supabaseAdmin = createSupabaseProxy("supabaseSecretKey");
