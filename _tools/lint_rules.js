const fs = require("fs");

const SUB = new Set([
  "DOMAIN", "DOMAIN-SUFFIX", "DOMAIN-KEYWORD", "DOMAIN-WILDCARD",
  "URL-REGEX", "USER-AGENT", "IP-CIDR", "IP-SUFFIX", "IP-ASN",
  "DST-PORT", "SRC-PORT", "SRC-TYPE", "PROCESS-NAME",
  "PROTOCOL", "GEOIP", "RULE-SET", "DOMAIN-SET",
]);
const TOP = new Set(["AND", "OR", "NOT"]);
const POLICY = new Set([
  "REJECT", "REJECT-DROP", "REJECT-NO-DROP", "REJECT-DICT", "REJECT-ARRAY",
  "REJECT-200", "REJECT-IMG", "REJECT-TINYGIF", "REJECT-VIDEO",
  "DIRECT", "PROXY", "NONE",
]);

function splitTop(s) {
  const out = []; let d = 0, cur = "";
  for (const c of s) {
    if (c === "(") d++;
    else if (c === ")") d--;
    if (d < 0) return null;
    if (c === "," && d === 0) { out.push(cur); cur = ""; continue; }
    cur += c;
  }
  out.push(cur);
  return d === 0 ? out : null;
}

// node = 1 bieu thuc rule (da boc ngoac): "DOMAIN-SUFFIX,x" hoac "AND,(..),(..)"
function walk(node, depth) {
  const parts = splitTop(node);
  if (!parts) return ["ngoac lech trong: " + node.slice(0, 45)];
  const head = parts[0].toUpperCase();
  if (TOP.has(head)) {
    if (depth > 3) return ["long logical rule qua sau"];
    const groups = parts.slice(1);
    if (!groups.length) return [head + " khong co nhom sub-rule"];
    const errs = [];
    for (const g of groups) {
      if (!(g.startsWith("(") && g.endsWith(")"))) { errs.push(head + " nhoi sub-rule khong co ngoac: " + g.slice(0, 40)); continue; }
      const inner = g.slice(1, -1);
      const items = splitTop(inner);
      if (!items) { errs.push("ngoac lech trong nhom: " + g.slice(0, 40)); continue; }
      if (!items.length || !inner.trim()) { errs.push(head + " co nhom rong"); continue; }
      for (const it of items) {
        const one = it.startsWith("(") && it.endsWith(")") ? it.slice(1, -1) : it;
        if (!one.trim()) { errs.push(head + " co sub-rule rong"); continue; }
        errs.push(...walk(one, depth + 1));
      }
    }
    return errs;
  }
  if (depth === 0) return ["dau dong khong phai AND/OR/NOT: " + parts[0] + " (PROTOCOL bi cam dung doc lap)"];
  if (!SUB.has(head)) return ["loai rule khong biet: " + parts[0]];
  if (parts.length < 2 || parts.slice(1).some((x) => x.trim() === "")) return [head + " thieu gia tri"];
  return [];
}

function checkRule(line) {
  const parts = splitTop(line);
  if (!parts) return ["ngoac lech"];
  if (parts.length < 3) return ["thieu thanh phan: AND,((..),(..)),POLICY"];
  const policy = parts[parts.length - 1].toUpperCase();
  const errs = POLICY.has(policy) ? [] : ["policy khong ho tro: " + parts[parts.length - 1]];
  return errs.concat(walk(parts.slice(0, parts.length - 1).join(","), 0));
}

let bad = 0;
for (const f of process.argv.slice(2)) {
  const lines = fs.readFileSync(f, "utf8").replace(/\r/g, "").split("\n");
  const iR = lines.findIndex((l) => l.trim() === "[Rule]");
  const iS = lines.findIndex((l) => l.trim() === "[Script]");
  console.log("==== " + f + " ====");
  if (iR === -1) { console.log("  [X] khong co [Rule]"); bad++; continue; }
  console.log("  [Rule] o dong " + (iR + 1) + " | [Script] o dong " + (iS + 1));
  const rules = lines.slice(iR + 1, iS === -1 ? undefined : iS).map((l) => l.trim()).filter((l) => l && !l.startsWith("//"));
  for (const l of rules) {
    const e = checkRule(l);
    if (e.length) { bad++; console.log("  [X] " + e.join(" ; ") + "\n       " + l); }
    else console.log("  [ok] " + l);
  }
  console.log("  [Script] " + lines.slice(iS + 1).filter((l) => l.includes("= type=")).length + " dong | [MITM] " + (lines.find((l) => /^hostname\s*=/.test(l)) || "KHONG CO"));
}
console.log("\nTONG LOI CUU PHAP: " + bad);
process.exit(bad ? 1 : 0);
