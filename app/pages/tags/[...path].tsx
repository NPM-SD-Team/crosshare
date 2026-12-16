import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { useContext } from 'react';
import type { Root } from 'hast';
import { GetServerSideProps } from 'next';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { ErrorPage } from '../../components/ErrorPage.js';
import { I18nTags } from '../../components/I18nTags.js';
import { Link } from '../../components/Link.js';
import { Markdown } from '../../components/Markdown.js';
import { AuthContext } from '../../components/AuthContext.js';
import {
  LinkablePuzzle,
  PuzzleResultLink,
  PuzzleResultGhostLink,
} from '../../components/PuzzleLink.js';
import { TagList } from '../../components/TagList.js';
import { DefaultTopBar } from '../../components/TopBar.js';
import { ArticleT } from '../../lib/article.js';
import { ConstructorPageBarebones } from '../../lib/constructorPage.js';
import { withBasePath } from '../../lib/basePath.js';
import { markdownToHast } from '../../lib/markdown/markdown.js';
import { paginatedPuzzles } from '../../lib/paginatedPuzzles.js';
import { isUserPatron } from '../../lib/patron.js';
import { getArticle, userIdToPage } from '../../lib/serverOnly.js';
import { withTranslation } from '../../lib/translation.js';
import { normalizeTag } from '../../lib/utils.js';
import styles from './tagPage.module.scss';
import { RegularSiteLink } from '../../lib/brandingInfo.js';

interface TagPageProps {
  tags: string[];
  article: (ArticleT & { hast: Root }) | null;
  puzzles: (LinkablePuzzle & {
    constructorPage: ConstructorPageBarebones | null;
    constructorIsPatron: boolean;
  })[];
  nextPage: number | null;
  currentPage: number;
  prevPage: number | null;
}
interface ErrorProps {
  error: string;
}
type PageProps = TagPageProps | ErrorProps;

export const PAGE_SIZE = 20;

const gssp: GetServerSideProps<PageProps> = async ({ res, params }) => {
  if (!params || !Array.isArray(params.path) || !params.path[0]) {
    console.error('bad tags params');
    res.statusCode = 404;
    return { props: { error: 'Bad tags' } };
  }

  const tags = params.path[0]
    .split(',')
    .map(normalizeTag)
    .filter((t) => t)
    .sort();
  if (!tags.length) {
    res.statusCode = 400;
    return { props: { error: 'Missing tags' } };
  }
  if (tags.length > 3) {
    res.statusCode = 400;
    return { props: { error: 'Maximum of 3 tags per query' } };
  }

  let article: (ArticleT & { hast: Root }) | null = null;
  if (tags.length === 1) {
    const articleRes = await getArticle(`tag:${tags[0]}`);
    if (articleRes !== null && typeof articleRes !== 'string') {
      article = { ...articleRes, hast: markdownToHast({ text: articleRes.c }) };
    }
  }

  let page = 0;
  if (params.path.length === 3 && params.path[1] === 'page' && params.path[2]) {
    page = parseInt(params.path[2]) || 0;
  }
  if (page < 0 || page >= 10) {
    return { props: { error: 'Bad page number' } };
  }
  const [puzzlesWithoutConstructor, hasNext] = await paginatedPuzzles(
    page,
    PAGE_SIZE,
    'tg_i',
    tags.join(' '),
    'array-contains'
  );

  const puzzles = await Promise.all(
    puzzlesWithoutConstructor.map(async (p) => ({
      ...p,
      constructorPage: await userIdToPage(p.authorId),
      constructorIsPatron: await isUserPatron(p.authorId),
    }))
  );

  res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600');
  return {
    props: {
      tags,
      article,
      puzzles,
      currentPage: page,
      prevPage: page > 0 ? page - 1 : null,
      nextPage: hasNext && page < 9 ? page + 1 : null,
    },
  };
};

export const getServerSideProps = withTranslation(gssp);

