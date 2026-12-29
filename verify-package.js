// Exercise both installed entry points away from the repository. A missing
// dependency, broken npm shim, or a worker that re-enters the bundled CLI
// can otherwise hide behind successful source-tree conversions.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  existsSync,
  mkdirSync,
  copyFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { join, resolve } from "node:path";
import { createServer } from "node:net";
import assert from "node:assert/strict";

const cli = process.env.npm_execpath;
if (!cli) throw Error("Run npm run verify:package");
const folder = mkdtempSync(join(tmpdir(), "OMNI clean "));
const env = {
  ...process.env,
  NODE_PATH: "",
  npm_config_offline: "true",
  npm_config_audit: "false",
  npm_config_fund: "false",
};
const npm = (cwd, ...args) =>
  execFileSync(process.execPath, [cli, ...args], {
    cwd,
    env,
    encoding: "utf8",
    timeout: 45000,
  });
let child;
try {
  const [archive] = JSON.parse(
    npm(process.cwd(), "pack", "--json", "--pack-destination", folder),
  );
  writeFileSync(join(folder, "package.json"), '{"private":true}');
  npm(
    folder,
    "install",
    "--ignore-scripts",
    "--no-package-lock",
    "./" + archive.filename,
  );
  const options = { cwd: folder, env, encoding: "utf8", timeout: 15000 };
  const args = ["node_modules/omni/examples/sku.json", "json"];
  const input =
    "SKU,Destination\nKR-00042-NAVY,대구\nJP-680923-WHITE,奈良\nUK-816-ICE-XL,Bath";
  const expected = [{ Code: "00042" }, { Code: "680923" }, { Code: "816" }];
  // Only constant arguments reach cmd. User input is piped via stdin.
  const byBin =
    process.platform === "win32"
      ? execFileSync(
          "cmd.exe",
          ["/d", "/c", "node_modules\\.bin\\omni.cmd", ...args],
          { ...options, input },
        )
      : execFileSync("./node_modules/.bin/omni", args, { ...options, input });
  assert.deepEqual(JSON.parse(byBin), expected);
  const byEngine = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      'import {read,project} from "omni"; import {readFileSync} from "node:fs";const t=read(readFileSync(0,"utf8")); console.log(JSON.stringify(project(t,JSON.parse(readFileSync("node_modules/omni/examples/sku.json"))).rows))',
    ],
    { ...options, input },
  );
  assert.deepEqual(
    JSON.parse(byEngine),
    expected.map(({ Code }) => [Code]),
  );

  // Exercise two separately supplied tables across the installed interfaces.
  // A build that strips the relation or relies on matching row positions
  // would put the Busan and London shipments in the wrong pickup windows.
  const folderName = "node_modules/omni/examples/";
  const tickets =
    "City,SKU,Desk,Order\n부산,K9-0004-OAK,A1,0460\nLondon,UK-816-ICE-XL,B3,0102";
  const fromCli = execFileSync(
    process.execPath,
    [
      "node_modules/omni/dist/omni-cli.mjs",
      "--reference",
      folderName + "pickup.csv",
      folderName + "pickup.json",
      "json",
    ],
    { ...options, input: tickets },
  );
  const fromModule = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      'import {read,project,decodeRecipe,linkTables} from "omni";import {readFileSync} from "node:fs";const get=f=>readFileSync(f,"utf8");const {lookup,columns}=decodeRecipe(JSON.parse(get("node_modules/omni/examples/pickup.json")));const t=linkTables(read(get(0)),read(get("node_modules/omni/examples/pickup.csv")),lookup);console.log(JSON.stringify(project(t,columns).rows));',
    ],
    { ...options, input: tickets },
  );
  const pickup = [
    ["0460", "#0004 / 부산", "09:00 to 10:00", "North hall, first floor"],
    ["0102", "#816 / LONDON", "10:30 to 11:30", "West entrance, third floor"],
  ];
  assert.deepEqual(
    JSON.parse(fromCli).map((r) => [r.Order, r.Label, r.When, r.Where]),
    pickup,
  );
  assert.deepEqual(JSON.parse(fromModule), pickup);

  // An installed module can save a self-contained data project. Replay
  // after changing folders so the CLI cannot resolve the original sources.
  const portable = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      'import {read,decodeRecipe,formatProject} from "omni";import {readFileSync} from "node:fs";const get=f=>readFileSync(f,"utf8");const {columns:spec,lookup}=decodeRecipe(JSON.parse(get("node_modules/omni/examples/pickup.json")));process.stdout.write(formatProject({title:"Pickup",raw:get(0),spec,lookup,directory:{name:"Times",table:read(get("node_modules/omni/examples/pickup.csv"))},format:"json",row:1,active:2,textView:false}));',
    ],
    { ...options, input: tickets },
  );
  const isolated = join(folder, "Moved");
  mkdirSync(isolated);
  writeFileSync(join(isolated, "Tickets.omni.json"), portable);
  const reopened = execFileSync(
    process.execPath,
    [
      join(folder, "node_modules/omni/dist/omni-cli.mjs"),
      "replay",
      "Tickets.omni.json",
    ],
    { ...options, cwd: isolated },
  );
  assert.deepEqual(
    JSON.parse(reopened).map((r) => [r.Order, r.Label, r.When, r.Where]),
    pickup,
  );

  // Teach in the installed CLI. Reorder columns, omit the example column,
  // and give the underlying code a new prefix and another dash on replay.
  const taught = ["node_modules/omni/dist/omni-cli.mjs", "teach", "Label"];
  const infer = execFileSync(
    process.execPath,
    [...taught, "node_modules/omni/examples/labels.csv", "new.json"],
    options,
  );
  assert.equal(JSON.parse(infer).status, "ready");
  const replay = execFileSync(
    process.execPath,
    [taught[0], "new.json", "json"],
    { ...options, input: "City,SKU\nMálaga,Z9-00031-WOOD-L-88" },
  );
  assert.deepEqual(JSON.parse(replay), [
    { SKU: "Z9-00031-WOOD-L-88", City: "Málaga", Label: "#00031 · MÁLAGA" },
  ]);
  // Ambiguous labels may not produce a deployable recipe.
  writeFileSync(
    join(folder, "unclear.csv"),
    "ID,Label\nUS-003-A,003\nDE-10821-B,10821\nB2-017-RED,",
  );
  const refusal = spawnSync(
    process.execPath,
    [...taught, "unclear.csv", "pending.json"],
    options,
  );
  assert.equal(refusal.status, 2);
  assert.equal(JSON.parse(refusal.stdout).question.row, 3);
  assert.ok(!existsSync(join(folder, "pending.json")));
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  probe.close();
  await once(probe, "close");
  child = spawn(
    process.execPath,
    ["node_modules/omni/dist/omni-cli.mjs", "serve", args[0], String(port)],
    options,
  );
  const diagnostics = [];
  child.stderr.on("data", (d) => diagnostics.push(d.toString()));
  await once(child.stderr, "data", { signal: AbortSignal.timeout(10000) });
  const response = await fetch(
    "http://127.0.0.1:" + port + "/v1/convert/json",
    {
      method: "POST",
      headers: { "X-OMNI": "1" },
      body: input,
      signal: AbortSignal.timeout(10000),
    },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), expected);
  assert.equal(
    diagnostics.length,
    1,
    "Worker started another copy of the server",
  );
  mkdirSync("work", { recursive: true });
  copyFileSync(join(folder, archive.filename), resolve("work/OMNI-CLI.tgz"));
  copyFileSync(
    join(folder, "node_modules/omni/dist/omni-cli.mjs"),
    resolve("work/omni-cli.mjs"),
  );
  console.log(
    "Installed offline in isolation. The npm command, module and HTTP worker preserved all three IDs.",
    archive.size,
    "bytes packed.",
  );
} finally {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exit = once(child, "exit");
    child.kill();
    await exit;
  }
  rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
}
