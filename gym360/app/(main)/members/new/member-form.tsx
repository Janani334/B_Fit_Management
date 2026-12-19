"use client";

import Link from "next/link";
import { useActionState, useState, useTransition, type ReactNode } from "react";
import { findMembersByPhoneAction, type MemberFormState } from "../actions";
import { CATEGORY_LABEL, calculateAge, categoryForAge, isValidIsoDate } from "@/lib/members";

type PhoneMatch = Awaited<ReturnType<typeof findMembersByPhoneAction>>[number];

type MemberFormProps = {
  today: string;
  action: (state: MemberFormState, formData: FormData) => Promise<MemberFormState>;
  initialValues?: Record<string, string>;
  submitLabel: string;
  cancelHref: string;
  excludeCode?: string; // when editing, don't list this member as "already using the number"
};

const inputClass =
  "w-full rounded-lg border border-neutral-700 bg-black/60 px-3 py-2.5 text-white " +
  "placeholder-neutral-500 outline-none transition focus:border-[#FFC107] focus:ring-2 focus:ring-[#FFC107]/40";

function Field(props: {
  label: string; htmlFor: string; required?: boolean; error?: string; hint?: string;
  wide?: boolean; children: ReactNode;
}) {
  return (
    <div className={props.wide ? "sm:col-span-2" : ""}>
      <label htmlFor={props.htmlFor} className="mb-1 block text-sm font-medium text-neutral-300">
        {props.label}
        {props.required && <span className="text-[#FFC107]"> *</span>}
      </label>
      {props.children}
      {props.hint && !props.error && <p className="mt-1 text-xs text-neutral-500">{props.hint}</p>}
      {props.error && <p className="mt-1 text-xs text-red-400">{props.error}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-[#FFC107]/15 bg-[#111111] p-5">
      <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-[#FFC107]">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function MemberForm({ today, action, initialValues, submitLabel, cancelHref, excludeCode }: MemberFormProps) {
  const [state, formAction, pending] = useActionState(action, {
    errors: {},
    values: initialValues ?? {},
  });
  const v = state.values;
  const e = state.errors;
  const hasValues = Object.keys(v).length > 0;

  const [dob, setDob] = useState(initialValues?.dateOfBirth ?? "");
  const [owner, setOwner] = useState(initialValues?.contactOwner || "SELF");
  const [matches, setMatches] = useState<PhoneMatch[]>([]);
  const [checking, startCheck] = useTransition();

  const age = isValidIsoDate(dob) && dob <= today ? calculateAge(dob, today) : null;
  const category = age === null ? null : categoryForAge(age);

  function handleDobChange(value: string) {
    setDob(value);
    if (isValidIsoDate(value) && value <= today && owner === "SELF") {
      if (categoryForAge(calculateAge(value, today)) !== "ADULT") setOwner("PARENT");
    }
  }

  function checkPhone(value: string) {
    if (value.replace(/\D/g, "").length < 10) {
      setMatches([]);
      return;
    }
    startCheck(async () => {
      setMatches(await findMembersByPhoneAction(value, excludeCode));
    });
  }

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {e.form && (
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {e.form}
        </p>
      )}

      <Section title="Personal details">
        <Field label="Full name" htmlFor="fullName" required error={e.fullName} wide>
          <input id="fullName" name="fullName" defaultValue={v.fullName} autoComplete="off" className={inputClass} />
        </Field>

        <Field
          label="Date of birth" htmlFor="dateOfBirth" required error={e.dateOfBirth}
          hint={age !== null && category ? `Age ${age} · ${CATEGORY_LABEL[category]}` : "Age and category are calculated automatically"}
        >
          <input
            id="dateOfBirth" name="dateOfBirth" type="date" max={today}
            value={dob} onChange={(ev) => handleDobChange(ev.target.value)}
            className={inputClass}
          />
        </Field>

        <Field label="Gender" htmlFor="gender" required error={e.gender}>
          <select id="gender" name="gender" defaultValue={v.gender ?? ""} className={inputClass}>
            <option value="" disabled>Select</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
          </select>
        </Field>

        <Field label="Address" htmlFor="address" wide>
          <input id="address" name="address" defaultValue={v.address} className={inputClass} />
        </Field>

        <Field label="City" htmlFor="city">
          <input id="city" name="city" defaultValue={v.city} className={inputClass} />
        </Field>
      </Section>

      <Section title="Contact for calls & reminders">
        <Field
          label="Mobile number" htmlFor="primaryMobile" required error={e.primaryMobile}
          hint="10-digit number. Family members can share one number."
        >
          <input
            id="primaryMobile" name="primaryMobile" type="tel" inputMode="numeric"
            placeholder="98765 43210" defaultValue={v.primaryMobile}
            onBlur={(ev) => checkPhone(ev.target.value)}
            className={inputClass}
          />
        </Field>

        <Field label="Whose number is this?" htmlFor="contactOwner" required error={e.contactOwner}>
          <select
            id="contactOwner" name="contactOwner" value={owner}
            onChange={(ev) => setOwner(ev.target.value)} className={inputClass}
          >
            <option value="SELF" disabled={category === "CHILD"}>Member&apos;s own number</option>
            <option value="PARENT">Parent</option>
            <option value="GUARDIAN">Guardian</option>
            <option value="OTHER">Other</option>
          </select>
        </Field>

        {(checking || matches.length > 0) && (
          <div className="rounded-lg border border-[#FFC107]/40 bg-[#FFC107]/10 p-3 text-sm sm:col-span-2">
            {checking ? (
              <p className="text-neutral-300">Checking number…</p>
            ) : (
              <>
                <p className="font-semibold text-[#FFC107]">
                  This number is also used by {matches.length} other member{matches.length > 1 ? "s" : ""}:
                </p>
                <ul className="mt-1 space-y-0.5 text-neutral-200">
                  {matches.map((m) => (
                    <li key={m.memberCode}>
                      {m.memberCode} – {m.fullName} – {CATEGORY_LABEL[m.category]}
                      {m.guardianName ? ` (number of ${m.guardianName})` : ""}
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-neutral-400">
                  That&apos;s fine: each member keeps their own ID and separate records.
                </p>
              </>
            )}
          </div>
        )}

        {owner !== "SELF" && (
          <>
            <Field label="Name of number owner" htmlFor="guardianName" required error={e.guardianName}>
              <input id="guardianName" name="guardianName" defaultValue={v.guardianName} placeholder="e.g. Ravi Kumar" className={inputClass} />
            </Field>
            <Field label="Relationship to member" htmlFor="relationship" required error={e.relationship}>
              <input id="relationship" name="relationship" defaultValue={v.relationship} placeholder="e.g. Father" className={inputClass} />
            </Field>
          </>
        )}

        <Field label="Alternate mobile (optional)" htmlFor="alternateMobile" error={e.alternateMobile}>
          <input id="alternateMobile" name="alternateMobile" type="tel" inputMode="numeric" defaultValue={v.alternateMobile} className={inputClass} />
        </Field>

        <Field label="Send reminders by" htmlFor="preferredChannel" required error={e.preferredChannel}>
          <select id="preferredChannel" name="preferredChannel" defaultValue={v.preferredChannel || "WHATSAPP"} className={inputClass}>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="SMS">SMS</option>
            <option value="NONE">No reminders</option>
          </select>
        </Field>

        <div className="flex flex-wrap gap-6 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm text-neutral-300">
            <input type="checkbox" name="whatsappEnabled" defaultChecked={hasValues ? v.whatsappEnabled === "on" : true} className="h-4 w-4 accent-[#FFC107]" />
            Number is on WhatsApp
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-300">
            <input type="checkbox" name="smsEnabled" defaultChecked={hasValues ? v.smsEnabled === "on" : true} className="h-4 w-4 accent-[#FFC107]" />
            Can receive SMS
          </label>
        </div>
      </Section>

      <Section title="Emergency contact">
        <Field label="Name" htmlFor="emergencyContactName">
          <input id="emergencyContactName" name="emergencyContactName" defaultValue={v.emergencyContactName} className={inputClass} />
        </Field>
        <Field label="Mobile number" htmlFor="emergencyContactNumber" error={e.emergencyContactNumber}>
          <input id="emergencyContactNumber" name="emergencyContactNumber" type="tel" inputMode="numeric" defaultValue={v.emergencyContactNumber} className={inputClass} />
        </Field>
      </Section>

      <Section title="Notes">
        <Field label="Medical notes (optional)" htmlFor="medicalNotes" wide hint="Injuries, conditions, allergies. Visible only to you.">
          <textarea id="medicalNotes" name="medicalNotes" rows={2} defaultValue={v.medicalNotes} className={inputClass} />
        </Field>
        <Field label="General notes (optional)" htmlFor="notes" wide>
          <textarea id="notes" name="notes" rows={2} defaultValue={v.notes} className={inputClass} />
        </Field>
      </Section>

      <div className="flex items-center justify-end gap-3">
        <Link href={cancelHref} className="rounded-lg border border-neutral-700 px-5 py-2.5 text-sm font-semibold text-neutral-300 hover:bg-white/5">
          Cancel
        </Link>
        <button
          type="submit" disabled={pending}
          style={{ background: "linear-gradient(90deg, #FFC107, #FF8C00)" }}
          className="rounded-lg px-6 py-2.5 text-sm font-extrabold uppercase tracking-wider text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}