#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/46c74879750d588c81439d64e399ee76661629fd2dd99499f95c062e96a68dd4/contract';
import endContract from '../../snapshots/46c74879750d588c81439d64e399ee76661629fd2dd99499f95c062e96a68dd4/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/8f553b5e33b5c1ed83e19b140ff3ea0efe71c80c2e742b982c83c41dbe76d781/contract';
import startContract from '../../snapshots/8f553b5e33b5c1ed83e19b140ff3ea0efe71c80c2e742b982c83c41dbe76d781/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'WatchPlanItem',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('householdId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('month', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('showId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'WatchPlanItem',
        constraint: 'WatchPlanItem_showId_key',
        columns: ['showId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WatchPlanItem',
        index: 'WatchPlanItem_householdId_idx_fb33d798',
        columns: ['householdId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WatchPlanItem',
        index: 'WatchPlanItem_householdId_month_idx_c95cbfbe',
        columns: ['householdId', 'month'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WatchPlanItem',
        foreignKey: {
          name: 'WatchPlanItem_householdId_fkey',
          columns: ['householdId'],
          references: { schema: 'public', table: 'Household', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WatchPlanItem',
        foreignKey: {
          name: 'WatchPlanItem_showId_fkey',
          columns: ['showId'],
          references: { schema: 'public', table: 'WatchlistShow', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
