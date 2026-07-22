import { createServer } from "./server.js";
import { env } from "./env.js";

const app = createServer();

app.listen(env.PORT, () => {
  console.log(`facilitator: listening on :${env.PORT}`);
});
