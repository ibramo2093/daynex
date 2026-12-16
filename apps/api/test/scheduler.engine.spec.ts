import { WorkspaceType } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { generateScheduleProposal } from '../src/modules/planner/scheduler.engine';

describe('scheduler.engine', () => {
  it('never creates overlapping sessions and respects available windows and commitments', () => {
    const proposal = generateScheduleProposal({
      planDate: '2026-12-16',
      availableWindows: [
        { startMinute: 9 * 60, endMinute: 12 * 60 }, // 09:00 - 12:00
      ],
      existingCommitments: [
        { startMinute: 10 * 60, endMinute: 10 * 60 + 30 }, // 10:00 - 10:30 blocked
      ],
      dailyStudyMinutes: 180,
      trackBalance: { programmingPercent: 50, institutePercent: 50 },
      candidateTasks: [
        {
          id: 't1',
          title: 'Docker Networking',
          workspaceType: WorkspaceType.PROGRAMMING,
          estimatedMinutes: 45,
          priority: 4,
          dueAt: null,
          isRevision: false,
          prerequisitesCompleted: true,
        },
        {
          id: 't2',
          title: 'OS Virtual Memory',
          workspaceType: WorkspaceType.INSTITUTE,
          estimatedMinutes: 60,
          priority: 5,
          dueAt: null,
          isRevision: false,
          prerequisitesCompleted: true,
        },
      ],
    });

    expect(proposal.items.length).toBeGreaterThanOrEqual(2);
    // Check no overlaps and no overlap with 10:00-10:30 commitment
    const commitmentStart = new Date('2026-12-16T10:00:00.000Z').getTime();
    const commitmentEnd = new Date('2026-12-16T10:30:00.000Z').getTime();

    for (let i = 0; i < proposal.items.length; i++) {
      const curr = proposal.items[i]!;
      expect(curr.scheduledEnd.getTime()).toBeGreaterThan(curr.scheduledStart.getTime());
      // Must not overlap commitment
      const overlapsCommitment =
        curr.scheduledStart.getTime() < commitmentEnd &&
        curr.scheduledEnd.getTime() > commitmentStart;
      expect(overlapsCommitment).toBe(false);

      if (i > 0) {
        const prev = proposal.items[i - 1]!;
        expect(curr.scheduledStart.getTime()).toBeGreaterThanOrEqual(prev.scheduledEnd.getTime());
      }
    }
  });

  it('defers tasks with incomplete prerequisites to unscheduled', () => {
    const proposal = generateScheduleProposal({
      planDate: '2026-12-16',
      availableWindows: [{ startMinute: 9 * 60, endMinute: 12 * 60 }],
      dailyStudyMinutes: 180,
      trackBalance: { programmingPercent: 50, institutePercent: 50 },
      candidateTasks: [
        {
          id: 't-prereq',
          title: 'Kubernetes Ingress',
          workspaceType: WorkspaceType.PROGRAMMING,
          estimatedMinutes: 45,
          priority: 5,
          dueAt: null,
          isRevision: false,
          prerequisitesCompleted: false,
        },
      ],
    });

    expect(proposal.items).toHaveLength(0);
    expect(proposal.unscheduled).toHaveLength(1);
    expect(proposal.unscheduled[0]?.reason).toMatch(/Prerequisite/i);
  });

  it('rejects tasks with invalid PDF page ranges', () => {
    const proposal = generateScheduleProposal({
      planDate: '2026-12-16',
      availableWindows: [{ startMinute: 9 * 60, endMinute: 12 * 60 }],
      dailyStudyMinutes: 180,
      trackBalance: { programmingPercent: 50, institutePercent: 50 },
      candidateTasks: [
        {
          id: 't-bad-pdf',
          title: 'Read Ch 10',
          workspaceType: WorkspaceType.INSTITUTE,
          estimatedMinutes: 30,
          priority: 3,
          dueAt: null,
          isRevision: false,
          prerequisitesCompleted: true,
          startPage: 90,
          endPage: 120,
          pageCount: 100,
        },
      ],
    });

    expect(proposal.items).toHaveLength(0);
    expect(proposal.unscheduled).toHaveLength(1);
    expect(proposal.warnings[0]).toMatch(/invalid page range/i);
  });
});
