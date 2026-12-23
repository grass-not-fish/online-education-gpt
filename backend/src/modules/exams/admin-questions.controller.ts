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
import { QuestionCreateDto, QuestionUpdateDto } from './exams.dto';
import { QuestionsService } from './questions.service';

@Controller('/api/admin/questions')
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles('admin')
export class AdminQuestionsController {
  constructor(private readonly questions: QuestionsService) {}
  @Get() list() {
    return this.questions.list();
  }
  @Get(':id') detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.questions.detail(id);
  }
  @Post() create(@Body() input: QuestionCreateDto) {
    return this.questions.create(input);
  }
  @Patch(':id') update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: QuestionUpdateDto,
  ) {
    return this.questions.update(id, input);
  }
}
