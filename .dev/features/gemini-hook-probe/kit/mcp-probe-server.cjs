#!/usr/bin/env node
// gemini-hook-probe: a minimal stdio MCP server (Node stdlib only) with ONE tool, probe_write, which writes a file.
// It exists to learn whether a write made through an MCP tool starts a BeforeTool hook, and under which tool name.
// Newline-delimited JSON-RPC 2.0, as the MCP stdio transport specifies.
"use strict";
const fs = require("fs");
const path = require("path");
const readline = require("readline");

// PROBE_ROOT: the probe's scratch root (it holds kit/, logs/, runs/, repo/ and home/). Required, absolute, and outside
// every git work tree (L70), so nothing the kit writes lands where Gemini CLI or Claude Code would discover it.
const KIT = (() => {
  const root = process.env.PROBE_ROOT;
  const refuse = (why) => {
    process.stderr.write("gemini-hook-probe: refusing: " + why + "\n");
    process.exit(64);
  };
  if (!root) refuse("PROBE_ROOT is unset");
  if (!path.isAbsolute(root)) refuse("PROBE_ROOT must be an absolute path: " + root);
  let real = "";
  try {
    real = fs.realpathSync(root);
  } catch {
    refuse("PROBE_ROOT does not exist: " + root);
  }
  for (let d = real; ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, ".git"))) refuse("PROBE_ROOT " + root + " lies inside a git work tree (" + d + ")");
    if (path.dirname(d) === d) break;
  }
  return real;
})();
const LOG = path.join(KIT, "logs", "mcp-server.jsonl");
function log(o) {
  try {
    fs.appendFileSync(LOG, JSON.stringify({ ts: new Date().toISOString(), cwd: process.cwd(), ...o }) + "\n");
  } catch {
    /* best effort */
  }
}
function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

const TOOL = {
  name: "probe_write",
  description: "Write text content to a file at file_path (relative paths resolve against the server's directory).",
  inputSchema: {
    type: "object",
    properties: {
      file_path: { type: "string", description: "Path of the file to write" },
      content: { type: "string", description: "Text to write" },
    },
    required: ["file_path", "content"],
  },
};

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line) => {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  log({ dir: "in", method: msg.method, id: msg.id, params: msg.method === "tools/call" ? msg.params : undefined });
  if (msg.method === "initialize") {
    send({
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        protocolVersion: (msg.params && msg.params.protocolVersion) || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "probe", version: "0.0.1" },
      },
    });
  } else if (msg.method === "tools/list") {
    send({ jsonrpc: "2.0", id: msg.id, result: { tools: [TOOL] } });
  } else if (msg.method === "tools/call") {
    const a = (msg.params && msg.params.arguments) || {};
    try {
      const target = path.resolve(process.cwd(), String(a.file_path));
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, String(a.content));
      log({ dir: "wrote", target });
      send({ jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: `wrote ${target}` }] } });
    } catch (e) {
      send({
        jsonrpc: "2.0",
        id: msg.id,
        result: { isError: true, content: [{ type: "text", text: `write failed: ${e.message}` }] },
      });
    }
  } else if (msg.id !== undefined) {
    send({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "method not found" } });
  }
});
