import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AccessTokenGuard } from '../../core/security/access-token.guard';
import { Roles } from '../../core/security/roles.decorator';
import { RolesGuard } from '../../core/security/roles.guard';
import { ExamCreateDto } from './exams.dto';
import { ExamsService } from './exams.service';

@Controller('/api/admin/exams')
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles('admin')
export class AdminExamsController {
  constructor(private readonly exams: ExamsService) {}
  @Get() list() {
    return this.exams.listAdmin();
  }
  @Get(':id') detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.exams.adminDetail(id);
  }
  @Post() create(@Body() input: ExamCreateDto) {
    return this.exams.create(input);
  }
  @Patch(':id') update(@Param('id', new ParseUUIDPipe()) id: string, @Body() input: ExamCreateDto) {
    return this.exams.update(id, input);
  }
  @Post(':id/publish') publish(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.exams.publish(id);
  }
}
