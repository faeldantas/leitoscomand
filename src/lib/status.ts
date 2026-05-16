import type { BedStatus } from "@/lib/mock-data";

export const statusMeta: Record<
  BedStatus,
  { label: string; dot: string; chip: string; ring: string; soft: string }
> = {
  vacant: {
    label: "Vago",
    dot: "bg-emerald-500",
    chip: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
    ring: "ring-emerald-500/40",
    soft: "bg-emerald-50/60 dark:bg-emerald-500/5",
  },
  occupied: {
    label: "Ocupado",
    dot: "bg-rose-500",
    chip: "bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-300",
    ring: "ring-rose-500/40",
    soft: "bg-rose-50/60 dark:bg-rose-500/5",
  },
  cleaning: {
    label: "Higienização",
    dot: "bg-amber-500",
    chip: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
    ring: "ring-amber-500/40",
    soft: "bg-amber-50/60 dark:bg-amber-500/5",
  },
  isolation: {
    label: "Isolamento",
    dot: "bg-violet-500",
    chip: "bg-violet-500/15 text-violet-700 border-violet-500/30 dark:text-violet-300",
    ring: "ring-violet-500/40",
    soft: "bg-violet-50/60 dark:bg-violet-500/5",
  },
};
