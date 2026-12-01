import { build } from "esbuild";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
await mkdir("public/assets", { recursive: true });
const config = {
  bundle: true,
  metafile: true,
  minify: true,
  target: ["es2022"],
  logLevel: "warning",
  loader: { ".woff2": "file", ".woff": "file", ".ttf": "file" },
  assetNames: "fonts/[name]-[hash]",
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "eof",
};
const bundles = await Promise.all([
  build({
    ...config,
    entryPoints: ["src/app.jsx"],
    outfile: "public/assets/app.js",
  }),
  build({
    ...config,
    entryPoints: ["src/runtime.worker.js"],
    outfile: "public/assets/runtime.js",
  }),
]);

const packageDirs = new Set();
for (const bundle of bundles) {
  for (const path of Object.keys(bundle.metafile.inputs)) {
    const match = path.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
    if (match) packageDirs.add(match[1]);
  }
}
const notices = [];
for (const dir of [...packageDirs].sort()) {
  const meta = JSON.parse(await readFile(dir + "/package.json", "utf8"));
  const names = (await readdir(dir)).filter((name) =>
    /^(licen[sc]e|copying)([. -].*)?$/i.test(name),
  );
  const texts = await Promise.all(
    names.map((name) => readFile(dir + "/" + name, "utf8")),
  );
  notices.push(
    meta.name +
      " " +
      meta.version +
      "\n" +
      (texts.join("\n").trim() || String(meta.license || "")),
  );
}
await writeFile(
  "public/assets/THIRD-PARTY.txt",
  notices.join("\n\n------------------------------\n\n") + "\n",
);
