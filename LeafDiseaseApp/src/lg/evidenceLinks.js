const TRUSTED_HOSTS = new Set(["extension.umn.edu","agritech.tnau.ac.in","www.agritech.tnau.ac.in"]);

export function safeEvidenceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && TRUSTED_HOSTS.has(url.hostname) && !url.username && !url.password && !url.port ? url.href : null;
  } catch { return null; }
}
