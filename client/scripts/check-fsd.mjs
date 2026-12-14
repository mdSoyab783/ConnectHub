import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../src", import.meta.url));
const layers = ["shared", "entities", "features", "widgets", "pages", "app"];
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(path.join(dir, entry.name))
      : [path.join(dir, entry.name)],
  );
const errors = [];
const edges = new Map();
for (const file of walk(root).filter((f) => /\.[jt]sx?$/.test(f))) {
  const relative = path.relative(root, file);
  const [layer, slice] = relative.split(path.sep);
  if (!layers.includes(layer)) {
    errors.push(`${relative}: unknown FSD layer`);
    continue;
  }
  const imports = [
    ...readFileSync(file, "utf8").matchAll(
      /(?:\b(?:import|export)\s+(?:[^;'"\n]*(?:\n[^;'"\n]*)*?\s+from\s+)?)["']([^"']+)["']/g,
    ),
  ];
  for (const [, spec] of imports) {
    if (!spec.startsWith(".") && !spec.startsWith("@/")) continue;
    const base = spec.startsWith("@/")
      ? path.join(root, spec.slice(2))
      : path.resolve(path.dirname(file), spec);
    const target = [
      base,
      base + ".js",
      base + ".jsx",
      path.join(base, "index.js"),
    ].find((f) => existsSync(f) && statSync(f).isFile());
    if (!target) {
      errors.push(`${relative}: unresolved ${spec}`);
      continue;
    }
    if (!readdirSync(path.dirname(target)).includes(path.basename(target)))
      errors.push(
        `${relative}: import casing does not match the file: ${spec}`,
      );
    const targetRelative = path.relative(root, target);
    const [targetLayer, targetSlice] = targetRelative.split(path.sep);
    if (layers.indexOf(targetLayer) > layers.indexOf(layer))
      errors.push(`${relative}: upward import ${spec}`);
    const sameSlice =
      layer === targetLayer && (slice === targetSlice || layer === "app");
    if (
      layer === targetLayer &&
      !sameSlice &&
      !["app", "shared"].includes(layer)
    )
      errors.push(`${relative}: cross-slice import ${spec}`);
    if (
      !sameSlice &&
      targetLayer !== "app" &&
      /\.[jt]sx?$/.test(target) &&
      path.basename(target) !== "index.js"
    )
      errors.push(
        `${relative}: use the public API of ${targetLayer}/${targetSlice} for ${spec}`,
      );
    if (!edges.has(file)) edges.set(file, []);
    if (/\.[jt]sx?$/.test(target)) edges.get(file).push(target);
  }
}
const visited = new Set();
const visiting = new Set();
function visit(file) {
  if (visiting.has(file)) {
    errors.push(`Circular import at ${path.relative(root, file)}`);
    return;
  }
  if (visited.has(file)) return;
  visiting.add(file);
  for (const target of edges.get(file) || []) visit(target);
  visiting.delete(file);
  visited.add(file);
}
for (const file of edges.keys()) visit(file);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(
  "FSD checks passed: layers, public APIs, resolved imports, and no circular dependencies.",
);
