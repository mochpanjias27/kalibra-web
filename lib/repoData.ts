// Membaca file data yang ditulis GitHub Actions ke folder data/ di repositori.
const REPO = process.env.IKP_REPO || "mochpanjias27/kalibra-web";
const BRANCH = process.env.IKP_BRANCH || "main";

export async function fetchRepoJson<T = unknown>(file: string, revalidate: number, overrideUrl?: string): Promise<T | null> {
  const token = process.env.GITHUB_TOKEN; // hanya perlu bila repositori privat
  const url = overrideUrl
    || (token
      ? `https://api.github.com/repos/${REPO}/contents/data/${file}?ref=${BRANCH}`
      : `https://raw.githubusercontent.com/${REPO}/${BRANCH}/data/${file}`);
  const headers: Record<string, string> = token ? { authorization: `Bearer ${token}`, accept: "application/vnd.github.raw+json" } : {};
  const r = await fetch(url, { headers, next: { revalidate } });
  if (!r.ok) return null;
  return (await r.json()) as T;
}
