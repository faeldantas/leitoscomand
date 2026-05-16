import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  BedDouble,
  CircleCheck,
  Stethoscope,
  TrendingUp,
  Users,
} from "lucide-react";
import { useHospital } from "@/lib/hospital-store";
import { daysSince, formatElapsed } from "@/lib/time";
import { statusMeta } from "@/lib/status";

export const Route = createFileRoute("/_app/")({
  head: () => ({
    meta: [
      { title: "Dashboard — SisLeitos Pro" },
      { name: "description", content: "Visão geral de ocupação, setores e indicadores hospitalares em tempo real." },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { beds, sectors, waitlist } = useHospital();

  const totals = useMemo(() => {
    const total = beds.length;
    const occupied = beds.filter((b) => b.status === "occupied" || b.status === "isolation").length;
    const vacant = beds.filter((b) => b.status === "vacant").length;
    const cleaning = beds.filter((b) => b.status === "cleaning").length;
    const isolation = beds.filter((b) => b.status === "isolation").length;
    const occupancy = total ? Math.round((occupied / total) * 100) : 0;
    return { total, occupied, vacant, cleaning, isolation, occupancy };
  }, [beds]);

  const sectorRows = useMemo(() => {
    return sectors.map((s) => {
      const sectorBeds = beds.filter((b) => b.sectorId === s.id);
      const occ = sectorBeds.filter((b) => b.status === "occupied" || b.status === "isolation");
      const occupancy = sectorBeds.length ? Math.round((occ.length / sectorBeds.length) * 100) : 0;
      const stays = occ
        .map((b) => (b.patient?.admissionDate ? daysSince(b.patient.admissionDate) : 0))
        .filter((d) => d > 0);
      const avgLos = stays.length ? Math.round(stays.reduce((a, b) => a + b, 0) / stays.length) : 0;
      const queue = waitlist.filter((w) => w.requestedSectorId === s.id);
      const avgWaitMin =
        queue.reduce((acc, w) => acc + (Date.now() - new Date(w.waitingSince).getTime()), 0) /
        (queue.length || 1) / 60000;
      return {
        sector: s,
        total: sectorBeds.length,
        occupied: occ.length,
        occupancy,
        discharges: Math.max(0, Math.round(occ.length * 0.15)),
        avgLos,
        avgWaitH: queue.length ? (avgWaitMin / 60).toFixed(1) : "—",
      };
    });
  }, [beds, sectors, waitlist]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Visão Geral</p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Painel operacional
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Indicadores e ocupação atualizados em tempo real.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
          Sincronizado · há instantes
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={BedDouble}
          tone="primary"
          label="Leitos totais"
          value={totals.total.toString()}
          hint={`${sectors.length} setores ativos`}
        />
        <SummaryCard
          icon={CircleCheck}
          tone="emerald"
          label="Leitos vagos"
          value={totals.vacant.toString()}
          hint={`${Math.round((totals.vacant / totals.total) * 100)}% disponíveis`}
        >
          <Ring percent={Math.round((totals.vacant / totals.total) * 100)} color="emerald" />
        </SummaryCard>
        <SummaryCard
          icon={TrendingUp}
          tone="rose"
          label="Taxa de ocupação"
          value={`${totals.occupancy}%`}
          hint={`${totals.occupied} pacientes internados`}
        >
          <MiniBars values={[58, 64, 71, 69, 74, 78, totals.occupancy]} color="rose" />
        </SummaryCard>
        <SummaryCard
          icon={AlertTriangle}
          tone="amber"
          label="Alertas prioritários"
          value={waitlist.filter((w) => w.priority === "emergency" || w.priority === "very_urgent").length.toString()}
          hint={`${waitlist.length} na fila · ${totals.cleaning} em higienização`}
        />
      </div>

      {/* Status breakdown */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(["vacant", "occupied", "cleaning", "isolation"] as const).map((k) => {
          const count = beds.filter((b) => b.status === k).length;
          const meta = statusMeta[k];
          return (
            <div
              key={k}
              className={`flex items-center justify-between rounded-2xl border border-border bg-card p-4 ${meta.soft}`}
            >
              <div>
                <p className="text-xs font-medium text-muted-foreground">{meta.label}</p>
                <p className="mt-1 text-2xl font-semibold text-foreground">{count}</p>
              </div>
              <span className={`h-10 w-10 rounded-full ${meta.dot} opacity-90`} />
            </div>
          );
        })}
      </div>

      {/* Sector performance */}
      <section className="rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Desempenho por setor</h2>
            <p className="text-xs text-muted-foreground">
              Ocupação, altas e tempo médio de permanência
            </p>
          </div>
          <Stethoscope className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-6 py-3 font-medium">Setor</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Ocupação</th>
                <th className="px-4 py-3 font-medium">Altas ativas</th>
                <th className="px-4 py-3 font-medium">Permanência média</th>
                <th className="px-4 py-3 font-medium">Espera média</th>
              </tr>
            </thead>
            <tbody>
              {sectorRows.map((row) => (
                <tr
                  key={row.sector.id}
                  className="border-t border-border/60 transition-colors hover:bg-muted/30"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Users className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">{row.sector.name}</p>
                        <p className="text-xs text-muted-foreground">{row.sector.chief}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        row.sector.type === "critical"
                          ? "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                          : "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                      }`}
                    >
                      {row.sector.type === "critical" ? "Crítico" : "Enfermaria"}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-2 w-32 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${row.occupancy}%` }}
                        />
                      </div>
                      <span className="text-xs font-medium text-foreground">
                        {row.occupied}/{row.total} · {row.occupancy}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-foreground">{row.discharges}</td>
                  <td className="px-4 py-4 text-foreground">{row.avgLos} d</td>
                  <td className="px-4 py-4 text-foreground">{row.avgWaitH} h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent waitlist quick preview */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">Atenção imediata</h2>
            <p className="text-xs text-muted-foreground">Pacientes prioritários na fila</p>
          </div>
          <Activity className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="space-y-2">
          {waitlist
            .slice()
            .sort((a, b) => new Date(a.waitingSince).getTime() - new Date(b.waitingSince).getTime())
            .slice(0, 4)
            .map((w) => (
              <div
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-background px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                    {w.patient.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{w.patient.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {w.patient.diagnosis} · {w.origin}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>aguardando</span>
                  <span className="font-mono font-semibold text-foreground">
                    {formatElapsed(w.waitingSince)}
                  </span>
                </div>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  tone,
  label,
  value,
  hint,
  children,
}: {
  icon: typeof BedDouble;
  tone: "primary" | "emerald" | "rose" | "amber";
  label: string;
  value: string;
  hint: string;
  children?: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    primary: "bg-primary/10 text-primary",
    emerald: "bg-emerald-500/10 text-emerald-600",
    rose: "bg-rose-500/10 text-rose-600",
    amber: "bg-amber-500/10 text-amber-600",
  };
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        </div>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

function Ring({ percent, color }: { percent: number; color: "emerald" }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const colorMap = { emerald: "stroke-emerald-500" } as const;
  return (
    <div className="flex items-center gap-3">
      <svg width="48" height="48" viewBox="0 0 48 48">
        <circle cx="24" cy="24" r={r} className="fill-none stroke-muted" strokeWidth="6" />
        <circle
          cx="24"
          cy="24"
          r={r}
          className={`fill-none ${colorMap[color]}`}
          strokeWidth="6"
          strokeDasharray={c}
          strokeDashoffset={c - (c * percent) / 100}
          strokeLinecap="round"
          transform="rotate(-90 24 24)"
        />
      </svg>
      <div className="text-xs text-muted-foreground">disponibilidade</div>
    </div>
  );
}

function MiniBars({ values, color }: { values: number[]; color: "rose" }) {
  const max = Math.max(...values, 100);
  const colorMap = { rose: "bg-rose-500/70" } as const;
  return (
    <div className="flex items-end gap-1.5 h-10">
      {values.map((v, i) => (
        <div
          key={i}
          className={`w-2 rounded-sm ${colorMap[color]}`}
          style={{ height: `${(v / max) * 100}%` }}
        />
      ))}
    </div>
  );
}
