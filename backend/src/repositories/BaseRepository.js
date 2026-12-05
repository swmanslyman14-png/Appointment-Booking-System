import { toPlain } from '../utils/serialize.js';
import { translateDbError } from './dbErrors.js';

/**
 * `db` is either the PrismaClient or a transaction client, so the same repository
 * class works inside and outside a transaction.
 */
export class BaseRepository {
  constructor(db) {
    this.db = db;
  }

  async run(operation) {
    try {
      return toPlain(await operation(this.db));
    } catch (error) {
      throw translateDbError(error);
    }
  }
}
