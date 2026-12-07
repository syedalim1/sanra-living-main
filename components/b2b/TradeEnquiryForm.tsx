"use client";

import { useState } from "react";
import { ArrowRight, MessageSquare } from "lucide-react";
import { whatsappHref } from "@/lib/company";
import { trackEvent } from "@/lib/analytics";

const ROLE_OPTIONS = [
  { value: "ARCHITECT", label: "Architect" },
  { value: "INTERIOR_DESIGNER", label: "Interior Designer" },
  { value: "DESIGN_STUDIO", label: "Design Studio" },
  { value: "INTERIOR_EXECUTION_COMPANY", label: "Interior Execution Company" },
  { value: "PROJECT_CONSULTANT", label: "Project Consultant" },
  { value: "FIT_OUT_CONTRACTOR", label: "Fit-Out Contractor" },
  { value: "FURNITURE_DESIGNER", label: "Furniture Designer" },
  { value: "OTHER_TRADE", label: "Other Trade / Commercial" },
];

const SCOPE_OPTIONS = [
  "Custom Metal Fabrication",
  "Architectural Interior Metalwork",
  "Custom Steel Furniture Manufacturing",
  "Custom Table Bases & Frames",
  "Decorative Metal Partitions",
  "Retail Display Fixtures / Shelving",
  "OEM / White-Label Manufacturing",
  "Bulk Commercial Furniture Order",
];

export default function TradeEnquiryForm({
  whatsappNumber,
}: {
  whatsappNumber: string;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [city, setCity] = useState("");
  const [role, setRole] = useState("ARCHITECT");
  const [scope, setScope] = useState(SCOPE_OPTIONS[0]);
  const [materialPreference, setMaterialPreference] = useState("");
  const [drawingLink, setDrawingLink] = useState("");
  const [notes, setNotes] = useState("");
  const [whiteLabel, setWhiteLabel] = useState(false);
  const [ndaRequested, setNdaRequested] = useState(false);
  const [website, setWebsite] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/b2b/trade-enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone: phone.replace(/\D/g, "").slice(-10),
          email,
          company: companyName,
          city,
          role,
          scope,
          materialPreference,
          drawingLink,
          notes,
          whiteLabel,
          ndaRequested,
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to submit enquiry.");
      } else {
        setSuccess(data.message);
        setNotes("");
        setDrawingLink("");
        trackEvent("architect_partnership_enquiry", {
          role,
          scope,
          white_label: whiteLabel,
        });
      }
    } catch {
      setError("Network error while submitting. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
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

      <div className="sanra-form-row">
        <div className="sanra-field">
          <label htmlFor="trade-name">Your Name *</label>
          <input
            id="trade-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
          />
        </div>
        <div className="sanra-field">
          <label htmlFor="trade-phone">Mobile / WhatsApp (10 digits) *</label>
          <input
            id="trade-phone"
            type="tel"
            required
            pattern="[6-9][0-9]{9}"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9876543210"
          />
        </div>
      </div>

      <div className="sanra-form-row">
        <div className="sanra-field">
          <label htmlFor="trade-company">Studio / Firm / Company *</label>
          <input
            id="trade-company"
            type="text"
            required
            minLength={2}
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Architecture studio or contracting firm"
          />
        </div>
        <div className="sanra-field">
          <label htmlFor="trade-city">Project City *</label>
          <input
            id="trade-city"
            type="text"
            required
            minLength={2}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g. Coimbatore, Chennai, Bengaluru"
          />
        </div>
      </div>

      <div className="sanra-form-row">
        <div className="sanra-field">
          <label htmlFor="trade-role">Your Role *</label>
          <select
            id="trade-role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="sanra-field">
          <label htmlFor="trade-scope">Primary Requirement *</label>
          <select
            id="trade-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            {SCOPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="sanra-form-row">
        <div className="sanra-field">
          <label htmlFor="trade-email">Work Email (Optional)</label>
          <input
            id="trade-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="studio@example.com"
          />
        </div>
        <div className="sanra-field">
          <label htmlFor="trade-material">Material / Finish Preference</label>
          <input
            id="trade-material"
            type="text"
            value={materialPreference}
            onChange={(e) => setMaterialPreference(e.target.value)}
            placeholder="e.g. Matte black MS, Brushed SS, Granite top"
          />
        </div>
      </div>

      <div className="sanra-field">
        <label htmlFor="trade-drawing">
          Drawing / BOQ Link (Optional — Google Drive, Dropbox, or WeTransfer)
        </label>
        <input
          id="trade-drawing"
          type="text"
          value={drawingLink}
          onChange={(e) => setDrawingLink(e.target.value)}
          placeholder="https://... (or share files via WhatsApp after submitting)"
        />
      </div>

      <div className="sanra-field">
        <label htmlFor="trade-notes">
          Project Scope, Dimensions, Quantities &amp; Timeline *
        </label>
        <textarea
          id="trade-notes"
          required
          minLength={5}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Describe dimensions, approximate quantities, finish expectations, and target delivery window..."
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-4 text-xs text-[var(--muted)]">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={whiteLabel}
            onChange={(e) => setWhiteLabel(e.target.checked)}
          />
          <span>Enquiry includes white-label / OEM manufacturing (subject to agreement)</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={ndaRequested}
            onChange={(e) => setNdaRequested(e.target.checked)}
          />
          <span>Request project confidentiality / NDA review</span>
        </label>
      </div>

      {error && (
        <p className="p-3 border border-[var(--rust)] bg-[#fdf3ef] text-xs text-[#7d2e1b]">
          {error}
        </p>
      )}
      {success && (
        <p className="p-3 border border-[var(--ink)] bg-[var(--ivory)] text-xs text-[var(--ink)]">
          {success}
        </p>
      )}

      <div className="sanra-actions pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="sanra-button sanra-button--rust disabled:opacity-60"
        >
          {submitting ? "Submitting..." : "Submit Trade Enquiry"}
          <ArrowRight size={15} aria-hidden="true" />
        </button>

        {whatsappNumber && (
          <a
            href={whatsappHref(
              "Hello SANRA LIVING, I am an architect/designer/trade buyer and would like to share drawings for a fabrication quote.",
              whatsappNumber
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="sanra-text-link"
          >
            <MessageSquare size={15} aria-hidden="true" />
            Share drawings on WhatsApp
          </a>
        )}
      </div>

      <p className="sanra-form-note">
        All custom drawings and specifications are reviewed for fabrication feasibility before quotation. Factory visits to K-6, SIDCO Industrial Estate, Kurichi, Coimbatore can be scheduled with our desk.
      </p>
    </form>
  );
}
