import { Request, Response } from 'express';

export class SseManager {
  private static clients = new Map<string, Set<Response>>();
  private static heartbeatTimer: NodeJS.Timeout | null = null;
  private static readonly MAX_CONNECTIONS_PER_USER = 5;

  private static ensureHeartbeatRunning(): void {
    if (this.heartbeatTimer) return;

    this.heartbeatTimer = setInterval(() => {
      if (this.clients.size === 0) {
        if (this.heartbeatTimer) {
          clearInterval(this.heartbeatTimer);
          this.heartbeatTimer = null;
        }
        return;
      }

      const timestamp = new Date().toISOString();
      for (const [userId, userResponses] of this.clients.entries()) {
        for (const res of Array.from(userResponses)) {
          try {
            res.write(`: keep-alive ${timestamp}\n\n`);
          } catch {
            this.removeClient(userId, res);
          }
        }
      }
    }, 25000);
  }

  static addClient(req: Request, res: Response, userId: string, initialPayload?: unknown): void {
    // Set SSE headers & disable response buffering
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    if (!this.clients.has(userId)) {
      this.clients.set(userId, new Set());
    }
    const userSet = this.clients.get(userId)!;
    while (userSet.size >= this.MAX_CONNECTIONS_PER_USER) {
      const oldestRes = userSet.values().next().value;
      if (!oldestRes) break;
      userSet.delete(oldestRes);
      try {
        oldestRes.end();
      } catch {
        // Ignore already closed socket
      }
    }
    userSet.add(res);
    this.ensureHeartbeatRunning();

    // Send retry interval and initial connected event
    res.write('retry: 3000\n');
    this.writeEvent(userId, res, 'connected', {
      status: 'CONNECTED',
      user_id: userId,
      connected_at: new Date().toISOString(),
      ...(initialPayload && typeof initialPayload === 'object' ? initialPayload : {})
    });

    // Remove client on connection close
    req.on('close', () => {
      this.removeClient(userId, res);
    });
  }

  static removeClient(userId: string, res: Response): void {
    const userResponses = this.clients.get(userId);
    if (!userResponses) return;

    userResponses.delete(res);
    if (userResponses.size === 0) {
      this.clients.delete(userId);
    }
  }

  private static writeEvent(userId: string, res: Response, eventName: string, payload: unknown): void {
    try {
      const serialized = JSON.stringify(payload);
      res.write(`event: ${eventName}\ndata: ${serialized}\n\n`);
    } catch {
      this.removeClient(userId, res);
    }
  }

  static emitToUser(userId: string, eventName: string, payload: unknown): void {
    const userResponses = this.clients.get(userId);
    if (!userResponses || userResponses.size === 0) return;

    for (const res of Array.from(userResponses)) {
      this.writeEvent(userId, res, eventName, payload);
    }
  }

  static emitToUsers(userIds: string[], eventName: string, payload: unknown): void {
    const uniqueUserIds = Array.from(new Set(userIds));
    for (const uid of uniqueUserIds) {
      this.emitToUser(uid, eventName, payload);
    }
  }

  static closeAll(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const [, userResponses] of this.clients.entries()) {
      for (const res of userResponses) {
        try {
          res.end();
        } catch {
          // Ignore already closed socket
        }
      }
    }
    this.clients.clear();
  }

  static getActiveStats(): { online_users: number; total_connections: number } {
    let totalConnections = 0;
    for (const [, set] of this.clients.entries()) {
      totalConnections += set.size;
    }
    return {
      online_users: this.clients.size,
      total_connections: totalConnections
    };
  }
}

export default SseManager;
