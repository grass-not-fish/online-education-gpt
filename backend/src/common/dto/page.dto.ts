import { ApiProperty } from '@nestjs/swagger';

export class PageDto<T> {
  @ApiProperty({ isArray: true })
  readonly items: T[];

  @ApiProperty({ minimum: 1 })
  readonly page: number;

  @ApiProperty({ minimum: 1 })
  readonly pageSize: number;

  @ApiProperty({ minimum: 0 })
  readonly total: number;

  constructor(items: T[], page: number, pageSize: number, total: number) {
    this.items = items;
    this.page = page;
    this.pageSize = pageSize;
    this.total = total;
  }
}
