import type { ClientToServerEvents, ServerToClientEvents } from '@loopin/shared';
import type { Server } from 'socket.io';

export type TypedSocketServer = Server<ClientToServerEvents, ServerToClientEvents>;

let ioInstance: TypedSocketServer | null = null;

export function setSocketServer(io: TypedSocketServer): void {
  ioInstance = io;
}

export function getSocketServer(): TypedSocketServer | null {
  return ioInstance;
}

export function conversationRoom(conversationId: string): string {
  return `conv:${conversationId}`;
}

export function userRoom(userId: string): string {
  return `user:${userId}`;
}
