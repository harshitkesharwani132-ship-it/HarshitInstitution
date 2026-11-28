"use client";

import { BookOpen, CalendarCheck, GraduationCap, Layers, LayoutDashboard } from "lucide-react";
import { PortalSidebar, type SidebarItem } from "@/components/layout/PortalSidebar";

// Icons are defined here (client side) because component references can't be passed from a Server Component.
const ITEMS: SidebarItem[] = [
  { label: "Dashboard", href: "/teacher/dashboard", icon: LayoutDashboard },
  { label: "Batches", href: "/teacher/batches", icon: Layers },
  { label: "Students", href: "/teacher/students", icon: GraduationCap },
  { label: "Attendance", href: "/teacher/attendance", icon: CalendarCheck },
  { label: "Study Materials", href: "/teacher/study-materials", icon: BookOpen },
];

export function TeacherNav() {
  return <PortalSidebar portalName="Teacher portal" items={ITEMS} />;
}
