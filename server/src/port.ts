import net from "node:net";

export type PortCheck = {
  port: number;
  free: boolean;
  message: string;
};

/** Try to listen on the port on all interfaces. If it fails, the port is taken. */
export function checkPort(port: number): Promise<PortCheck> {
  return new Promise((resolve) => {
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      resolve({ port, free: false, message: "Le port doit être entre 1 et 65535." });
      return;
    }
    const server = net.createServer();
    server.unref();
    server.once("error", (err: NodeJS.ErrnoException) => {
      const free = false;
      let message = `Le port ${port} est déjà utilisé.`;
      if (err.code === "EACCES") message = `Le port ${port} est réservé par le système.`;
      resolve({ port, free, message });
    });
    server.once("listening", () => {
      server.close(() => resolve({ port, free: true, message: `Le port ${port} est libre.` }));
    });
    server.listen({ port, host: "0.0.0.0", exclusive: true });
  });
}
