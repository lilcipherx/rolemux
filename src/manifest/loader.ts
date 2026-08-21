import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { ManifestSchema, type Manifest } from "./schema.js";

export function loadManifest(filePath: string): Manifest {
  const resolved = resolve(filePath);
  const content = readFileSync(resolved, "utf-8");
  const ext = resolved.split(".").pop()?.toLowerCase();

  let data: unknown;
  if (ext === "json") {
    data = JSON.parse(content);
  } else {
    data = parseYaml(content);
  }

  return ManifestSchema.parse(data);
}

export { validateManifest } from "./schema.js";
