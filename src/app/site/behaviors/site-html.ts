/**
 * Page bodies come from the Site content editor (trusted console users) and
 * are already cleaned by the API. They are cleaned once more here before
 * Angular inserts them, so no script or inline handler can run on the site.
 */
export function prepareSiteHtml(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  doc.querySelectorAll('script, object, embed').forEach(element => element.remove());
  doc.body.querySelectorAll('*').forEach(element => {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith('on')) element.removeAttribute(attribute.name);
      else if (
        (name === 'href' || name === 'src' || name === 'action' || name === 'formaction' || name === 'xlink:href') &&
        /^\s*javascript:/i.test(attribute.value)
      ) {
        element.setAttribute(attribute.name, '#');
      }
    }
  });
  return doc.body.innerHTML;
}
