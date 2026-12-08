// schema.org JSON-LD objects. `abs` turns a site path into an absolute URL.

export const personId = (abs) => `${abs('/')}#person`;

export function person(site, abs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': personId(abs),
    name: site.author,
    url: abs('/'),
    description: site.description || undefined,
    jobTitle: site.tagline || undefined,
    homeLocation: site.location ? { '@type': 'Place', name: site.location } : undefined,
    sameAs: site.social.length ? site.social.map((s) => s.href) : undefined,
  };
}

export const website = (site, abs) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: site.title,
  url: abs('/'),
  description: site.description || undefined,
  author: { '@id': personId(abs) },
});

const common = (entry, abs) => ({
  '@context': 'https://schema.org',
  name: entry.title,
  description: entry.description,
  url: abs(entry.url),
  image: entry.hero ? abs(entry.hero.src) : undefined,
  keywords: entry.tags.length ? entry.tags.join(', ') : undefined,
  sameAs: entry.links.length ? entry.links.map((l) => l.href).filter((h) => /^https?:/.test(h)) : undefined,
});

// work: CreativeWork unless frontmatter says `schema: SoftwareApplication`.
export function work(entry, abs) {
  const type = entry.schema || 'CreativeWork';
  return {
    ...common(entry, abs),
    '@type': type,
    ...(type === 'SoftwareApplication' ? { applicationCategory: 'MultimediaApplication' } : {}),
    author: { '@id': personId(abs) },
    dateCreated: entry.date || undefined,
  };
}

// music: MusicAlbum for `category: album`, otherwise MusicRecording.
export function music(entry, abs) {
  const type = entry.schema || (entry.category === 'album' ? 'MusicAlbum' : 'MusicRecording');
  return {
    ...common(entry, abs),
    '@type': type,
    byArtist: { '@id': personId(abs) },
    datePublished: entry.date || undefined,
  };
}

export function event(entry, abs) {
  const link = entry.links.find((l) => /^https?:/.test(l.href));
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: entry.title,
    description: entry.description,
    // An entry with `date_display` has only an approximate date: claim nothing.
    startDate: entry.dateDisplay ? undefined : entry.time ? `${entry.date}T${entry.time.padStart(5, '0')}` : entry.date,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: entry.venue || entry.city
      ? { '@type': 'Place', name: entry.venue || entry.city, address: entry.city || undefined }
      : undefined,
    performer: { '@id': personId(abs) },
    url: link?.href,
  };
}
