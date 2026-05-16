import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Biohazard,
  CalendarDays,
  LogOut,
  Settings,
  ShieldAlert,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { useHospital } from "@/lib/hospital-store";
import { statusMeta } from "@/lib/status";
import type { Bed } from "@/lib/mock-data";
import { daysSince, formatDate } from "@/lib/time";

export const Route = createFileRoute("/_app/beds")({
  head: () => ({
    meta: [
      { title: "Mapa de Leitos — SisLeitos Pro" },
      { name: "description", content: "Mapa interativo de leitos por setor com gestão de internações e altas." },
    ],
  }),
  component: BedsPage,
});

function BedsPage() {
  const { sectors, beds, internPatient, dischargePatient, moveToIsolation, releaseCleaning } =
    useHospital();
  const [activeSector, setActiveSector] = useState(sectors[0]?.id);
  const [internBed, setInternBed] = useState<Bed | null>(null);
  const [manageBed, setManageBed] = useState<Bed | null>(null);

  const sector = sectors.find((s) => s.id === activeSector);
  const sectorBeds = useMemo(
    () => beds.filter((b) => b.sectorId === activeSector),
    [beds, activeSector],
  );
  const occupied = sectorBeds.filter((b) => b.status === "occupied" || b.status === "isolation").length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-primary">Operação clínica</p>
        <h1 className="text-3xl font-semibold tracking-tight">Mapa de leitos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Selecione um setor para gerenciar internações, altas e isolamentos.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-2">
        {sectors.map((s) => {
          const active = activeSector === s.id;
          return (
            <button
              key={s.id}
              onClick={() => setActiveSector(s.id)}
              className={[
                "rounded-xl px-4 py-2 text-sm font-medium transition-all",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted",
              ].join(" ")}
            >
              {s.name}
            </button>
          );
        })}
      </div>

      {/* Sector metadata */}
      {sector && (
        <div className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:grid-cols-3">
          <MetaItem label="Responsável" value={sector.chief} />
          <MetaItem
            label="Tipo de unidade"
            value={sector.type === "critical" ? "Unidade crítica" : "Enfermaria"}
          />
          <MetaItem
            label="Ocupação atual"
            value={`${occupied}/${sectorBeds.length} leitos`}
          />
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        {(["vacant", "occupied", "cleaning", "isolation"] as const).map((k) => (
          <span
            key={k}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${statusMeta[k].chip}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusMeta[k].dot}`} />
            {statusMeta[k].label}
          </span>
        ))}
      </div>

      {/* Bed grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {sectorBeds.map((b) => (
          <BedCard
            key={b.id}
            bed={b}
            onIntern={() => setInternBed(b)}
            onManage={() => setManageBed(b)}
            onRelease={() => releaseCleaning(b.id)}
          />
        ))}
      </div>

      {internBed && (
        <InternModal
          bed={internBed}
          onClose={() => setInternBed(null)}
          onConfirm={(p) => {
            internPatient(internBed.id, p);
            setInternBed(null);
          }}
        />
      )}

      {manageBed && (
        <ManageModal
          bed={manageBed}
          onClose={() => setManageBed(null)}
          onDischarge={() => {
            dischargePatient(manageBed.id);
            setManageBed(null);
          }}
          onIsolate={() => {
            moveToIsolation(manageBed.id);
            setManageBed(null);
          }}
        />
      )}
    </div>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

function BedCard({
  bed,
  onIntern,
  onManage,
  onRelease,
}: {
  bed: Bed;
  onIntern: () => void;
  onManage: () => void;
  onRelease: () => void;
}) {
  const meta = statusMeta[bed.status];

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-md ${meta.soft}`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Leito</p>
          <p className="text-lg font-semibold text-foreground">{bed.label}</p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.chip}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
          {meta.label}
        </span>
      </div>

      {bed.status === "occupied" && bed.patient && (
        <div className="space-y-2 text-sm">
          <p className="font-medium text-foreground">{bed.patient.name}</p>
          <p className="text-xs text-muted-foreground">
            {bed.patient.age} anos · {bed.patient.diagnosis}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {bed.patient.admissionDate ? formatDate(bed.patient.admissionDate) : "—"}
            </span>
            <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
              {bed.patient.admissionDate ? daysSince(bed.patient.admissionDate) : 0}d internado
            </span>
          </div>
        </div>
      )}

      {bed.status === "isolation" && (
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-violet-700 dark:text-violet-300">
            <Biohazard className="h-4 w-4" />
            <span className="text-xs font-medium uppercase tracking-wide">Protocolo de isolamento</span>
          </div>
          {bed.patient && (
            <>
              <p className="font-medium text-foreground">{bed.patient.name}</p>
              <p className="text-xs text-muted-foreground">{bed.patient.diagnosis}</p>
            </>
          )}
          <p className="text-xs text-muted-foreground">
            Bloqueado para admissões padrão. Requer paramentação especial.
          </p>
        </div>
      )}

      {bed.status === "cleaning" && (
        <div className="flex items-center gap-3 text-sm text-amber-700 dark:text-amber-300">
          <Sparkles className="h-5 w-5 animate-spin-slow" />
          <p className="text-xs">Higienização em andamento</p>
        </div>
      )}

      {bed.status === "vacant" && (
        <p className="text-xs text-emerald-700 dark:text-emerald-300">
          Pronto para nova internação
        </p>
      )}

      <div className="mt-auto pt-1">
        {bed.status === "vacant" && (
          <button
            onClick={onIntern}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
          >
            <UserPlus className="h-4 w-4" /> Internar
          </button>
        )}
        {(bed.status === "occupied" || bed.status === "isolation") && (
          <button
            onClick={onManage}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <Settings className="h-4 w-4" /> Gerenciar
          </button>
        )}
        {bed.status === "cleaning" && (
          <button
            onClick={onRelease}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-600"
          >
            <Sparkles className="h-4 w-4" /> Liberar leito
          </button>
        )}
      </div>
    </div>
  );
}

function InternModal({
  bed,
  onClose,
  onConfirm,
}: {
  bed: Bed;
  onClose: () => void;
  onConfirm: (p: { name: string; age: number; diagnosis: string }) => void;
}) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const valid = name.trim() && diagnosis.trim() && Number(age) > 0;
  return (
    <ModalShell title={`Internar paciente · ${bed.label}`} onClose={onClose}>
      <div className="space-y-4 px-6 py-5">
        <Field label="Nome do paciente">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
            placeholder="Ex: João Pedro"
          />
        </Field>
        <Field label="Idade">
          <input
            type="number"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
            placeholder="Ex: 54"
          />
        </Field>
        <Field label="Diagnóstico de admissão">
          <textarea
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
            placeholder="Hipótese diagnóstica principal…"
          />
        </Field>
      </div>
      <ModalFooter>
        <button
          onClick={onClose}
          className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
        >
          Cancelar
        </button>
        <button
          disabled={!valid}
          onClick={() => valid && onConfirm({ name: name.trim(), age: Number(age), diagnosis: diagnosis.trim() })}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          Confirmar internação
        </button>
      </ModalFooter>
    </ModalShell>
  );
}

function ManageModal({
  bed,
  onClose,
  onDischarge,
  onIsolate,
}: {
  bed: Bed;
  onClose: () => void;
  onDischarge: () => void;
  onIsolate: () => void;
}) {
  return (
    <ModalShell title={`Gerenciar · ${bed.label}`} onClose={onClose}>
      <div className="space-y-4 px-6 py-5">
        {bed.patient && (
          <div className="rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-sm font-semibold text-foreground">{bed.patient.name}</p>
            <p className="text-xs text-muted-foreground">
              {bed.patient.age} anos · {bed.patient.diagnosis}
            </p>
            {bed.patient.admissionDate && (
              <p className="mt-1 text-xs text-muted-foreground">
                Internado em {formatDate(bed.patient.admissionDate)} · {daysSince(bed.patient.admissionDate)} dias
              </p>
            )}
          </div>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            onClick={onDischarge}
            className="flex items-start gap-3 rounded-xl border border-border bg-background p-4 text-left transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600">
              <LogOut className="h-4 w-4" />
            </span>
            <span>
              <p className="text-sm font-semibold text-foreground">Emitir alta</p>
              <p className="text-xs text-muted-foreground">
                Leito enviado para higienização automaticamente.
              </p>
            </span>
          </button>
          <button
            onClick={onIsolate}
            disabled={bed.status === "isolation"}
            className="flex items-start gap-3 rounded-xl border border-border bg-background p-4 text-left transition-colors hover:border-violet-500/40 hover:bg-violet-500/5 disabled:opacity-50"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/15 text-violet-600">
              <ShieldAlert className="h-4 w-4" />
            </span>
            <span>
              <p className="text-sm font-semibold text-foreground">Mover p/ isolamento</p>
              <p className="text-xs text-muted-foreground">
                Aciona protocolo especial e bloqueia admissões.
              </p>
            </span>
          </button>
        </div>
      </div>
      <ModalFooter>
        <button
          onClick={onClose}
          className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
        >
          Fechar
        </button>
      </ModalFooter>
    </ModalShell>
  );
}

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4 backdrop-blur-sm animate-pop-in">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
        <div className="flex items-start justify-between border-b border-border px-6 py-4">
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ModalFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/40 px-6 py-3">
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
