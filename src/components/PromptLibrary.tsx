"use client";

import { PROMPT_LIBRARY, RECIPES } from "@/lib/prompts";

export function PromptLibrary({
  onAppend,
  onUseRecipe,
}: {
  onAppend: (term: string) => void;
  onUseRecipe: (prompt: string) => void;
}) {
  return (
    <div className="doc-wrap">
      <h2 className="doc-h1">Prompt library</h2>
      <p className="doc-lede">
        Terms Seedance was trained to recognise. Click any of them to append to your prompt, or load
        a full worked example. A good Seedance prompt names the subject, one camera move, the lens,
        the light, and the grade — roughly in that order.
      </p>

      <h3
        style={{
          fontSize: 13,
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          color: "var(--text-faint)",
          margin: "26px 0 12px",
        }}
      >
        Worked examples
      </h3>

      {RECIPES.map((r) => (
        <div className="doc-card" key={r.title}>
          <div className="row-between">
            <h3 style={{ margin: 0 }}>
              {r.title}
              <span className="tag">{r.mode}</span>
            </h3>
            <button className="btn small" onClick={() => onUseRecipe(r.prompt)}>
              Load into prompt
            </button>
          </div>
          <p style={{ margin: "6px 0 0", fontSize: 12.5 }}>{r.useCase}</p>
          <div className="recipe-prompt">{r.prompt}</div>
        </div>
      ))}

      <h3
        style={{
          fontSize: 13,
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          color: "var(--text-faint)",
          margin: "26px 0 12px",
        }}
      >
        Building blocks
      </h3>

      {PROMPT_LIBRARY.map((g) => (
        <div className="doc-card" key={g.id}>
          <h3>{g.title}</h3>
          <p style={{ margin: "4px 0 0" }}>{g.note}</p>
          <div className="terms">
            {g.terms.map((t) => (
              <button
                key={t.term}
                className="term"
                title={t.hint ?? "Click to append to your prompt"}
                onClick={() => onAppend(t.term)}
              >
                {t.term}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
