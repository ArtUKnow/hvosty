const fs = require("fs"),
  { icons } = require("lucide");
const read = (f) => fs.readFileSync(f, "utf8"),
  encode = (f) => fs.readFileSync(f).toString("base64");
const names =
  "Eye EyeOff LogIn LogOut RefreshCw ArrowUpRight ArrowRight ArrowLeft Home House ListTodo CalendarDays Images ChartNoAxesColumn Trophy Volume2 VolumeX Plus X Check ChevronRight ChevronLeft Clock3 MapPin Trash2 Pencil NotebookPen Database CodeXml Shapes Calculator Languages Palette BookOpen Coffee Timer CirclePlay CheckCheck PawPrint RotateCcw AlarmClock Download Share2 Flame Cat Sparkles Image LockKeyhole Send GraduationCap Settings CalendarCheck2 BellRing Undo2 Hourglass CircleHelp ListChecks CircleCheck LibraryBig Archive Minus FileText Smile PartyPopper CalendarPlus Pause Play RotateCw Copy Zap Star BadgeCheck".split(
    " ",
  );
const sprites = names
  .map(
    (name) =>
      '<symbol id="i' +
      name +
      '" viewBox="0 0 24 24">' +
      icons[name]
        .map(
          ([tag, attr]) =>
            "<" +
            tag +
            " " +
            Object.entries(attr)
              .map(([k, v]) => k + '="' + v + '"')
              .join(" ") +
            "/>",
        )
        .join("") +
      "</symbol>",
  )
  .join("");
let fonts = "";
for (const family of ["manrope", "unbounded"])
  for (const sub of ["cyrillic", "latin"]) {
    const v = true;
    const url =
      "node_modules/@fontsource" +
      (v ? "-variable" : "") +
      "/" +
      family +
      "/files/" +
      family +
      "-" +
      sub +
      "-" +
      (v ? "wght" : "700") +
      "-normal.woff2";
    fonts +=
      "@font-face{font-family:" +
      family +
      ";font-weight:" +
      (v ? "200 900" : "700") +
      ";src:url(data:font/woff2;base64," +
      encode(url) +
      ') format("woff2");unicode-range:' +
      (sub === "latin"
        ? "U+0000-024F,U+1E00-1EFF,U+2000-206F,U+20AC,U+2122,U+2190-21FF,U+2212"
        : "U+0400-052F,U+2116,U+20BD") +
      "}";
  }
// Keep the unused Max illustrations in assets, outside the page payload.
const reserved = new Set(
  ["max", "shock", "paws", "grad", "alarm", "latte", "lunch", "sunset"].map(
    (name) => name + ".webp",
  ),
);
const imgs = {};
for (const f of fs
  .readdirSync("assets")
  .filter((f) => f.endsWith(".webp") && !reserved.has(f)))
  imgs[f.split(".")[0]] = "data:image/webp;base64," + encode("assets/" + f);
const loader = read("loader.html")
  .replace("__TITLE_FONT__", encode("boot-title.woff2"))
  .replace("__KITTEN__", "data:image/webp;base64," + encode("loading.webp"))
  .replace(
    "__SPINNER__",
    Array.from(
      { length: 12 },
      (_, i) =>
        `<path opacity="${(i + 1) / 12}" transform="rotate(${i * 30} 24 24)" d="M24 4v8"/>`,
    ).join(""),
  );
const start =
  '<!doctype html><html lang="ru"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#f3f5f8"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22%3E%3Cpath fill=%22%23384df2%22 d=%22M2 14V2l9 5h10l9-5v12c8 23-36 23-28 0%22/%3E%3Cpath d=%22M10 14v4m12-4v4%22 stroke=%22white%22 stroke-width=%223%22/%3E%3C/svg%3E"><title>Хвосты — студенческий планировщик</title>' +
  loader;
const shell =
  "<style>" +
  fonts +
  read("style.css") +
  read("account.css") +
  read("journey.css") +
  read("news.css") +
  read("utilities.css") +
  '</style><svg width="0" height="0" style="position:absolute" aria-hidden="true">' +
  sprites +
  '</svg><header inert data-boot-inert></header><main inert data-boot-inert></main><dialog></dialog><div class="toast" role="status"></div><script>const hosted=false;const images={};</script>';
// Each parser checkpoint runs only after its payload has arrived.
const blocks = [
  shell,
  ...Object.entries(imgs).map(
    ([name, src]) =>
      `<script>images[${JSON.stringify(name)}]=${JSON.stringify(src)};</script>`,
  ),
];
const end =
  "<script>" +
  read("app.js") +
  "\n" +
  read("account.js") +
  "\n" +
  read("updates.js") +
  "\n" +
  read("journey.js") +
  "\n" +
  read("news.js") +
  "\n" +
  read("changes.js") +
  "\n" +
  read("utility-art.js") +
  "\n" +
  read("variant-formula.js") +
  "\n" +
  read("utilities.js") +
  "\n" +
  "\nboot.ready(initialize());</script></body></html>";
const total = Buffer.byteLength(start + blocks.join("") + end);
let bytes = Buffer.byteLength(start);
const checkpoint = () =>
  `<script>boot.received(${Math.floor((100 * bytes) / total)});</script>`;
const html =
  start +
  checkpoint() +
  blocks
    .map((block) => {
      bytes += Buffer.byteLength(block);
      return block + checkpoint();
    })
    .join("") +
  end;
const credits = [
  "@fontsource-variable/manrope",
  "@fontsource-variable/unbounded",
  "lucide",
]
  .map((k) => read("node_modules/" + k + "/LICENSE"))
  .join("\n");
const offline = html + "\n<!--\n" + credits + "\n-->";
fs.mkdirSync("dist", { recursive: true });
if (process.argv.includes("--local")) {
  fs.writeFileSync("dist/offline.html", offline);
} else {
  fs.mkdirSync("../outputs", { recursive: true });
  fs.writeFileSync("../outputs/Hvosty.html", offline);
}
fs.writeFileSync(
  "dist/index.html",
  offline.replace("const hosted=false;", "const hosted=true;"),
);
