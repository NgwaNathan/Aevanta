import { ServicePage, serviceMetadata } from "@/components/site/service-page";

export const metadata = serviceMetadata("freight");

export default function Page() {
  return <ServicePage slug="freight" />;
}
