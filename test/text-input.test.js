// Bytes below came from independent Python codecs. The risk here is not
// whether a label resolves. It's losing a person's name, curly quotes or a
// zero-padded ID when the runtime's default decoder differs across machines.
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawnSync } from "node:child_process";
import { service } from "../service.js";
import { convertFiles } from "../batch.js";
import { decodeText } from "../text-input.js";
import { unzipSync } from "fflate";

test("a malformed byte, a conflicting BOM or an unspecified legacy file cannot produce a successful conversion", async () => {
  const legacy = Buffer.from(
    "b9f8c8a32cb5b5bdc32cc0ccb8a70d0a303030372cb4ebb1b82cb1e88c630d0a303130322cbacebbea2cc0ccc164",
    "hex",
  );
  const expected = [
    { 번호: "0007", 도시: "대구", 이름: "김똠" },
    { 번호: "0102", 도시: "부산", 이름: "이햏" },
  ];
  const cli = (input, ...flags) =>
    spawnSync(process.execPath, ["cli.js", ...flags, "-", "json"], {
      input,
      encoding: "utf8",
    });
  const rejected = cli(legacy);
  assert.equal(rejected.status, 1);
  assert.equal(rejected.stdout, "");
  assert.deepEqual(
    JSON.parse(cli(legacy, "--encoding", "cp949").stdout),
    expected,
  );
  const server = service(null);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const send = (body, headers) =>
      fetch("http://127.0.0.1:" + server.address().port + "/v1/convert/json", {
        method: "POST",
        headers: { "X-OMNI": "1", ...headers },
        body,
      });
    const h = { "Content-Type": "text/csv; charset=EUC-KR" };
    assert.deepEqual(await (await send(legacy, h)).json(), expected);
    assert.equal(
      (await send(legacy, { ...h, "X-OMNI-Encoding": "windows-1252" })).status,
      422,
    );
    assert.equal(
      (await send(Buffer.concat([legacy, Buffer.from([0xc8])]), h)).status,
      422,
    );
    const utf16 = Buffer.from("\ufeffID,Name\n004,서울", "utf16le");
    assert.deepEqual(await (await send(utf16)).json(), [
      { ID: "004", Name: "서울" },
    ]);
    assert.equal((await send(utf16, h)).status, 422);
    assert.equal((await send(utf16.subarray(0, -1))).status, 422);
  } finally {
    server.close();
  }
});
test("regional exports retain diacritics, currency and names. A broken member stops the whole batch", async () => {
  for (const [codec, input, result] of [
    [
      "shift_jis",
      "49442c4e616d650a303030372c938c8b9e0a303030392c90568f68",
      "ID,Name\n0007,東京\n0009,新宿",
    ],
    [
      "windows-1252",
      "49442c4e616d650a3030322c802033372093436166e994",
      "ID,Name\n002,€ 37 “Café”",
    ],
    ["windows-1251", "49442c4e616d650a3030322ccae8bfe2", "ID,Name\n002,Київ"],
    ["gb18030", "49442c4e616d650a3030322cc9cfbaa3cad0", "ID,Name\n002,上海市"],
    ["big5", "49442c4e616d650a3030322cbb4fa55fa5ab", "ID,Name\n002,臺北市"],
  ])
    assert.equal(decodeText(Buffer.from(input, "hex"), codec).text, result);
  const files = [
    new File(["ID,Name\n008,부산"], "source.csv"),
    new File(
      [Buffer.from("\ufeffID,Name\n023,🫖", "utf16le").swap16()],
      "source.csv",
    ),
  ];
  const convert = () =>
    convertFiles(
      files,
      { format: "json" },
      () => {},
      new AbortController().signal,
    );
  const archive = unzipSync(await convert());
  assert.deepEqual(
    JSON.parse(new TextDecoder().decode(archive["002-source.json"])),
    [{ ID: "023", Name: "🫖" }],
  );
  files.push(
    new File(
      [Buffer.from([0xef, 0xbb, 0xbf, 0x41, 0x0a, 0x91])],
      "truncated.csv",
    ),
  );
  await assert.rejects(convert, /truncated.csv.*data loss/);
});
