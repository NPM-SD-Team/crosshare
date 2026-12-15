import { RegularSiteLink } from '../lib/brandingInfo';

export const I18nTags = (props: {
  locale: string;
  canonicalPath: string;
}): React.JSX.Element => {
  const localePart = props.locale == 'en' ? '' : `/${props.locale}`;
  return (
    <>
      <link
        rel="canonical"
        href={`${RegularSiteLink}${localePart}${props.canonicalPath}`}
      />
      <link
        rel="alternate"
        hrefLang="en"
        href={`${RegularSiteLink}${props.canonicalPath}`}
      />
      <link
        rel="alternate"
        hrefLang="es"
        href={`${RegularSiteLink}/es${props.canonicalPath}`}
      />
      <link
        rel="alternate"
        hrefLang="it"
        href={`${RegularSiteLink}/it${props.canonicalPath}`}
      />
      <link
        rel="alternate"
        hrefLang="x-default"
        href={`${RegularSiteLink}${props.canonicalPath}`}
      />
    </>
  );
};
