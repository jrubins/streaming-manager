#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/9b768979ebcc04198f2dc32db92ad91d1cc7d646bb8181ef37316cac2b90c718/contract';
import startContract from '../../snapshots/9b768979ebcc04198f2dc32db92ad91d1cc7d646bb8181ef37316cac2b90c718/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f5451e8b0875cc067d82090e147feac7e3e38ab98a01dd242680224d69768fe6/contract';
import endContract from '../../snapshots/f5451e8b0875cc067d82090e147feac7e3e38ab98a01dd242680224d69768fe6/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'WatchlistShow',
        column: col('started', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
