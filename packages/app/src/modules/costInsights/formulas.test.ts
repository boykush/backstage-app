import { DateTime } from 'luxon';
import {
  CostFormula,
  costOf,
  dailyAggregationOf,
  parseIntervals,
  periodTotalsOf,
  productInsightsOf,
  trendlineOf,
} from './formulas';
import { FormulaCostInsightsClient } from './FormulaCostInsightsClient';

const formulas: CostFormula[] = [
  {
    product: 'doksNodePool',
    entity: 'resource:default/doks-cluster',
    unitPrice: 24,
    quantity: 1,
  },
  {
    product: 'awsKms',
    entity: 'resource:default/aws-kms',
    unitPrice: 1,
    quantity: 4,
  },
];

describe('parseIntervals', () => {
  it('reads repetitions, duration and exclusive end', () => {
    const i = parseIntervals('R2/P30D/2026-12-09');
    expect(i.repetitions).toBe(2);
    expect(i.duration.toISO()).toBe('P30D');
    expect(i.end.toISODate()).toBe('2026-12-09');
  });

  it('rejects malformed intervals', () => {
    expect(() => parseIntervals('P30D/2026-12-09')).toThrow();
  });
});

describe('dailyAggregationOf', () => {
  it('spreads the monthly price over the days of that month', () => {
    const days = dailyAggregationOf(
      formulas,
      parseIntervals('R1/P1D/2026-12-02'),
    );
    expect(days).toEqual([{ date: '2026-12-01', amount: 28 / 31 }]);
  });

  it('uses each month’s own length across a month boundary', () => {
    const days = dailyAggregationOf(
      formulas,
      parseIntervals('R2/P1D/2027-03-02'),
    );
    expect(days).toEqual([
      { date: '2027-02-28', amount: 28 / 28 },
      { date: '2027-03-01', amount: 28 / 31 },
    ]);
  });

  it('adds up to the monthly price over a whole month', () => {
    const totals = periodTotalsOf(
      formulas,
      parseIntervals('R2/P1M/2027-03-01'),
    );
    expect(totals[0]).toBeCloseTo(28);
    expect(totals[1]).toBeCloseTo(28);
  });
});

describe('costOf', () => {
  it('groups the daily cost by product', () => {
    const cost = costOf(
      'cluster',
      formulas,
      parseIntervals('R2/P1D/2026-12-03'),
      true,
    );
    expect(cost.groupedCosts?.product.map(c => c.id)).toEqual([
      'doksNodePool',
      'awsKms',
    ]);
    expect(cost.groupedCosts?.product[1].aggregation[0].amount).toBe(4 / 31);
    expect(cost.change).toEqual({ amount: 0, ratio: 0 });
  });
});

describe('trendlineOf', () => {
  it('fits a line through the daily amounts', () => {
    const t = trendlineOf([
      { date: '2026-12-01', amount: 1 },
      { date: '2026-12-02', amount: 2 },
    ]);
    const at = (date: string) =>
      t.slope * (Date.parse(date) / 1000) + t.intercept;
    expect(at('2026-12-01')).toBeCloseTo(1);
    expect(at('2026-12-03')).toBeCloseTo(3);
  });
});

describe('productInsightsOf', () => {
  it('returns the product’s total per period and its entities', () => {
    const insights = productInsightsOf(
      'awsKms',
      formulas,
      parseIntervals('R2/P1M/2027-03-01'),
    );
    expect(insights.aggregation[0]).toBeCloseTo(4);
    expect(insights.aggregation[1]).toBeCloseTo(4);
    expect(insights.entities.entity.map(e => e.id)).toEqual([
      'resource:default/aws-kms',
    ]);
  });
});

describe('FormulaCostInsightsClient', () => {
  const client = new FormulaCostInsightsClient(formulas, () =>
    DateTime.fromISO('2026-12-09', { zone: 'utc' }),
  );

  it('filters the catalog entity cost by entity ref', async () => {
    const cost = await client.getCatalogEntityDailyCost(
      'resource:default/aws-kms',
      'R1/P1D/2026-12-02',
    );
    expect(cost.aggregation).toEqual([{ date: '2026-12-01', amount: 4 / 31 }]);
  });

  it('returns zero for an entity without formulas', async () => {
    const cost = await client.getCatalogEntityDailyCost(
      'resource:default/unknown',
      'R1/P1D/2026-12-02',
    );
    expect(cost.aggregation).toEqual([{ date: '2026-12-01', amount: 0 }]);
  });

  it('reports yesterday as the last complete billing date', async () => {
    await expect(client.getLastCompleteBillingDate()).resolves.toBe(
      '2026-12-08',
    );
  });
});
