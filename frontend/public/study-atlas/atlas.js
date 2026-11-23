import { PageFlip } from "./page-flip.module.js";

const root = document.querySelector("#book");
const pages = [...root.querySelectorAll(".leaf")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const book = new PageFlip(root, {
  width: Math.max(1, innerWidth / 2), height: Math.max(1, innerHeight),
  size: "stretch", minWidth: 1, minHeight: 1, maxWidth: 8000, maxHeight: 8000,
  autoSize: false, usePortrait: false, showCover: false, startPage: 2,
  drawShadow: true, maxShadowOpacity: .2, flippingTime: 1500,
  showPageCorners: false, useMouseEvents: false, mobileScrollSupport: false,
});
book.loadFromHTML(pages);
let edgeTimer;
let ambientTimer;
let direction = 1;
function turn(delta) {
  if (reduced.matches || document.hidden || book.getState() !== "read") return;
  const index = book.getCurrentPageIndex();
  if (index < 2) delta = 1;
  if (index >= pages.length - 2) delta = -1;
  direction = delta;
  if (delta > 0) book.flipNext("bottom");
  else book.flipPrev("bottom");
}
function schedule() {
  clearTimeout(ambientTimer);
  if (document.hidden || reduced.matches) return;
  ambientTimer = setTimeout(() => { turn(direction); schedule(); }, 16000);
}
book.on("flip", () => {
  root.dataset.spread = String(Math.floor(book.getCurrentPageIndex()/2));
});
window.addEventListener("message", event => {
  if (event.origin !== location.origin || event.source !== parent || event.data?.type !== "atlas-edge") return;
  clearTimeout(edgeTimer);
  if (event.data.edge === "left" || event.data.edge === "right") {
    const delta = event.data.edge === "left" ? -1 : 1;
    edgeTimer = setTimeout(() => { turn(delta); schedule(); }, 240);
  }
});
window.addEventListener("resize", () => {
  const settings = book.getSettings();
  settings.width = Math.max(1, innerWidth / 2);
  settings.height = Math.max(1, innerHeight);
  book.update();
});
document.addEventListener("visibilitychange", schedule);
reduced.addEventListener("change", schedule);
schedule();
