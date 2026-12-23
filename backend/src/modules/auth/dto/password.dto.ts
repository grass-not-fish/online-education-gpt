import { IsString, Length, Matches } from 'class-validator';

export class PasswordDto {
  @IsString()
  @Length(8, 8)
  currentPassword!: string;

  @IsString()
  @Length(8, 8)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8}$/, {
    message: '新密码必须为 8 位英文字母和数字，且至少包含一个字母和一个数字',
  })
  newPassword!: string;
}
