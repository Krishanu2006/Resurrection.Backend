import { supabaseAdmin } from "../../config/supabase.js";

export const createHealthService = (databaseClient = supabaseAdmin) => ({
  async checkSupabase() {
    const { error } = await databaseClient
      .from("users")
      .select("id")
      .limit(1);

    if (error) throw error;
  }
});

export const healthService = createHealthService();
