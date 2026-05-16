export type BedStatus = "vacant" | "occupied" | "cleaning" | "isolation";
export type SectorType = "critical" | "infirmary";
export type Priority = "emergency" | "very_urgent" | "urgent" | "standard";

export interface Patient {
  id: string;
  name: string;
  age: number;
  diagnosis: string;
  admissionDate?: string; // ISO
}

export interface Bed {
  id: string;
  label: string;
  sectorId: string;
  status: BedStatus;
  patient?: Patient;
}

export interface Sector {
  id: string;
  name: string;
  type: SectorType;
  chief: string;
}

export interface WaitlistEntry {
  id: string;
  patient: Patient;
  priority: Priority;
  requestedSectorId: string;
  origin: string;
  note: string;
  waitingSince: string; // ISO
}

export interface AuditLog {
  id: string;
  timestamp: string;
  action: string;
  patient: string;
  detail: string;
}

export const initialSectors: Sector[] = [
  { id: "uti1", name: "UTI 1", type: "critical", chief: "Coord. Mariana Lopes" },
  { id: "uti2", name: "UTI 2", type: "critical", chief: "Coord. Rafael Mendes" },
  { id: "cm", name: "Clínica Médica", type: "infirmary", chief: "Coord. Júlia Faria" },
  { id: "cc", name: "Clínica Cirúrgica", type: "infirmary", chief: "Coord. Bruno Tavares" },
];

const mk = (
  sectorId: string,
  prefix: string,
  count: number,
  fillers: Array<{ status: BedStatus; patient?: Patient }> = [],
): Bed[] =>
  Array.from({ length: count }, (_, i) => {
    const f = fillers[i];
    return {
      id: `${sectorId}-${i + 1}`,
      label: `Leito ${prefix}${(i + 1).toString().padStart(2, "0")}`,
      sectorId,
      status: f?.status ?? "vacant",
      patient: f?.patient,
    };
  });

const today = new Date();
const daysAgo = (d: number) =>
  new Date(today.getTime() - d * 24 * 60 * 60 * 1000).toISOString();

export const initialBeds: Bed[] = [
  ...mk("uti1", "1", 12, [
    { status: "occupied", patient: { id: "p1", name: "Carlos Almeida", age: 67, diagnosis: "Sepse pulmonar", admissionDate: daysAgo(4) } },
    { status: "occupied", patient: { id: "p2", name: "Heloísa Ramos", age: 54, diagnosis: "Pós-operatório cardíaco", admissionDate: daysAgo(2) } },
    { status: "isolation", patient: { id: "p3", name: "João Pedro Lima", age: 71, diagnosis: "Influenza A grave", admissionDate: daysAgo(6) } },
    { status: "occupied", patient: { id: "p4", name: "Marta Souza", age: 60, diagnosis: "IAM", admissionDate: daysAgo(1) } },
    { status: "cleaning" },
    { status: "occupied", patient: { id: "p5", name: "Antônio Reis", age: 78, diagnosis: "AVC isquêmico", admissionDate: daysAgo(8) } },
    { status: "occupied", patient: { id: "p6", name: "Lúcia Pereira", age: 45, diagnosis: "Choque séptico", admissionDate: daysAgo(3) } },
    { status: "vacant" },
    { status: "occupied", patient: { id: "p7", name: "Renato Vieira", age: 39, diagnosis: "Politrauma", admissionDate: daysAgo(5) } },
  ]),
  ...mk("uti2", "2", 10, [
    { status: "occupied", patient: { id: "p8", name: "Sandra Oliveira", age: 58, diagnosis: "Insuf. respiratória", admissionDate: daysAgo(2) } },
    { status: "vacant" },
    { status: "occupied", patient: { id: "p9", name: "Pedro Henrique", age: 33, diagnosis: "Pancreatite aguda", admissionDate: daysAgo(7) } },
    { status: "cleaning" },
    { status: "isolation", patient: { id: "p10", name: "Beatriz Cunha", age: 29, diagnosis: "Tuberculose", admissionDate: daysAgo(10) } },
    { status: "occupied", patient: { id: "p11", name: "Edson Moraes", age: 64, diagnosis: "Edema agudo de pulmão", admissionDate: daysAgo(1) } },
  ]),
  ...mk("cm", "CM", 20, [
    { status: "occupied", patient: { id: "p12", name: "Vera Lúcia", age: 70, diagnosis: "ICC descompensada", admissionDate: daysAgo(3) } },
    { status: "occupied", patient: { id: "p13", name: "Marcos Dias", age: 52, diagnosis: "DPOC exacerbada", admissionDate: daysAgo(5) } },
    { status: "vacant" },
    { status: "occupied", patient: { id: "p14", name: "Cláudia Nunes", age: 41, diagnosis: "Pneumonia", admissionDate: daysAgo(2) } },
    { status: "cleaning" },
    { status: "vacant" },
    { status: "occupied", patient: { id: "p15", name: "Hugo Bastos", age: 66, diagnosis: "Diabetes descompensada", admissionDate: daysAgo(4) } },
    { status: "occupied", patient: { id: "p16", name: "Tereza Gomes", age: 73, diagnosis: "ITU complicada", admissionDate: daysAgo(2) } },
  ]),
  ...mk("cc", "CR", 15, [
    { status: "occupied", patient: { id: "p17", name: "Felipe Andrade", age: 47, diagnosis: "Pós-op. colecistectomia", admissionDate: daysAgo(1) } },
    { status: "vacant" },
    { status: "occupied", patient: { id: "p18", name: "Adriana Castro", age: 55, diagnosis: "Pós-op. herniorrafia", admissionDate: daysAgo(2) } },
    { status: "vacant" },
    { status: "cleaning" },
    { status: "occupied", patient: { id: "p19", name: "Roberto Silva", age: 62, diagnosis: "Pós-op. prostatectomia", admissionDate: daysAgo(3) } },
  ]),
];

