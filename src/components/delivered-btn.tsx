"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { orderDelivered } from "@/app/(app)/delivery/actions";

/** تم تسليم الطلبية للزبون. */
export function DeliveredBtn({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn sm gold" disabled={pending}
      onClick={() => { if (!confirm("الطلبية انسلّمت للزبون؟")) return; start(async () => { const r = await orderDelivered(orderId); if (r.error) alert(r.error); router.refresh(); }); }}>
      {pending ? "…" : "✓ تم التسليم"}
    </button>
  );
}
