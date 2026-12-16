import { redirect } from "next/navigation";
import { getMe, landing } from "@/lib/auth";

export default async function Home() {
  const me = await getMe();
  redirect(me ? landing(me) : "/login");
}
