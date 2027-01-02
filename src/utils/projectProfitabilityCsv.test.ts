import { describe, expect, it } from 'vitest';
import type { ProjectProfitabilityReport } from '../types/projectProfitability';
import { buildProjectProfitabilityCsv, projectProfitabilityFilename } from './projectProfitabilityCsv';

const report = {
  periodStart: '2026-01-01',
  periodEnd: '2026-01-31',
  projects: [
    {
      projectId: 1,
      companyId: 5,
      name: 'Website redesign',
      code: 'WEB',
      status: 'active',
      revenue: 1000,
      cogs: 300,
      directCosts: 200,
      totalCosts: 500,
      grossProfit: 500,
      grossMarginPct: 50,
      hours: 12,
      billableHours: 10,
      effectiveHourlyRate: 83.33,
      budgetHours: 100,
      budgetAmount: 12000,
      budgetUtilisationPct: 12,
      wip: 200,
      accounts: [],
    },
  ],
  unassigned: {
    projectId: null,
    companyId: null,
    name: 'Unassigned',
    code: null,
    status: null,
    revenue: 20,
    cogs: 30,
    directCosts: 50,
    totalCosts: 80,
    grossProfit: -60,
    grossMarginPct: -300,
    hours: 0,
    billableHours: 0,
    effectiveHourlyRate: null,
    budgetHours: null,
    budgetAmount: null,
    budgetUtilisationPct: null,
    wip: 0,
    accounts: [],
  },
  totals: {
    revenue: 1020,
    cogs: 330,
    directCosts: 250,
    totalCosts: 580,
    grossProfit: 440,
    grossMarginPct: 43.14,
    hours: 12,
    billableHours: 10,
    effectiveHourlyRate: 85,
    wip: 200,
  },
} as unknown as ProjectProfitabilityReport;

describe('projectProfitabilityCsv', () => {
  it('builds project rows, unassigned row and total row', () => {
    const lines = buildProjectProfitabilityCsv(report).split('\r\n');
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('Project,Code,Status,Revenue,COGS');
    expect(lines[1]).toBe(
      'Website redesign,WEB,active,1000.00,300.00,200.00,500.00,500.00,50.00,12.00,10.00,83.33,200.00,100.00,12000.00,12.00',
    );
    expect(lines[2]).toContain('Unassigned,,,20.00,30.00,50.00,80.00,-60.00,-300.00');
    expect(lines[3]).toBe(
      'Total,,,1020.00,330.00,250.00,580.00,440.00,43.14,12.00,10.00,85.00,200.00,,,',
    );
  });

  it('names the file with the period', () => {
    expect(projectProfitabilityFilename('2026-01-01', '2026-01-31')).toBe(
      'foro-project-profitability-2026-01-01-to-2026-01-31.csv',
    );
  });
});
