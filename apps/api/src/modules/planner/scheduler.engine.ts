import { WorkspaceType } from '@prisma/client';

export interface TimeWindowMinutes {
  startMinute: number; // 0..1439
  endMinute: number;   // 1..1440
}

export interface CandidateStudyTask {
  id: string;
  title: string;
  workspaceType: WorkspaceType;
  estimatedMinutes: number;
  priority: number; // 1..5
  dueAt: Date | null;
  isRevision: boolean;
  prerequisitesCompleted: boolean;
  startPage?: number | null;
  endPage?: number | null;
  pageCount?: number | null;
}

export interface ScheduleInput {
  planDate: string; // YYYY-MM-DD
  availableWindows: TimeWindowMinutes[];
  dailyStudyMinutes: number;
  trackBalance: { programmingPercent: number; institutePercent: number };
  existingCommitments?: TimeWindowMinutes[];
  candidateTasks: CandidateStudyTask[];
}

export interface ScheduledPlanItem {
  taskId: string | null;
  title: string;
  workspaceType: WorkspaceType;
  scheduledStart: Date;
  scheduledEnd: Date;
  estimatedMinutes: number;
  reason: string;
  isBreak: boolean;
  orderIndex: number;
}

export interface UnscheduledTaskReport {
  taskId: string;
  title: string;
  reason: string;
}

export interface ScheduleProposal {
  items: ScheduledPlanItem[];
  warnings: string[];
  unscheduled: UnscheduledTaskReport[];
}

export function parseHHMMToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  return h * 60 + m;
}

function subtractCommitments(
  windows: TimeWindowMinutes[],
  commitments: TimeWindowMinutes[],
): TimeWindowMinutes[] {
  let slots = windows
    .filter((w) => w.endMinute > w.startMinute)
    .map((w) => ({ ...w }))
    .sort((a, b) => a.startMinute - b.startMinute);

  for (const block of commitments) {
    if (block.endMinute <= block.startMinute) continue;
    const next: TimeWindowMinutes[] = [];
    for (const slot of slots) {
      if (block.endMinute <= slot.startMinute || block.startMinute >= slot.endMinute) {
        next.push(slot);
      } else {
        if (block.startMinute > slot.startMinute) {
          next.push({ startMinute: slot.startMinute, endMinute: block.startMinute });
        }
        if (block.endMinute < slot.endMinute) {
          next.push({ startMinute: block.endMinute, endMinute: slot.endMinute });
        }
      }
    }
    slots = next;
  }

  return slots;
}

function minuteToDate(planDate: string, minuteOfDay: number): Date {
  const base = new Date(`${planDate}T00:00:00.000Z`);
  return new Date(base.getTime() + minuteOfDay * 60_000);
}

