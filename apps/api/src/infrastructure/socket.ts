/**
 * Socket.IO setup.
 *
 * - Redis adapter: when we run several API servers, `io.to(room).emit()` on one
 *   server also reaches sockets connected to the others.
 * - Every socket must send a valid access token:  io(url, { auth: { token } })
 * - On connect each user joins their personal room: rider:<userId> / driver:<userId>.
 *   Modules can add more rooms on connect (e.g. the rides module re-joins the
 *   ride:<rideId> room of an active ride after a phone reconnects).
 *
 * Other modules send messages through `Realtime` only (never touch `io` directly).
 */
import type { Server as HttpServer } from 'node:http';
import { createAdapter } from '@socket.io/redis-adapter';
import { SocketRooms } from '@autoride/types';
import Redis from 'ioredis';
import { Server } from 'socket.io';
import type { AuthUser } from '../common/types';
import { config } from '../config/env';
import { logger } from './logger';

/** Returns extra rooms this user should be in when their socket connects. */
export type ConnectRoomsProvider = (user: AuthUser) => Promise<string[]>;

export class Realtime {
  private io: Server | undefined;
  private readonly connectProviders: ConnectRoomsProvider[] = [];

  attach(io: Server): void {
    this.io = io;
  }

  emitToRoom(room: string, event: string, payload: unknown): void {
    this.io?.to(room).emit(event, payload);
  }

  /** Make all sockets in `fromRoom` (e.g. a user's room) join `room` — works across servers. */
  joinRoom(fromRoom: string, room: string): void {
    this.io?.in(fromRoom).socketsJoin(room);
  }

  leaveRoom(fromRoom: string, room: string): void {
    this.io?.in(fromRoom).socketsLeave(room);
  }

  /** Close every socket of this user (e.g. account blocked). */
  disconnectUser(userId: string): void {
    this.io?.in([SocketRooms.rider(userId), SocketRooms.driver(userId)]).disconnectSockets(true);
  }

  /** Modules register here to put reconnecting sockets back into their rooms. */
  onConnectJoin(provider: ConnectRoomsProvider): void {
    this.connectProviders.push(provider);
  }

  async roomsOnConnect(user: AuthUser): Promise<string[]> {
    const lists = await Promise.all(this.connectProviders.map((p) => p(user).catch(() => [])));
    return lists.flat();
  }
}

export interface SocketServerHandle {
  io: Server;
  close(): Promise<void>;
}

export async function createSocketServer(
  httpServer: HttpServer,
  verifyAccessToken: (token: string) => Promise<AuthUser>,
  realtime: Realtime,
): Promise<SocketServerHandle> {
  const pubClient = new Redis(config.redisUrl, { lazyConnect: true });
  const subClient = pubClient.duplicate();
  await Promise.all([pubClient.connect(), subClient.connect()]);

  const io = new Server(httpServer, {
    cors: { origin: config.corsOrigins },
    adapter: createAdapter(pubClient, subClient, { key: 'sio' }),
    // Slow networks: allow longer gaps before treating a phone as disconnected.
    pingInterval: 25_000,
    pingTimeout: 30_000,
    // A phone that drops for < 2 min gets missed room events when it reconnects.
    // skipMiddlewares: false = the token is checked again even on a quick reconnect
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60_000, skipMiddlewares: false },
  });

  // Runs before 'connection': reject sockets without a valid token.
  io.use((socket, next) => {
    const token = (socket.handshake.auth as { token?: unknown }).token;
    if (typeof token !== 'string') {
      next(new Error('UNAUTHORIZED'));
      return;
    }
    verifyAccessToken(token)
      .then((user) => {
        socket.data.user = user;
        next();
      })
      .catch(() => next(new Error('UNAUTHORIZED')));
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as AuthUser;
    const rooms: string[] = [];
    if (user.roles.includes('RIDER')) rooms.push(SocketRooms.rider(user.id));
    if (user.roles.includes('DRIVER')) rooms.push(SocketRooms.driver(user.id));
    void socket.join(rooms);
    void realtime.roomsOnConnect(user).then((extra) => extra.length > 0 && socket.join(extra));
    logger.debug({ userId: user.id }, 'socket connected');
  });

  realtime.attach(io);

  return {
    io,
    async close() {
      await io.close();
      await Promise.all([pubClient.quit(), subClient.quit()]).catch(() => undefined);
    },
  };
}
