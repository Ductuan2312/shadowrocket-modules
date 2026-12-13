const fs = require("fs");

// #!arguments=A:vi,B:true -> {A:"vi",B:"true"}
function defaults(src) {
  const m = src.match(/^#!arguments=(.*)$/m);
  if (!m) throw new Error("khong co #!arguments");
  const map = {};
  for (const pair of m[1].split(",")) {
    const i = pair.indexOf(":");
    if (i > 0) map[pair.slice(0, i).trim()] = pair.slice(i + 1).trim();
  }
  return map;
}

const PAIR = /"([A-Za-z0-9_]+)"\s*:\s*"?(\{\{\{[^}]+\}\}\})"?/g;

// dung lai argument="<JSON>" tu cac placeholder; kieu boolean theo #!arguments
function canonicalize(line, def, log) {
  const at = line.indexOf('argument="');
  if (at === -1) return line;
  const rest = line.slice(at + 'argument="'.length).replace(/"$/, "");
  const keys = (rest.match(KEYCOLON) || []).length;
  const pairs = [...rest.matchAll(PAIR)];
  if (!pairs.length || pairs.length !== keys) {
    log("  [X] khong parse duoc argument (" + pairs.length + "/" + keys + " cap) -> giu nguyen dong");
    return line;
  }
  const out = pairs.map(([all, k, ph]) => {
    const name = ph.slice(3, -3);
    if (!(name in def)) log(`  [X] {{{${name}}}}} khong co trong #!arguments`);
    const isBool = def[name] === "true" || def[name] === "false";
    return `"${k}":${isBool ? ph : `"${ph}"`}`;
  }).join(",");
  const rebuilt = line.slice(0, at) + 'argument="{' + out + '}"';
  if (rebuilt !== line) log(`  chuan lai ${pairs.length} khoa trong argument`);
  return rebuilt;
}

const KEYCOLON = /"[A-Za-z0-9_]+"\s*:/g;

// thay placeholder bang mac dinh roi JSON.parse; in kieu cua tung khoa
function checkArgs(src, log) {
  const def = defaults(src);
  let bad = 0;
  for (const line of src.split("\n")) {
    const m = line.match(/argument="(.*)"$/);
    if (!m) continue;
    let filled = m[1];
    for (const [, , ph] of [...filled.matchAll(PAIR)]) {
      const name = ph.slice(3, -3);
      if (!(name in def)) { log(`  [X] placeholder {{{${name}}}}} thieu trong #!arguments`); bad++; continue; }
      filled = filled.split(ph).join(def[name]);
    }
    if (/\{\{\{/.test(filled)) { log("  [X] con placeholder chua thay"); bad++; continue; }
    try {
      const obj = JSON.parse(filled);
      log("  [ok] " + Object.entries(obj).map(([k, v]) => `${k}=${typeof v}:${JSON.stringify(v)}`).join(" "));
    } catch (e) { log("  [X] JSON LOI: " + e.message + " -> " + filled); bad++; }
  }
  return bad;
}

const RIGHT = "Locket_OHoang7.js", WRONG = "Locket_Ohoang7.js";
let fail = 0;
for (const f of process.argv.slice(2)) {
  const src = fs.readFileSync(f, "utf8");
  const crlf = src.includes("\r\n");
  let work = crlf ? src.replace(/\r\n/g, "\n") : src;
  const log = (s) => console.log(s);
  console.log("==== " + f + " ====");
  const before = work;

  const def = defaults(work);
  work = work.split("\n").map((l) => canonicalize(l, def, log)).join("\n");

  const nWrong = work.split(WRONG).length - 1;
  if (nWrong) { work = work.split(WRONG).join(RIGHT); log(`  doi ten script: ${WRONG} -> ${RIGHT} (${nWrong} cho)`); }
  else log("  doi ten script: khong can");

  fs.writeFileSync(f, crlf ? work.replace(/\n/g, "\r\n") : work, "utf8");
  if (work === before) log("  (khong co thay doi)");

  fail += checkArgs(fs.readFileSync(f, "utf8").replace(/\r/g, ""), log);

  const hostLine = fs.readFileSync(f, "utf8").split("\n").find((l) => /^hostname\s*=/.test(l.trim())) || "";
  let list = hostLine.split("=").slice(1).join("=").trim();
  if (list.startsWith("%APPEND%")) { list = list.slice(8).trim(); log("  [ok] %APPEND%: noi hostname vao config, khong thay the"); }
  for (const h of list.split(",").map((x) => x.trim()).filter(Boolean)) {
    if (!/^[A-Za-z0-9.*_-]+$/.test(h)) { log("  [X] hostname la: " + h); fail++; }
  }
  log("  [MITM] " + hostLine.trim());
}
console.log("\nTONG LOI: " + fail);
process.exit(fail ? 1 : 0);
