import bcrypt from 'bcrypt';

export class PasswordService {
  #timingDummy = null;

  constructor(rounds) {
    this.rounds = rounds;
  }

  hash(plain) {
    return bcrypt.hash(plain, this.rounds);
  }

  /**
   * Always performs a bcrypt comparison, even for unknown users, so response time
   * does not reveal whether an email is registered.
   */
  async compare(plain, hash) {
    const target = hash ?? (this.#timingDummy ??= await bcrypt.hash('timing-equalizer', this.rounds));
    const matches = await bcrypt.compare(plain, target);
    return Boolean(hash) && matches;
  }
}
