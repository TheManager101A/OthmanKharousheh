import { redirect } from "next/navigation";

/** مخزن الشركة صار جزء من المنجرة. */
export default function OldWarehouse() {
  redirect("/production/materials");
}
