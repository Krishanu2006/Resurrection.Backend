import { httpServerHandler } from "cloudflare:node";
import app from "./app.js";
import { setWorkerEnvironment } from "./config/env.js";

const server = app.listen(8787);
const expressHandler = httpServerHandler(server);

export default {
  fetch(request, bindings, context) {
    setWorkerEnvironment(bindings);
    return expressHandler.fetch(request, bindings, context);
  }
};
