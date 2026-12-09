import { ServicePage, serviceMetadata } from "@/components/site/service-page";

export const metadata = serviceMetadata("business");

export default function Page() {
  return <ServicePage slug="business" />;
}
