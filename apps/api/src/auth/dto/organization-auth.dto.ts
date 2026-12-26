import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { AuthResponseDto } from './auth-response.dto';

export class OrganizationRegisterDto {
  @ApiProperty({ example: 'Acme Engineering' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  organizationName!: string;

  @ApiProperty({ example: 'Alex Morgan' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: 'alex.morgan@acme.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({
    example: 'StrongP@ss123',
    description:
      'Minimum 8 characters, containing at least one uppercase letter, one lowercase letter, one number, and one special character',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
  })
  password!: string;

  @ApiProperty({ example: true, description: 'Acceptance of terms and conditions' })
  @IsBoolean()
  @Equals(true, { message: 'You must accept the terms and conditions' })
  acceptTerms!: boolean;
}

export class OrganizationSummaryRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Acme Engineering' })
  name!: string;

  @ApiProperty({ example: 'acme-engineering' })
  slug!: string;
}

export class OrganizationAuthResponseDto extends AuthResponseDto {
  @ApiProperty({ type: OrganizationSummaryRefDto })
  organization!: OrganizationSummaryRefDto;
}

export class OrganizationLoginResponseDto extends AuthResponseDto {
  @ApiProperty({ format: 'uuid', nullable: true })
  organizationId!: string | null;
}
