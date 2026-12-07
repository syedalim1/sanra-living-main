"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, FileUp, MessageSquare, Trash2 } from "lucide-react";
import { trackEvent } from "@/lib/analytics";

const CUSTOMER_TYPES = [
  "Architect",
  "Interior Designer",
  "Contractor",
  "Business",
  "Individual",
] as const;

const PROJECT_TYPES = [
  "Commercial Interior",
  "Hospitality / Restaurant / Cafe",
  "Retail Showroom",
  "Residential Interior",
  "Office / Workplace",
  "Institutional / Campus / Canteen",
  "OEM / Furniture Brand Run",
  "Other Custom Project",
];

const FABRICATION_SERVICES = [
  "Custom Metal Fabrication",
  "Architectural Interior Metalwork",
  "Custom Steel Furniture Manufacturing",
  "Mild Steel Fabrication",
  "Stainless Steel Fabrication",
  "Custom Table Bases & Furniture Frames",
  "Commercial Furniture Manufacturing",
  "Decorative Metal Partitions",
  "Metal Shelving & Display Frames",
  "Retail Display Fixtures",
  "Custom Console & Counter Frames",
  "OEM Metal Furniture Manufacturing",
  "Metal Components for Interior Projects",
];

const MATERIAL_OPTIONS = [
  "Mild Steel (MS)",
  "Stainless Steel (SS)",
  "MS + Granite / Wood",
  "SS + Granite / Wood",
  "Need Material Guidance",
];

const BUDGET_RANGES = [
  "Under ₹50,000",
  "₹50,000 – ₹2,00,000",
  "₹2,00,000 – ₹5,00,000",
  "₹5,00,000 – ₹15,00,000",
  "₹15,00,000+",
  "To be quoted from BOQ / Drawings",
];

const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "dwg",
  "dxf",
  "skp",
  "xlsx",
  "csv",
]);

function makeSubmissionToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `tok-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function ProjectQuoteWizard({
  defaultService = "",
}: {
  defaultService?: string;
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [startedTracked, setStartedTracked] = useState(false);
  const [submissionToken] = useState<string>(makeSubmissionToken);

  // Step 1: Customer info
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [customerType, setCustomerType] = useState<(typeof CUSTOMER_TYPES)[number]>("Architect");

  // Step 2: Project info
  const [projectName, setProjectName] = useState("");
  const [projectLocation, setProjectLocation] = useState("");
  const [projectType, setProjectType] = useState(PROJECT_TYPES[0]);
  const [fabricationService, setFabricationService] = useState(
    FABRICATION_SERVICES.includes(defaultService) ? defaultService : FABRICATION_SERVICES[0]
  );
  const [material, setMaterial] = useState(MATERIAL_OPTIONS[0]);
  const [dimensions, setDimensions] = useState("");
  const [quantity, setQuantity] = useState("");
  const [finishRequirements, setFinishRequirements] = useState("");
  const [budgetRange, setBudgetRange] = useState(BUDGET_RANGES[5]);
  const [deliveryDate, setDeliveryDate] = useState("");

  // Step 3: Technical requirements
  const [files, setFiles] = useState<File[]>([]);
  const [additionalInstructions, setAdditionalInstructions] = useState("");

  // Step 4: Consent
  const [contactConsent, setContactConsent] = useState(false);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [website, setWebsite] = useState("");

  // Attribution
  const [leadSource, setLeadSource] = useState("/request-project-quote");
  const [utm, setUtm] = useState({
    utmSource: "",
    utmMedium: "",
    utmCampaign: "",
    utmTerm: "",
    utmContent: "",
  });

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    enquiryRef: string;
    whatsappUrl: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refSource = params.get("source") || document.referrer || "/request-project-quote";
    setLeadSource(refSource.slice(0, 200));
    setUtm({
      utmSource: params.get("utm_source") ?? "",
      utmMedium: params.get("utm_medium") ?? "",
      utmCampaign: params.get("utm_campaign") ?? "",
      utmTerm: params.get("utm_term") ?? "",
      utmContent: params.get("utm_content") ?? "",
    });
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const incoming = Array.from(e.target.files ?? []);
    if (!incoming.length) return;

    const merged = [...files];
    for (const file of incoming) {
      if (merged.length >= 5) {
        setError("Maximum 5 files can be attached per enquiry.");
        break;
      }
      const ext = file.name.toLowerCase().split(".").pop() ?? "";
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        setError(
          `File "${file.name}" is not a supported format. Allowed: PDF, JPG, PNG, WebP, DWG, DXF, SKP, XLSX, CSV.`
        );
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError(`File "${file.name}" exceeds the 10 MB limit.`);
        continue;
      }
      merged.push(file);
    }
    setFiles(merged);
    e.target.value = "";
  }

  function validateStep(current: 1 | 2 | 3 | 4): boolean {
    setError(null);
    if (current === 1) {
      if (name.trim().length < 2) {
        setError("Please enter your name.");
        return false;
      }
      const digits = phone.replace(/\D/g, "").slice(-10);
      if (!/^[6-9]\d{9}$/.test(digits)) {
        setError("Please enter a valid 10-digit Indian mobile number.");
        return false;
      }
    }
    if (current === 2) {
      if (projectName.trim().length < 2) {
        setError("Please enter a project name or reference.");
        return false;
      }
      if (projectLocation.trim().length < 2) {
        setError("Please enter the project city / location.");
        return false;
      }
    }
    return true;
  }

  function nextStep() {
    if (!validateStep(step)) return;
    if (!startedTracked) {
      trackEvent("project_enquiry_started", { customer_type: customerType });
      setStartedTracked(true);
    }
    if (step < 4) setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!contactConsent || !privacyAcknowledged) {
      setError("Please confirm contact consent and privacy acknowledgement before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("submissionToken", submissionToken);
      fd.append("name", name.trim());
      fd.append("company", company.trim());
      fd.append("phone", phone.replace(/\D/g, "").slice(-10));
      fd.append("email", email.trim());
      fd.append("customerType", customerType);
      fd.append("projectName", projectName.trim());
      fd.append("projectLocation", projectLocation.trim());
      fd.append("projectType", projectType);
      fd.append("fabricationService", fabricationService);
      fd.append("material", material);
      fd.append("dimensions", dimensions.trim());
      fd.append("quantity", quantity.trim());
      fd.append("finishRequirements", finishRequirements.trim());
      fd.append("budgetRange", budgetRange);
      fd.append("deliveryDate", deliveryDate);
      fd.append("additionalInstructions", additionalInstructions.trim());
      fd.append("contactConsent", String(contactConsent));
      fd.append("privacyAcknowledged", String(privacyAcknowledged));
      fd.append("leadSource", leadSource);
      fd.append("utmSource", utm.utmSource);
      fd.append("utmMedium", utm.utmMedium);
      fd.append("utmCampaign", utm.utmCampaign);
      fd.append("utmTerm", utm.utmTerm);
      fd.append("utmContent", utm.utmContent);
      fd.append("website", website);
      for (const file of files) {
        fd.append("files", file);
      }

      const res = await fetch("/api/b2b/project-enquiry", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to submit your enquiry.");
      } else {
        setConfirmed({
          enquiryRef: data.enquiryRef,
          whatsappUrl: data.whatsappUrl,
          message: data.message,
        });
        trackEvent("project_enquiry_submitted", {
          customer_type: customerType,
          project_type: projectType,
          fabrication_service: fabricationService,
        });
      }
    } catch {
      setError("Network error while submitting your enquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <div className="border border-[var(--ink)] bg-[var(--ivory)] p-6 sm:p-10 space-y-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[var(--rust)] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="sanra-label">Enquiry Confirmed</p>
            <h2 className="sanra-h3 mt-1">Reference: {confirmed.enquiryRef}</h2>
            <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
              {confirmed.message} Please save your reference number{" "}
              <strong className="text-[var(--ink)]">{confirmed.enquiryRef}</strong> for follow-up.
            </p>
          </div>
        </div>

        <div className="sanra-actions pt-2">
          {confirmed.whatsappUrl && (
            <a
              href={confirmed.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sanra-button sanra-button--rust"
            >
              <MessageSquare size={15} aria-hidden="true" />
              Send Summary to WhatsApp Desk
            </a>
          )}
          <Link href="/services" className="sanra-button sanra-button--outline">
            Explore Fabrication Services
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="border border-[var(--line)] bg-[var(--chalk)] p-6 sm:p-10">
      {/* Stepper Header */}
      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-8 mb-8 border-b border-[var(--line)]">
        {[
          { num: 1, title: "Customer Info" },
          { num: 2, title: "Project Scope" },
          { num: 3, title: "Drawings & BOQ" },
          { num: 4, title: "Review & Submit" },
        ].map((item) => {
          const active = step === item.num;
          const done = step > item.num;
          return (
            <li
              key={item.num}
              className={`border-t-2 pt-3 ${
                active
                  ? "border-[var(--rust)] text-[var(--ink)]"
                  : done
                    ? "border-[var(--ink)] text-[var(--ink)]"
                    : "border-[var(--line)] text-[var(--muted)]"
              }`}
            >
              <span className="block text-[10px] font-bold uppercase tracking-widest">
                Step 0{item.num}
              </span>
              <span className="text-xs sm:text-sm font-semibold">{item.title}</span>
            </li>
          );
        })}
      </ol>

      <form onSubmit={handleSubmit} className="sanra-form">
        {/* Honeypot */}
        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          className="hidden"
          aria-hidden="true"
        />

        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="sanra-form-row">
              <div className="sanra-field">
                <label htmlFor="pq-name">Full Name *</label>
                <input
                  id="pq-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                />
              </div>
              <div className="sanra-field">
                <label htmlFor="pq-company">Company / Studio Name</label>
                <input
                  id="pq-company"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Studio, contractor, or business name"
                />
              </div>
            </div>

            <div className="sanra-form-row">
              <div className="sanra-field">
                <label htmlFor="pq-phone">Phone / WhatsApp (10 digits) *</label>
                <input
                  id="pq-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                />
              </div>
              <div className="sanra-field">
                <label htmlFor="pq-email">Email Address</label>
                <input
                  id="pq-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                />
              </div>
            </div>

            <div className="sanra-field">
              <label htmlFor="pq-customer-type">Customer Type *</label>
              <select
                id="pq-customer-type"
                value={customerType}
                onChange={(e) =>
                  setCustomerType(e.target.value as (typeof CUSTOMER_TYPES)[number])
                }
              >
                {CUSTOMER_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="sanra-form-row">
              <div className="sanra-field">
                <label htmlFor="pq-project-name">Project Name / Reference *</label>
                <input
                  id="pq-project-name"
                  type="text"
                  required
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Boutique Cafe Fit-Out, RS Puram"
                />
              </div>
              <div className="sanra-field">
                <label htmlFor="pq-location">Project City / Location *</label>
                <input
                  id="pq-location"
                  type="text"
                  required
                  value={projectLocation}
                  onChange={(e) => setProjectLocation(e.target.value)}
                  placeholder="e.g. Coimbatore, Chennai, Bengaluru"
                />
              </div>
            </div>

            <div className="sanra-form-row">
              <div className="sanra-field">
                <label htmlFor="pq-project-type">Project Type *</label>
                <select
                  id="pq-project-type"
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value)}
                >
                  {PROJECT_TYPES.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sanra-field">
                <label htmlFor="pq-service">Required Fabrication Service *</label>
                <select
                  id="pq-service"
                  value={fabricationService}
                  onChange={(e) => setFabricationService(e.target.value)}
                >
                  {FABRICATION_SERVICES.map((svc) => (
                    <option key={svc} value={svc}>
                      {svc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="sanra-form-row">
              <div className="sanra-field">
                <label htmlFor="pq-material">Primary Material *</label>
                <select
                  id="pq-material"
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                >
                  {MATERIAL_OPTIONS.map((mat) => (
                    <option key={mat} value={mat}>
                      {mat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sanra-field">
                <label htmlFor="pq-quantity">Estimated Quantity</label>
                <input
                  id="pq-quantity"
                  type="text"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="e.g. 25 table bases, 60 chairs, or 1 partition"
                />
              </div>
            </div>

            <div className="sanra-form-row">
              <div className="sanra-field">
                <label htmlFor="pq-dimensions">Key Dimensions</label>
                <input
                  id="pq-dimensions"
                  type="text"
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  placeholder="e.g. 1200 x 750 x 750 mm (L x W x H)"
                />
              </div>
              <div className="sanra-field">
                <label htmlFor="pq-finish">Finish Requirements</label>
                <input
                  id="pq-finish"
                  type="text"
                  value={finishRequirements}
                  onChange={(e) => setFinishRequirements(e.target.value)}
                  placeholder="e.g. Matte black powder coat, Brushed SS"
                />
              </div>
            </div>

            <div className="sanra-form-row">
              <div className="sanra-field">
                <label htmlFor="pq-budget">Approximate Budget Range</label>
                <select
                  id="pq-budget"
                  value={budgetRange}
                  onChange={(e) => setBudgetRange(e.target.value)}
                >
                  {BUDGET_RANGES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sanra-field">
                <label htmlFor="pq-delivery">Required Delivery Date (Optional)</label>
                <input
                  id="pq-delivery"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="sanra-field">
              <label htmlFor="pq-files">
                Attach Drawings, Reference Photos, PDF, BOQ, or CAD Files (Optional)
              </label>
              <div className="border border-dashed border-[#a5a094] bg-[var(--ivory)] p-5">
                <label
                  htmlFor="pq-files"
                  className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-[var(--ink)]"
                >
                  <FileUp size={16} aria-hidden="true" />
                  <span>Select files (PDF, JPG, PNG, WebP, DWG, DXF, SKP, XLSX, CSV)</span>
                </label>
                <input
                  id="pq-files"
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.dwg,.dxf,.skp,.xlsx,.csv"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <p className="mt-2 text-xs text-[var(--muted)]">
                  Up to 5 files · Max 10 MB per file · Stored privately for factory review only.
                </p>
              </div>

              {files.length > 0 && (
                <ul className="mt-3 divide-y divide-[var(--line)] border border-[var(--line)] bg-white text-xs">
                  {files.map((f, idx) => (
                    <li
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between px-3 py-2"
                    >
                      <span className="truncate pr-3">
                        {f.name} ({(f.size / 1024).toFixed(0)} KB)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove ${f.name}`}
                        className="text-[var(--rust)] p-1"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="sanra-field">
              <label htmlFor="pq-instructions">
                Additional Technical Instructions / Site Notes
              </label>
              <textarea
                id="pq-instructions"
                value={additionalInstructions}
                onChange={(e) => setAdditionalInstructions(e.target.value)}
                placeholder="Share joint preferences, elevator/stairwell access limits, knock-down requirements, or sample requests..."
              />
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="border border-[var(--line)] bg-[var(--ivory)] p-5 text-xs space-y-2">
              <p className="sanra-label">Enquiry Summary</p>
              <p>
                <strong>Contact:</strong> {name} ({customerType}) · {phone}
                {company ? ` · ${company}` : ""}
              </p>
              <p>
                <strong>Project:</strong> {projectName} — {projectLocation} ({projectType})
              </p>
              <p>
                <strong>Fabrication:</strong> {fabricationService} · {material}
                {quantity ? ` · Qty: ${quantity}` : ""}
              </p>
              <p>
                <strong>Attachments:</strong>{" "}
                {files.length > 0
                  ? files.map((f) => f.name).join(", ")
                  : "None attached"}
              </p>
            </div>

            <div className="space-y-3 text-xs text-[var(--ink)]">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={contactConsent}
                  onChange={(e) => setContactConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I consent to Indian Make Steel Industries (SANRA LIVING) contacting me by phone, WhatsApp, or email regarding this project enquiry. *
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyAcknowledged}
                  onChange={(e) => setPrivacyAcknowledged(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I acknowledge the{" "}
                  <Link href="/privacy" className="underline underline-offset-2">
                    Privacy Policy
                  </Link>{" "}
                  and understand that custom fabrication enquiries are subject to technical feasibility review. *
                </span>
              </label>
            </div>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="p-3 border border-[var(--rust)] bg-[#fdf3ef] text-xs text-[#7d2e1b]"
          >
            {error}
          </p>
        )}

        {/* Navigation Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[var(--line)]">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
              }}
              className="sanra-button sanra-button--outline"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Back
            </button>
          ) : (
            <span />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={nextStep}
              className="sanra-button sanra-button--ink"
            >
              Continue
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="sanra-button sanra-button--rust disabled:opacity-60"
            >
              {submitting ? "Submitting Enquiry..." : "Submit Project Enquiry"}
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
