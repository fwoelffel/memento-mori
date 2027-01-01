import { serve } from "./serve.ts";

// node src/server/main.ts [folder of life.json] [port], from the folder that holds dist/
const [folder = "/data", port = "8080"] = process.argv.slice(2);

const server = await serve({ dist: "dist", folder, port: Number(port) });
console.log(`Memento Mori is listening on port ${port}, with its life in ${folder}.`);

// Docker's stop: lets a write in progress finish.
process.on("SIGTERM", () => server.close());
process.on("SIGINT", () => server.close());
