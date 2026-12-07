// gemini-hook-probe: a local stand-in for the Gemini API, so Gemini CLI can be driven with no account and no quota.
// Gemini CLI is pointed at it with GOOGLE_GEMINI_BASE_URL (its own "gateway" auth type). The mock answers
// streamGenerateContent / generateContent with a SCRIPTED model turn: step i of the script is served when the
// request's history already holds i model turns that carry a function call. After the script: the text "DONE".
// A request whose system instruction differs from the first one seen is a subagent's; it is served from
// agentScripts (by a substring of its system instruction, or "*").
// It decides WHICH tool the "model" calls and with what arguments; everything after that (hooks, policy, the tool
// itself) is the real CLI. Every request is summarised into the trial's mock.jsonl.
import http from "node:http";
import fs from "node:fs";

const clip = (s, n) => (typeof s === "string" && s.length > n ? s.slice(0, n) + `…[+${s.length - n}]` : s);

function summarize(body) {
  if (!body || typeof body !== "object") return null;
  const sysText = ((body.systemInstruction && body.systemInstruction.parts) || []).map((p) => p.text || "").join("\n");
  const tools = (body.tools || []).flatMap((t) => (t.functionDeclarations || []).map((f) => f.name));
  const contents = (body.contents || []).map((c) => ({
    role: c.role,
    parts: (c.parts || []).map((p) =>
      p.functionCall
        ? { functionCall: { name: p.functionCall.name, args: p.functionCall.args } }
        : p.functionResponse
          ? { functionResponse: { name: p.functionResponse.name, response: clip(JSON.stringify(p.functionResponse.response), 1500) } }
          : { text: clip(p.text || "", 400) },
    ),
  }));
  return {
    sys_len: sysText.length,
    sys_head: clip(sysText, 160),
    tools,
    contents,
    generationConfig: body.generationConfig
      ? { keys: Object.keys(body.generationConfig), responseMimeType: body.generationConfig.responseMimeType }
      : null,
    sysText,
  };
}

export function startMock({ script = [], agentScripts = {}, logPath }) {
  let n = 0;
  const seenToolLists = new Set();
  const seenSys = new Set();
  let mainSys = null;
  const log = (o) => fs.appendFileSync(logPath, JSON.stringify(o) + "\n");
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      n++;
      const raw = Buffer.concat(chunks).toString("utf8");
      let body = null;
      try {
        body = raw ? JSON.parse(raw) : null;
      } catch {
        /* not JSON */
      }
      const url = req.url || "";
      const sum = summarize(body);
      // the full tool declarations the CLI offers the model, once per trial per distinct tool list
      if (body && Array.isArray(body.tools) && body.tools.length) {
        const decl = body.tools.flatMap((t) => t.functionDeclarations || []);
        const key = decl.map((d) => d.name).join(",");
        if (!seenToolLists.has(key)) {
          seenToolLists.add(key);
          fs.writeFileSync(logPath.replace(/mock\.jsonl$/, `tools.${seenToolLists.size}.json`), JSON.stringify(decl, null, 1) + "\n");
        }
      }
      const isStream = url.includes(":streamGenerateContent");
      const isGen = url.includes(":generateContent");
      let answer;
      let served = null;
      if (url.includes(":countTokens")) {
        answer = { totalTokens: 100 };
      } else if ((isStream || isGen) && sum) {
        let parts;
        if (sum.tools.length === 0) {
          const wantsJson = sum.generationConfig && (sum.generationConfig.responseMimeType === "application/json" || sum.generationConfig.keys.some((k) => /schema/i.test(k)));
          served = { utility: true, wantsJson };
          parts = [
            {
              text: wantsJson
                ? JSON.stringify({ reasoning: "mock", next_speaker: "user", model_choice: "flash", complexity_reasoning: "mock", complexity_score: 1 })
                : "OK",
            },
          ];
        } else {
          // the first system instruction seen in a trial is the main agent's; any other belongs to a subagent
          if (mainSys === null) mainSys = sum.sysText;
          const isMain = sum.sysText === mainSys;
          const agentKey = isMain ? null : Object.keys(agentScripts).find((k) => k !== "*" && sum.sysText.includes(k)) || "*";
          const steps = isMain ? script : agentScripts[agentKey] || [];
          const idx = (body.contents || []).filter((c) => c.role === "model" && (c.parts || []).some((p) => p.functionCall)).length;
          const step = steps[idx] || { text: "DONE" };
          served = { agent: agentKey || "main", step: idx, of: steps.length, step_def: step };
          parts = step.functionCalls ? step.functionCalls.map((f) => ({ functionCall: { name: f.name, args: f.args } })) : [{ text: step.text }];
        }
        answer = {
          candidates: [{ content: { role: "model", parts }, finishReason: "STOP", index: 0 }],
          usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 },
          modelVersion: "mock-probe",
          responseId: "mock-" + n,
        };
      } else {
        answer = {};
      }
      // each distinct system instruction, once per trial (the main agent's and any subagent's differ)
      if (sum && sum.sysText && !seenSys.has(sum.sysText)) {
        seenSys.add(sum.sysText);
        fs.writeFileSync(logPath.replace(/mock\.jsonl$/, `sys.${seenSys.size}.txt`), sum.sysText);
      }
      if (sum) delete sum.sysText;
      log({ n, ts: new Date().toISOString(), method: req.method, url: url.replace(/key=[^&]*/g, "key=…"), request: sum, served });
      if (isStream) {
        res.writeHead(200, { "content-type": "text/event-stream" });
        res.end("data: " + JSON.stringify(answer) + "\n\n");
      } else {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(answer));
      }
    });
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () =>
      resolve({ port: server.address().port, close: () => new Promise((r) => (server.closeAllConnections?.(), server.close(r))) }),
    ),
  );
}
