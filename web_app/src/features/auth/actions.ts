"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { database } from "@/lib/supabase";
export async function signIn(_: { error: string }, form: FormData) {
  const parsed = z
    .object({ email: z.email(), password: z.string().min(1).max(500) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Enter your email and password." };
  const client = await database();
  const { error } = await client.auth.signInWithPassword(parsed.data);
  if (error)
    return {
      error: "Sign-in failed. Check your credentials or try again later.",
    };
  redirect("/");
}
export async function signOut() {
  const client = await database();
  await client.auth.signOut();
  redirect("/");
}
