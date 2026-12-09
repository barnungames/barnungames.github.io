"use strict";

// Garden level 2, variant 1. Bits represent the top, right, bottom and left walls.
const walls = ["d1151153","9469443a","8396d16a","eaa95456","942c3953","ad43a812","8394446a","c6c55556"]
  .join("").split("").map(digit => parseInt(digit, 16));
const columns = 8, start = 6 * columns + 3, goal = 5, allowance = 11;
const directions = {
  up: {offset:-columns, wall:1}, right: {offset:1, wall:2},
  down: {offset:columns, wall:4}, left: {offset:-1, wall:8}
};
const get = id => document.getElementById(id);
const surface = get("surface"), mouse = get("mouse"), sprite = mouse.firstElementChild;
let position, remaining, finished, gesture = null, walkTimer;
let reactionFrame;
const victory = get("victory"), defeat = get("defeat");
victory.volume = .57;
defeat.volume = .46;

// Project a cell onto the same four corners used by the game to render this board.
function place(element, cell) {
  const u = (cell % columns + .5) / columns, v = (Math.floor(cell / columns) + .5) / columns;
  const left = 13.665 + (9.2445 - 13.665) * v;
  const rowWidth = (100 - 2 * left);
  element.style.left = (left + rowWidth * u) + "%";
  element.style.top = (7.2021 + (89.4671 - 7.2021) * v) + "%";
  if (element === mouse) element.style.width = (rowWidth / columns * .96) + "%";
}

function draw() {
  get("remaining").textContent = remaining;
  get("movesLabel").textContent = remaining === 1 ? "Move" : "Moves";
  get("markerA").hidden = get("markerB").hidden = remaining !== allowance;
  place(mouse, position);
}

function reset() {
  clearTimeout(walkTimer);
  cancelAnimationFrame(reactionFrame);
  for (const sound of [victory, defeat]) {
    sound.pause();
    sound.currentTime = 0;
  }
  get("dance").hidden = get("sleep").hidden = get("endCard").hidden = true;
  get("poses").style.transform = "";
  get("dance").style.setProperty("--lift", "0%");
  surface.classList.remove("finished");
  get("board").classList.remove("celebrating", "out-of-moves");
  sprite.hidden = false;
  gesture = null;
  position = start;
  remaining = allowance;
  finished = false;
  mouse.classList.remove("walking");
  mouse.classList.add("instant");
  sprite.dataset.facing = "down";
  get("result").hidden = true;
  get("restart").hidden = get("guide").hidden = get("cheese").hidden = false;
  get("objective").textContent = "1";
  get("hint").textContent = "Swipe up for A or right for B.";
  get("announce").textContent = "11 moves. Swipe up for A or right for B.";
  draw();
  void mouse.offsetWidth;
  mouse.classList.remove("instant");
}

function showResult(won) {
  get("retry").hidden = won;
  get("endCard").hidden = false;
  get("result").hidden = false;
}

function drawVictory(progress, reduced) {
  // The ten poses, five small hops and timing match the game's victory animation.
  const sequence = [0, 1, 0, 2, 0, 3, 1, 2, 3, 0];
  const index = reduced ? 0 : sequence[Math.min(9, Math.floor(progress * 10))];
  sprite.hidden = true;
  get("dance").hidden = false;
  get("poses").style.transform = "translateX(" + (-25 * index) + "%)";
  const lift = reduced ? 0 : Math.abs(Math.sin(progress * Math.PI * 5)) * 3.93;
  get("dance").style.setProperty("--lift", -lift + "%");
}

