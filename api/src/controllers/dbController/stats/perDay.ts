/** The daily series of the dashboard: one row for each UTC day of a window, the days without documents included. */
import type { AccumulatorOperator, Model, PipelineStage } from 'mongoose';

/** UTC midnight, that many months ago. */
export function monthsAgo(count: number): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - count, now.getUTCDate()));
}

type PerDayQuery<Row> = {
  dateField?: 'createdAt' | 'updatedAt';
  /** What a day without documents gives, beside its date. */
  emptyDay?: Row;
  /** How each field of the row is computed from the documents of the day. */
  group: Record<keyof Row, AccumulatorOperator>;
  match?: Record<string, unknown>;
  since: Date;
};

/** A daily series computed from the documents of each day. */
export function perDay<Row>(
  model: Pick<Model<unknown>, 'aggregate'>,
  { dateField = 'createdAt', emptyDay, group, match, since }: PerDayQuery<Row>,
) {
  return model.aggregate<{ date: string } & Row>([
    { $match: { ...match, [dateField]: { $gte: since } } },
    { $group: { _id: dayOf(`$${dateField}`), ...group } },
    ...fillDays(since, emptyDay),
  ]);
}

/** Counts the documents of a `$group` that meet a condition. */
export function countIf(condition: Record<string, unknown>) {
  return { $sum: { $cond: { if: condition, then: 1, else: 0 } } };
}

/** The `_id` of a `$group` by day. */
export function dayOf(date: '$createdAt' | '$updatedAt') {
  return { $dateTrunc: { date, unit: 'day' } } as const;
}

/** The stages that make a daily series of a `$group` by day. */
export function fillDays(since: Date, emptyDay: unknown = {}): PipelineStage[] {
  return [
    { $set: { date: '$_id' } },
    { $densify: { field: 'date', range: { bounds: [since, new Date()], step: 1, unit: 'day' } } },
    { $sort: { date: 1 } },
    { $set: { date: { $dateToString: { date: '$date', format: '%Y-%m-%d' } } } },
    { $replaceWith: { $mergeObjects: [emptyDay, '$$ROOT'] } },
    { $unset: '_id' },
  ];
}
