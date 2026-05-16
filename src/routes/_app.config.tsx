import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { BedDouble, Building2, ClipboardList, Plus, ScrollText } from "lucide-react";
import { useHospital } from "@/lib/hospital-store";
import { formatDateTime } from "@/lib/time";
import type { SectorType } from "@/lib/mock-data";

export const Route = createFileRoute("/_app/config")({
  head: () => ({
    meta: [
      { title: "Configuração — SisLeitos Pro" },
      { name: "description", content: "Gestão de setores, leitos e log de auditoria do sistema." },
    ],
  }),
  component: ConfigPage,
});

const tabs = [
  { id: "manage", label: "Setores e leitos", icon: Building2 },
  { id: "logs", label: "Log de auditoria", icon: ScrollText },
] as const;

function ConfigPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("manage");

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-primary">Administração</p>
        <h1 className="text-3xl font-semibold tracking-tight">Configuração</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Cadastre setores, gerencie leitos e consulte o histórico operacional.
        </p>
      </div>

      <div className="inline-flex gap-1 rounded-xl border border-border bg-card p-1">
        {tabs.map((t) => {
          const active = tab === t.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={[
                "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted",
              ].join(" ")}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="animate-pop-in">{tab === "manage" ? <ManageTab /> : <LogsTab />}</div>
    </div>
  );
}

function ManageTab() {
  const { sectors, beds, addSector, addBed } = useHospital();
  const [sName, setSName] = useState("");
  const [sChief, setSChief] = useState("");
  const [sType, setSType] = useState<SectorType>("infirmary");

  const [bSector, setBSector] = useState(sectors[0]?.id ?? "");
  const [bLabel, setBLabel] = useState("");

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center gap-2">
          <Building2 className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold">Novo setor</h2>
        </div>
        <div className="space-y-4">
          <Input label="Nome do setor" value={sName} onChange={setSName} placeholder="Ex: UTI Coronariana" />
          <Input label="Responsável" value={sChief} onChange={setSChief} placeholder="Ex: Coord. Dra. Lima" />
          <div>
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Tipo</span>
            <div className="grid grid-cols-2 gap-2">
              {(["critical", "infirmary"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setSType(t)}
                  className={[
                    "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                    sType === t
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground hover:bg-muted",
                  ].join(" ")}
                >
                  {t === "critical" ? "Crítico" : "Enfermaria"}
                </button>
              ))}
            </div>
          </div>
          <button
            disabled={!sName.trim() || !sChief.trim()}
            onClick={() => {
              addSector({ name: sName.trim(), chief: sChief.trim(), type: sType });
              setSName("");
              setSChief("");
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Cadastrar setor
          </button>
        </div>

        <div className="mt-6 border-t border-border pt-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">
            {sectors.length} setores ativos
          </p>
          <ul className="space-y-2">
            {sectors.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between rounded-lg border border-border/60 bg-background px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.chief}</p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {beds.filter((b) => b.sectorId === s.id).length} leitos
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center gap-2">
          <BedDouble className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold">Novo leito</h2>
        </div>
        <div className="space-y-4">
          <div>
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Setor</span>
            <select
              value={bSector}
              onChange={(e) => setBSector(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
            >
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <Input label="Identificação" value={bLabel} onChange={setBLabel} placeholder="Ex: Leito 113" />
          <button
            disabled={!bLabel.trim() || !bSector}
            onClick={() => {
              addBed(bSector, bLabel.trim());
              setBLabel("");
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Cadastrar leito
          </button>
        </div>

        <div className="mt-6 rounded-xl bg-muted/40 p-4 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">Dica</p>
          Os leitos cadastrados aparecerão imediatamente no Mapa de Leitos com o status vago.
        </div>
      </section>
    </div>
  );
}

function LogsTab() {
  const { logs } = useHospital();
  return (
    <section className="rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h2 className="text-base font-semibold">Histórico operacional</h2>
          <p className="text-xs text-muted-foreground">
            Eventos clínicos registrados nas últimas 24h
          </p>
        </div>
        <ClipboardList className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-6 py-3 font-medium">Quando</th>
              <th className="px-4 py-3 font-medium">Ação</th>
              <th className="px-4 py-3 font-medium">Paciente</th>
              <th className="px-4 py-3 font-medium">Detalhe</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr
                key={l.id}
                className="border-t border-border/60 transition-colors hover:bg-muted/30"
              >
                <td className="px-6 py-3 text-muted-foreground">{formatDateTime(l.timestamp)}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-medium text-foreground">
                    {l.action}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-foreground">{l.patient}</td>
                <td className="px-4 py-3 text-muted-foreground">{l.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Input({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
      />
    </label>
  );
}
