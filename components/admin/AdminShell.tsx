import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { Container } from "@/components/ui/Container";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { getAdminSessionForPage } from "@/lib/require-admin";
import { getUnreadSubmissionsCount, getUnreadOrdersCount } from "@/lib/db";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/admin", label: "Submissions" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Shop" },
  { href: "/admin/collections", label: "Collections" },
  { href: "/admin/lookbook", label: "Lookbook" },
  { href: "/admin/testimonials", label: "Client Love" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/admins", label: "Admins" },
];

export async function AdminShell({
  children,
  activePath,
}: {
  children: React.ReactNode;
  activePath: string;
}) {
  const session = await getAdminSessionForPage();
  const unreadCounts: Record<string, number> = {
    "/admin": getUnreadSubmissionsCount(),
    "/admin/orders": getUnreadOrdersCount(),
  };

  return (
    <div className="min-h-screen bg-light">
      <div className="bg-white">
        <Container className="flex items-center justify-between py-4">
          <Logo size={40} href={null} withWordmark />
          <div className="flex items-center gap-4">
            {session && <span className="hidden text-sm text-gray-500 sm:block">{session.email}</span>}
            <LogoutButton />
          </div>
        </Container>
        <Container>
          <nav className="flex gap-1 overflow-x-auto pb-2" aria-label="Admin">
            {NAV_LINKS.map((link) => {
              const unread = unreadCounts[link.href] ?? 0;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium",
                    activePath === link.href
                      ? "bg-primary text-white"
                      : "text-gray-600 hover:bg-light"
                  )}
                >
                  {link.label}
                  {unread > 0 && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </Container>
      </div>
      <Container className="py-10">{children}</Container>
    </div>
  );
}
