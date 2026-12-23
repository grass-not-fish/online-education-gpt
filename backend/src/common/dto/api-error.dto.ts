import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApiErrorDto {
  @ApiProperty() code!: string;
  @ApiProperty() message!: string;
  @ApiPropertyOptional({ type: 'object', additionalProperties: { type: 'string' } })
  fieldErrors?: Record<string, string>;
  @ApiPropertyOptional({ type: [String] }) hitWords?: string[];
  @ApiProperty() requestId!: string;
}
