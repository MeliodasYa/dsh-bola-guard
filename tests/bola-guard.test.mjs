import assert from "node:assert/strict";
import test from "node:test";
import { apply as applyPlugin } from "../index.mjs";
import { generate } from "../server/generator.mjs";
import { scanText } from "../server/scanner.mjs";

test("Catches IDOR/BOLA unscoped reads, deletes, spoofed tenantId & sequential IDs", () => {
  const js = `
model Order { id Int @id @default(autoincrement()) }
app.get("/orders/:id", async (req, res) => {
  const tenantId = req.body.tenantId;
  const order = await prisma.order.findUnique({ where: { id: req.params.id } });
  await prisma.order.delete({ where: { id: req.params.id } });
  const safe = await prisma.order.findFirst({ where: { id: req.params.id, tenantId: req.user.tenantId } });
  res.json({ order, safe, tenantId });
});
`;
  const jsRules = new Set(scanText(js, "src/orders.ts").map((f) => f.ruleId));
  for (const r of [
    "SEQUENTIAL_NUMERIC_ID_EXPOSED",
    "TENANT_ID_TRUSTED_FROM_CLIENT",
    "UNSCOPED_PRIMARY_KEY_LOOKUP",
    "UNSCOPED_DELETE_OR_UPDATE_BY_ID",
  ]) {
    assert.ok(jsRules.has(r), r);
  }

  const py = `
@app.get("/invoices/<pk>")
def view_invoice(pk):
    inv = Invoice.objects.get(id=pk)
    Invoice.objects.filter(id=pk).delete()
    return inv
`;
  const pyRules = new Set(scanText(py, "app/invoices.py").map((f) => f.ruleId));
  assert.ok(pyRules.has("UNSCOPED_PRIMARY_KEY_LOOKUP"));
  assert.ok(pyRules.has("UNSCOPED_DELETE_OR_UPDATE_BY_ID"));
});

test("Scoped query generator emits actor-constrained helpers passing self-audit", () => {
  assert.equal(generate({ input: "bad-name!" }).ok, false);
  const res = generate({ input: "order:tenantId,userId" });
  assert.equal(res.ok, true);
  assert.ok(res.js.includes("findFirstOrThrow"));
  assert.ok(res.js.includes("tenantId: actor.tenantId, userId: actor.userId"));
  assert.ok(res.py.includes('tenantId=actor["tenantId"]'));
  assert.equal(scanText(res.js, "src/repo.ts").length, 0);
  assert.equal(scanText(res.py, "app/repo.py").length, 0);
});

test("Cordis plugin registration enforces ownerAdmission 403/200", async () => {
  const routes = []; const tools = [];
  applyPlugin({
    inject(deps, fn) {
      if (deps.includes("tools")) fn({ tools: { register: (t) => tools.push(t) } });
      if (deps.includes("webServer")) fn({ connection: { admit: () => ({ peer: { principal: { kind: "owner" } } }) }, webServer: { register: (r) => routes.push(r) } });
    },
  });
  assert.equal(tools.length, 2);
  let status = 0;
  const res = { headersSent: false, writeHead(s) { status = s; }, end() {} };
  await routes[0].handler({ url: "/dsh-bola-guard/api/state", method: "GET" }, res, { principal: { kind: "guest" } });
  assert.equal(status, 403);
  await routes[0].handler({ url: "/dsh-bola-guard/api/state", method: "GET" }, res, { principal: { kind: "owner" } });
  assert.equal(status, 200);
});
