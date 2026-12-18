/**
 * IDOR / Broken Object-Level Authorization (BOLA) scanner for Express, Next.js, Prisma, Django, FastAPI & SQLAlchemy.
 */
import path from "node:path";

const EXTS = new Set([".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".mts", ".cts", ".py", ".prisma", ".sql"]);

export function isEligibleFile(filePath) {
  const norm = String(filePath || "").toLowerCase();
  if (norm.endsWith(".d.ts") || norm.endsWith(".min.js")) return false;
  return EXTS.has(path.extname(norm));
}

function codeLines(text, ext) {
  let src = String(text || "");
  if (ext !== ".py" && ext !== ".sql") src = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  return src.split(/\r?\n/).map((line) => (ext === ".py" ? line.replace(/(^|\s)#.*$/, "$1") : line.replace(/(^|[^:"'`\\])\/\/.*$/, "$1")));
}

const ROUTE_CONTEXT_RE = /\b(?:req\.params|context\.params|request\.args|request\.view_args|app\.(?:get|post|put|patch|delete)|router\.(?:get|post|put|patch|delete)|@app\.|@router\.)/;
const SCOPE_RE = /\b(?:userId|user_id|ownerId|owner_id|tenantId|tenant_id|orgId|org_id|authorize|canAccess|checkOwnership)\b/;

export function scanText(rawText, fileLabel = "src/orders.ts") {
  const ext = path.extname(String(fileLabel).toLowerCase());
  const rawLines = String(rawText || "").split(/\r?\n/);
  const lines = codeLines(rawText, ext);
  const fullCode = lines.join("\n");
  const isRouteFile = ROUTE_CONTEXT_RE.test(fullCode);
  const findings = [];
  const push = (ruleId, severity, i, col, message, fixHint) => {
    findings.push({ ruleId, severity, file: fileLabel, line: i + 1, column: Math.max(1, col + 1), snippet: String(rawLines[i] || "").trim().slice(0, 140), message, fixHint });
  };
  const win = (a, b) => lines.slice(Math.max(0, a), Math.min(lines.length, b)).join("\n");
  const callSlice = (lineIdx, startCol, maxLines = 6) => {
    let depth = 0; let started = false; let out = "";
    const endLine = Math.min(lines.length, lineIdx + maxLines);
    for (let r = lineIdx; r < endLine; r += 1) {
      const chunk = r === lineIdx ? lines[r].slice(startCol) : "\n" + lines[r];
      for (let c = 0; c < chunk.length; c += 1) {
        const ch = chunk[c]; out += ch;
        if (ch === "(") { depth += 1; started = true; }
        else if (ch === ")") { depth -= 1; if (started && depth <= 0) return out; }
      }
    }
    return out;
  };
  const AUTHZ_CALL_RE = /\b(?:authorize|canAccess|checkOwnership)\b/;

  for (let i = 0; i < lines.length; i += 1) {
    const code = lines[i];
    if (!code.trim()) continue;

    // 1. UNSCOPED_DELETE_OR_UPDATE_BY_ID
    const mutM = /\.(?:delete|update)\s*\(\s*\{\s*where\s*:\s*\{\s*id\b|\bDELETE\s+FROM\s+\w+\s+WHERE\s+id\s*=|\b\.objects\.filter\s*\(\s*(?:id|pk)\s*=[^)]*\)\.(?:delete|update)\s*\(/i.exec(code);
    if (mutM && !SCOPE_RE.test(callSlice(i, mutM.index)) && !AUTHZ_CALL_RE.test(win(i - 4, i + 4))) {
      push("UNSCOPED_DELETE_OR_UPDATE_BY_ID", "CRITICAL", i, mutM.index,
        "Record is deleted or updated by primary key `id` alone without an owner/tenant predicate: any authenticated caller can overwrite or wipe another user's rows.",
        "Switch to `deleteMany`/`updateMany` with `{ where: { id, ownerId: actor.userId, tenantId: actor.tenantId } }` and verify `count > 0`.");
    }

    // 2. UNSCOPED_PRIMARY_KEY_LOOKUP
    if (isRouteFile) {
      const readM = /\b(?:findByPk|findById)\s*\(|\bfindUnique\s*\(\s*\{\s*where\s*:\s*\{\s*id\b|\b\.objects\.get\s*\(\s*(?:id|pk)\s*=|\bsession\.get\s*\(/.exec(code);
      if (readM && !SCOPE_RE.test(callSlice(i, readM.index)) && !AUTHZ_CALL_RE.test(win(i, i + 5))) {
        push("UNSCOPED_PRIMARY_KEY_LOOKUP", "CRITICAL", i, readM.index,
          "Route handler fetches a record purely by primary key `id` without enforcing `userId`/`ownerId`/`tenantId` ownership (IDOR / BOLA).",
          "Scope the query with `findFirst` + `{ id, tenantId: session.tenantId, userId: session.userId }` or invoke an explicit `authorize(actor, record)` policy.");
      }
    }

    // 3. TENANT_ID_TRUSTED_FROM_CLIENT
    const tenantM = /\b(tenantId|tenant_id|orgId|org_id|ownerId|owner_id)\s*[:=]\s*(?:req|request)\s*(?:\.(?:body|query|params|json|args|form|values))?\s*[^\n]*\b\1\b/.exec(code);
    if (tenantM) {
      push("TENANT_ID_TRUSTED_FROM_CLIENT", "CRITICAL", i, tenantM.index,
        `Ownership field '${tenantM[1]}' is accepted straight from client request parameters: callers can spoof another tenant or owner.`,
        "Always read `tenantId`/`orgId`/`userId` from the server-verified session/token context (`req.user`, `current_user`).");
    }

    // 4. SEQUENTIAL_NUMERIC_ID_EXPOSED
    const seqM = /\bautoincrement\s*\(\s*\)|\bautoincrement\s*:\s*true\b|\bSERIAL\s+PRIMARY\s+KEY\b|@PrimaryGeneratedColumn\s*\(\s*["']increment["']\s*\)/.exec(code);
    if (seqM) {
      push("SEQUENTIAL_NUMERIC_ID_EXPOSED", "MEDIUM", i, seqM.index,
        "Sequential integer primary keys exposed in API URLs make object enumeration trivial if an endpoint ever misses an ownership check.",
        "Keep ownership enforcement mandatory and prefer opaque UUIDv4/ULID/nanoid external identifiers.");
    }
  }

  return findings;
}
