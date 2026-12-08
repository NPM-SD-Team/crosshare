'use client';

/*
 * Puzzle page title: big navy title with the orange-to-yellow underline,
 * then "By author" on the left and the publish date on the right.
 * Styles: .np_titleBar* in lib/NPM_style.scss.
 */

interface TitleBarProps {
  title: string;
  publishedAt: Date | string;
  author: string;
}

export default function TitleBar({
  title,
  publishedAt,
  author,
}: TitleBarProps) {
  const publicationDate = new Date(publishedAt);

  return (
    <header className="np_titleBar">
      <h1 className="np_titleBar__title">{title}</h1>
      <div className="np_titleBar__meta">
        <p className="np_titleBar__author">By {author}</p>
        <time
          className="np_titleBar__date"
          dateTime={publicationDate.toISOString()}
        >
          {publicationDate.toLocaleDateString(undefined, {
            month: 'numeric',
            day: 'numeric',
            year: 'numeric',
          })}
        </time>
      </div>
    </header>
  );
}
