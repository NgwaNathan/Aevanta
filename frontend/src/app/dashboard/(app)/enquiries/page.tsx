import type { Metadata } from "next";
import { Enquiries } from "@/components/dashboard/enquiries";

export const metadata: Metadata = { title: "Enquiries" };

export default function EnquiriesPage() {
  return <Enquiries />;
}
