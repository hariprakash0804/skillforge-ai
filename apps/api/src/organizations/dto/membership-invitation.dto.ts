import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MembershipStatus, UserRole } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export const ASSIGNABLE_ORG_ROLES = [
  UserRole.ORGANIZATION_ADMIN,
  UserRole.RECRUITER,
  UserRole.CANDIDATE,
] as const;

export class UpdateMemberDto {
  @ApiPropertyOptional({ enum: ASSIGNABLE_ORG_ROLES })
  @IsOptional()
  @IsIn(ASSIGNABLE_ORG_ROLES, {
    message: 'Role must be ORGANIZATION_ADMIN, RECRUITER, or CANDIDATE',
  })
  role?: UserRole;

  @ApiPropertyOptional({ enum: MembershipStatus })
  @IsOptional()
  @IsEnum(MembershipStatus)
  status?: MembershipStatus;
}

export class CreateInvitationDto {
  @ApiProperty({ example: 'recruiter@acme.example.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ enum: ASSIGNABLE_ORG_ROLES, default: UserRole.RECRUITER })
  @IsIn(ASSIGNABLE_ORG_ROLES, {
    message: 'Invited role must be ORGANIZATION_ADMIN, RECRUITER, or CANDIDATE',
  })
  role!: UserRole;

  @ApiPropertyOptional({ default: 7, minimum: 1, maximum: 30, description: 'Expiry in days' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  expiresInDays?: number;
}

export class AcceptInvitationDto {
  @ApiProperty({ description: 'Raw invitation token received via email (or dev adapter)' })
  @IsString()
  @MinLength(20)
  @MaxLength(200)
  token!: string;
}
