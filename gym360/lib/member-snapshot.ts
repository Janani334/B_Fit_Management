import { toIsoDate } from "@/lib/members";

// The member fields we compare and record in the audit log
export type DbMember = {
  fullName: string;
  dateOfBirth: Date;
  gender: string;
  category: string;
  address: string | null;
  city: string | null;
  emergencyContactName: string | null;
  emergencyContactNumber: string | null;
  medicalNotes: string | null;
  notes: string | null;
  contact: {
    primaryMobile: string;
    contactOwner: string;
    guardianName: string | null;
    relationship: string | null;
    alternateMobile: string | null;
    whatsappEnabled: boolean;
    smsEnabled: boolean;
    preferredChannel: string;
  } | null;
};

export type MemberSnapshot = Record<string, string | null>;

export const FIELD_LABEL: Record<string, string> = {
  fullName: "Name",
  dateOfBirth: "Date of birth",
  gender: "Gender",
  category: "Category",
  address: "Address",
  city: "City",
  emergencyContactName: "Emergency contact",
  emergencyContactNumber: "Emergency number",
  primaryMobile: "Mobile",
  contactOwner: "Number belongs to",
  guardianName: "Number owner name",
  relationship: "Relationship",
  alternateMobile: "Alternate mobile",
  whatsappEnabled: "On WhatsApp",
  smsEnabled: "Can receive SMS",
  preferredChannel: "Reminders by",
  medicalNotes: "Medical notes",
  notes: "Notes",
  measuredOn: "Date",
  weightKg: "Weight (kg)",
  heightCm: "Height (cm)",
  chestCm: "Chest (cm)",
  waistCm: "Waist (cm)",
  hipCm: "Hip (cm)",
  armCm: "Arm (cm)",
  thighCm: "Thigh (cm)",
  bodyFatPct: "Body fat (%)",
};

export function snapshotFromDb(m: DbMember): MemberSnapshot {
  const c = m.contact;
  return {
    fullName: m.fullName,
    dateOfBirth: toIsoDate(m.dateOfBirth),
    gender: m.gender,
    category: m.category,
    address: m.address,
    city: m.city,
    emergencyContactName: m.emergencyContactName,
    emergencyContactNumber: m.emergencyContactNumber,
    primaryMobile: c?.primaryMobile ?? null,
    contactOwner: c?.contactOwner ?? null,
    guardianName: c?.guardianName ?? null,
    relationship: c?.relationship ?? null,
    alternateMobile: c?.alternateMobile ?? null,
    whatsappEnabled: c ? (c.whatsappEnabled ? "Yes" : "No") : null,
    smsEnabled: c ? (c.smsEnabled ? "Yes" : "No") : null,
    preferredChannel: c?.preferredChannel ?? null,
    medicalNotes: m.medicalNotes,
    notes: m.notes,
  };
}

// Fills the edit form with the member's current details
export function memberToFormValues(m: DbMember): Record<string, string> {
  const s = snapshotFromDb(m);
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(s)) values[key] = value ?? "";
  values.whatsappEnabled = s.whatsappEnabled === "Yes" ? "on" : "";
  values.smsEnabled = s.smsEnabled === "Yes" ? "on" : "";
  delete values.category; // always calculated from date of birth
  return values;
}