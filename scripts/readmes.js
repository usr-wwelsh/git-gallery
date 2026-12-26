export async function fetchReadmes(repos, headers, fetcher = fetch) {
  const readmes = {};
  for (const { name, full_name } of repos) {
    const res = await fetcher(`https://api.github.com/repos/${full_name}/readme`, {
      headers: { ...headers, Accept: 'application/vnd.github.raw+json' },
    });
    if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status} for README of ${full_name}`);
    readmes[name] = res.ok ? await res.text() : null;
  }
  return readmes;
}
