import { randomUUID } from "node:crypto";
import { newSession, type Session } from "../domain/session";
import { AppError } from "../lib/errors";

/**
 * Sessions live in memory only and expire after a period of inactivity, which also deletes
 * the answers. Nothing an applicant says or fills in is written to disk.
 */
export class SessionStore {
  private readonly sessions = new Map<string, Session>();
  private sweeper: NodeJS.Timeout | undefined;

  constructor(
    private readonly ttlMs: number,
    private readonly clock: () => number = Date.now,
  ) {}

  /** Starts the periodic cleanup. Not started in tests. */
  startSweeping(everyMs = 60_000) {
    this.sweeper = setInterval(() => this.sweep(), everyMs);
    this.sweeper.unref();
  }

  stopSweeping() {
    clearInterval(this.sweeper);
  }

  create(): Session {
    const session = newSession(randomUUID(), this.clock());
    this.sessions.set(session.id, session);
    return session;
  }

  /** Returns the session, or throws 404 if it never existed or has expired. */
  require(id: string): Session {
    const session = this.sessions.get(id);
    if (!session || this.clock() - session.updatedAt > this.ttlMs) {
      this.sessions.delete(id);
      throw AppError.notFound("session_not_found", "This session has expired. Please start again.");
    }
    return session;
  }

  touch(session: Session) {
    session.updatedAt = this.clock();
  }

  delete(id: string): boolean {
    return this.sessions.delete(id);
  }

  get size(): number {
    return this.sessions.size;
  }

  sweep() {
    const now = this.clock();
    for (const [id, session] of this.sessions) {
      if (now - session.updatedAt > this.ttlMs) this.sessions.delete(id);
    }
  }
}
