"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  CalendarCheck,
  Megaphone,
  UserRound,
  School,
  BookOpen,
  ClipboardList,
  Award,
  ChevronLeft,
  ChevronRight,
  X,
  Menu,
} from "lucide-react";
import Logo from "./logo";

type SidebarRole = "ADMIN" | "TEACHER" | "STUDENT" | "GUARDIAN";

const adminMenuItems = [
  {
    title: "Dashboard",
    href: "/dashboard/admin",
    icon: LayoutDashboard,
  },
  {
    title: "Students",
    href: "/management/students",
    icon: Users,
  },
  {
    title: "Admission",
    href: "/management/admission",
    icon: Users,
  },
  {
    title: "Teachers",
    href: "/management/teachers",
    icon: GraduationCap,
  },
  {
    title: "Attendance",
    href: "/management/attendance",
    icon: CalendarCheck,
  },
  {
    title: "Announcements",
    href: "/management/announcements",
    icon: Megaphone,
  },
  {
    title: "Guardians",
    href: "/management/guardians",
    icon: UserRound,
  },
  {
    title: "Classes",
    href: "/management/classes",
    icon: School,
  },
  {
    title: "Sections",
    href: "/management/section",
    icon: ClipboardList,
  },
  {
    title: "Subjects",
    href: "/management/subjects",
    icon: BookOpen,
  },
  {
    title: "Examination",
    href: "/management/examination",
    icon: ClipboardList,
  },
  {
    title: "Results",
    href: "/management/results",
    icon: Award,
  },
];

const roleMenuItems: Record<
  SidebarRole,
  { title: string; href: string; icon: typeof LayoutDashboard }[]
> = {
  ADMIN: adminMenuItems,
  TEACHER: [
    {
      title: "Dashboard",
      href: "/dashboard/teacher",
      icon: LayoutDashboard,
    },
    {
      title: "My Profile",
      href: "/dashboard/teacher/profile",
      icon: UserRound,
    },
    {
      title: "My Teaching Assignments",
      href: "/dashboard/teacher/assignments",
      icon: ClipboardList,
    },
    {
      title: "My Students",
      href: "/dashboard/teacher/students",
      icon: Users,
    },
    {
      title: "Class Routine",
      href: "/dashboard/teacher/routine",
      icon: ClipboardList,
    },
    {
      title: "Attendance",
      href: "/dashboard/teacher/attendance",
      icon: CalendarCheck,
    },
    {
      title: "Exams & Results",
      href: "/dashboard/teacher/exams-results",
      icon: Award,
    },
    {
      title: "Academic Calendar",
      href: "/dashboard/teacher/calendar",
      icon: CalendarCheck,
    },
    {
      title: "Announcements",
      href: "/dashboard/teacher/announcements",
      icon: Megaphone,
    },
  ],
  STUDENT: [
    {
      title: "Dashboard",
      href: "/dashboard/student",
      icon: LayoutDashboard,
    },
  ],
  GUARDIAN: [
    {
      title: "Dashboard",
      href: "/dashboard/guardian",
      icon: LayoutDashboard,
    },
    {
      title: "My Children",
      href: "/dashboard/guardian/children",
      icon: Users,
    },
    {
      title: "Attendance",
      href: "/dashboard/guardian/attendance",
      icon: CalendarCheck,
    },
  ],
};

type SidebarProps = {
  mobileOpen?: boolean;
  onClose?: () => void;
  onOpen?: () => void;
  role: SidebarRole;
};

export default function Sidebar({
  mobileOpen,
  onClose,
  onOpen,
  role,
}: SidebarProps) {
  const pathname = usePathname();
  const menuItems = roleMenuItems[role];

  const [collapsed, setCollapsed] = useState(false);
  const [internalMobileOpen, setInternalMobileOpen] = useState(false);

  // Supports both controlled and standalone usage.
  const isMobileOpen = mobileOpen ?? internalMobileOpen;

  function openMobileSidebar() {
    setInternalMobileOpen(true);
    onOpen?.();
  }

  function closeMobileSidebar() {
    setInternalMobileOpen(false);
    onClose?.();
  }

  return (
    <>
      {/* Mobile menu button */}
      <button
        type="button"
        onClick={openMobileSidebar}
        aria-label="Open sidebar"
        aria-expanded={isMobileOpen}
        className="fixed left-4 top-4 z-40 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-foreground shadow-md md:hidden"
      >
        <Menu size={22} />
      </button>

      {/* Mobile overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={closeMobileSidebar}
        />
      )}

      <aside
        className={`
          fixed left-0 top-0 z-50 flex h-screen flex-col
          border-r border-border bg-surface
          transition-all duration-300
          w-[260px]
          md:w-[76px]
          lg:w-[260px]
          ${collapsed ? "lg:w-[76px]" : ""}
          ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
          md:translate-x-0
        `}
      >
        {/* Logo */}
        <div className="flex h-[76px] items-center justify-between border-b border-border px-5 md:justify-center md:px-3 lg:justify-between lg:px-5">
          <div className="hidden lg:block">
            <Logo showName={!collapsed} />
          </div>

          {/* Icon-only logo on medium screens */}
          <div className="lg:hidden">
            <Logo showName={false} />
          </div>

          {/* Mobile close button */}
          <button
            type="button"
            onClick={closeMobileSidebar}
            aria-label="Close sidebar"
            className="rounded-lg p-2 text-foreground/60 hover:bg-muted md:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-6">
          <p className="mb-4 hidden px-3 text-xs font-semibold uppercase tracking-wider text-foreground/40 lg:block">
            {!collapsed && "Main Menu"}
          </p>

          <nav className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;

              const isDashboardItem =
                item.href === "/dashboard/admin" ||
                item.href === "/dashboard/teacher" ||
                item.href === "/dashboard/student" ||
                item.href === "/dashboard/guardian";
              const isActive = isDashboardItem
                ? pathname === item.href
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.title}
                  href={item.href}
                  onClick={closeMobileSidebar}
                  title={item.title}
                  className={`
                    group flex items-center gap-3 rounded-xl px-3 py-3
                    text-sm font-medium transition-all duration-200
                    ${
                      isActive
                        ? "bg-primary text-white shadow-sm"
                        : "text-foreground/65 hover:bg-muted hover:text-primary"
                    }
                    md:justify-center
                    lg:justify-start
                    ${collapsed ? "lg:justify-center" : ""}
                  `}
                >
                  <Icon size={20} className="shrink-0" strokeWidth={1.8} />

                  <span
                    className={`
                      truncate
                      md:hidden
                      lg:inline
                      ${collapsed ? "lg:hidden" : ""}
                    `}
                  >
                    {item.title}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Collapse button - Large screens only */}
        <div className="hidden border-t border-border p-3 lg:block">
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="flex w-full items-center justify-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-foreground/60 transition hover:bg-muted hover:text-primary"
          >
            {collapsed ? (
              <ChevronRight size={20} />
            ) : (
              <>
                <ChevronLeft size={20} />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
