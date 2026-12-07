import { CORE_SERVICES } from "./coreServices";
import { ENQUIRY_SERVICES } from "./enquiryServices";
import type { ServiceDefinition } from "./types";

export type { ServiceDefinition, ServiceFaq, ServiceConceptItem, ServiceTier } from "./types";
export { CORE_SERVICES } from "./coreServices";
export { ENQUIRY_SERVICES } from "./enquiryServices";

export const ALL_SERVICES: ServiceDefinition[] = [
  ...CORE_SERVICES,
  ...ENQUIRY_SERVICES,
];

export function getServiceBySlug(slug: string): ServiceDefinition | undefined {
  return ALL_SERVICES.find((service) => service.slug === slug);
}
