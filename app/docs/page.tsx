// /docs — Live documentation module. Renders the canonical project docs
// (architecture, costs, accuracy, team) as a single scrollable page plus an
// interactive DuckDB-WASM cell over the latest Parquet audit-log partition.
//
// README.md is trimmed to its reader-facing sections; setup steps stay on GitHub.

import { promises as fs } from "node:fs";
import path from "node:path";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import AuditAnalytics from "./sections/AuditAnalytics";

export const dynamic = "force-static";
export const revalidate = 3600;

async function readMd(...rel: string[]): Promise<string> {
  const root = process.cwd();
  // The docs page is inside babypulmo/, but our canonical docs are spread
  // across babypulmo/ and the parent submission/ directory.
  const tries = [
    path.join(root, ...rel),
    path.join(root, "..", ...rel)
  ];
  for (const p of tries) {
    try {
      return await fs.readFile(p, "utf-8");
    } catch {}
  }
  return `*Document not found: ${rel.join("/")}*`;
}

// The page supplies its own section titles, so drop each document's leading H1.
function dropTitle(md: string): string {
  return md.replace(/^# .*\n+/, "");
}

// Reader-facing part of the README: no setup steps or file tree, and no mermaid
// source (GitHub draws it; here it would show as raw code).
function readerSummary(md: string): string {
  return dropTitle(md)
    .replace(/## Quick start\n[\s\S]*?(?=## Intended flow\n)/, "")
    .replace(/```mermaid\n[\s\S]*?```\n+/g, "");
}

// Section titles are h2, so markdown headings start at h3. Ids let in-document
// links such as #current-status resolve.
const slug = (children: React.ReactNode) =>
  String(children).toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");

const markdownComponents: Components = {
  h1: ({ children }) => <h3 id={slug(children)}>{children}</h3>,
  h2: ({ children }) => <h3 id={slug(children)}>{children}</h3>,
  h3: ({ children }) => <h4 id={slug(children)}>{children}</h4>,
  table: ({ children }) => (
    <div className="docs-table" tabIndex={0} role="region" aria-label="Table">
      <table>{children}</table>
    </div>
  )
};

function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
      {children}
    </ReactMarkdown>
  );
}

export default async function DocsPage() {
  // Only files inside the repo: the production image copies these three
  // (deploy/Dockerfile.web). Files outside babypulmo/ never reach the server.
  const [architecture, costs, summary] = await Promise.all([
    readMd("ARCHITECTURE.md"),
    readMd("COSTS.md"),
    readMd("README.md")
  ]);

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <header className="border-b pb-6">
        <h1 className="text-3xl font-bold">Baby Pulmo documentation</h1>
        <p className="mt-2 text-zinc-600">
          What Baby Pulmo is, what works today, how it is designed, and what it should cost.
        </p>
        <nav className="mt-4 flex flex-wrap gap-4 text-sm">
          <a href="#current-status" className="text-emerald-700 underline">Current status</a>
          <a href="#summary" className="text-emerald-700 underline">Summary</a>
          <a href="#architecture" className="text-emerald-700 underline">Architecture</a>
          <a href="#costs" className="text-emerald-700 underline">Costs</a>
          <a href="#analytics" className="text-emerald-700 underline">Analytics</a>
          <a href="#team" className="text-emerald-700 underline">Team</a>
        </nav>
      </header>

      <Section id="summary" title="Summary">
        <Markdown>{readerSummary(summary)}</Markdown>
      </Section>

      <Section id="architecture" title="Architecture">
        <Markdown>{dropTitle(architecture)}</Markdown>
      </Section>

      <Section id="costs" title="Costs">
        <Markdown>{dropTitle(costs)}</Markdown>
      </Section>

      <Section id="analytics" title="Audit-log analytics">
        <AuditAnalytics />
      </Section>

      <Section id="team" title="Team & advisors">
        <ul className="ml-6 list-disc text-sm">
          <li>Ferdous Alam — founder, lead engineer, deployment (Bangladesh)</li>
          <li>Faiyad Irfan Hares — backend & ML engineering (Canada / NRB)</li>
          <li>Shanta Khatun — UI, video, design (Bangladesh, female member)</li>
          <li>Abdullah Al Masum — business, data engineering (Bangladesh)</li>
          <li>Dr. Al Muktafi Saadi — pediatrician, proposed clinical advisor (not yet confirmed)</li>
        </ul>
      </Section>

      <footer className="mt-16 border-t pt-6 text-xs text-zinc-500">
        Generated from canonical project documents. Source: GitHub{" "}
        <a className="underline" href="https://github.com/BabyPulmo/babypulmo">BabyPulmo/babypulmo</a>.
      </footer>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-12 scroll-mt-16 border-t pt-8">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <div className="docs-prose mt-4 text-sm">{children}</div>
    </section>
  );
}
