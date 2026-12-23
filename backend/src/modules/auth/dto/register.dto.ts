import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(8, 8)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8}$/, {
    message: '密码必须为 8 位英文字母和数字，且至少包含一个字母和一个数字',
  })
  password!: string;

  @IsString()
  @Length(1, 50)
  @MaxLength(50)
  nickname!: string;
}
