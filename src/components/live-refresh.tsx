"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { browserDb } from "@/lib/supabase/client";

const TABLES = ["kh_orders", "kh_order_fabrics", "kh_order_items", "kh_order_notes", "kh_order_edits", "kh_order_depts", "kh_payments", "kh_shipments",
  "kh_shipment_orders", "kh_tickets", "kh_ticket_updates", "kh_purchases", "kh_expenses", "kh_cheques", "kh_sales", "kh_customers", "kh_suppliers",
  "kh_tasks", "kh_employees", "kh_attendance", "kh_journal"];

/** أي تعديل على البيانات من أي مستخدم بيحدّث الصفحة لحالها. ما بيحدّث وإنت بتكتب بخانة أو فاتح رسم، بيستنى لما تخلص. */
export function LiveRefresh() {
  const router = useRouter();
  const due = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const busy = () => {
      const a = document.activeElement as HTMLElement | null;
      // بيستنى بس إذا المستخدم بيكتب نص (مش قوائم الاختيار ولا مربعات الصح)
      const typing = a && (a.isContentEditable || a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "range", "color", "file"].includes((a as HTMLInputElement).type)));
      if (typing) return true;
      if (document.querySelector("dialog[open], .modal, .draw-pad, canvas:hover")) return true;
      return document.hidden;
    };
    const run = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        if (busy()) { due.current = true; return; }
        due.current = false;
        router.refresh();
      }, 600);
    };
    const resume = () => { if (due.current) run(); };

    const sb = browserDb();
    let ch = sb.channel("kh-live");
    TABLES.forEach((t) => { ch = ch.on("postgres_changes", { event: "*", schema: "public", table: t }, run); });
    ch.subscribe();
    document.addEventListener("focusout", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("focusout", resume);
      document.removeEventListener("visibilitychange", resume);
      sb.removeChannel(ch);
    };
  }, [router]);
  return null;
}
