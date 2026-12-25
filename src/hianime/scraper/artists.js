// Artists from the detail page `.anisc-info`. Studios and Producers rows are
// laid out as <div class="item item-title"> with <span class="item-head">
// and one or more <a class="name" href="/studios/toei-animation">…</a>.
export const parseAniscArtists = ($) => {
  const artists = [];
  let company = null;

  $('.anisc-info .item').each((_, el) => {
    const $item = $(el);
    const head = $item.find('.item-head').first().text().trim().replace(/:\s*$/, '');
    if (head !== 'Studios' && head !== 'Producers') return;
    const kind = head === 'Studios' ? 'studio' : 'producer';

    $item.find('a.name, a').each((__, a) => {
      const name = $(a).text().replace(/\s+/g, ' ').trim();
      if (!name) return;
      const entry = { name, kind };
      artists.push(entry);
      if (kind === 'studio' && !company) company = entry;
    });
  });

  return { artists, company };
};
