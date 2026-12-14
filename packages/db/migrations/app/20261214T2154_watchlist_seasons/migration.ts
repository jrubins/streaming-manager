#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/46c74879750d588c81439d64e399ee76661629fd2dd99499f95c062e96a68dd4/contract';
import startContract from '../../snapshots/46c74879750d588c81439d64e399ee76661629fd2dd99499f95c062e96a68dd4/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/7f84cbad4a188222e341f7bf4f7f202ef3e6b8d2f53637b413886d151a1fc08e/contract';
import endContract from '../../snapshots/7f84cbad4a188222e341f7bf4f7f202ef3e6b8d2f53637b413886d151a1fc08e/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'WatchlistShow',
        column: col('ended', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WatchlistShow',
        column: col('nextSeason', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WatchlistShow',
        column: col('nextSeasonAirDate', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WatchlistShow',
        column: col('seasonsAired', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'WatchlistShow',
        column: col('seasonsWatched', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
