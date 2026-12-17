
import express from "express";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 5001;

app.use(express.json());

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      flowType: "pkce",
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false
    }
  }
);

// Step 1: Initiate GitHub OAuth.
app.get("/login", async (req, res) => {
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `http://localhost:${PORT}/auth/callback`,
        skipBrowserRedirect: true
      }
    });

    if (error) throw error;

    return res.redirect(data.url);
  } catch (error) {
    console.error("OAuth initiation error:", error.message);
    return res.status(500).send("Unable to initiate GitHub login.");
  }
});

// Step 2: Handle the OAuth callback.
app.get("/auth/callback", async (req, res) => {
  try {
    const { code, error, error_description: errorDescription } = req.query;

    if (error) {
      return res.status(400).send(
        `GitHub authorization failed: ${errorDescription || error}`
      );
    }

    if (!code) {
      return res.status(400).send("Authorization code is missing.");
    }

    const { data, error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) throw exchangeError;

    const accessToken = data.session?.access_token;

    if (!accessToken) {
      throw new Error("Supabase session was not created.");
    }

    // Step 3: Send the access token to the Express backend.
    const response = await fetch(
      "http://localhost:5000/api/auth/oauth/session",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ accessToken })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Backend authentication failed.");
    }

    console.log("\nGitHub OAuth successful.");
    console.log("Backend response:", JSON.stringify(result, null, 2));

    // Do not expose the access token in the browser response.
    return res.send(`
      <h2>GitHub OAuth Test Successful</h2>
      <p>Supabase authentication completed.</p>
      <p>Backend authentication completed.</p>
      <p>Check your terminal for the backend response.</p>
      <p>Profile completion required: ${result.data.profileCompletionRequired}</p>
    `);
  } catch (error) {
    console.error("OAuth callback error:", error.message);
    return res.status(500).send("OAuth callback processing failed. Check terminal.");
  }
});

app.listen(PORT, () => {
  console.log(`GitHub OAuth test server running at http://localhost:${PORT}`);
  console.log(`Open http://localhost:${PORT}/login to begin.`);
});
