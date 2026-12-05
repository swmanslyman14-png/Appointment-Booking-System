import { BaseRepository } from './BaseRepository.js';

export class SpecialtyRepository extends BaseRepository {
  findAll() {
    return this.run((db) => db.specialty.findMany({ orderBy: { specialty_name: 'asc' } }));
  }

  findById(specialtyId) {
    return this.run((db) => db.specialty.findUnique({ where: { specialty_id: specialtyId } }));
  }
}
