import { Link, Outlet, createFileRoute, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Activity,
  BedDouble,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Settings2,
  Stethoscope,
} from "lucide-react";
import { HospitalProvider } from "@/lib/hospital-store";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_app")({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/login" });
  },
  component: AppLayout,
});

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/waitlist", label: "Fila de Espera", icon: ListOrdered },
  { to: "/beds", label: "Mapa de Leitos", icon: BedDouble },
  { to: "/config", label: "Configuração", icon: Settings2 },
] as const;

function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <HospitalProvider>
      <div className="min-h-screen bg-background text-foreground">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
          <div className="flex items-center gap-3 px-6 py-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/30">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <p className="text-base font-semibold tracking-tight">SisLeitos Pro</p>
              <p className="text-xs text-sidebar-foreground/60">Gestão hospitalar</p>
            </div>
          </div>

          <nav className="mt-2 flex-1 space-y-1 px-3">
            {navItems.map((item) => {
              const active =
                item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={[
                    "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  ].join(" ")}
                >
                  <Icon
                    className={[
                      "h-4 w-4 transition-colors",
                      active ? "text-primary" : "text-sidebar-foreground/60 group-hover:text-sidebar-foreground",
                    ].join(" ")}
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="m-3 rounded-xl border border-sidebar-border/60 bg-sidebar-accent/40 p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-primary">
                AS
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">Enf. Ana Silva</p>
                <p className="truncate text-xs text-sidebar-foreground/60">Plantonista · Noite</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-emerald-400">
              <Activity className="h-3.5 w-3.5" />
              Plantão ativo
            </div>
          </div>
        </aside>

        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background/80 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Stethoscope className="h-4 w-4" />
            </div>
            <p className="text-sm font-semibold">SisLeitos Pro</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              AS
            </div>
          </div>
        </header>

        <main className="pb-24 lg:pb-10 lg:pl-64">
          <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
            <Outlet />
          </div>
        </main>

        {/* Mobile bottom nav */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-background/95 backdrop-blur lg:hidden">
          {navItems.map((item) => {
            const active =
              item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={[
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
                  active ? "text-primary" : "text-muted-foreground",
                ].join(" ")}
              >
                <Icon className="h-5 w-5" />
                {item.label.split(" ")[0]}
              </Link>
            );
          })}
        </nav>
      </div>
    </HospitalProvider>
  );
}
