import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { istToday } from "@/lib/expenses";

export async function GET() {
  const user = await requireUser();

  const [
    users, members, memberContacts, membershipPlans, memberships, membershipFreezes, payments,
    paymentAllocations, refunds, membershipAdjustments, attendance, appSettings, workoutPlans,
    workoutExercises, fitnessMeasurements, trainers, expenses, equipment, equipmentServices,
    enquiries, enquiryFollowUps, reminderLogs, memberLeaves, counters, auditLogs,
  ] = await Promise.all([
    prisma.user.findMany({ select: { id: true, email: true, name: true, lastLoginAt: true, createdAt: true } }),
    prisma.member.findMany({ omit: { qrToken: true } }),
    prisma.memberContact.findMany(),
    prisma.membershipPlan.findMany(),
    prisma.membership.findMany(),
    prisma.membershipFreeze.findMany(),
    prisma.payment.findMany(),
    prisma.paymentAllocation.findMany(),
    prisma.refund.findMany(),
    prisma.membershipAdjustment.findMany(),
    prisma.attendance.findMany(),
    prisma.appSetting.findMany({ where: { key: { not: "checkin.token" } } }),
    prisma.workoutPlan.findMany(),
    prisma.workoutExercise.findMany(),
    prisma.fitnessMeasurement.findMany(),
    prisma.trainer.findMany(),
    prisma.expense.findMany(),
    prisma.equipment.findMany(),
    prisma.equipmentService.findMany(),
    prisma.enquiry.findMany(),
    prisma.enquiryFollowUp.findMany(),
    prisma.reminderLog.findMany(),
    prisma.memberLeave.findMany(),
    prisma.counter.findMany(),
    prisma.auditLog.findMany(),
  ]);

  const backup = {
    app: "GYM360 · B FIT ZONE",
    createdAt: new Date().toISOString(),
    note: "Passwords, login sessions, device tokens and secret QR codes are not included.",
    data: {
      users, members, memberContacts, membershipPlans, memberships, membershipFreezes, payments,
      paymentAllocations, refunds, membershipAdjustments, attendance, appSettings, workoutPlans,
      workoutExercises, fitnessMeasurements, trainers, expenses, equipment, equipmentServices,
      enquiries, enquiryFollowUps, reminderLogs, memberLeaves, counters, auditLogs,
    },
  };

  await prisma.auditLog.create({
    data: {
      userId: user.id, action: "BACKUP_DOWNLOADED", entityType: "User", entityId: user.id,
      after: { members: members.length, payments: payments.length, attendance: attendance.length },
    },
  });

  return new Response(JSON.stringify(backup, null, 1), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="gym360-backup-${istToday()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}