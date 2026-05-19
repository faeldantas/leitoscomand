import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import type {
  AuditLog,
  Bed,
  BedStatus,
  Patient,
  Sector,
  SectorType,
  WaitlistEntry,
} from "@/lib/mock-data";

interface HospitalContextValue {
  sectors: Sector[];
  beds: Bed[];
  waitlist: WaitlistEntry[];
  logs: AuditLog[];
  loading: boolean;
  admitFromWaitlist: (waitlistId: string, bedId: string) => Promise<void>;
  internPatient: (bedId: string, patient: Omit<Patient, "id" | "admissionDate">) => Promise<void>;
  dischargePatient: (bedId: string) => Promise<void>;
  moveToIsolation: (bedId: string) => Promise<void>;
  releaseCleaning: (bedId: string) => Promise<void>;
  addSector: (s: { name: string; type: SectorType; chief: string }) => Promise<void>;
  addBed: (sectorId: string, label: string) => Promise<void>;
  setBedStatus: (bedId: string, status: BedStatus) => Promise<void>;
}

const Ctx = createContext<HospitalContextValue | null>(null);

// ---- row -> domain mappers ----
type BedRow = {
  id: string;
  label: string;
  sector_id: string;
  status: BedStatus;
  patient_name: string | null;
  patient_age: number | null;
  patient_diagnosis: string | null;
  admission_date: string | null;
};
type WaitlistRow = {
  id: string;
  patient_name: string;
  patient_age: number;
  patient_diagnosis: string;
  priority: WaitlistEntry["priority"];
  requested_sector_id: string;
  origin: string;
  note: string;
  waiting_since: string;
};
type LogRow = { id: string; timestamp: string; action: string; patient: string; detail: string };
type SectorRow = { id: string; name: string; type: SectorType; chief: string };

const mapBed = (r: BedRow): Bed => ({
  id: r.id,
  label: r.label,
  sectorId: r.sector_id,
  status: r.status,
  patient: r.patient_name
    ? {
        id: r.id,
        name: r.patient_name,
        age: r.patient_age ?? 0,
        diagnosis: r.patient_diagnosis ?? "",
        admissionDate: r.admission_date ?? undefined,
      }
    : undefined,
});
const mapWait = (r: WaitlistRow): WaitlistEntry => ({
  id: r.id,
  patient: { id: r.id, name: r.patient_name, age: r.patient_age, diagnosis: r.patient_diagnosis },
  priority: r.priority,
  requestedSectorId: r.requested_sector_id,
  origin: r.origin,
  note: r.note,
  waitingSince: r.waiting_since,
});
const mapLog = (r: LogRow): AuditLog => ({
  id: r.id,
  timestamp: r.timestamp,
  action: r.action,
  patient: r.patient,
  detail: r.detail,
});

