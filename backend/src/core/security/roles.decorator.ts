import { SetMetadata } from '@nestjs/common';

import type { UserRole } from '../../modules/users/domain/user.types';

export const ROLES_KEY = 'allowedRoles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
