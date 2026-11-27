import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, SESSION_COOKIE, sessionSecret } from "./session";

/** Segunda línea de defensa además del proxy. */
export async function requireSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await readSession(sessionSecret(), token))) redirect("/login");
}
