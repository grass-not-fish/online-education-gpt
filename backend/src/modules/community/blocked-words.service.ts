import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { CommunityRepository } from './community.repository';

export function normalizeWord(word: string) {
  return word.trim().normalize('NFKC').toLocaleLowerCase('en-US');
}

function rethrowUniqueConflict(error: unknown): never {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
    throw new ConflictException('屏蔽词已存在');
  }
  throw error;
}

@Injectable()
export class BlockedWordsService {
  constructor(private readonly repository: CommunityRepository) {}

  async hits(content: string) {
    const normalized = content.normalize('NFKC').toLocaleLowerCase('en-US');
    const words = await this.repository.activeWords();
    return words
      .filter((item) => normalized.includes(item.normalizedWord))
      .map((item) => item.word);
  }
  async assertAllowed(content: string) {
    const hitWords = await this.hits(content);
    if (hitWords.length)
      throw new UnprocessableEntityException({
        code: 'BLOCKED_WORDS',
        message: '内容包含屏蔽词',
        hitWords,
      });
  }
  async list() {
    return { items: await this.repository.blockedWords() };
  }
  async create(word: string) {
    const normalizedWord = normalizeWord(word);
    if (!normalizedWord) throw new UnprocessableEntityException('屏蔽词不能为空');
    if (await this.repository.blockedWordByNormalized(normalizedWord))
      throw new ConflictException('屏蔽词已存在');
    return this.repository
      .createBlockedWord(word.trim(), normalizedWord)
      .catch(rethrowUniqueConflict);
  }
  async update(id: string, input: { word?: string; enabled?: boolean; version: number }) {
    const current = await this.repository.blockedWord(id);
    if (!current) throw new NotFoundException('屏蔽词不存在');
    const normalizedWord = input.word === undefined ? undefined : normalizeWord(input.word);
    if (normalizedWord === '') throw new UnprocessableEntityException('屏蔽词不能为空');
    if (
      normalizedWord &&
      normalizedWord !== current.normalizedWord &&
      (await this.repository.blockedWordByNormalized(normalizedWord))
    )
      throw new ConflictException('屏蔽词已存在');
    const result = await this.repository
      .updateBlockedWord(
        id,
        {
          ...(input.word === undefined
            ? {}
            : { word: input.word.trim(), normalizedWord: normalizedWord! }),
          ...(input.enabled === undefined ? {} : { enabled: input.enabled }),
        },
        input.version,
      )
      .catch(rethrowUniqueConflict);
    if (!result.count) throw new ConflictException('屏蔽词版本冲突');
    return this.repository.blockedWord(id);
  }
  async remove(id: string) {
    if (!(await this.repository.blockedWord(id))) throw new NotFoundException('屏蔽词不存在');
    await this.repository.removeBlockedWord(id);
    return { deleted: true };
  }
}
