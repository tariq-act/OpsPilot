import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreatePortalLinkDto {
  @IsInt()
  @Min(1)
  @Max(30)
  expiresInDays!: number;
}

export class PortalRequestDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  description!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  serviceAddress!: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  preferredDate!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  preferredTime!: string;
}

export class PortalFeedbackDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  comment?: string;
}
