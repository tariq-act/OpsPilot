import type { Metadata } from "next";
import { CustomerPortal } from "@/components/customer-portal/customer-portal";

export const metadata: Metadata = {
  title: "Customer portal",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PortalPage() {
  return <CustomerPortal />;
}
