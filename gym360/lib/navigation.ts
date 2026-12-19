import {
  LayoutDashboard, Users, BadgeCheck, IndianRupee, CalendarCheck, Dumbbell,
  TrendingUp, UserCog, Receipt, Wrench, PhoneCall, MessageCircle, FileText,
  Settings, type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  ready: boolean; // false = not built yet, shown as "Soon"
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, ready: true },
  { href: "/members", label: "Members", icon: Users, ready: false },
  { href: "/memberships", label: "Memberships", icon: BadgeCheck, ready: false },
  { href: "/payments", label: "Payments", icon: IndianRupee, ready: false },
  { href: "/attendance", label: "Attendance", icon: CalendarCheck, ready: false },
  { href: "/workouts", label: "Workouts", icon: Dumbbell, ready: false },
  { href: "/progress", label: "Fitness Progress", icon: TrendingUp, ready: false },
  { href: "/trainers", label: "Trainers", icon: UserCog, ready: false },
  { href: "/expenses", label: "Expenses", icon: Receipt, ready: false },
  { href: "/equipment", label: "Equipment", icon: Wrench, ready: false },
  { href: "/enquiries", label: "Enquiries", icon: PhoneCall, ready: false },
  { href: "/reminders", label: "Reminders", icon: MessageCircle, ready: false },
  { href: "/reports", label: "Reports", icon: FileText, ready: false },
  { href: "/settings", label: "Settings", icon: Settings, ready: false },
];