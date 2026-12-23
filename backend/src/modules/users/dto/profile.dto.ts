import { IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator';

import type { UserGender } from '../domain/user.types';

export class ProfileDto {
  @IsOptional()
  @IsString()
  @Length(1, 50)
  nickname?: string;

  @IsOptional()
  @IsUUID()
  avatarFileId?: string | null;

  @IsOptional()
  @IsIn(['undisclosed', 'female', 'male'])
  gender?: UserGender;
}
