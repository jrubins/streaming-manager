#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/7f84cbad4a188222e341f7bf4f7f202ef3e6b8d2f53637b413886d151a1fc08e/contract';
import startContract from '../../snapshots/7f84cbad4a188222e341f7bf4f7f202ef3e6b8d2f53637b413886d151a1fc08e/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a56306fadf26e83d7f39c4a08192f4460cf0ab479a76d196907194699b1ad176/contract';
import endContract from '../../snapshots/a56306fadf26e83d7f39c4a08192f4460cf0ab479a76d196907194699b1ad176/contract.json' with { type: 'json' };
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
      this.addColumn({
        schema: 'public',
        table: 'Household',
        column: col('minSavingsCents', 'int4', {
          notNull: true,
          default: lit(200),
          codecRef: { codecId: 'pg/int4@1' },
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