function drawDefeat(progress, reduced) {
  // The mouse settles, curls up in four poses, then breathes as the Zs rise.
  if (progress < .1 && !reduced) return;
  const sleepProgress = reduced ? 1 : (progress - .1) / .9;
  const index = Math.min(3, Math.floor(sleepProgress * 4));
  sprite.hidden = true;
  get("sleep").hidden = false;
  get("sleepFrames").style.transform = "translateX(" + (-25 * index) + "%)";
  const breath = index >= 2 ? Math.sin(sleepProgress * Math.PI * 4) * .012 : 0;
  get("sleepPose").style.setProperty("--breath", 1 + breath);
  const reveal = reduced ? 1 : Math.max(0, (progress - .62) / .38);
  Array.from(get("sleepSigns").children).forEach((symbol, i) => {
    const opacity = Math.max(0, Math.min(1, (reveal - i * .2) / .6));
    symbol.style.opacity = opacity;
    symbol.setAttribute("transform", "translate(0 " + (-12.5 * opacity) + ")");
  });
}

function playEnding(won) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = reduced ? 500 : (won ? 1550 : 1600);
  const startAt = performance.now() + (reduced ? 0 : 150);
  const board = get("board");
  board.style.setProperty("--focus", mouse.style.left + " " + mouse.style.top);
  const drawReaction = won ? drawVictory : drawDefeat;
  const sound = won ? victory : defeat;
  void sound.play().catch(() => {});
  function frame(now) {
    if (now >= startAt) {
      const progress = Math.min(1, (now - startAt) / duration);
      board.classList.add(won ? "celebrating" : "out-of-moves");
      drawReaction(progress, reduced);
      if (progress === 1) {
        showResult(won);
        return;
      }
    }
    reactionFrame = requestAnimationFrame(frame);
  }
  reactionFrame = requestAnimationFrame(frame);
}

function finish(won) {
  finished = true;
  surface.classList.add("finished");
  get("cheese").hidden = won;
  get("objective").textContent = won ? "0" : "1";
  get("outcome").textContent = won ? "You got the cheese in " + (allowance - remaining) + " moves!" : "Out of moves! Try another path?";
  get("announce").textContent = get("outcome").textContent;
  playEnding(won);
}

function move(facing) {
  const direction = directions[facing];
  if (finished || (walls[position] & direction.wall)) return;
  if (remaining === allowance && facing !== "up" && facing !== "right") return;
  if (remaining === allowance) window.recordChallengeEvent?.("play");
  position += direction.offset;
  remaining--;
  sprite.dataset.facing = facing;
  mouse.classList.remove("walking");
  void mouse.offsetWidth;
  mouse.classList.add("walking");
  clearTimeout(walkTimer);
  walkTimer = setTimeout(() => mouse.classList.remove("walking"), 180);
  draw();
  if (position === goal || remaining === 0) return finish(position === goal);
  get("hint").textContent = "One swipe, one step. Reach the cheese!";
  get("announce").textContent = "Row " + (Math.floor(position / columns) + 1) + ", column " + (position % columns + 1) + ". " + remaining + " moves left.";
}

surface.addEventListener("pointerdown", event => {
  if (finished || gesture || !event.isPrimary || event.button !== 0) return;
  gesture = {id:event.pointerId, x:event.clientX, y:event.clientY};
  surface.setPointerCapture(event.pointerId);
});
surface.addEventListener("pointerup", event => {
  if (!gesture || event.pointerId !== gesture.id) return;
  const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
  gesture = null;
  // Match handleSwipe in the mobile game, including its 26 CSS pixel threshold.
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
  if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
  else move(dy > 0 ? "down" : "up");
});
function cancelGesture(event) {
  if (event.pointerId === gesture?.id) gesture = null;
}
surface.addEventListener("pointercancel", cancelGesture);
surface.addEventListener("lostpointercapture", cancelGesture);
surface.addEventListener("dragstart", event => event.preventDefault());
surface.addEventListener("contextmenu", event => event.preventDefault());

get("retry").addEventListener("click", () => {
  window.recordChallengeEvent?.("retry");
  reset();
});
get("install").addEventListener("click", () => window.recordChallengeEvent?.("download"));
get("install").addEventListener("auxclick", event => {
  if (event.button === 1) window.recordChallengeEvent?.("download");
});
get("restart").addEventListener("click", reset);
place(get("cheese"), goal);
place(get("markerA"), start - columns);
place(get("markerB"), start + 1);
reset();
