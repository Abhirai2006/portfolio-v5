/**
 * The fishing boat's flag (V90): drawn here, stroke by stroke. A skull in a straw hat over two crossed
 * fishing rods: a wave to a certain crew of pirates, from someone who has watched a lot of anime.
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";

export function strawHatFlag() {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 512;
  const g = c.getContext("2d")!;
  const r = rng(5);
  g.fillStyle = "#0d0d10";
  g.fillRect(0, 0, 768, 512);
  // Weave, and salt at the edges.
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = `rgba(255,255,255,${0.012 + r() * 0.022})`;
    g.fillRect(r() * 768, r() * 512, 1 + r() * 6, 1);
  }
  const bone = "#ece6d6";
  g.lineCap = g.lineJoin = "round";
  g.translate(384, 268);
  // Two rods, crossed behind, each with its line and hook.
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.rotate(-0.62);
    g.strokeStyle = bone;
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(-250, 0);
    g.quadraticCurveTo(0, 6, 236, -16);
    g.stroke();
    g.lineWidth = 27;
    g.beginPath();
    g.moveTo(-250, 0);
    g.lineTo(-176, 2);
    g.stroke();
    g.fillStyle = bone;
    g.beginPath();
    g.arc(-146, 21, 18, 0, 7);
    g.fill();
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(236, -16);
    g.lineTo(252, 34);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.arc(243, 48, 11, -0.6, 2.9);
    g.stroke();
    g.restore();
  }
  // The skull: long in the jaw, a little lopsided, grinning.
  const path = (d: string) => new Path2D(d);
  const skull = path(
    "M-106,-22 C-118,-104 -66,-146 2,-146 C74,-146 120,-100 107,-18 C104,8 96,24 82,38 L78,92 C76,118 40,128 0,128 C-42,128 -78,117 -79,90 L-83,40 C-97,26 -103,4 -106,-22 Z",
  );
  g.strokeStyle = "#0d0d10";
  g.lineWidth = 22;
  g.stroke(skull);
  g.fillStyle = bone;
  g.fill(skull);
  g.fillStyle = "#0d0d10";
  g.fill(path("M-74,-16 C-76,-48 -24,-52 -20,-18 C-17,12 -70,18 -74,-16 Z"));
  g.fill(path("M22,-20 C26,-54 78,-46 75,-12 C72,18 20,12 22,-20 Z"));
  g.fill(path("M-2,20 L-15,46 L-3,42 L3,43 L14,45 Z"));
  // Teeth.
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(-68, 66);
  g.quadraticCurveTo(0, 88, 68, 64);
  g.moveTo(-63, 98);
  g.quadraticCurveTo(0, 118, 64, 96);
  for (const x of [-44, -22, 1, 23, 45]) {
    g.moveTo(x, 77 - Math.abs(x) * 0.1);
    g.lineTo(x * 0.96, 108 - Math.abs(x) * 0.1);
  }
  g.stroke();
  // The hat: straw, plaited round and round, with a red band, tipped back.
  g.save();
  g.translate(2, -92);
  g.rotate(-0.07);
  const brim = path("M-196,14 C-150,-26 150,-30 198,8 C160,44 -156,50 -196,14 Z");
  const crown = path(
    "M-104,2 C-104,-92 -62,-120 0,-121 C64,-120 104,-90 106,0 C60,22 -58,24 -104,2 Z",
  );
  g.strokeStyle = "#0d0d10";
  g.lineWidth = 20;
  g.stroke(brim);
  g.stroke(crown);
  g.fillStyle = "#e3b448";
  g.fill(brim);
  g.fill(crown);
  g.save();
  g.clip(crown);
  g.fillStyle = "#b3261d";
  g.fill(path("M-120,-44 C-60,-20 60,-20 120,-46 L120,-4 C60,22 -60,22 -120,-2 Z"));
  g.restore();
  g.lineWidth = 2.4;
  g.strokeStyle = "rgba(112,72,14,0.62)";
  for (let k = 1; k < 7; k++) {
    g.beginPath();
    g.ellipse(0, -48 - k * 10, 104 - k * 11, 20 - k * 1.6, 0, Math.PI, Math.PI * 2);
    g.stroke();
  }
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    g.ellipse(1, 10, 188 - k * 20, 27 - k * 3.4, 0, 0.12, Math.PI - 0.12);
    g.stroke();
  }
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
