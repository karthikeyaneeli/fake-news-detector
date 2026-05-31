import { useState } from "react";

async function checkFactGoogle(query) {
  try {
    const url = `https://factchecktools.googleapis.com/v1alpha1/claims:search?query=${encodeURIComponent(query)}&key=YOUR_GOOGLE_API_KEY&pageSize=5&languageCode=en`;
    const res = await fetch(url);
    const data = await res.json();
    return data.claims || [];
  } catch { return []; }
}

async function analyzeWithClaude(text) {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        messages: [{
          role: "user",
          content: `You are a professional fact-checker. Analyze this news text and respond ONLY in valid JSON, no extra text:
{"verdict":"REAL or FAKE or MISLEADING or UNVERIFIED","confidence":0-100,"summary":"2-3 sentence analysis","red_flags":["flag1"],"credibility_score":0-100,"indicators":{"sensational_language":true/false,"lacks_sources":true/false,"emotional_manipulation":true/false,"factual_claims":true/false,"balanced_reporting":true/false}}

Text: ${text.slice(0, 2000)}`
        }]
      })
    });
    const json = await res.json();
    return JSON.parse(json.content?.[0]?.text?.replace(/```json|```/g, "").trim());
  } catch { return null; }
}

function extractKeywords(text) {
  const words = text.toLowerCase().split(/\s+/).filter(w => w.length > 5);
  const freq = {};
  words.forEach(w => { freq[w] = (freq[w] || 0) + 1; });
  return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => e[0].replace(/[^a-z]/g, ""));
}

const VERDICTS = {
  REAL:       { label: "Likely Real",    dot: "#16a34a", bar: "#16a34a", light: "#f0fdf4", text: "#15803d" },
  FAKE:       { label: "Likely Fake",    dot: "#dc2626", bar: "#dc2626", light: "#fef2f2", text: "#b91c1c" },
  MISLEADING: { label: "Misleading",     dot: "#d97706", bar: "#d97706", light: "#fffbeb", text: "#b45309" },
  UNVERIFIED: { label: "Unverified",     dot: "#6b7280", bar: "#9ca3af", light: "#f9fafb", text: "#6b7280" },
};

