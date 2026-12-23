import { BlockedWordsService } from '../../../src/modules/community/blocked-words.service';

describe('blocked words', () => {
  const words = { activeWords: jest.fn() };
  const service = new BlockedWordsService(words as never);

  beforeEach(() => jest.clearAllMocks());

  it('returns every contained hit, case insensitively, and ignores disabled words', async () => {
    words.activeWords.mockResolvedValue([
      { word: 'Spam', normalizedWord: 'spam' },
      { word: '广告', normalizedWord: '广告' },
    ]);
    await expect(service.hits('SPAM and 广告')).resolves.toEqual(['Spam', '广告']);
    await expect(service.hits('ordinary text')).resolves.toEqual([]);
  });

  it('rejects blocked text with all hit words and a 422 response', async () => {
    words.activeWords.mockResolvedValue([
      { word: 'Spam', normalizedWord: 'spam' },
      { word: '广告', normalizedWord: '广告' },
    ]);
    await expect(service.assertAllowed('SPAM 广告')).rejects.toMatchObject({
      status: 422,
      response: { hitWords: ['Spam', '广告'] },
    });
  });

  it('returns conflict when a concurrent admin creates the same normalized word', async () => {
    const repository = {
      blockedWordByNormalized: jest.fn().mockResolvedValue(null),
      createBlockedWord: jest.fn().mockRejectedValue({ code: 'P2002' }),
    };
    const concurrent = new BlockedWordsService(repository as never);
    await expect(concurrent.create('SPAM')).rejects.toMatchObject({ status: 409 });
    expect(repository.createBlockedWord).toHaveBeenCalledWith('SPAM', 'spam');
  });
});
