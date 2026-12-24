
import dotenv from "dotenv";

dotenv.config();

const [{ default: app }, { assertRequiredEnvironment, env }] = await Promise.all([
  import("./app.js"),
  import("./config/env.js")
]);

assertRequiredEnvironment();

app.listen(env.port, () => {
  console.log(`Server running on http://localhost:${env.port}`);
});
