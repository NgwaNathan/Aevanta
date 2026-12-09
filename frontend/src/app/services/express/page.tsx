import { ServicePage, serviceMetadata } from "@/components/site/service-page";

export const metadata = serviceMetadata("express");

export default function Page() {
  return <ServicePage slug="express" />;
}
