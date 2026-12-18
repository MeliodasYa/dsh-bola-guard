/**
 * Ownership & tenant-scoped repository helper generator (Prisma + Django/SQLAlchemy).
 */
const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const pascal = (s) => s.split(/_+/).filter(Boolean).map((p) => p[0].toUpperCase() + p.slice(1)).join("");
const camel = (s) => { const p = pascal(s); return p[0].toLowerCase() + p.slice(1); };

export function generate({ input = "order:tenantId,userId" } = {}) {
  const parts = String(input || "").split(":");
  const entityRaw = (parts[0] || "").trim();
  const scopeRaw = parts.length > 1 ? parts[1] : "tenantId,userId";
  if (!IDENT_RE.test(entityRaw)) {
    return { ok: false, error: "Provide format 'entity:scope1,scope2', e.g. 'order:tenantId,userId'." };
  }
  const scopes = scopeRaw.split(/[\s,;]+/).map((s) => s.trim()).filter((s) => IDENT_RE.test(s));
  if (scopes.length === 0) {
    return { ok: false, error: "Provide at least one ownership scope field, e.g. 'tenantId,userId'." };
  }

  const modelCamel = camel(entityRaw);
  const modelPascal = pascal(entityRaw);
  const jsWhere = ["id", ...scopes.map((s) => `${s}: actor.${s}`)].join(", ");
  const pyFilters = ["id=record_id", ...scopes.map((s) => `${s}=actor[${JSON.stringify(s)}]`)].join(", ");
  const actorChecks = scopes.map((s) => `if (!actor?.${s}) throw new Error("Missing actor.${s}");`).join("\n  ");

  const js = `// Prisma: every read, update and delete requires verified actor ownership scopes.
function scopedWhere(id, actor) {
  ${actorChecks}
  return { ${jsWhere} };
}

export async function getScoped${modelPascal}(prisma, id, actor) {
  return prisma.${modelCamel}.findFirstOrThrow({ where: scopedWhere(id, actor) });
}

export async function updateScoped${modelPascal}(prisma, id, actor, patch) {
  const res = await prisma.${modelCamel}.updateMany({ where: scopedWhere(id, actor), data: patch });
  if (res.count === 0) throw new Error("${modelPascal} not found or access denied");
  return res;
}

export async function deleteScoped${modelPascal}(prisma, id, actor) {
  const res = await prisma.${modelCamel}.deleteMany({ where: scopedWhere(id, actor) });
  if (res.count === 0) throw new Error("${modelPascal} not found or access denied");
  return res;
}
`;

  const py = `# Django ORM: scope every object read/delete by server-verified actor ownership fields.
def get_scoped_${entityRaw.toLowerCase()}(record_id: str, actor: dict):
    return ${modelPascal}.objects.get(${pyFilters})


def delete_scoped_${entityRaw.toLowerCase()}(record_id: str, actor: dict) -> int:
    deleted, _ = ${modelPascal}.objects.filter(${pyFilters}).delete()
    if deleted == 0:
        raise PermissionError("${modelPascal} not found or not owned by actor")
    return deleted
`;

  return {
    ok: true,
    entity: entityRaw,
    scopes,
    js,
    py,
    code: `// ===== TypeScript / Prisma =====\n${js}\n# ===== Python / Django =====\n${py}`,
  };
}
