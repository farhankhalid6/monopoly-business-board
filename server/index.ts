import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { registerSocketHandlers } from "./rooms";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = Number(process.env.PORT || 3000);

async function main(): Promise<void> {
  const app = next({ dev, hostname, port });
  const handle = app.getRequestHandler();
  await app.prepare();

  const server = createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server(server, {
    path: "/socket.io",
    serveClient: false,
    pingInterval: 20000,
    pingTimeout: 25000,
    maxHttpBufferSize: 1e6,
  });

  registerSocketHandlers(io);

  server.listen(port, hostname, () => {
    console.log(`> Monopoly ready on http://localhost:${port} (${dev ? "development" : "production"})`);
  });

  const shutdown = () => {
    io.close();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
