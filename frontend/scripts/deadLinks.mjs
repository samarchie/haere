const TIMEOUT_MS = 10_000;

async function fetchJson(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

// Timeouts, blocks and server errors may be temporary, so only a definitive
// "not found" counts.
async function isGone(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  await response.body?.cancel();
  return response.status === 404 || response.status === 410;
}

function warnSkipped(error) {
  console.warn(`Consultation link check skipped: ${error}`);
}

/** The published consultation URLs that no longer exist. Never rejects, so an
 * unreachable site can't block a deploy. */
export async function findDeadLinks(dataBaseUrl) {
  let analyses;
  try {
    analyses = await fetchJson(`${dataBaseUrl}/analyses.json`);
  } catch (error) {
    warnSkipped(error);
    return [];
  }

  const dead = new Set();
  await Promise.all(
    analyses.map(async ({ city_id, analysis_id }) => {
      try {
        const manifest = await fetchJson(
          `${dataBaseUrl}/${city_id}/${analysis_id}/manifest.json`,
        );
        const url = manifest.analysis.consultation?.url;
        if (url && (await isGone(url))) dead.add(url);
      } catch (error) {
        warnSkipped(error);
      }
    }),
  );
  for (const url of dead) console.warn(`Hiding dead consultation link: ${url}`);
  return [...dead];
}
