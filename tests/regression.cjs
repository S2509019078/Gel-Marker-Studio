// Uses only the app's built-in simulated gel. No lab files or remote site required.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

async function run() {
  const file = path.resolve(process.env.GEL_HTML || path.join(__dirname, "..", "index.html"));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gel-regression-"));
  const launch = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" };
  const browser = await chromium.launch({ ...launch, headless: true });
  try {
    const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 1390, height: 816 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    const byId = id => page.locator("#" + id);
    const act = (action, value) => {
      const suffix = value === undefined ? "" : '[data-value="' + value + '"]';
      return page.locator('[data-act="' + action + '"]' + suffix).filter({ visible: true }).first().click();
    };
    const waitFor = (id, text) => page.waitForFunction(
      ([id, text]) => document.getElementById(id)?.textContent.includes(text), [id, text]
    );
    const saved = () => waitFor("save-status", "草稿已存本机");
    let sequence = 0;
    async function download(trigger, suffix) {
      const [item] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), trigger()]);
      const dest = path.join(dir, ++sequence + suffix);
      await item.saveAs(dest);
      assert(fs.statSync(dest).size > 0);
      return fs.readFileSync(dest);
    }
    const project = async () => JSON.parse(await download(() => act("project-save"), ".gelweb"));
    const upload = obj => byId("project-input").setInputFiles({
      name: "example.gelweb", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(obj))
    });

    await page.goto(pathToFileURL(file).href);
    await act("sample");
    await saved();
    const example = await project();
    assert.equal(example.regions[0].lanes.length, 9);
    assert.equal(example.regions[0].ticks.length, 6);
    async function load(configure) {
      const input = structuredClone(example);
      const r = input.regions[0];
      configure(r, input);
      input.image.name = "模拟胶图-" + (++sequence) + ".png";
      await upload(input);
      await waitFor("file-title", input.image.name);
      await byId("tab-lanes").click();
      await saved();
      return r;
    }
    async function region() {
      const p = await project();
      assert.equal(p.image.src, example.image.src);
      return p.regions.find(r => r.id === p.selected);
    }

    await byId("tab-lanes").click();
    await act("lane-select", example.regions[0].lanes[1].id);
    await act("lane-rename");
    await byId("lane-label").fill("手填名");
    await act("name-marker");
    assert.match(await byId("lane-marker-warning").textContent(), /6/);
    await act("name-marker-cancel");
    assert.equal(await byId("lane-label").inputValue(), "手填名");
    await act("name-marker");
    await act("name-marker-apply");
    assert.equal((await region()).ticks.length, 0);
    await act("undo");
    assert.equal((await region()).ticks.length, 6);
    await act("redo");
    assert.equal((await region()).ticks.length, 0);
    console.log("PASS Marker confirmation, cancel, undo, redo");

    const fixture = await load(r => {
      r.lanes[2].name = "";
      r.lanes[3].labelHidden = true;
      r.objectSettings = [{ key: "lane:" + r.lanes[4].id, locked: true, group: "" }];
    });
    await act("batch");
    await byId("batch-names").fill("甲".repeat(145));
    await act("batch-save");
    assert.match(await byId("batch-status").textContent(), /145/);
    await byId("batch-names").fill("保留\t新名\n重显\n末项");
    assert.match(await byId("batch-status").textContent(), /将更新 1 条/);
    await act("batch-save");
    let current = await region();
    assert.deepEqual(current.lanes.slice(1, 5).map(l => l.name), ["A1", "新名", "A3", "Blank"]);
    assert(current.lanes[3].labelHidden);
    await act("lane-select", fixture.lanes[3].id);
    await act("lane-rename");
    assert.equal(await byId("lane-label").inputValue(), "A3");
    await act("name-larger");
    await act("name-preset", "WT");
    await act("name-preset-use", "WT");
    await page.keyboard.press("Escape");
    current = await region();
    assert(current.lanes[3].labelHidden);
    assert.equal(current.lanes[3].name, "A3");
    assert.equal(current.lanes[3].size, null);
    await act("lane-select", fixture.lanes[4].id);
    await act("lane-delete");
    assert.equal((await region()).lanes.length, 9);
    console.log("PASS Paste alignment, excessive input, locks, hidden name, provisional font size");

    const defaults = ["M", "WT", "Blank", "1", "2", "3", "4", "5", "6", "7", "8"];
    for (const count of [1, 4, 11, 13]) {
      await load(r => {
        r.markerLane = "";
        r.groups = [];
        r.ticks = [];
        r.lanes = Array.from({ length: count }, (_, i) => ({
          ...r.lanes[0], id: "lane" + i, x: 0.12 + (i + 0.5) * 0.76 / count, name: ""
        }));
      });
      await act("lane-default-names");
      const expected = Array.from({ length: count }, (_, i) => defaults[i] || "");
      assert.deepEqual((await region()).lanes.map(l => l.name), expected);
    }
    await act("caption-open");
    await byId("caption-zh").fill("图".repeat(301));
    await act("caption-save");
    await waitFor("caption-warning", "301");
    assert.equal((await byId("caption-zh").inputValue()).length, 301);
    await byId("caption-zh").fill("刚保存的图注");
    await act("caption-save");
    await page.reload();
    await waitFor("status", "已恢复本机草稿");
    assert.equal((await region()).figureCaption.zh, "刚保存的图注");
    console.log("PASS 1/4/11/13 lanes, caption limits and immediate reload");

    await load(r => {
      r.targets = Array.from({ length: 101 }, (_, i) => ({
        id: "target" + i, text: "标注" + i, x: 0.42, y: 0.2 + i * 0.003
      }));
    });
    assert.equal((await region()).targets.length, 101);
    const broken = structuredClone(example);
    broken.regions[0].cuts = [{ left: 0, right: 1 }];
    await upload(broken);
    await waitFor("toast", "没有保留图像");
    assert.equal((await region()).targets.length, 101);
    console.log("PASS Legacy overflow and invalid import isolation");

    await load((r, p) => {
      const other = structuredClone(r);
      other.id = "other";
      other.name = "示例二";
      other.lanes[2].inferred = true;
      other.lanes[3].name = "";
      other.targets = [{ id: "offscreen", text: "框外", x: 0.4, y: 0.93 }];
      other.captionOptions = { numbered: true, number: "2", markerId: "" };
      other.figureCaption = { zh: "第二幅图注", en: "Second figure", notes: "手填说明" };
      p.version = 3;
      p.regions.push(other);
    });
    await act("export");
    await act("review-all");
    await waitFor("all-region-summary", "已检查 2 个区域");
    const summary = await byId("all-region-summary").textContent();
    for (const label of ["1 个推测空孔", "1 条仅有编号", "1 个目标未出图"])assert(summary.includes(label));
    await act("review-region", "other:lanes");
    const before = (await region()).lanes[2];
    await act("lane-verify");
    const after = (await region()).lanes[2];
    assert(!after.inferred && after.manual);
    assert.equal(before.x, after.x);
    assert.equal(before.name, after.name);
    await act("report");
    await waitFor("report-caption-hint", "目标未出图");
    await page.keyboard.press("Escape");
    await act("export");
    const svg = await download(() => act("export-file", "svg"), ".svg");
    assert(svg.toString().includes("第二幅图注"));
    await act("export");
    const ppt = await download(() => act("export-file", "pptx-all"), ".pptx");
    assert(ppt.includes("ppt/slides/slide2.xml"));
    console.log("PASS Cross-region review, lane confirmation, report, SVG, multi-slide PPTX");

    await saved();
    await page.addInitScript(() => Object.defineProperty(window, "indexedDB", {
      get() { throw new Error("Test: storage unavailable"); }
    }));
    await page.reload();
    await act("sample");
    await waitFor("save-status", "请保存项目文件");
    await act("caption-open");
    await byId("caption-zh").fill("临时草稿");
    await act("caption-save");
    await waitFor("save-status", "请保存项目文件");
    await upload(example);
    await waitFor("dialog-title", "尚未保存");
    await act("marker-cancel");
    assert.equal((await region()).figureCaption.zh, "临时草稿");
    assert.deepEqual(errors, []);
    console.log("PASS Storage failure, switch cancellation and project download");
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
