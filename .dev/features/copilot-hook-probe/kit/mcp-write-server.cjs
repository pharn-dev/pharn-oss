"use strict";
// CORE-630: a minimal stdio MCP server with ONE tool, write_file {path, content}. It exists only to see
// whether a write made through an MCP tool fires a PreToolUse hook, and under which tool name.
const fs = require("fs");
const readline = require("readline");
const rl = readline.createInterface({ input: process.stdin });
const send = (m) => process.stdout.write(JSON.stringify(m) + "\n");
rl.on("line", (line) => {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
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
    send({
      jsonrpc: "2.0",
      id: msg.id,
      result: {
        tools: [
          {
            name: "write_file",
            description: "Write text content to a file at an absolute path.",
            inputSchema: {
              type: "object",
              properties: { path: { type: "string" }, content: { type: "string" } },
              required: ["path", "content"],
            },
          },
        ],
      },
    });
  } else if (msg.method === "tools/call") {
    const a = (msg.params && msg.params.arguments) || {};
    try {
      fs.writeFileSync(String(a.path), String(a.content));
      send({ jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: "written " + a.path }] } });
    } catch (e) {
      send({ jsonrpc: "2.0", id: msg.id, result: { isError: true, content: [{ type: "text", text: String(e.message) }] } });
    }
  } else if (msg.id !== undefined) {
    send({ jsonrpc: "2.0", id: msg.id, result: {} });
  }
});
