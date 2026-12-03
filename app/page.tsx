import { headers } from "next/headers";
import { Generator } from "@/components/generator";
import { ArrowUpRightIcon } from "@/components/icons";
import { settingsFromSearchParams } from "@/lib/settings";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function resolveOrigin(requestHeaders: Headers): string {
  const configured = process.env.GHPVC_PUBLIC_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  const forwardedProto = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = requestHeaders.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || requestHeaders.get("host") || "localhost:3000";
  const protocol = forwardedProto || (host.startsWith("localhost") ? "http" : "https");

  return `${protocol}://${host}`;
}

export default async function Page({ searchParams }: PageProps) {
  const params = await searchParams;
  const initialSettings = settingsFromSearchParams(params);
  const origin = resolveOrigin(await headers());
  const exampleUrl = "/ghpvc?username=nashzhee404&color=00ffaa&style=flat-square";

  return (
    <>
      <a className="skip-link" href="#generator">
        Skip to the generator
      </a>

      <div className="site-shell">
        <header className="site-head">
          <a className="wordmark" href="/" aria-label="Profile Views Counter home">
            <span className="wordmark-label">ghpvc</span>
            <span className="wordmark-value">studio</span>
          </a>
          <nav className="site-nav" aria-label="Primary">
            <a href="#generator">Generator</a>
            <a href={exampleUrl} target="_blank" rel="noreferrer">
              Raw badge
              <ArrowUpRightIcon size={13} />
            </a>
          </nav>
        </header>

        <main id="main">
          <section className="masthead" aria-labelledby="page-title">
            <div className="masthead-main">
              <p className="eyebrow">
                <span className="eyebrow-rule" aria-hidden="true" />
                GitHub profile views
              </p>
              <h1 id="page-title">
                A view counter
                <br />
                <em>you keep.</em>
              </h1>
            </div>
            <div className="masthead-aside">
              <p className="lede">
                Render the badge you already know, backed by a counter you control. Each fetch
                from GitHub&apos;s image proxy adds one view. No GitHub API, no client script, no
                dashboard between you and the number.
              </p>
              <dl className="fact-row">
                <div>
                  <dt>Storage</dt>
                  <dd>Redis or file</dd>
                </div>
                <div>
                  <dt>Output</dt>
                  <dd>Exact SVG</dd>
                </div>
                <div>
                  <dt>Hosting</dt>
                  <dd>Vercel free tier</dd>
                </div>
              </dl>
            </div>
          </section>

          <Generator initialSettings={initialSettings} baseUrl={origin} />
        </main>

        <footer className="site-foot">
          <p>
            Counts persist in Redis when configured. Local development writes to a JSON file.
          </p>
          <p className="site-foot-note">
            <span className="foot-dot" aria-hidden="true" />
            Preview requests use preview=1 and never increment.
          </p>
        </footer>
      </div>
    </>
  );
}
