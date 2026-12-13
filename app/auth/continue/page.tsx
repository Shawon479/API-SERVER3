import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AuthContinuePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/auth");
  redirect(profile.role === "admin" ? "/admin" : "/dashboard");
}
