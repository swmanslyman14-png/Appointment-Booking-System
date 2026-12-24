import { BaseRepository } from './BaseRepository.js';

export class UserRepository extends BaseRepository {
  findByAuthId(authId) {
    return this.run((db) => db.user.findUnique({ where: { auth_id: authId } }));
  }

  findByEmail(email) {
    return this.run((db) => db.user.findUnique({ where: { email } }));
  }

  findById(userId) {
    return this.run((db) => db.user.findUnique({ where: { user_id: userId } }));
  }

  findProfileById(userId) {
    return this.run((db) =>
      db.user.findUnique({
        where: { user_id: userId },
        select: {
          full_name: true,
          email: true,
          role: true,
          doctor: {
            select: {
              is_bookable: true,
              specialty: { select: { specialty_name: true } },
            },
          },
        },
      })
    );
  }

  updateFullName(userId, fullName) {
    return this.run((db) =>
      db.user.update({ where: { user_id: userId }, data: { full_name: fullName } })
    );
  }

  create({ full_name, email, auth_id, role }) {
    return this.run((db) => db.user.create({ data: { full_name, email, auth_id, role } }));
  }
}
