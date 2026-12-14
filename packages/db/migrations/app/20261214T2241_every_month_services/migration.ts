#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/7f84cbad4a188222e341f7bf4f7f202ef3e6b8d2f53637b413886d151a1fc08e/contract';
import startContract from '../../snapshots/7f84cbad4a188222e341f7bf4f7f202ef3e6b8d2f53637b413886d151a1fc08e/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/9b768979ebcc04198f2dc32db92ad91d1cc7d646bb8181ef37316cac2b90c718/contract';
import endContract from '../../snapshots/9b768979ebcc04198f2dc32db92ad91d1cc7d646bb8181ef37316cac2b90c718/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Household',
        column: col('everyMonth', 'text[]', {
          notNull: true,
          default: lit([]),
          codecRef: { codecId: 'pg/text@1', many: true },
        }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Household',
        constraint: 'Household_everyMonth_elem_not_null_a96b4282',
        expression: sql`array_position("everyMonth", NULL) IS NULL`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
