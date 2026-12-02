import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KB_PATH = path.resolve(__dirname, "../data/schemesKb.json");

let localKnowledgeBase = [];
try {
  localKnowledgeBase = JSON.parse(fs.readFileSync(KB_PATH, "utf8"));
} catch {
  localKnowledgeBase = [];
}

/**
 * Queries Vertex AI Search (Discovery Engine) when configured, otherwise performs
 * scored keyword/semantic-token retrieval over the curated health scheme KB.
 */
export async function searchSchemeInfo(query) {
  const cleanQuery = String(query || "").trim();
  if (!cleanQuery) {
    return {
      source: "local-kb",
      results: localKnowledgeBase.slice(0, 2),
    };
  }

  const projectId = process.env.GOOGLE_CLOUD_PROJECT;
  const datastoreId = process.env.VERTEX_SEARCH_DATASTORE_ID;
  const location = process.env.GOOGLE_CLOUD_LOCATION || "global";
  const accessToken = process.env.VERTEX_SEARCH_ACCESS_TOKEN;

  if (projectId && datastoreId && accessToken) {
    try {
      const endpoint = `https://discoveryengine.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/locations/${encodeURIComponent(
        location
      )}/collections/default_collection/dataStores/${encodeURIComponent(
        datastoreId
      )}/servingConfigs/default_search:search`;

      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: cleanQuery,
          pageSize: 3,
          contentSearchSpec: {
            snippetSpec: { returnSnippet: true },
            summarySpec: { summaryResultCount: 3, includeCitations: true },
          },
        }),
      });

      if (resp.ok) {
        const data = await resp.json();
        const mapped = (data.results || []).map((item) => {
          const doc = item.document || {};
          const struct = doc.derivedStructData || doc.structData || {};
          const snippets = (struct.snippets || []).map((s) => s.snippet).filter(Boolean);
          return {
            id: doc.id || item.id,
            title: struct.title || "Scheme Document",
            content: snippets.join(" ") || struct.content || JSON.stringify(struct),
            category: "Vertex AI Search",
          };
        });

        if (mapped.length > 0 || data.summary?.summaryText) {
          return {
            source: "vertex-ai-search",
            summary: data.summary?.summaryText || null,
            results: mapped,
          };
        }
      }
    } catch (err) {
      console.warn("[VertexSearch] Falling back to local KB:", err.message);
    }
  }

  const tokens = cleanQuery
    .toLowerCase()
    .split(/[\s,?.!]+/)
    .filter((t) => t.length > 1);

  const scored = localKnowledgeBase
    .map((entry) => {
      const haystack = `${entry.title} ${entry.category} ${entry.keywords.join(" ")} ${entry.content}`.toLowerCase();
      let score = 0;
      for (const token of tokens) {
        if (haystack.includes(token)) {
          score += entry.keywords.some((k) => k.toLowerCase().includes(token)) ? 3 : 1;
        }
      }
      return { entry, score };
    })
    .sort((a, b) => b.score - a.score);

  const top = scored.filter((s) => s.score > 0).slice(0, 3).map((s) => s.entry);

  return {
    source: "local-kb-rag",
    results: top.length > 0 ? top : localKnowledgeBase.slice(0, 2),
  };
}

