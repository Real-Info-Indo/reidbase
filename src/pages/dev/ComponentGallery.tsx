// Managed in code. Do not edit through Lovable.
//
// Dev-only gallery of reid-visual components (brief Phase 4, step 4). Registered only when
// import.meta.env.DEV is true, so it never ships in the production build.
import { useState } from "react";
import { AssistantMarkdown } from "@/components/AssistantMarkdown";
import { FIXTURES } from "@/components/reid-visual/fixtures";

const TIERS = ["free", "reid_base", "reid_base_pro", "enterprise"];

export default function ComponentGallery() {
  const [phone, setPhone] = useState(true);
  const [tierOverride, setTierOverride] = useState<string>("fixture");
  const [lastChip, setLastChip] = useState<string>("");
  return (
    <div className="min-h-screen bg-muted/30 p-4">
      <div className="mx-auto mb-4 flex max-w-5xl flex-wrap items-center gap-3 text-sm">
        <h1 className="mr-auto text-lg font-semibold">REID component gallery (dev only)</h1>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={phone} onChange={(e) => setPhone(e.target.checked)} /> Phone width (375px)
        </label>
        <select className="rounded border bg-background px-2 py-1" value={tierOverride} onChange={(e) => setTierOverride(e.target.value)}>
          <option value="fixture">Tier: as fixture</option>
          {TIERS.map((t) => <option key={t} value={t}>Tier: {t}</option>)}
        </select>
      </div>
      {lastChip && <p className="mx-auto mb-4 max-w-5xl text-xs text-muted-foreground">Last chip would send: "{lastChip}"</p>}
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-8">
        {FIXTURES.map((f) => {
          const tier = tierOverride === "fixture" ? f.tier : tierOverride;
          return (
            <section key={f.id} id={f.id} className="w-full">
              <div className="mx-auto mb-2" style={{ maxWidth: phone ? 375 : 768 }}>
                <h2 className="text-sm font-semibold">{f.title}</h2>
                <p className="text-xs text-muted-foreground">Tier {tier}. Expect: {f.expect}</p>
              </div>
              <div className="mx-auto rounded-2xl border bg-background p-4 shadow-sm" style={{ maxWidth: phone ? 375 : 768 }}>
                <AssistantMarkdown content={f.content} tier={tier} streaming={f.streaming} onFollowUp={setLastChip} />
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
