import {
  Body,
  Controller,
  Delete,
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
import { BlockedWordsService } from './blocked-words.service';
import { BlockedWordDto, UpdateBlockedWordDto } from './dto/blocked-word.dto';

@Controller('/api/admin/blocked-words')
@UseGuards(AccessTokenGuard, RolesGuard)
@Roles('admin')
export class AdminBlockedWordsController {
  constructor(private readonly blocked: BlockedWordsService) {}
  @Get() list() {
    return this.blocked.list();
  }
  @Post() create(@Body() input: BlockedWordDto) {
    return this.blocked.create(input.word);
  }
  @Patch(':id') update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() input: UpdateBlockedWordDto,
  ) {
    return this.blocked.update(id, input);
  }
  @Delete(':id') remove(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.blocked.remove(id);
  }
}
