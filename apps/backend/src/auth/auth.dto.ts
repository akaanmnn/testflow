import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi girin.' })
  email!: string;

  @IsString()
  @MinLength(8, { message: 'Şifre en az 8 karakter olmalı.' })
  @MaxLength(128)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  /** Davetsiz kayıtta oluşturulacak workspace adı (yoksa varsayılan üretilir). */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  workspaceName?: string;

  /** Varsa kullanıcı yeni workspace açmaz, davet edilen workspace'e member olur. */
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}

export class ForgotPasswordDto {
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi girin.' })
  email!: string;
}

export class ResetPasswordDto {
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi girin.' })
  email!: string;

  @IsString()
  @MinLength(6, { message: 'Kod 6 hanelidir.' })
  @MaxLength(6, { message: 'Kod 6 hanelidir.' })
  code!: string;

  @IsString()
  @MinLength(8, { message: 'Şifre en az 8 karakter olmalı.' })
  newPassword!: string;
}
