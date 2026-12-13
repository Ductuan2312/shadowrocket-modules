const fs = require("fs");
const path = require("path");

const SRC = process.argv[2];
const OUT = process.argv[3];

const TOP = (kind, build) =>
  [
    "/* ===========================================================================",
    " * YouTube Enhance - xu ly " + kind + " (InnerTube protobuf)",
    " * ---------------------------------------------------------------------------",
    " * Nguon goc : https://github.com/Maasea/sgmodule  (tac gia Maasea, Apache-2.0)",
    " * Build goc : " + build,
    " * Ban nay   : copy nguyen ven bundle minify cua upstream, chi dich cac chuoi",
    " *             tieng Trung sang tieng Viet va them header nay. Bundle duoc",
    " *             esbuild dong goi nen khong con comment goc nao. Khi upstream ra",
    " *             ban moi: tai file goc ve, chay lai _tools/build_vn.js.",
    " *",
    " * Kiem bao mat (da doc het file luc dich):",
    " *   - Khong tai code tu xa: fetch() duoc dinh nghia nhung khong co callsite nao.",
    " *   - Khong tai danh sach chan quang cao tu xa: tu hoc va luu o localStorage",
    " *     YouTubeAdvertiseInfo (phat hien quang cao bang chuoi pagead trong protobuf).",
    " *   - Khong co domain tracking / phan tich ben thu ba trong file nay.",
  ].join("\n") + "\n";

const jobs = [
  {
    file: "youtube.response.js",
    kind: "RESPONSE",
    build: "2026/7/19 16:16:39",
    tail:
      [
        " * Chi bien response cua youtubei.googleapis.com, khong goi mang ra ngoai:",
        " *   player             : xoa adPlacements / adSlots, bat pictureInPictureAbility",
        " *                        va backgroundAbility -> day la luc PiP va phat nen chay duoc.",
        " *   browse/next/search : go item quang cao khoi danh sach / shelf.",
        " *   get_setting        : them cong tat Phat nen va gia lap cua Premium",
        " *                        (download, smartDownload, downloadQualitySelection).",
        " *   guide              : an tab Upload / Shorts / Immersive theo tham so module.",
        " *   config, log_event  : lay clientKey + encryptKey (onesie) roi luu vao",
        " *                        localStorage YouTubeConfig de request.js dung lai.",
        " * ==========================================================================*/",
        "",
      ].join("\n"),
    repl: [
      {
        re: /console\.log\("[^"]*onesie key"\)/,
        to: 'console.log("Loi: hotConfig khong chua du onesie key")',
      },
      {
        re: /F\.msg\("YouTube Enhance","[^"]*","[^"]*"\)/,
        to: 'F.msg("YouTube Enhance","Script can duoc cap nhat","Vao External Resources roi Update All")',
      },
    ],
  },
  {
    file: "youtube.request.js",
    kind: "REQUEST",
    build: "2026/7/12 22:44:32",
    tail:
      [
        " * DIEM CHU Y - day la cho duyet duy nhat trong bo module di ra ngoai",
        " * Google/YouTube (ma nguon worker KHONG duoc tac gia cong khai):",
        " *   - dinh nghia Qe = https://init-stream.maasea.workers.dev/",
        " *   - neu request initplayback cua *.googlevideo.com co encryptedClientKey",
        " *     khop voi key da luu, $done({url:...}) se CHUYEN HUONG request sang",
        " *     worker cua tac gia de no giai trinh UMP/Onesie roi moi tra stream.",
        " *   - duoi roi worker: ck (clientKey cong khai), target (URL initplayback goc,",
        " *     chua videoId) va captionLang / blockUpload / blockImmersive / blockShorts.",
        " *     Khong gui cookie, khong gui OAuth token, khong gui header dang nhap.",
        " *   - muon hoan toan khong cham ben thu ba: tu host worker nay, hoac xoa dong",
        " *     redirect - nguoi dung co the gap khong tai duoc video khi do.",
        " * ==========================================================================*/",
        "",
      ].join("\n"),
    repl: [
      {
        re: /"log_event: [^"]*"/,
        to: '"log_event: go header content-encoding va xoa header hot-hash tuy trang thai cache"',
      },
      {
        re: /"initplayback: [^"]*UMP"/,
        to: '"initplayback: khop cache key, chuyen huong sang Worker de xu ly UMP"',
      },
      {
        re: /"initplayback: [^"]*v1\/player[^"]*"/,
        to: '"initplayback: encryptedClientKey khong khop cache, quay ve v1/player va xoa cache"',
      },
    ],
  },
];

let failed = false;
for (const job of jobs) {
  let code = fs.readFileSync(path.join(SRC, job.file), "utf8");
  const before = code.length;

  const buildLine = /^\/\/ Build: [^\n]*\n/;
  if (!buildLine.test(code)) {
    console.error("[X] " + job.file + ': khong thay dong "// Build:" -> dung qui trinh, khong ghi de.');
    failed = true;
    continue;
  }
  code = code.replace(buildLine, "");

  for (const r of job.repl) {
    const hits = code.match(new RegExp(r.re.source, "g"));
    if (!hits || hits.length !== 1) {
      console.error("[X] " + job.file + ": pattern " + r.re.source + " khop " + (hits ? hits.length : 0) + " lan (mong doi 1).");
      failed = true;
      continue;
    }
    console.log("[ok] " + job.file + " dich chuoi");
    console.log("     - " + hits[0]);
    console.log("     + " + r.to);
    code = code.replace(r.re, () => r.to);
  }

  const out = TOP(job.kind, job.build) + job.tail + code;
  fs.writeFileSync(path.join(OUT, job.file), out, "utf8");
  console.log("[ok] " + job.file + ": " + before + " -> " + out.length + " bytes\n");
}

process.exit(failed ? 1 : 0);
