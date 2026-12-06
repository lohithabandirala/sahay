import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readConfig } from "@/infrastructure/config";
import {
  SESSION_COOKIE,
  verifySession,
  type SessionPayload,
} from "@/security/session";

export async function currentSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const config = readConfig();
  if (config.sessionSecret.length < 32) return null;
  return verifySession(jar.get(SESSION_COOKIE)?.value, config.sessionSecret);
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await currentSession();
  if (!session) redirect("/login");
  return session;
}
