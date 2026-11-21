export function filterRepos(repos, excludes) {
  const blocked = new Set(excludes.map(n => n.toLowerCase()));
  return repos.filter(r => !r.fork && !blocked.has(r.name.toLowerCase()));
}