export default function TagPageHandler(props: PageProps) {
  const { locale } = useRouter();
  const loc = locale || 'en';

  if ('error' in props) {
    return (
      <ErrorPage title="Something Went Wrong">
        <p>Sorry! Something went wrong while loading that page.</p>
        {props.error ? <p>{props.error}</p> : ''}
      </ErrorPage>
    );
  }

  const urlTags = props.tags.join(',');
  const displayTags = props.tags.join(', ');

  const page = props.currentPage;
  const title = props.article?.t
    ? `${props.article.t} | NPM Games`
    : t`Tagged Puzzles` +
      ' | ' +
      displayTags +
      (page > 0 ? ' | ' + t`Page ${page}` : '') +
      ' | NPM Games';
  const description = props.article?.c
    ? props.article.c
    : t`The latest public puzzles tagged with ${displayTags}`;

  const timestampMinus6Days = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const NewestLastSixDays: LinkablePuzzle[] = [];
  const OlderLastSixDays: LinkablePuzzle[] = [];
  props.puzzles.forEach((puzzle) => {
    if (
      puzzle.publishTime >= timestampMinus6Days ||
      (puzzle.isPrivateUntil && puzzle.isPrivateUntil >= timestampMinus6Days)
    ) {
      NewestLastSixDays.push(puzzle);
    } else {
      OlderLastSixDays.push(puzzle);
    }
  });
  const ctxt = useContext(AuthContext);
  return (
    <>
      <Head>
        <title>{title}</title>
        {props.article ? '' : <meta name="robots" content="noindex" />}
        <meta key="og:title" property="og:title" content={title} />
        <meta
          key="og:description"
          property="og:description"
          content={description}
        />
        <meta key="description" name="description" content={description} />
        <I18nTags
          locale={loc}
          canonicalPath={`/tags/${urlTags}${page !== 0 ? `/page/${page}` : ''}`}
        />
        {props.prevPage !== null ? (
          <link
            rel="prev"
            href={`${RegularSiteLink}${
              loc == 'en' ? '' : '/' + loc
            }/tags/${urlTags}${
              props.prevPage !== 0 ? `/page/${props.prevPage}` : ''
            }`}
          />
        ) : (
          ''
        )}
        {props.nextPage !== null ? (
          <link
            rel="next"
            href={`${RegularSiteLink}${
              loc == 'en' ? '' : '/' + loc
            }/tags/${urlTags}/page/${props.nextPage}`}
          />
        ) : (
          ''
        )}
      </Head>
      <DefaultTopBar />
      <div className={styles.page}>
        <h1 className={styles.head}>
          <Trans>Puzzles tagged</Trans>
          <TagList className={styles.taglist} tags={props.tags} />
        </h1>
        {props.article ? (
          <Markdown className="marginBottom2em" hast={props.article.hast} />
        ) : (
          ''
        )}
        <div className="np_panel">
          {ctxt.user && !ctxt.user.isAnonymous
            ? props.puzzles.map((p, i) => (
                <div className="np_card">
                  <PuzzleResultLink
                    key={i}
                    puzzle={p}
                    showDate={true}
                    constructorPage={p.constructorPage}
                    constructorIsPatron={p.constructorIsPatron}
                    showAuthor={true}
                    filterTags={props.tags}
                  />
                </div>
              ))
            : NewestLastSixDays.map((p, i) => (
                <div className="np_card">
                  <PuzzleResultLink
                    key={i}
                    puzzle={p}
                    showDate={true}
                    showAuthor={true}
                    constructorIsPatron={false}
                    filterTags={[]}
                  />
                </div>
              ))}
        </div>
        {!ctxt.user || ctxt.user.isAnonymous ? (
          <div className="margin2em0">
            <h2 className="marginBottom0">
              <a
                href={withBasePath('/account')}
                target="_blank"
                rel="noopener noreferrer"
              >
                Create an account or login to see more
              </a>
            </h2>
            <div className="np_panel">
              {OlderLastSixDays.map((p, i) => (
                <div className="np_card">
                  <PuzzleResultGhostLink
                    key={i}
                    puzzle={p}
                    showDate={true}
                    showAuthor={true}
                    constructorIsPatron={false}
                    filterTags={[]}
                  />
                </div>
              ))}
            </div>
          </div>
        ) : (
          ''
        )}

        {props.nextPage || props.prevPage !== null ? (
          <p className="textAlignCenter">
            {props.prevPage !== null ? (
              <Link
                className="marginRight2em"
                href={`/tags/${urlTags}/${
                  props.prevPage !== 0 ? `/page/${props.prevPage}` : ''
                }`}
              >
                ← <Trans>Newer Puzzles</Trans>
              </Link>
            ) : (
              ''
            )}
            {props.nextPage !== null ? (
              <Link href={`/tags/${urlTags}/page/${props.nextPage}`}>
                <Trans>Older Puzzles</Trans> →
              </Link>
            ) : (
              ''
            )}
          </p>
        ) : (
          ''
        )}
      </div>
    </>
  );
}
