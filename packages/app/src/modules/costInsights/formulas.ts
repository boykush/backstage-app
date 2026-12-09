import type { ConfigApi } from '@backstage/frontend-plugin-api';
import type {
  ChangeStatistic,
  Cost,
  DateAggregation,
  Entity,
  Trendline,
} from '@backstage-community/plugin-cost-insights-common';
import { DateTime, Duration } from 'luxon';

/** One row of the top-level `costFormulas` config. */
export type CostFormula = {
  product: string;
  entity: string;
  /** USD per month. */
  unitPrice: number;
  quantity: number;
};

/** A repeating interval such as `R2/P30D/2026-12-09`; `end` is exclusive. */
export type Intervals = {
  repetitions: number;
  duration: Duration;
  end: DateTime;
};

export function readCostFormulas(config: ConfigApi): CostFormula[] {
  return (config.getOptionalConfigArray('costFormulas') ?? []).map(row => ({
    product: row.getString('product'),
    entity: row.getString('entity'),
    unitPrice: row.getNumber('unitPrice'),
    quantity: row.getNumber('quantity'),
  }));
}

export function parseIntervals(intervals: string): Intervals {
  const [repeat, duration, end] = intervals.split('/');
  const parsed = {
    repetitions: Number(repeat?.replace(/^R/, '')),
    duration: Duration.fromISO(duration ?? ''),
    end: DateTime.fromISO(end ?? '', { zone: 'utc' }),
  };
  if (
    !Number.isInteger(parsed.repetitions) ||
    parsed.repetitions < 1 ||
    !parsed.duration.isValid ||
    !parsed.end.isValid
  ) {
    throw new Error(`Unsupported intervals: ${intervals}`);
  }
  return parsed;
}

/** Monthly prices spread over the days of the month each day falls in. */
export function dailyCostOf(formulas: CostFormula[], day: DateTime): number {
  const monthly = formulas.reduce(
    (sum, f) => sum + f.unitPrice * f.quantity,
    0,
  );
  return monthly / day.daysInMonth!;
}

/** Period boundaries, oldest first: repetitions + 1 dates. */
function boundariesOf({ repetitions, duration, end }: Intervals): DateTime[] {
  const boundaries = [end];
  for (let i = 0; i < repetitions; i++) {
    boundaries.unshift(boundaries[0].minus(duration));
  }
  return boundaries;
}

export function dailyAggregationOf(
  formulas: CostFormula[],
  intervals: Intervals,
): DateAggregation[] {
  const [start] = boundariesOf(intervals);
  const days: DateAggregation[] = [];
  for (let day = start; day < intervals.end; day = day.plus({ days: 1 })) {
    days.push({
      date: day.toISODate()!,
      amount: dailyCostOf(formulas, day),
    });
  }
  return days;
}

/** Sum of the daily costs in each period, oldest first. */
export function periodTotalsOf(
  formulas: CostFormula[],
  intervals: Intervals,
): number[] {
  const boundaries = boundariesOf(intervals);
  const days = dailyAggregationOf(formulas, intervals);
  return boundaries.slice(1).map((periodEnd, i) => {
    const from = boundaries[i].toISODate()!;
    const to = periodEnd.toISODate()!;
    return days
      .filter(d => d.date >= from && d.date < to)
      .reduce((sum, d) => sum + d.amount, 0);
  });
}

function changeOf(previous: number, current: number): ChangeStatistic {
  const amount = current - previous;
  return previous === 0 ? { amount } : { amount, ratio: amount / previous };
}

/** Least-squares line over (unix seconds, amount), the form the charts expect. */
export function trendlineOf(aggregation: DateAggregation[]): Trendline {
  const points = aggregation.map(a => [Date.parse(a.date) / 1000, a.amount]);
  const n = points.length;
  const meanX = points.reduce((sum, [x]) => sum + x, 0) / (n || 1);
  const meanY = points.reduce((sum, [, y]) => sum + y, 0) / (n || 1);
  const sxx = points.reduce((sum, [x]) => sum + (x - meanX) ** 2, 0);
  const sxy = points.reduce(
    (sum, [x, y]) => sum + (x - meanX) * (y - meanY),
    0,
  );
  const slope = sxx === 0 ? 0 : sxy / sxx;
  return { slope, intercept: meanY - slope * meanX };
}

export function costOf(
  id: string,
  formulas: CostFormula[],
  intervals: Intervals,
  groupByProduct = false,
): Cost {
  const totals = periodTotalsOf(formulas, intervals);
  const aggregation = dailyAggregationOf(formulas, intervals);
  const cost: Cost = {
    id,
    aggregation,
    change: changeOf(totals[0], totals[totals.length - 1]),
    trendline: trendlineOf(aggregation),
  };
  if (groupByProduct) {
    const products = [...new Set(formulas.map(f => f.product))];
    cost.groupedCosts = {
      product: products.map(product =>
        costOf(
          product,
          formulas.filter(f => f.product === product),
          intervals,
        ),
      ),
    };
  }
  return cost;
}

function twoPeriodTotalsOf(
  formulas: CostFormula[],
  intervals: Intervals,
): [number, number] {
  const totals = periodTotalsOf(formulas, intervals);
  return [totals[totals.length - 2] ?? 0, totals[totals.length - 1]];
}

export function productInsightsOf(
  product: string,
  formulas: CostFormula[],
  intervals: Intervals,
): Entity {
  const rows = formulas.filter(f => f.product === product);
  const aggregation = twoPeriodTotalsOf(rows, intervals);
  const entities = [...new Set(rows.map(f => f.entity))].map(entity => {
    const entityAggregation = twoPeriodTotalsOf(
      rows.filter(f => f.entity === entity),
      intervals,
    );
    return {
      id: entity,
      aggregation: entityAggregation,
      entities: {},
      change: changeOf(...entityAggregation),
    };
  });
  return {
    id: product,
    aggregation,
    entities: { entity: entities },
    change: changeOf(...aggregation),
  };
}
