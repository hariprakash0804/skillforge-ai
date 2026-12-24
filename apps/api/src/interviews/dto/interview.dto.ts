import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DifficultyLevel } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateInterviewDto {
  @ApiProperty({ example: 'Backend System Design Practice' })
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title!: string;

  @ApiProperty({ example: 'System Design' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  topic!: string;

  @ApiPropertyOptional({ enum: DifficultyLevel, default: DifficultyLevel.MEDIUM })
  @IsOptional()
  @IsEnum(DifficultyLevel)
  difficulty?: DifficultyLevel;
}

export class SendInterviewMessageDto {
  @ApiProperty({ example: 'I would use a distributed cache with Redis and consistent hashing.' })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  content!: string;
}
