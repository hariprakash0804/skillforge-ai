import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DifficultyLevel, QuestionType } from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class GenerateQuestionsDto {
  @ApiProperty({ example: 'Algorithms' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  topic!: string;

  @ApiPropertyOptional({ type: [String], example: ['Dynamic Programming', 'Graphs'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  skills?: string[];

  @ApiProperty({ enum: DifficultyLevel, default: DifficultyLevel.MEDIUM })
  @IsEnum(DifficultyLevel)
  difficulty!: DifficultyLevel;

  @ApiProperty({ enum: QuestionType, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(QuestionType, { each: true })
  questionTypes!: QuestionType[];

  @ApiProperty({ default: 3, minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  count!: number;

  @ApiPropertyOptional({ example: 'Senior' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  experienceLevel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  context?: string;
}

export class GenerateAssessmentDto {
  @ApiProperty({ example: 'Senior Backend Engineer Assessment' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ type: [String], example: ['NestJS', 'PostgreSQL', 'System Design'] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  skills!: string[];

  @ApiProperty({ example: 'Mid-Level' })
  @IsString()
  @MaxLength(60)
  experienceLevel!: string;

  @ApiProperty({ default: 60, minimum: 10, maximum: 360 })
  @IsInt()
  @Min(10)
  @Max(360)
  durationMinutes!: number;

  @ApiProperty({ default: 100, minimum: 5, maximum: 1000 })
  @IsNumber()
  @Min(5)
  @Max(1000)
  totalMarks!: number;

  @ApiProperty({ default: 10, minimum: 1, maximum: 50 })
  @IsInt()
  @Min(1)
  @Max(50)
  questionCount!: number;

  @ApiProperty({ enum: QuestionType, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(QuestionType, { each: true })
  questionTypes!: QuestionType[];
}

export class AnalyzePerformanceDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  assessmentId?: string;
}
