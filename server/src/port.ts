import net from "node:net";
import dgram from "node:dgram";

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

/** Same check for UDP ports (Bedrock Dedicated Server uses UDP). */
export function checkPortUdp(port: number): Promise<PortCheck> {
  return new Promise((resolve) => {
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      resolve({ port, free: false, message: "Le port doit être entre 1 et 65535." });
      return;
    }
    const socket = dgram.createSocket({ type: "udp4", reuseAddr: false });
    socket.unref();
    socket.once("error", (err: NodeJS.ErrnoException) => {
      try {
        socket.close();
      } catch {
        /* already closed */
      }
      let message = `Le port UDP ${port} est déjà utilisé.`;
      if (err.code === "EACCES") message = `Le port UDP ${port} est réservé par le système.`;
      resolve({ port, free: false, message });
    });
    socket.bind({ port, address: "0.0.0.0", exclusive: true }, () => {
      socket.close(() => resolve({ port, free: true, message: `Le port UDP ${port} est libre.` }));
    });
  });
}
