
const requiredEnvironmentVariables = [
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY"
];

const environmentNames = {
  port: "PORT",
  nodeEnv: "NODE_ENV",
  supabaseUrl: "SUPABASE_URL",
  supabasePublishableKey: "SUPABASE_PUBLISHABLE_KEY",
  supabaseSecretKey: "SUPABASE_SECRET_KEY",
  frontendUrl: "FRONTEND_URL",
  resendApiKey: "RESEND_API_KEY",
  resendFromEmail: "RESEND_FROM_EMAIL",
  adminEmail: "ADMIN_EMAIL",
  adminPassword: "ADMIN_PASSWORD",
  adminTokenSecret: "ADMIN_TOKEN_SECRET"
};

let workerBindings = {};
const overrides = new Map();

const readEnvironmentVariable = (name, fallback = "") => {
  if (overrides.has(name)) return overrides.get(name);
  if (Object.hasOwn(workerBindings, name)) return workerBindings[name] ?? fallback;

  const value = typeof process === "undefined" ? undefined : process.env?.[name];
  return value ?? fallback;
};

const config = {
  port: () => Number(readEnvironmentVariable("PORT")) || 5000,
  nodeEnv: () => readEnvironmentVariable("NODE_ENV", "development"),
  supabaseUrl: () => readEnvironmentVariable("SUPABASE_URL").replace(/\/rest\/v1\/?$/, ""),
  supabasePublishableKey: () => readEnvironmentVariable("SUPABASE_PUBLISHABLE_KEY"),
  supabaseSecretKey: () => readEnvironmentVariable("SUPABASE_SECRET_KEY"),
  frontendUrl: () => readEnvironmentVariable("FRONTEND_URL", "http://localhost:3000"),
  resendApiKey: () => readEnvironmentVariable("RESEND_API_KEY"),
  resendFromEmail: () => readEnvironmentVariable("RESEND_FROM_EMAIL"),
  adminEmail: () => readEnvironmentVariable("ADMIN_EMAIL"),
  adminPassword: () => readEnvironmentVariable("ADMIN_PASSWORD"),
  adminTokenSecret: () => readEnvironmentVariable("ADMIN_TOKEN_SECRET")
};

export const env = new Proxy({}, {
  get(_target, property) {
    return typeof property === "string" ? config[property]?.() : undefined;
  },
  set(_target, property, value) {
    if (typeof property !== "string" || !environmentNames[property]) return false;
    overrides.set(environmentNames[property], value);
    return true;
  }
});

export const setWorkerEnvironment = (bindings) => {
  workerBindings = bindings ?? {};
};

export const assertRequiredEnvironment = () => {
  const missing = requiredEnvironmentVariables.filter(
    (name) => !readEnvironmentVariable(name)
  );
  if (missing.length > 0) {
    throw new Error(`Missing environment variable: ${missing.join(", ")}`);
  }
};
