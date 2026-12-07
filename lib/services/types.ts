export type ServiceTier = "core" | "enquiry";

export interface ServiceFaq {
  question: string;
  answer: string;
}

export interface ServiceConceptItem {
  title: string;
  caption: string;
  imageSrc: string;
  imageAlt: string;
}

export interface ServiceDefinition {
  slug: string;
  tier: ServiceTier;
  name: string;
  eyebrow: string;
  h1: string;
  seoTitle: string;
  metaDescription: string;
  shortSummary: string;
  intro: string;
  feasibilityNote?: string;
  heroImage: string;
  heroImageAlt: string;
  heroIsIllustrative: boolean;
  applications: string[];
  materials: string[];
  finishes: string[];
  customisation: string[];
  customerRequirements: string[];
  manufacturingApproach: string;
  concepts: ServiceConceptItem[];
  relatedSlugs: string[];
  faqs: ServiceFaq[];
  catalogueLink?: {
    label: string;
    href: string;
  };
}
