import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { toCsv } from "@/lib/csv";
import { METHOD_LABEL } from "@/lib/payments";
import { EXPENSE_CATEGORY_LABEL, expenseRange, istToday, type ExpenseCategoryKey } from "@/lib/expenses";

const D = (iso: string) => new Date(iso + "T00:00:00Z");
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
const time = (d: Date | null) =>
  d ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }) : "";
const rs = (paise: number | null) => (paise === null ? "" : paise / 100);

export async function GET(req: Request, ctx: RouteContext<"/api/reports/[type]">) {
  await requireUser();
  const { type } = await ctx.params;
  const url = new URL(req.url);
  const r = expenseRange(
    url.searchParams.get("range") ?? "month", istToday(),
    url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ?? undefined,
  );
  const range = { gte: D(r.from), lte: D(r.to) };

  let header: string[] = [];
  let rows: (string | number | null)[][] = [];

  if (type === "payments") {
    const list = await prisma.payment.findMany({
      where: { paymentDate: range },
      include: { member: { select: { memberCode: true, fullName: true } } },
      orderBy: [{ paymentDate: "asc" }, { createdAt: "asc" }],
    });
    header = ["Receipt", "Date", "GYM ID", "Member", "Amount (Rs)", "Method", "Reference", "Status", "Reversal reason"];
    rows = list.map((p) => [
      p.receiptNumber, day(p.paymentDate), p.member.memberCode, p.member.fullName, rs(p.amountPaise),
      METHOD_LABEL[p.method], p.reference, p.status === "VALID" ? "Valid" : "Reversed", p.reversalReason,
    ]);
  } else if (type === "refunds") {
    const list = await prisma.refund.findMany({
      where: { refundDate: range },
      include: { member: { select: { memberCode: true, fullName: true } } },
      orderBy: { refundDate: "asc" },
    });
    header = ["Refund no.", "Date", "GYM ID", "Member", "Amount (Rs)", "Method", "Reason"];
    rows = list.map((x) => [
      x.refundNumber, day(x.refundDate), x.member.memberCode, x.member.fullName, rs(x.amountPaise), METHOD_LABEL[x.method], x.reason,
    ]);
  } else if (type === "expenses") {
    const list = await prisma.expense.findMany({ where: { spentOn: range }, orderBy: [{ spentOn: "asc" }, { createdAt: "asc" }] });
    header = ["Expense", "Date", "Category", "Description", "Paid to", "Method", "Reference", "Amount (Rs)", "Status", "Void reason"];
    rows = list.map((e) => [
      e.expenseCode, day(e.spentOn), EXPENSE_CATEGORY_LABEL[e.category as ExpenseCategoryKey], e.description, e.paidTo,
      METHOD_LABEL[e.method], e.referenceNo, rs(e.amountPaise), e.voidedAt ? "Voided" : "Valid", e.voidReason,
    ]);
  } else if (type === "attendance") {
    const list = await prisma.attendance.findMany({
      where: { attendanceDate: range },
      include: { member: { select: { memberCode: true, fullName: true } } },
      orderBy: [{ attendanceDate: "asc" }, { checkInAt: "asc" }],
    });
    header = ["Date", "GYM ID", "Member", "In", "Out", "Via", "Membership at check-in", "Status", "Void reason"];
    rows = list.map((a) => [
      day(a.attendanceDate), a.member.memberCode, a.member.fullName, time(a.checkInAt), time(a.checkOutAt),
      a.method === "MANUAL" ? "Manual" : a.method === "QR" ? "QR" : "Member phone",
      a.membershipStatus, a.voidedAt ? "Voided" : "Valid", a.voidReason,
    ]);
  } else if (type === "memberships") {
    const list = await prisma.membership.findMany({
      where: { startDate: range },
      include: { member: { select: { memberCode: true, fullName: true } } },
      orderBy: { startDate: "asc" },
    });
    header = ["Membership", "GYM ID", "Member", "Plan", "Type", "Start", "End", "Fee (Rs)", "Discount (Rs)", "Final fee (Rs)", "State"];
    rows = list.map((m) => [
      m.membershipCode, m.member.memberCode, m.member.fullName, m.planName,
      m.kind === "NEW" ? "New" : m.kind === "RENEWAL" ? "Renewal" : "Plan change",
      day(m.startDate), day(m.endDate), rs(m.agreedFeePaise), rs(m.discountPaise), rs(m.finalFeePaise), m.state,
    ]);
  } else if (type === "members") {
    // Medical notes are not exported on purpose (sensitive)
    const list = await prisma.member.findMany({
      where: { deletedAt: null },
      include: { contact: true },
      orderBy: { memberCode: "asc" },
    });
    header = ["GYM ID", "Name", "Category", "Gender", "Date of birth", "Joined", "Status", "Mobile", "Number of", "Parent/guardian", "Relationship"];
    rows = list.map((m) => [
      m.memberCode, m.fullName, m.category, m.gender, day(m.dateOfBirth), day(m.registrationDate), m.status,
      m.contact?.primaryMobile ?? "", m.contact?.contactOwner ?? "", m.contact?.guardianName ?? "", m.contact?.relationship ?? "",
    ]);
  } else {
    return new Response("Unknown report", { status: 404 });
  }

  const name = type === "members" ? `gym360-members-${istToday()}.csv` : `gym360-${type}-${r.from}-to-${r.to}.csv`;
  return new Response(toCsv(header, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}