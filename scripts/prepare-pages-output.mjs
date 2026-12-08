import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, ".open-next");
const output = resolve(root, "pages-out");
if (output !== resolve(root, "pages-out") || !output.startsWith(`${root}${sep}`)) throw new Error("Refusing to write outside the app's Pages output directory.");
const workerPath = resolve(source, "worker.js");
let worker = readFileSync(workerPath, "utf8");
const unsupportedExports = ["DOQueueHandler", "DOShardedTagCache", "BucketCachePurge"];
for (const name of unsupportedExports) {
  const line = new RegExp(`^export \\{ ${name} \\} from [^\\r\\n]+;\\r?\\n`, "m");
  if (!line.test(worker)) throw new Error(`OpenNext output changed; expected ${name} export was not found.`);
  worker = worker.replace(line, "");
}
if (!/^export default/m.test(worker)) throw new Error("OpenNext did not produce a Pages-compatible default fetch handler.");
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
cpSync(source, output, { recursive: true });
cpSync(resolve(source, "assets"), output, { recursive: true });
writeFileSync(resolve(output, "_worker.js"), worker, "utf8");
console.log("Prepared OpenNext assets and Pages fetch handler in pages-out/.");