function Meter({ value, color }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ flex: 1, height: 5, background: "#e5e7eb", borderRadius: 99, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${value}%`, background: color, borderRadius: 99, transition: "width 1s ease" }} />
      </div>
      <span style={{ fontSize: 13, fontWeight: 600, color, minWidth: 32, textAlign: "right" }}>{value}%</span>
    </div>
  );
}

const steps = [
  { icon: "ri-file-text-line", label: "Input" },
  { icon: "ri-google-line", label: "Fact check" },
  { icon: "ri-brain-line", label: "AI analysis" },
  { icon: "ri-shield-check-line", label: "Verdict" },
];

export default function App() {
  const [tab, setTab] = useState("text");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [stepIdx, setStepIdx] = useState(-1);
  const [result, setResult] = useState(null);
  const [claims, setClaims] = useState([]);
  const [history, setHistory] = useState([]);
  const [err, setErr] = useState("");

  const run = async () => {
    const input = (tab === "text" ? text : url).trim();
    if (!input) { setErr("Please enter something to analyze."); return; }
    setErr(""); setResult(null); setClaims([]); setLoading(true);
    setStepIdx(0);
    const kw = extractKeywords(input);
    setStepIdx(1);
    const fc = await checkFactGoogle(tab === "url" ? url : kw.join(" "));
    setClaims(fc);
    setStepIdx(2);
    const ai = await analyzeWithClaude(tab === "text" ? text : `Article URL: ${url}`);
    setResult(ai);
    setStepIdx(3);
    if (ai) setHistory(h => [{ text: input.slice(0, 60) + "…", verdict: ai.verdict, time: new Date().toLocaleTimeString() }, ...h.slice(0, 4)]);
    setLoading(false);
  };

  const vc = result ? (VERDICTS[result.verdict] || VERDICTS.UNVERIFIED) : null;

  return (
    <div style={{ fontFamily: "'Inter', system-ui, sans-serif", background: "#fafafa", minHeight: "100vh" }}>

      {/* Top bar */}
      <div style={{ background: "#fff", borderBottom: "1px solid #e5e7eb", padding: "0 28px", display: "flex", alignItems: "center", gap: 24, height: 56 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 28, height: 28, borderRadius: 7, background: "#111", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          </div>
          <span style={{ fontWeight: 700, fontSize: 15, color: "#111", letterSpacing: "-0.3px" }}>VerifyIt</span>
        </div>
        <div style={{ height: 18, width: 1, background: "#e5e7eb" }} />
        <span style={{ fontSize: 12, color: "#9ca3af" }}>News credibility checker</span>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#16a34a" }} />
          <span style={{ fontSize: 11, color: "#6b7280" }}>Live</span>
        </div>
      </div>

      <div style={{ maxWidth: 760, margin: "0 auto", padding: "32px 20px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 220px", gap: 20 }}>

          {/* Left */}
          <div>
            {/* Input card */}
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, overflow: "hidden", marginBottom: 16 }}>
              <div style={{ display: "flex", borderBottom: "1px solid #e5e7eb" }}>
                {["text", "url"].map(t => (
                  <button key={t} onClick={() => { setTab(t); setResult(null); setClaims([]); setErr(""); }} style={{ flex: 1, padding: "11px 0", border: "none", background: tab === t ? "#f9fafb" : "#fff", borderBottom: tab === t ? "2px solid #111" : "2px solid transparent", fontSize: 12, fontWeight: tab === t ? 600 : 400, color: tab === t ? "#111" : "#9ca3af", cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}>
                    {t === "text" ? "Paste text" : "Enter URL"}
                  </button>
                ))}
              </div>
              <div style={{ padding: 16 }}>
                {tab === "text" ? (
                  <textarea value={text} onChange={e => setText(e.target.value)} placeholder="Paste a news article, headline, or any claim you want to verify…" rows={5} style={{ width: "100%", border: "1px solid #e5e7eb", borderRadius: 8, padding: "10px 12px", fontSize: 13, fontFamily: "inherit", resize: "none", outline: "none", color: "#111", background: "#fafafa", lineHeight: 1.6, boxSizing: "border-box" }} />
                ) : (
                  <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://news-website.com/article" style={{ width: "100%", border: "1px solid #e5e7eb", borderRadius: 8, padding: "10px 12px", fontSize: 13, fontFamily: "inherit", outline: "none", color: "#111", background: "#fafafa", boxSizing: "border-box" }} />
                )}
                {err && <div style={{ fontSize: 12, color: "#dc2626", marginTop: 6 }}>{err}</div>}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
                  <span style={{ fontSize: 11, color: "#d1d5db" }}>{tab === "text" ? `${text.length} chars` : " "}</span>
                  <button onClick={run} disabled={loading} style={{ padding: "9px 20px", borderRadius: 8, background: loading ? "#e5e7eb" : "#111", color: loading ? "#9ca3af" : "#fff", border: "none", fontSize: 13, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer", fontFamily: "inherit", letterSpacing: "-0.2px" }}>
                    {loading ? "Analyzing…" : "Analyze →"}
                  </button>
                </div>
              </div>
            </div>

            {/* Progress steps */}
            {loading && (
              <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: "14px 16px", marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  {steps.map((s, i) => (
                    <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, flex: 1 }}>
                      <div style={{ width: 28, height: 28, borderRadius: "50%", background: i < stepIdx ? "#111" : i === stepIdx ? "#f3f4f6" : "#f9fafb", border: i === stepIdx ? "2px solid #111" : "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.3s" }}>
                        {i < stepIdx
                          ? <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="#fff" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>
                          : <span style={{ width: 6, height: 6, borderRadius: "50%", background: i === stepIdx ? "#111" : "#d1d5db", display: "block" }} />
                        }
                      </div>
                      <span style={{ fontSize: 10, color: i <= stepIdx ? "#111" : "#9ca3af", fontWeight: i === stepIdx ? 600 : 400 }}>{s.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Verdict card */}
            {result && vc && (
              <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, overflow: "hidden", marginBottom: 16 }}>
                <div style={{ padding: "14px 16px", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: vc.dot }} />
                  <span style={{ fontSize: 15, fontWeight: 700, color: vc.text }}>{vc.label}</span>
                  <div style={{ marginLeft: "auto", fontSize: 11, color: "#9ca3af", background: "#f9fafb", padding: "3px 8px", borderRadius: 5 }}>{result.verdict}</div>
                </div>
                <div style={{ padding: 16 }}>
                  <p style={{ fontSize: 13, color: "#374151", lineHeight: 1.7, margin: "0 0 16px" }}>{result.summary}</p>
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <span style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.07em" }}>Credibility</span>
                    </div>
                    <Meter value={result.credibility_score} color={vc.bar} />
                  </div>
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <span style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.07em" }}>Confidence</span>
                    </div>
                    <Meter value={result.confidence} color="#6b7280" />
                  </div>

                  {result.indicators && (
                    <div style={{ marginBottom: 14 }}>
                      <div style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Indicators</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {Object.entries(result.indicators).map(([k, v]) => {
                          const isGood = (k === "factual_claims" || k === "balanced_reporting") ? v : !v;
                          return (
                            <div key={k} style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 9px", borderRadius: 6, background: isGood ? "#f0fdf4" : "#fef2f2", border: `1px solid ${isGood ? "#bbf7d0" : "#fecaca"}` }}>
                              <span style={{ fontSize: 11, color: isGood ? "#15803d" : "#b91c1c" }}>{v ? "✓" : "✕"}</span>
                              <span style={{ fontSize: 11, color: isGood ? "#15803d" : "#b91c1c" }}>{k.replace(/_/g, " ")}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {result.red_flags?.length > 0 && (
                    <div>
                      <div style={{ fontSize: 11, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Red flags</div>
                      {result.red_flags.map((f, i) => (
                        <div key={i} style={{ display: "flex", gap: 8, padding: "6px 0", borderBottom: "1px solid #fef2f2", alignItems: "flex-start" }}>
                          <span style={{ color: "#dc2626", fontSize: 12, marginTop: 1 }}>!</span>
                          <span style={{ fontSize: 12, color: "#374151" }}>{f}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Google Fact Check results */}
            {claims.length > 0 && (
              <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, overflow: "hidden", marginBottom: 16 }}>
                <div style={{ padding: "12px 16px", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", gap: 8 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M21.35 11.1h-9.17v2.73h5.51c-.24 1.31-1.05 2.42-2.24 3.16v2.63h3.62c2.12-1.96 3.34-4.84 3.34-8.3 0-.56-.05-1.1-.13-1.62h.07z" fill="#4285F4"/><path d="M12.18 22c2.7 0 4.97-.9 6.62-2.43l-3.62-2.63c-.9.61-2.05.97-2.99.97-2.3 0-4.26-1.56-4.96-3.65H3.47v2.7C5.11 19.93 8.39 22 12.18 22z" fill="#34A853"/><path d="M7.22 14.26A5.44 5.44 0 0 1 6.89 12c0-.78.13-1.54.33-2.26V7.04H3.47A9.97 9.97 0 0 0 2.18 12c0 1.61.39 3.13 1.07 4.46l4.1-3.2-.13.8z" fill="#FBBC05"/><path d="M12.18 6.09c1.3 0 2.46.45 3.38 1.32l2.54-2.54C16.15 3.39 14.24 2.5 12.18 2.5c-3.79 0-7.07 2.07-8.71 5.04l4.1 3.2c.7-2.09 2.55-4.65 4.61-4.65z" fill="#EA4335"/></svg>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#111" }}>Google Fact Check</span>
                  <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: 4, background: "#eff6ff", color: "#1e40af", border: "1px solid #bfdbfe", marginLeft: 4 }}>{claims.length} found</span>
                </div>
                <div style={{ padding: 12 }}>
                  {claims.map((c, i) => {
                    const r = c.claimReview?.[0];
                    const rating = r?.textualRating || "Unknown";
                    const rLow = rating.toLowerCase();
                    const good = rLow.includes("true") || rLow.includes("correct");
                    const bad = rLow.includes("false") || rLow.includes("fake") || rLow.includes("mislead");
                    const tagC = good ? "#15803d" : bad ? "#b91c1c" : "#b45309";
                    const tagB = good ? "#f0fdf4" : bad ? "#fef2f2" : "#fffbeb";
                    return (
                      <div key={i} style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #f3f4f6", marginBottom: 8, background: "#fafafa" }}>
                        <div style={{ fontSize: 12, color: "#374151", lineHeight: 1.5, marginBottom: 6 }}>{c.text}</div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                            <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 4, background: tagB, color: tagC, fontWeight: 600 }}>{rating}</span>
                            <span style={{ fontSize: 11, color: "#9ca3af" }}>{r?.publisher?.name}</span>
                          </div>
                          {r?.url && <a href={r.url} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: "#6b7280" }}>Source →</a>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {result && claims.length === 0 && (
              <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: "12px 14px", marginBottom: 16, display: "flex", gap: 10, alignItems: "flex-start" }}>
                <span style={{ fontSize: 14, marginTop: 1 }}>ℹ</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#374151" }}>No fact-check results found</div>
                  <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>This claim may not have been reviewed yet. Cross-check with trusted news sources.</div>
                </div>
              </div>
            )}
          </div>

          {/* Right sidebar */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

            {/* How it works */}
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>How it works</div>
              {[
                { n: "1", t: "You input", d: "Paste text or a URL" },
                { n: "2", t: "Google check", d: "Searches fact-check database" },
                { n: "3", t: "AI analysis", d: "Detects patterns & tone" },
                { n: "4", t: "Verdict", d: "Score + explanation" },
              ].map((s, i) => (
                <div key={i} style={{ display: "flex", gap: 10, padding: "7px 0", borderBottom: i < 3 ? "1px solid #f9fafb" : "none" }}>
                  <div style={{ width: 18, height: 18, borderRadius: "50%", background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, color: "#6b7280", flexShrink: 0, marginTop: 1 }}>{s.n}</div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "#111" }}>{s.t}</div>
                    <div style={{ fontSize: 11, color: "#9ca3af" }}>{s.d}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Verdict legend */}
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Verdicts</div>
              {Object.entries(VERDICTS).map(([k, v]) => (
                <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0" }}>
                  <div style={{ width: 7, height: 7, borderRadius: "50%", background: v.dot, flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: "#374151" }}>{v.label}</span>
                </div>
              ))}
            </div>

            {/* History */}
            {history.length > 0 && (
              <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Recent checks</div>
                {history.map((h, i) => (
                  <div key={i} style={{ padding: "6px 0", borderBottom: i < history.length - 1 ? "1px solid #f9fafb" : "none" }}>
                    <div style={{ fontSize: 11, color: "#374151", marginBottom: 2, lineHeight: 1.4 }}>{h.text}</div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: 10, color: VERDICTS[h.verdict]?.text || "#6b7280", fontWeight: 600 }}>{VERDICTS[h.verdict]?.label}</span>
                      <span style={{ fontSize: 10, color: "#d1d5db" }}>{h.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ fontSize: 10, color: "#d1d5db", textAlign: "center", lineHeight: 1.5 }}>
              © 2025 Karthikeya Neeli<br />All rights reserved
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}