const minsAgo = (m: number) => new Date(Date.now() - m * 60 * 1000).toISOString();

export const initialWaitlist: WaitlistEntry[] = [
  {
    id: "w1",
    patient: { id: "wp1", name: "Maria Aparecida", age: 68, diagnosis: "Sepse de foco urinário" },
    priority: "emergency",
    requestedSectorId: "uti1",
    origin: "UPA Central",
    note: "Hipotensa, lactato elevado, em DVA",
    waitingSince: minsAgo(135),
  },
  {
    id: "w2",
    patient: { id: "wp2", name: "Diego Fernandes", age: 24, diagnosis: "Politrauma por acidente moto" },
    priority: "very_urgent",
    requestedSectorId: "uti2",
    origin: "Pronto Socorro",
    note: "Estável, aguardando vaga em UTI para monitorização",
    waitingSince: minsAgo(80),
  },
  {
    id: "w3",
    patient: { id: "wp3", name: "Eliane Tavares", age: 49, diagnosis: "Pneumonia comunitária" },
    priority: "urgent",
    requestedSectorId: "cm",
    origin: "Ambulatório",
    note: "Necessita oxigenoterapia, antibiótico EV",
    waitingSince: minsAgo(220),
  },
  {
    id: "w4",
    patient: { id: "wp4", name: "Otávio Pinto", age: 36, diagnosis: "Cólica renal complicada" },
    priority: "standard",
    requestedSectorId: "cc",
    origin: "Consulta eletiva",
    note: "Programado para procedimento cirúrgico",
    waitingSince: minsAgo(400),
  },
  {
    id: "w5",
    patient: { id: "wp5", name: "Patrícia Mello", age: 58, diagnosis: "AVE em investigação" },
    priority: "emergency",
    requestedSectorId: "uti1",
    origin: "SAMU",
    note: "Déficit motor à direita, NIHSS 14",
    waitingSince: minsAgo(45),
  },
  {
    id: "w6",
    patient: { id: "wp6", name: "Ricardo Alves", age: 71, diagnosis: "Descompensação cardíaca" },
    priority: "very_urgent",
    requestedSectorId: "cm",
    origin: "UPA Norte",
    note: "Dispneia em repouso, ECG alterado",
    waitingSince: minsAgo(170),
  },
];

export const initialAuditLogs: AuditLog[] = [
  { id: "l1", timestamp: minsAgo(30), action: "Alta hospitalar", patient: "Joana Ribeiro", detail: "Leito CM05 — Clínica Médica" },
  { id: "l2", timestamp: minsAgo(90), action: "Admissão", patient: "Carlos Almeida", detail: "Leito 101 — UTI 1" },
  { id: "l3", timestamp: minsAgo(160), action: "Transferência", patient: "Mauro Santos", detail: "UTI 2 → Clínica Médica" },
  { id: "l4", timestamp: minsAgo(240), action: "Isolamento", patient: "Beatriz Cunha", detail: "Leito 205 — UTI 2" },
  { id: "l5", timestamp: minsAgo(310), action: "Alta hospitalar", patient: "Sérgio Lopes", detail: "Leito CR03 — Clínica Cirúrgica" },
  { id: "l6", timestamp: minsAgo(420), action: "Limpeza concluída", patient: "—", detail: "Leito 108 — UTI 1" },
  { id: "l7", timestamp: minsAgo(560), action: "Admissão", patient: "Renato Vieira", detail: "Leito 109 — UTI 1" },
  { id: "l8", timestamp: minsAgo(700), action: "Alta hospitalar", patient: "Helena Castro", detail: "Leito CM12 — Clínica Médica" },
];

export const priorityMeta: Record<Priority, { label: string; tone: string }> = {
  emergency: { label: "Emergência", tone: "bg-rose-500/15 text-rose-600 border-rose-500/30" },
  very_urgent: { label: "Muito Urgente", tone: "bg-orange-500/15 text-orange-600 border-orange-500/30" },
  urgent: { label: "Urgente", tone: "bg-amber-500/15 text-amber-600 border-amber-500/30" },
  standard: { label: "Padrão", tone: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30" },
};

export const priorityRank: Record<Priority, number> = {
  emergency: 0,
  very_urgent: 1,
  urgent: 2,
  standard: 3,
};
