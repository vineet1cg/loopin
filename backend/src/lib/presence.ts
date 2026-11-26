// Tracks active Socket.IO connections per userId for real-time online presence.
const activeSockets = new Map<string, Set<string>>();

export function addUserSocket(userId: string, socketId: string): boolean {
  let sockets = activeSockets.get(userId);
  const wasOffline = !sockets || sockets.size === 0;
  if (!sockets) {
    sockets = new Set<string>();
    activeSockets.set(userId, sockets);
  }
  sockets.add(socketId);
  return wasOffline;
}

export function removeUserSocket(userId: string, socketId: string): boolean {
  const sockets = activeSockets.get(userId);
  if (!sockets) return false;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    activeSockets.delete(userId);
    return true; // became offline
  }
  return false;
}

export function isUserOnline(userId: string): boolean {
  const sockets = activeSockets.get(userId);
  return Boolean(sockets && sockets.size > 0);
}

export function clearPresenceForTests(): void {
  activeSockets.clear();
}
