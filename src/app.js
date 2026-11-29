import { uuidv4, isValid, inspect, normalize, generateMany } from "./core.js";

const $list = document.getElementById("list");
const $gen = document.getElementById("genBtn");
const $copy = document.getElementById("copyBtn");
const $count = document.getElementById("count");
const $in = document.getElementById("inspectInput");
const $out = document.getElementById("inspectOut");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

let current = [];

function renderList() {
  $list.innerHTML = current
    .map((u) => {
      const info = inspect(u);
      return '<div class="urow"><code>' + esc(u) + '</code><span class="tag">v' + info.version +
        " · " + esc(info.variant) + '</span><button data-u="' + esc(u) + '" class="one">copy</button></div>';
    })
    .join("");
}

function generate() {
  current = generateMany(Number($count.value));
  renderList();
}

$gen.addEventListener("click", generate);
$copy.addEventListener("click", async () => {
  await navigator.clipboard.writeText(current.join("\n"));
  $copy.textContent = "Copied!";
  setTimeout(() => ($copy.textContent = "Copy all"), 1200);
});

$list.addEventListener("click", async (e) => {
  const btn = e.target.closest("button.one");
  if (!btn) return;
  await navigator.clipboard.writeText(btn.dataset.u);
  btn.textContent = "copied";
  setTimeout(() => (btn.textContent = "copy"), 1000);
});

function updateInspect() {
  const norm = normalize($in.value);
  if (norm === null) {
    $out.innerHTML = $in.value.trim()
      ? '<div class="bad">not a valid UUID</div>'
      : '<div class="dim">paste a UUID above</div>';
    return;
  }
  const info = inspect(norm);
  const versionNames = { 1: "time-based (MAC)", 2: "DCE security", 3: "MD5 name", 4: "random", 5: "SHA-1 name", 6: "reordered time", 7: "unix-time ordered", 8: "custom" };
  $out.innerHTML =
    '<div class="norm">canonical: <code>' + esc(norm) + "</code></div>" +
    '<div class="facts">version <strong>' + info.version + "</strong> (" + esc(versionNames[info.version] || "unknown") +
    ") · variant <strong>" + esc(info.variant) + "</strong></div>";
}

$in.addEventListener("input", updateInspect);

generate();
updateInspect();
