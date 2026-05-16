import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Clock, Hospital, Search, UserPlus, X } from "lucide-react";
import { useHospital } from "@/lib/hospital-store";
import { priorityMeta, priorityRank, type WaitlistEntry } from "@/lib/mock-data";
import { formatElapsed } from "@/lib/time";
import { statusMeta } from "@/lib/status";

export const Route = createFileRoute("/_app/waitlist")({
  head: () => ({
    meta: [
      { title: "Fila de Espera — SisLeitos Pro" },
      { name: "description", content: "Lista priorizada de pacientes aguardando admissão hospitalar." },
    ],
  }),
  component: WaitlistPage,
});

function WaitlistPage() {
  const { waitlist, sectors, beds, admitFromWaitlist } = useHospital();
  const [query, setQuery] = useState("");
  const [admitting, setAdmitting] = useState<WaitlistEntry | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return waitlist
      .filter((w) =>
        q
          ? w.patient.name.toLowerCase().includes(q) ||
            w.patient.diagnosis.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
  }, [waitlist, query]);

  const sectorName = (id: string) => sectors.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Triagem</p>
          <h1 className="text-3xl font-semibold tracking-tight">Fila de espera</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {waitlist.length} pacientes aguardando admissão por ordem de prioridade clínica.
          </p>
        </div>
        <div className="flex w-full max-w-sm items-center gap-2 rounded-xl border border-border bg-card px-3 py-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar paciente ou diagnóstico…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((w) => {
          const meta = priorityMeta[w.priority];
          return (
            <article
              key={w.id}
              className="group relative flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-md animate-pop-in"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${meta.tone}`}>
                    {meta.label}
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-foreground">
                    {w.patient.name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {w.patient.age} anos · {w.origin}
                  </p>
                </div>
                <div className="flex flex-col items-end">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" /> aguardando
                  </div>
                  <span className="font-mono text-sm font-semibold text-foreground">
                    {formatElapsed(w.waitingSince)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-3">
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Diagnóstico</p>
                  <p className="text-sm font-medium text-foreground">{w.patient.diagnosis}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-muted-foreground">Setor solicitado</p>
                  <p className="text-sm font-medium text-foreground">
                    {sectorName(w.requestedSectorId)}
                  </p>
                </div>
              </div>

              <p className="line-clamp-2 text-sm text-muted-foreground">“{w.note}”</p>

              <button
                onClick={() => setAdmitting(w)}
                className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <UserPlus className="h-4 w-4" /> Admitir paciente
              </button>
            </article>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
            Nenhum paciente encontrado.
          </div>
        )}
      </div>

      {admitting && (
        <AdmitModal
          entry={admitting}
          onClose={() => setAdmitting(null)}
          beds={beds.filter(
            (b) => b.sectorId === admitting.requestedSectorId && b.status === "vacant",
          )}
          sectorName={sectorName(admitting.requestedSectorId)}
          onConfirm={(bedId) => {
            admitFromWaitlist(admitting.id, bedId);
            setAdmitting(null);
          }}
        />
      )}
    </div>
  );
}

function AdmitModal({
  entry,
  beds,
  sectorName,
  onClose,
  onConfirm,
}: {
  entry: WaitlistEntry;
  beds: { id: string; label: string }[];
  sectorName: string;
  onClose: () => void;
  onConfirm: (bedId: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(beds[0]?.id ?? null);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4 backdrop-blur-sm animate-pop-in">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
        <div className="flex items-start justify-between border-b border-border px-6 py-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Admissão</p>
            <h2 className="text-lg font-semibold text-foreground">{entry.patient.name}</h2>
            <p className="text-xs text-muted-foreground">
              Setor solicitado: <span className="font-medium text-foreground">{sectorName}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-sm text-muted-foreground">
            Selecione um leito vago disponível para este setor:
          </p>
          {beds.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
              <Hospital className="h-4 w-4" /> Nenhum leito vago disponível no setor.
            </div>
          ) : (
            <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
              {beds.map((b) => {
                const active = selected === b.id;
                return (
                  <button
                    key={b.id}
                    onClick={() => setSelected(b.id)}
                    className={[
                      "flex flex-col items-start gap-1 rounded-xl border p-3 text-left text-sm transition-all",
                      active
                        ? `border-emerald-500 ring-2 ${statusMeta.vacant.ring} bg-emerald-50 dark:bg-emerald-500/10`
                        : "border-border bg-background hover:border-emerald-400/50",
                    ].join(" ")}
                  >
                    <span className="text-[10px] uppercase text-emerald-600">Vago</span>
                    <span className="font-medium text-foreground">{b.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/40 px-6 py-3">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
          >
            Cancelar
          </button>
          <button
            disabled={!selected}
            onClick={() => selected && onConfirm(selected)}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            Confirmar admissão
          </button>
        </div>
      </div>
    </div>
  );
}
