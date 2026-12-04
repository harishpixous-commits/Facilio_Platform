/**
 * Behaviour for the blog and Knowledge Hub pages (template "article"), which
 * the Ghost theme used to add with its own scripts: the "In this article"
 * contents list, the blog filters and search, and the footer accordion on
 * phones. Returns a cleanup function.
 */
export function attachArticleInteractions(root: HTMLElement): () => void {
  const abort = new AbortController();
  const on = (target: EventTarget, type: string, handler: (event: Event) => void) =>
    target.addEventListener(type, handler, { signal: abort.signal });

  // ── Table of contents from the article's h2 headings ──
  const headings = Array.from(root.querySelectorAll<HTMLElement>('.gh-content h2, .post-content h2'));
  headings.forEach((heading, i) => {
    if (!heading.id) heading.id = slug(heading.textContent ?? '') || `section-${i + 1}`;
  });
  root.querySelectorAll<HTMLElement>('.post-toc-list, .toc-container').forEach(container => {
    if (container.children.length || !headings.length) return;
    const list = container.tagName === 'OL' || container.tagName === 'UL' ? container : document.createElement('ol');
    list.classList.add('toc-list');
    for (const heading of headings) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${heading.id}`;
      link.textContent = (heading.textContent ?? '').trim();
      item.appendChild(link);
      list.appendChild(item);
    }
    if (list !== container) container.appendChild(list);
  });

  // ── Blog home: tag filters and title search over the listed posts ──
  const cards = Array.from(root.querySelectorAll<HTMLElement>('.hub-card'));
  if (cards.length) {
    const filters = Array.from(root.querySelectorAll<HTMLButtonElement>('.hub-filter-item'));
    const search = root.querySelector<HTMLInputElement>('.hub-search-card__input');
    const grid = root.querySelector<HTMLElement>('.hub-card-grid');
    const empty = document.createElement('p');
    empty.className = 'hub-empty';
    empty.textContent = 'No articles match. Try another topic or search.';
    let topic = '';

    const apply = () => {
      const query = (search?.value ?? '').trim().toLowerCase();
      let shown = 0;
      for (const card of cards) {
        const tags = Array.from(card.querySelectorAll('.hub-card__tag')).map(tag => (tag.textContent ?? '').trim());
        const title = (card.querySelector('.hub-card__title')?.textContent ?? '').toLowerCase();
        const visible = (!topic || tags.includes(topic)) && (!query || title.includes(query));
        card.hidden = !visible;
        if (visible) shown++;
      }
      if (shown === 0 && grid) grid.after(empty);
      else empty.remove();
    };

    filters.forEach(button =>
      on(button, 'click', () => {
        filters.forEach(other => other.classList.remove('is-active'));
        button.classList.add('is-active');
        const label = (button.textContent ?? '').trim();
        topic = label === 'All' ? '' : label;
        apply();
      })
    );
    if (search) on(search, 'input', apply);
    root.querySelectorAll<HTMLButtonElement>('.hub-card__tag').forEach(tag =>
      on(tag, 'click', () => filters.find(button => button.textContent?.trim() === tag.textContent?.trim())?.click())
    );
  }

  // ── Footer accordion on phones ──
  root.querySelectorAll<HTMLButtonElement>('.footer-only__acc-btn').forEach(button =>
    on(button, 'click', () => {
      const item = button.closest('.footer-only__acc-item');
      const open = item?.classList.toggle('is-open') ?? false;
      button.setAttribute('aria-expanded', String(open));
    })
  );

  // ── Copy-link share buttons ──
  root.querySelectorAll<HTMLElement>('.share-item-icon.copy').forEach(button =>
    on(button, 'click', () => void navigator.clipboard?.writeText(location.href.split('#')[0]))
  );

  return () => abort.abort();
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 80);
}
