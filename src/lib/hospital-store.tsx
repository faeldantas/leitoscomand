import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import {
  initialAuditLogs,
  initialBeds,
  initialSectors,
  initialWaitlist,
  type AuditLog,
  type Bed,
  type BedStatus,
  type Patient,
  type Sector,
  type SectorType,
  type WaitlistEntry,
} from "@/lib/mock-data";

interface HospitalContextValue {
  sectors: Sector[];
  beds: Bed[];
  waitlist: WaitlistEntry[];
  logs: AuditLog[];
  admitFromWaitlist: (waitlistId: string, bedId: string) => void;
  internPatient: (bedId: string, patient: Omit<Patient, "id" | "admissionDate">) => void;
  dischargePatient: (bedId: string) => void;
  moveToIsolation: (bedId: string) => void;
  releaseCleaning: (bedId: string) => void;
  addSector: (s: { name: string; type: SectorType; chief: string }) => void;
  addBed: (sectorId: string, label: string) => void;
  setBedStatus: (bedId: string, status: BedStatus) => void;
}

const Ctx = createContext<HospitalContextValue | null>(null);

export function HospitalProvider({ children }: { children: ReactNode }) {
  const [sectors, setSectors] = useState<Sector[]>(initialSectors);
  const [beds, setBeds] = useState<Bed[]>(initialBeds);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>(initialWaitlist);
  const [logs, setLogs] = useState<AuditLog[]>(initialAuditLogs);

  const pushLog = useCallback((entry: Omit<AuditLog, "id" | "timestamp">) => {
    setLogs((prev) => [
      { ...entry, id: `l${Date.now()}`, timestamp: new Date().toISOString() },
      ...prev,
    ]);
  }, []);

  const admitFromWaitlist = useCallback(
    (waitlistId: string, bedId: string) => {
      const entry = waitlist.find((w) => w.id === waitlistId);
      const bed = beds.find((b) => b.id === bedId);
      if (!entry || !bed) return;
      setBeds((prev) =>
        prev.map((b) =>
          b.id === bedId
            ? {
                ...b,
                status: "occupied",
                patient: { ...entry.patient, admissionDate: new Date().toISOString() },
              }
            : b,
        ),
      );
      setWaitlist((prev) => prev.filter((w) => w.id !== waitlistId));
      pushLog({ action: "Admissão", patient: entry.patient.name, detail: `${bed.label}` });
    },
    [waitlist, beds, pushLog],
  );

  const internPatient: HospitalContextValue["internPatient"] = useCallback(
    (bedId, patient) => {
      const bed = beds.find((b) => b.id === bedId);
      if (!bed) return;
      setBeds((prev) =>
        prev.map((b) =>
          b.id === bedId
            ? {
                ...b,
                status: "occupied",
                patient: {
                  ...patient,
                  id: `mp${Date.now()}`,
                  admissionDate: new Date().toISOString(),
                },
              }
            : b,
        ),
      );
      pushLog({ action: "Internação manual", patient: patient.name, detail: bed.label });
    },
    [beds, pushLog],
  );

  const dischargePatient = useCallback(
    (bedId: string) => {
      const bed = beds.find((b) => b.id === bedId);
      if (!bed?.patient) return;
      const name = bed.patient.name;
      setBeds((prev) =>
        prev.map((b) => (b.id === bedId ? { ...b, status: "cleaning", patient: undefined } : b)),
      );
      pushLog({ action: "Alta hospitalar", patient: name, detail: bed.label });
    },
    [beds, pushLog],
  );

  const moveToIsolation = useCallback(
    (bedId: string) => {
      const bed = beds.find((b) => b.id === bedId);
      if (!bed) return;
      setBeds((prev) => prev.map((b) => (b.id === bedId ? { ...b, status: "isolation" } : b)));
      pushLog({ action: "Isolamento", patient: bed.patient?.name ?? "—", detail: bed.label });
    },
    [beds, pushLog],
  );

  const releaseCleaning = useCallback(
    (bedId: string) => {
      const bed = beds.find((b) => b.id === bedId);
      if (!bed) return;
      setBeds((prev) =>
        prev.map((b) => (b.id === bedId ? { ...b, status: "vacant", patient: undefined } : b)),
      );
      pushLog({ action: "Limpeza concluída", patient: "—", detail: bed.label });
    },
    [beds, pushLog],
  );

  const addSector: HospitalContextValue["addSector"] = useCallback((s) => {
    setSectors((prev) => [
      ...prev,
      { id: `s${Date.now()}`, name: s.name, type: s.type, chief: s.chief },
    ]);
  }, []);

  const addBed: HospitalContextValue["addBed"] = useCallback((sectorId, label) => {
    setBeds((prev) => [
      ...prev,
      { id: `${sectorId}-${Date.now()}`, label, sectorId, status: "vacant" },
    ]);
  }, []);

  const setBedStatus: HospitalContextValue["setBedStatus"] = useCallback((bedId, status) => {
    setBeds((prev) => prev.map((b) => (b.id === bedId ? { ...b, status } : b)));
  }, []);

  const value = useMemo<HospitalContextValue>(
    () => ({
      sectors,
      beds,
      waitlist,
      logs,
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
