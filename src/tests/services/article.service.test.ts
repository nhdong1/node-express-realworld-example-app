import prismaMock from '../prisma-mock';
import {
  deleteComment,
  favoriteArticle,
  getTopArticles,
  unfavoriteArticle,
} from '../../app/routes/article/article.service';

describe('ArticleService', () => {
  describe('deleteComment', () => {
    test('should throw an error ', () => {
      // Given
      const id = 123;
      const idUser = 456;

      // When
      // @ts-ignore
      prismaMock.comment.findFirst.mockResolvedValue(null);

      // Then
      expect(deleteComment(id, idUser)).rejects.toThrowError();
    });
  });

  describe('favoriteArticle', () => {
    test('should return the favorited article', async () => {
      // Given
      const slug = 'How-to-train-your-dragon';
      const username = 'RealWorld';

      const mockedUserResponse = {
        id: 123,
        username: 'RealWorld',
        email: 'realworld@me',
        password: '1234',
        bio: null,
        image: null,
        token: '',
        demo: false,
      };

      const mockedArticleResponse = {
        id: 123,
        slug: 'How-to-train-your-dragon',
        title: 'How to train your dragon',
        description: '',
        body: '',
        createdAt: new Date(),
        updatedAt: new Date(),
        authorId: 456,
        tagList: [],
        favoritedBy: [],
        author: {
          username: 'RealWorld',
          bio: null,
          image: null,
          followedBy: [],
        },
      };

      // When
      // @ts-ignore
      prismaMock.user.findUnique.mockResolvedValue(mockedUserResponse);
      // @ts-ignore
      prismaMock.article.update.mockResolvedValue(mockedArticleResponse);

      // Then
      await expect(favoriteArticle(slug, mockedUserResponse.id)).resolves.toHaveProperty(
        'favoritesCount',
      );
    });

    test('should throw an error if no user is found', async () => {
      // Given
      const id = 123;
      const slug = 'how-to-train-your-dragon';
      const username = 'RealWorld';

      // When
      prismaMock.user.findUnique.mockResolvedValue(null);

      // Then
      await expect(favoriteArticle(slug, id)).rejects.toThrowError();
    });
  });
  describe('unfavoriteArticle', () => {
    test('should return the unfavorited article', async () => {
      // Given
      const slug = 'How-to-train-your-dragon';
      const username = 'RealWorld';

      const mockedUserResponse = {
        id: 123,
        username: 'RealWorld',
        email: 'realworld@me',
        password: '1234',
        bio: null,
        image: null,
        token: '',
        demo: false,
      };

      const mockedArticleResponse = {
        id: 123,
        slug: 'How-to-train-your-dragon',
        title: 'How to train your dragon',
        description: '',
        body: '',
        createdAt: new Date(),
        updatedAt: new Date(),
        authorId: 456,
        tagList: [],
        favoritedBy: [],
        author: {
          username: 'RealWorld',
          bio: null,
          image: null,
          followedBy: [],
        },
      };

      // When
      prismaMock.user.findUnique.mockResolvedValue(mockedUserResponse);
      prismaMock.article.update.mockResolvedValue(mockedArticleResponse);

      // Then
      await expect(unfavoriteArticle(slug, mockedUserResponse.id)).resolves.toHaveProperty(
        'favoritesCount',
      );
    });

    test('should throw an error if no user is found', async () => {
      // Given
      const id = 123;
      const slug = 'how-to-train-your-dragon';
      const username = 'RealWorld';

      // When
      prismaMock.user.findUnique.mockResolvedValue(null);

      // Then
      await expect(unfavoriteArticle(slug, id)).rejects.toThrowError();
    });
  });

  describe('getTopArticles', () => {
    const buildArticle = (
      id: number,
      favoritedBy: Array<{ id: number }>,
      overrides: Record<string, unknown> = {},
    ) => ({
      id,
      slug: `article-${id}`,
      title: `Article ${id}`,
      description: `Description ${id}`,
      body: `Body ${id}`,
      createdAt: new Date(2024, 0, id),
      updatedAt: new Date(2024, 0, id),
      authorId: 1,
      tagList: [{ name: 'tag' }],
      favoritedBy,
      author: {
        username: `author${id}`,
        bio: null,
        image: null,
        followedBy: [],
      },
      _count: { favoritedBy: favoritedBy.length },
      ...overrides,
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const findManyArgs = (call: number): any => prismaMock.article.findMany.mock.calls[call][0];

    const expectedOrderBy = [
      { favoritedBy: { _count: 'desc' } },
      { createdAt: 'desc' },
      { id: 'desc' },
    ];

    test('TC-1: guest query uses favoritedBy some, demo-only author filter, orderBy and take 10; keeps DB order', async () => {
      // Given
      const dbArticles = [
        buildArticle(3, [{ id: 1 }, { id: 2 }, { id: 3 }]),
        buildArticle(5, [{ id: 1 }, { id: 2 }]),
        buildArticle(4, [{ id: 1 }, { id: 2 }]),
        buildArticle(1, [{ id: 1 }]),
      ];
      prismaMock.article.findMany.mockResolvedValue(dbArticles);

      // When
      const result = await getTopArticles();

      // Then
      expect(prismaMock.article.findMany).toHaveBeenCalledTimes(1);
      const args = findManyArgs(0);
      expect(args.where.favoritedBy).toEqual({ some: {} });
      expect(args.where.author.OR).toEqual([{ demo: { equals: true } }]);
      expect(args.orderBy).toEqual(expectedOrderBy);
      expect(args.take).toBe(10);
      expect(args.skip).toBeUndefined();
      expect(args.include).toEqual({
        tagList: { select: { name: true } },
        author: {
          select: { username: true, bio: true, image: true, followedBy: true },
        },
        favoritedBy: true,
        _count: { select: { favoritedBy: true } },
      });
      expect(result.articles.map((a) => a.slug)).toEqual([
        'article-3',
        'article-5',
        'article-4',
        'article-1',
      ]);
      expect(result.articles.map((a) => a.favoritesCount)).toEqual([3, 2, 2, 1]);
    });

    test('TC-1: identical DB data yields identical results across calls (deterministic)', async () => {
      // Given
      const dbArticles = [buildArticle(2, [{ id: 1 }, { id: 2 }]), buildArticle(1, [{ id: 1 }])];
      prismaMock.article.findMany.mockResolvedValue(dbArticles);

      // When
      const first = await getTopArticles();
      const second = await getTopArticles();

      // Then
      expect(second).toEqual(first);
      expect(prismaMock.article.findMany.mock.calls[1][0]).toEqual(
        prismaMock.article.findMany.mock.calls[0][0],
      );
    });

    test('TC-2: logged-in user adds author id condition and maps favorited per user', async () => {
      // Given
      const userId = 7;
      const dbArticles = [
        buildArticle(1, [{ id: 7 }, { id: 8 }]),
        buildArticle(2, [{ id: 8 }]),
      ];
      prismaMock.article.findMany.mockResolvedValue(dbArticles);

      // When
      const result = await getTopArticles(userId);

      // Then
      const args = findManyArgs(0);
      expect(args.where.author.OR).toEqual([
        { demo: { equals: true } },
        { id: { equals: userId } },
      ]);
      expect(args.where.favoritedBy).toEqual({ some: {} });
      expect(args.orderBy).toEqual(expectedOrderBy);
      expect(args.take).toBe(10);
      expect(result.articles[0].favorited).toBe(true);
      expect(result.articles[1].favorited).toBe(false);
    });

    test('TC-2: without id every article has favorited = false', async () => {
      // Given
      const dbArticles = [
        buildArticle(1, [{ id: 7 }, { id: 8 }]),
        buildArticle(2, [{ id: 8 }]),
      ];
      prismaMock.article.findMany.mockResolvedValue(dbArticles);

      // When
      const result = await getTopArticles();

      // Then
      expect(result.articles.every((a) => a.favorited === false)).toBe(true);
      expect(result.articles.every((a) => a.author.following === false)).toBe(true);
    });

    test('TC-3: response format and articlesCount, including empty list', async () => {
      // Given
      const dbArticles = [
        buildArticle(1, [{ id: 1 }, { id: 2 }, { id: 3 }]),
        buildArticle(2, [{ id: 1 }, { id: 2 }]),
        buildArticle(3, [{ id: 1 }]),
      ];
      prismaMock.article.findMany.mockResolvedValueOnce(dbArticles);

      // When
      const result = await getTopArticles();

      // Then
      expect(result.articlesCount).toBe(3);
      expect(result.articles).toHaveLength(3);
      result.articles.forEach((article) => {
        expect(Object.keys(article).sort()).toEqual(
          [
            'author',
            'body',
            'createdAt',
            'description',
            'favorited',
            'favoritesCount',
            'slug',
            'tagList',
            'title',
            'updatedAt',
          ].sort(),
        );
        expect(Object.keys(article.author).sort()).toEqual(
          ['bio', 'following', 'image', 'username'].sort(),
        );
      });
      expect(result.articles[0]).toEqual({
        slug: 'article-1',
        title: 'Article 1',
        description: 'Description 1',
        body: 'Body 1',
        tagList: ['tag'],
        createdAt: dbArticles[0].createdAt,
        updatedAt: dbArticles[0].updatedAt,
        favorited: false,
        favoritesCount: 3,
        author: { username: 'author1', bio: null, image: null, following: false },
      });

      // Given (empty)
      prismaMock.article.findMany.mockResolvedValueOnce([]);

      // When
      const empty = await getTopArticles();

      // Then
      expect(empty).toEqual({ articles: [], articlesCount: 0 });
    });

    test('TC-3: does not call article.count (articlesCount = articles.length)', async () => {
      prismaMock.article.findMany.mockResolvedValue([buildArticle(1, [{ id: 1 }])]);

      const result = await getTopArticles();

      expect(prismaMock.article.count).not.toHaveBeenCalled();
      expect(result.articlesCount).toBe(result.articles.length);
    });
  });
});
