"use server";

import { cookies } from "next/headers";
import { SPACE_COOKIE, toSpace } from "@/lib/space";

export async function setSpace(space: string) {
  const store = await cookies();
  store.set(SPACE_COOKIE, toSpace(space), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
