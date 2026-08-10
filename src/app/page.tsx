"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Generator } from "@/components/Generator";
import { Results } from "@/components/Results";
import { DocsPanel } from "@/components/DocsPanel";
import { PromptLibrary } from "@/components/PromptLibrary";
import { Connections } from "@/components/Connections";
import { Icon, type IconName } from "@/components/Icon";
import { WindowTitlebar } from "@/components/WindowTitlebar";
import type { ClientConfig, Job } from "@/components/types";

type Tab = "generate" | "library" | "docs" | "connections";

const POLL_MS = 4000;
const NAV: { id: Tab; label: string; icon: IconName }[] = [
  { id: "generate", label: "Create", icon: "create" },
  { id: "library", label: "Prompt library", icon: "library" },
  { id: "docs", label: "API guide", icon: "book" },
  { id: "connections", label: "Connections", icon: "key" },
];

export default function Page() {
  const [config, setConfig] = useState<ClientConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tab, setTab] = useState<Tab>("generate");
  const [prompt, setPrompt] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const jobsRef = useRef<Job[]>([]);
  jobsRef.current = jobs;

  const refreshConfig = useCallback(async () => {
    const response = await fetch("/api/config", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load provider settings.");
    setConfig((await response.json()) as ClientConfig);
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const [configResponse, jobsResponse] = await Promise.all([
          fetch("/api/config", { cache: "no-store" }),
          fetch("/api/jobs", { cache: "no-store" }),
        ]);
        if (!configResponse.ok || !jobsResponse.ok) throw new Error("The local server returned an error.");
        setConfig((await configResponse.json()) as ClientConfig);
        const result = (await jobsResponse.json()) as { jobs: Job[] };
        setJobs(result.jobs ?? []);
      } catch (cause) {
        setConfigError(cause instanceof Error ? cause.message : String(cause));
      }
    })();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const pending = jobsRef.current.filter((job) => job.state === "queued" || job.state === "running");
      if (pending.length === 0) return;
      void Promise.all(
        pending.map(async (job) => {
          try {
            const response = await fetch(`/api/jobs/${job.id}`);
            if (!response.ok) return null;
            return ((await response.json()) as { job: Job }).job;
          } catch {
            return null;
          }
        }),
      ).then((updates) => {
        const byId = new Map(updates.filter((job): job is Job => job !== null).map((job) => [job.id, job]));
        if (byId.size) setJobs((current) => current.map((job) => byId.get(job.id) ?? job));
      });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  const flash = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2400);
  }, []);

  const appendTerm = useCallback((term: string) => {
    setPrompt((current) => {
      const value = current.trimEnd();
      if (!value) return term;
      return /[.,;:]$/.test(value) ? `${value} ${term}` : `${value}, ${term}`;
    });
    flash("Added to prompt");
  }, [flash]);

  async function deleteJob(id: string) {
    setJobs((current) => current.filter((job) => job.id !== id));
    try {
      await fetch(`/api/jobs/${id}`, { method: "DELETE" });
    } catch {
      flash("Removed from this view");
    }
  }

  if (configError) {
    return <main className="startup-state"><div className="startup-card"><div className="brand-mark small"><span /></div><h1>Seedance Studio could not start</h1><p>{configError}</p><button className="btn primary compact" onClick={() => window.location.reload()}>Try again</button></div></main>;
  }

  if (!config) {
    return <main className="startup-state"><div className="startup-loader"><div className="brand-mark"><span /></div><div className="spinner" /><p>Opening your studio…</p></div></main>;
  }

  const readyCount = config.configured.length;

  return (
    <div className="desktop-root">
      <WindowTitlebar />
      <div className="app-frame">
        <aside className="sidebar">
          <div className="sidebar-brand"><div className="brand-mark"><span /></div><div><strong>Seedance</strong><small>Studio</small></div></div>
          <nav className="side-nav" aria-label="Primary navigation">
            <span className="nav-label">Workspace</span>
            {NAV.slice(0, 3).map((item) => <button key={item.id} aria-current={tab === item.id ? "page" : undefined} onClick={() => setTab(item.id)}><Icon name={item.icon} /><span>{item.label}</span></button>)}
            <span className="nav-label settings-label">Configure</span>
            <button aria-current={tab === "connections" ? "page" : undefined} onClick={() => setTab("connections")}><Icon name="key" /><span>Connections</span>{readyCount > 0 && <span className="nav-count">{readyCount}</span>}</button>
          </nav>
          <div className="sidebar-footer">
            <button onClick={() => void window.seedanceDesktop?.openOutputFolder()} disabled={!window.seedanceDesktop}><Icon name="folder" /><span><strong>Output folder</strong><small>Saved locally</small></span></button>
            <div className="provider-summary"><span className={readyCount ? "status-light on" : "status-light"} /><span>{readyCount ? `${readyCount} provider${readyCount === 1 ? "" : "s"} ready` : "No provider connected"}</span></div>
          </div>
        </aside>

        <main className="workspace">
          {tab === "generate" && (
            <div className="content-page create-page">
              <div className="page-heading create-heading">
                <div><span className="eyebrow">AI video workspace</span><h1>Create a new shot</h1><p>Turn an idea or reference frame into a polished video.</p></div>
                <button className="heading-action" onClick={() => setTab("connections")}><span className={readyCount ? "status-light on" : "status-light"} />{readyCount ? "Providers ready" : "Connect a provider"}<Icon name="arrow" size={15} /></button>
              </div>
              <div className="studio-grid">
                <section className="surface composer-surface">
                  <div className="surface-heading"><div><span>01</span><div><h2>Set up your generation</h2><p>Choose a model, describe the shot, and tune the output.</p></div></div></div>
                  <Generator config={config} prompt={prompt} setPrompt={setPrompt} onSubmitted={(job) => setJobs((current) => [job, ...current])} onOpenConnections={() => setTab("connections")} />
                </section>
                <section className="surface results-surface">
                  <div className="surface-heading results-heading"><div><span>02</span><div><h2>Your renders</h2><p>Progress updates automatically. Finished files stay on this device.</p></div></div><span className="render-count">{jobs.length} {jobs.length === 1 ? "render" : "renders"}</span></div>
                  <Results jobs={jobs} onDelete={(id) => void deleteJob(id)} onReuse={(job) => { setPrompt(job.prompt); flash("Prompt loaded"); }} />
                </section>
              </div>
            </div>
          )}
          {tab === "library" && <PromptLibrary onAppend={appendTerm} onUseRecipe={(value) => { setPrompt(value); setTab("generate"); flash("Prompt loaded"); }} />}
          {tab === "docs" && <DocsPanel config={config} />}
          {tab === "connections" && <Connections config={config} onConfigChanged={refreshConfig} flash={flash} />}
        </main>
      </div>
      {toast && <div className="toast" role="status"><Icon name="check" size={15} />{toast}</div>}
    </div>
  );
}
