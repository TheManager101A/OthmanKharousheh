import { redirect } from "next/navigation";

export default async function NewTicket({ searchParams }: { searchParams: Promise<{ order?: string; customer?: string }> }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  if (sp.order) q.set("order", sp.order);
  if (sp.customer) q.set("customer", sp.customer);
  redirect(`/support${q.size ? `?${q}` : ""}`);
}
