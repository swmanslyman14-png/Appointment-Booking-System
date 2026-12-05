/**
 * Runs a unit of work atomically. The callback receives repositories bound to the
 * transaction, so services stay free of any Prisma import.
 */
export class TransactionManager {
  constructor(prisma, repositoryFactory) {
    this.prisma = prisma;
    this.repositoryFactory = repositoryFactory;
  }

  run(work) {
    return this.prisma.$transaction((tx) => work(this.repositoryFactory(tx)));
  }
}
