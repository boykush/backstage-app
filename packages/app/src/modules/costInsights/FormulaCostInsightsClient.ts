import type {
  Alert,
  CostInsightsApi,
  ProductInsightsOptions,
} from '@backstage-community/plugin-cost-insights';
import type {
  Cost,
  Entity,
  Group,
  MetricData,
  Project,
} from '@backstage-community/plugin-cost-insights-common';
import { DateTime } from 'luxon';
import {
  CostFormula,
  costOf,
  parseIntervals,
  productInsightsOf,
} from './formulas';

// The cluster has a single owner, so every cost belongs to this one group.
const GROUP: Group = { id: 'cluster', name: 'Cluster' };

/** Costs from `unitPrice × quantity` formulas instead of a billing API. */
export class FormulaCostInsightsClient implements CostInsightsApi {
  constructor(
    private readonly formulas: CostFormula[],
    private readonly now: () => DateTime = () => DateTime.utc(),
  ) {}

  async getLastCompleteBillingDate(): Promise<string> {
    return this.now().minus({ days: 1 }).toISODate()!;
  }

  async getUserGroups(_userId: string): Promise<Group[]> {
    return [GROUP];
  }

  async getGroupProjects(_group: string): Promise<Project[]> {
    return [];
  }

  async getCatalogEntityDailyCost(
    catalogEntityRef: string,
    intervals: string,
  ): Promise<Cost> {
    return costOf(
      catalogEntityRef,
      this.formulas.filter(f => f.entity === catalogEntityRef),
      parseIntervals(intervals),
    );
  }

  async getGroupDailyCost(group: string, intervals: string): Promise<Cost> {
    return costOf(group, this.formulas, parseIntervals(intervals), true);
  }

  async getProjectDailyCost(project: string, intervals: string): Promise<Cost> {
    return costOf(project, this.formulas, parseIntervals(intervals), true);
  }

  async getDailyMetricData(
    metric: string,
    _intervals: string,
  ): Promise<MetricData> {
    return {
      id: metric,
      format: 'number',
      aggregation: [],
      change: { amount: 0 },
    };
  }

  async getProductInsights(options: ProductInsightsOptions): Promise<Entity> {
    return productInsightsOf(
      options.product,
      this.formulas,
      parseIntervals(options.intervals),
    );
  }

  async getAlerts(_group: string): Promise<Alert[]> {
    return [];
  }
}