export function generateScheduleProposal(input: ScheduleInput): ScheduleProposal {
  const warnings: string[] = [];
  const unscheduled: UnscheduledTaskReport[] = [];
  const items: ScheduledPlanItem[] = [];

  const freeSlots = subtractCommitments(
    input.availableWindows,
    input.existingCommitments ?? [],
  );

  if (freeSlots.length === 0) {
    warnings.push('No available study windows found after applying commitments.');
  }

  // Filter out hard-constraint violations first
  const eligible: CandidateStudyTask[] = [];
  for (const task of input.candidateTasks) {
    if (!task.prerequisitesCompleted) {
      unscheduled.push({
        taskId: task.id,
        title: task.title,
        reason: 'Prerequisite stage or topic is not yet completed.',
      });
      continue;
    }

    if (task.startPage != null || task.endPage != null) {
      const start = task.startPage ?? 0;
      const end = task.endPage ?? 0;
      if (start < 1 || end < start || (task.pageCount != null && end > task.pageCount)) {
        unscheduled.push({
          taskId: task.id,
          title: task.title,
          reason: `Invalid PDF page range (${start}-${end}) for document page count (${task.pageCount ?? 'unknown'}).`,
        });
        warnings.push(`Skipped "${task.title}" due to invalid page range.`);
        continue;
      }
    }

    eligible.push(task);
  }

  // Deterministic scoring: deadline urgency + priority + revision boost
  const planMs = new Date(`${input.planDate}T00:00:00.000Z`).getTime();
  const sorted = [...eligible].sort((a, b) => {
    const aDue = a.dueAt ? a.dueAt.getTime() - planMs : Number.MAX_SAFE_INTEGER;
    const bDue = b.dueAt ? b.dueAt.getTime() - planMs : Number.MAX_SAFE_INTEGER;
    if (aDue !== bDue) return aDue - bDue;
    if (a.isRevision !== b.isRevision) return a.isRevision ? -1 : 1;
    if (a.priority !== b.priority) return b.priority - a.priority;
    return a.id.localeCompare(b.id);
  });

  // Track-balance-aware ordering: alternate tracks if both exist
  const progQueue = sorted.filter((t) => t.workspaceType === WorkspaceType.PROGRAMMING);
  const instQueue = sorted.filter((t) => t.workspaceType === WorkspaceType.INSTITUTE);
  const ordered: CandidateStudyTask[] = [];

  let progMinutes = 0;
  let instMinutes = 0;
  const targetProgRatio = input.trackBalance.programmingPercent / 100;

  while (progQueue.length > 0 || instQueue.length > 0) {
    const total = progMinutes + instMinutes;
    const currentProgRatio = total === 0 ? 0.5 : progMinutes / total;
    const preferProg = currentProgRatio <= targetProgRatio;

    if (preferProg && progQueue.length > 0) {
      const next = progQueue.shift()!;
      ordered.push(next);
      progMinutes += next.estimatedMinutes;
    } else if (!preferProg && instQueue.length > 0) {
      const next = instQueue.shift()!;
      ordered.push(next);
      instMinutes += next.estimatedMinutes;
    } else if (progQueue.length > 0) {
      const next = progQueue.shift()!;
      ordered.push(next);
      progMinutes += next.estimatedMinutes;
    } else if (instQueue.length > 0) {
      const next = instQueue.shift()!;
      ordered.push(next);
      instMinutes += next.estimatedMinutes;
    }
  }

  let remainingCapacity = input.dailyStudyMinutes;
  let slotIdx = 0;
  let cursor = freeSlots[0]?.startMinute ?? 0;
  let continuousStudyMinutes = 0;
  let orderIndex = 0;

  for (const task of ordered) {
    if (task.estimatedMinutes > remainingCapacity) {
      unscheduled.push({
        taskId: task.id,
        title: task.title,
        reason: `Exceeds remaining daily study capacity (${remainingCapacity} min left).`,
      });
      continue;
    }

    // Insert a 10-minute break after >= 60 minutes of continuous study
    if (continuousStudyMinutes >= 60 && slotIdx < freeSlots.length) {
      const currentSlot = freeSlots[slotIdx]!;
      if (cursor + 10 <= currentSlot.endMinute) {
        items.push({
          taskId: null,
          title: 'Short Break',
          workspaceType: task.workspaceType,
          scheduledStart: minuteToDate(input.planDate, cursor),
          scheduledEnd: minuteToDate(input.planDate, cursor + 10),
          estimatedMinutes: 10,
          reason: 'Recovery break after continuous study block',
          isBreak: true,
          orderIndex: orderIndex++,
        });
        cursor += 10;
        continuousStudyMinutes = 0;
      }
    }

    // Find a free slot that fits task.estimatedMinutes
    let placed = false;
    while (slotIdx < freeSlots.length) {
      const slot = freeSlots[slotIdx]!;
      if (cursor < slot.startMinute) {
        cursor = slot.startMinute;
      }
      if (cursor + task.estimatedMinutes <= slot.endMinute) {
        items.push({
          taskId: task.id,
          title: task.title,
          workspaceType: task.workspaceType,
          scheduledStart: minuteToDate(input.planDate, cursor),
          scheduledEnd: minuteToDate(input.planDate, cursor + task.estimatedMinutes),
          estimatedMinutes: task.estimatedMinutes,
          reason: task.isRevision
            ? 'Revision task prioritized for retention'
            : task.dueAt
              ? `Scheduled ahead of due date (${task.dueAt.toISOString().slice(0, 10)})`
              : `Priority ${task.priority} task aligned with track balance`,
          isBreak: false,
          orderIndex: orderIndex++,
        });
        cursor += task.estimatedMinutes;
        remainingCapacity -= task.estimatedMinutes;
        continuousStudyMinutes += task.estimatedMinutes;
        placed = true;
        break;
      }
      slotIdx++;
      cursor = freeSlots[slotIdx]?.startMinute ?? cursor;
      continuousStudyMinutes = 0;
    }

    if (!placed) {
      unscheduled.push({
        taskId: task.id,
        title: task.title,
        reason: 'No contiguous available study window large enough for this task.',
      });
    }
  }

  return { items, warnings, unscheduled };
}
