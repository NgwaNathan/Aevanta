import { ServicePage, serviceMetadata } from "@/components/site/service-page";

export const metadata = serviceMetadata("international");

export default function Page() {
  return <ServicePage slug="international" />;
}
