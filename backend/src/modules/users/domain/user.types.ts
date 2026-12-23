export type UserRole = 'user' | 'admin';
export type UserGender = 'undisclosed' | 'female' | 'male';
export type UserStatus = 'active' | 'disabled';

export interface CurrentUser {
  id: string;
  role: UserRole;
}

export interface PublicUser {
  id: string;
  email: string;
  nickname: string;
  avatarFileId: string | null;
  gender: UserGender;
  role: UserRole;
}