export function HospitalProvider({ children }: { children: ReactNode }) {
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Initial fetch + realtime
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [s, b, w, l] = await Promise.all([
        supabase.from("sectors").select("*").order("name"),
        supabase.from("beds").select("*").order("label"),
        supabase.from("waitlist").select("*"),
        supabase.from("audit_logs").select("*").order("timestamp", { ascending: false }).limit(100),
      ]);
      if (!mounted) return;
      if (s.data) setSectors(s.data as SectorRow[]);
      if (b.data) setBeds((b.data as BedRow[]).map(mapBed));
      if (w.data) setWaitlist((w.data as WaitlistRow[]).map(mapWait));
      if (l.data) setLogs((l.data as LogRow[]).map(mapLog));
      setLoading(false);
    })();

    const channel = supabase
      .channel("hospital-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "beds" }, (payload) => {
        if (payload.eventType === "DELETE") {
          setBeds((prev) => prev.filter((x) => x.id !== (payload.old as BedRow).id));
        } else {
          const row = mapBed(payload.new as BedRow);
          setBeds((prev) => {
            const i = prev.findIndex((x) => x.id === row.id);
            if (i === -1) return [...prev, row];
            const copy = prev.slice();
            copy[i] = row;
            return copy;
          });
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "waitlist" }, (payload) => {
        if (payload.eventType === "DELETE") {
          setWaitlist((prev) => prev.filter((x) => x.id !== (payload.old as WaitlistRow).id));
        } else {
          const row = mapWait(payload.new as WaitlistRow);
          setWaitlist((prev) => {
            const i = prev.findIndex((x) => x.id === row.id);
            if (i === -1) return [...prev, row];
            const copy = prev.slice();
            copy[i] = row;
            return copy;
          });
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "audit_logs" }, (payload) => {
        if (payload.eventType === "INSERT") {
          setLogs((prev) => [mapLog(payload.new as LogRow), ...prev].slice(0, 100));
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "sectors" }, (payload) => {
        if (payload.eventType === "DELETE") {
          setSectors((prev) => prev.filter((x) => x.id !== (payload.old as SectorRow).id));
        } else {
          const row = payload.new as SectorRow;
          setSectors((prev) => {
            const i = prev.findIndex((x) => x.id === row.id);
            if (i === -1) return [...prev, row];
            const copy = prev.slice();
            copy[i] = row;
            return copy;
          });
        }
      })
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, []);

  const pushLog = useCallback(async (action: string, patient: string, detail: string) => {
    const { data: u } = await supabase.auth.getUser();
    await supabase.from("audit_logs").insert({
      action,
      patient,
      detail,
      user_id: u.user?.id ?? null,
    });
  }, []);

  const sectorBedLabel = useCallback(
    (bedId: string) => {
      const b = beds.find((x) => x.id === bedId);
      const s = sectors.find((x) => x.id === b?.sectorId);
      return `${b?.label ?? bedId}${s ? ` — ${s.name}` : ""}`;
    },
    [beds, sectors],
  );

  const admitFromWaitlist = useCallback(
    async (waitlistId: string, bedId: string) => {
      const entry = waitlist.find((w) => w.id === waitlistId);
      if (!entry) return;
      await supabase
        .from("beds")
        .update({
          status: "occupied",
          patient_name: entry.patient.name,
          patient_age: entry.patient.age,
          patient_diagnosis: entry.patient.diagnosis,
          admission_date: new Date().toISOString(),
        })
        .eq("id", bedId);
      await supabase.from("waitlist").delete().eq("id", waitlistId);
      await pushLog("Admissão", entry.patient.name, sectorBedLabel(bedId));
    },
    [waitlist, pushLog, sectorBedLabel],
  );

  const internPatient: HospitalContextValue["internPatient"] = useCallback(
    async (bedId, patient) => {
      await supabase
        .from("beds")
        .update({
          status: "occupied",
          patient_name: patient.name,
          patient_age: patient.age,
          patient_diagnosis: patient.diagnosis,
          admission_date: new Date().toISOString(),
        })
        .eq("id", bedId);
      await pushLog("Internação manual", patient.name, sectorBedLabel(bedId));
    },
    [pushLog, sectorBedLabel],
  );

  const dischargePatient = useCallback(
    async (bedId: string) => {
      const bed = beds.find((b) => b.id === bedId);
      const name = bed?.patient?.name ?? "—";
      await supabase
        .from("beds")
        .update({
          status: "cleaning",
          patient_name: null,
          patient_age: null,
          patient_diagnosis: null,
          admission_date: null,
        })
        .eq("id", bedId);
      await pushLog("Alta hospitalar", name, sectorBedLabel(bedId));
    },
    [beds, pushLog, sectorBedLabel],
  );

  const moveToIsolation = useCallback(
    async (bedId: string) => {
      const bed = beds.find((b) => b.id === bedId);
      await supabase.from("beds").update({ status: "isolation" }).eq("id", bedId);
      await pushLog("Isolamento", bed?.patient?.name ?? "—", sectorBedLabel(bedId));
    },
    [beds, pushLog, sectorBedLabel],
  );

  const releaseCleaning = useCallback(
    async (bedId: string) => {
      await supabase
        .from("beds")
        .update({
          status: "vacant",
          patient_name: null,
          patient_age: null,
          patient_diagnosis: null,
          admission_date: null,
        })
        .eq("id", bedId);
      await pushLog("Limpeza concluída", "—", sectorBedLabel(bedId));
    },
    [pushLog, sectorBedLabel],
  );

  const addSector: HospitalContextValue["addSector"] = useCallback(async (s) => {
    await supabase.from("sectors").insert({ name: s.name, type: s.type, chief: s.chief });
  }, []);

  const addBed: HospitalContextValue["addBed"] = useCallback(async (sectorId, label) => {
    await supabase.from("beds").insert({ sector_id: sectorId, label, status: "vacant" });
  }, []);

  const setBedStatus: HospitalContextValue["setBedStatus"] = useCallback(
    async (bedId, status) => {
      await supabase.from("beds").update({ status }).eq("id", bedId);
    },
    [],
  );

  const value = useMemo<HospitalContextValue>(
    () => ({
      sectors,
      beds,
      waitlist,
      logs,
      loading,
      admitFromWaitlist,
      internPatient,
      dischargePatient,
      moveToIsolation,
      releaseCleaning,
      addSector,
      addBed,
      setBedStatus,
    }),
    [
      sectors,
      beds,
      waitlist,
      logs,
      loading,
      admitFromWaitlist,
      internPatient,
      dischargePatient,
      moveToIsolation,
      releaseCleaning,
      addSector,
      addBed,
      setBedStatus,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useHospital() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useHospital must be used within HospitalProvider");
  return v;
}
