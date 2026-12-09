"use client";

import { useSearchParams } from "next/navigation";
import { ContactForm } from "./contact-form";

/** Pre-selects the topic from ?topic= (e.g. links from the Business menu). */
export function ContactFormWithTopic() {
  const topic = useSearchParams().get("topic") ?? undefined;
  return <ContactForm key={topic ?? "general"} defaultTopic={topic} />;
}
