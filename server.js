import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";

const root = path.dirname(fileURLToPath(import.meta.url));
const types = { ".html":"text/html; charset=utf-8", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" };
const readBody = req => new Promise((resolve, reject) => {
  let body = "";
  req.setEncoding("utf8");
  req.on("data", chunk => { body += chunk; if (body.length > 64 * 1024) reject(new Error("请求体过大")); });
  req.on("end", () => resolve(body));
  req.on("error", reject);
});
const server = http.createServer((req,res) => {
  if (req.url === "/api/run" && req.method === "POST") {
    return readBody(req).then(raw => {
      let config = {};
      if (raw.trim()) config = JSON.parse(raw);
      const provider = config.provider === "openai-compatible" ? "openai-compatible" : "mock";
      const apiKey = typeof config.apiKey === "string" ? config.apiKey.trim() : "";
      if (provider === "openai-compatible" && !apiKey) throw new Error("OpenAI-compatible Provider 需要 API Key");
      const runConfig = {
        provider,
        model: String(config.model || "demo-small"),
        baseUrl: String(config.baseUrl || ""),
        baselinePrompt: String(config.baselinePrompt || ""),
        candidatePrompt: String(config.candidatePrompt || ""),
        badCases: config.badCases && typeof config.badCases === "object" ? config.badCases : {}
      };
      const env = { ...process.env, EVAL_PROVIDER: provider, EVAL_MODEL: runConfig.model, EVAL_BASE_URL: runConfig.baseUrl, EVAL_RUN_CONFIG: JSON.stringify(runConfig) };
      return new Promise((resolve, reject) => execFile(process.execPath, [path.join(root,"scripts/run-eval.js")], { cwd: root, env }, (err, stdout, stderr) => {
        if (err) reject(new Error(stderr || err.message));
        else resolve(stdout);
      }));
    }).then(stdout => {
      res.writeHead(200, {"content-type":"application/json"}); res.end(stdout);
    }).catch(err => {
      res.writeHead(400, {"content-type":"application/json"}); res.end(JSON.stringify({ error: err.message }));
    });
  }
  const clean = decodeURIComponent((req.url === "/" ? "/public/index.html" : req.url).split("?")[0]);
  const target = path.resolve(root, `.${clean}`);
  if (!target.startsWith(root)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(target, (err,data) => { if(err){res.writeHead(404);res.end("Not found");return;} res.writeHead(200,{"content-type":types[path.extname(target)]||"text/plain"});res.end(data); });
});
server.listen(process.env.PORT || 4173, () => console.log(`Agent Eval Studio: http://localhost:${process.env.PORT || 4173}`));
