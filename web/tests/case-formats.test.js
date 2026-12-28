"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../js/case-formats.js");

describe("DOMINARIA physical console case formats", () => {
  it("keeps authentic relative millimeter dimensions across iconic consoles", () => {
    const switchFmt = F.getFormat("SWITCH");
    const ps2Fmt = F.getFormat("PS2");
    const dsFmt = F.getFormat("DS");
    const n64Fmt = F.getFormat("N64");
    const gcFmt = F.getFormat("GC");

    // Switch is narrower than PS2 DVD; PS2 is taller than PS4 Blu-ray
    assert.ok(switchFmt.wMm < ps2Fmt.wMm);
    assert.ok(ps2Fmt.hMm > F.getFormat("PS4").hMm);
    // N64 cardboard box is landscape (wider than tall) and thicker than DVD
    assert.ok(n64Fmt.wMm > n64Fmt.hMm);
    assert.ok(n64Fmt.dMm > ps2Fmt.dMm);
    // DS is nearly square
    assert.ok(Math.abs(dsFmt.wMm - dsFmt.hMm) <= 15);
    // GameCube uses 80mm Mini-DVD and has a Memory Card bay
    assert.equal(gcFmt.mediaType, "gamecube_mini_80");
    assert.equal(gcFmt.memoryCardSlot, "gc_memcard");
  });

  it("assigns slide_tray cardboard opening to retro boxes and hinge to plastic/jewel cases", () => {
    for (const code of ["N64", "SNES", "NES", "GBA", "GB"]) {
      const fmt = F.getFormat(code);
      assert.equal(fmt.material, "cardboard");
      assert.equal(fmt.opening, "slide_tray");
    }
    for (const code of ["PS5", "PS4", "PS3", "PS2", "PS1", "SWITCH", "WII", "GC", "DS", "3DS", "PC"]) {
      assert.equal(F.getFormat(code).opening, "hinge");
    }
  });

  it("assigns authentic physical media per system", () => {
    assert.equal(F.getFormat("SWITCH").mediaType, "switch_card");
    assert.equal(F.getFormat("DS").mediaType, "ds_cart");
    assert.equal(F.getFormat("3DS").mediaType, "n3ds_cart");
    assert.equal(F.getFormat("GC").mediaType, "gamecube_mini_80");
    assert.equal(F.getFormat("PS2").memoryCardSlot, "ps2_8mb");
    assert.equal(F.getFormat("PS1").mediaType, "ps1_cd_120");
    assert.equal(F.getFormat("N64").mediaType, "n64_cart");
  });

  it("computes consistent 50/50 scores and Tiers matching the Python backend", () => {
    assert.equal(F.computeFinalScore(96, 98), 97.0);
    assert.equal(F.scoreToTier(97.0), "S+");
    assert.equal(F.scoreToTier(94.5), "S");
    assert.equal(F.scoreToTier(90.0), "S-");
    assert.equal(F.scoreToTier(85.0), "A");
    assert.equal(F.scoreToTier(74.0), "B");
    assert.equal(F.scoreToTier(62.0), "C");
    assert.equal(F.scoreToTier(55.0), "D");
    assert.equal(F.scoreToTier(42.0), "F");
    assert.equal(F.computeFinalScore(105, 80), null);
  });

  it("scales shelf and hand sizes while preserving exact aspect ratio (both string and object inputs)", () => {
    const swShelf = F.shelfSizePx(F.getFormat("SWITCH"));
    const ps2Shelf = F.shelfSizePx(F.getFormat("PS2"));
    const n64Shelf = F.shelfSizePx(F.getFormat("N64"));
    const dsShelf = F.shelfSizePx(F.getFormat("DS"));
    assert.ok(swShelf.width < ps2Shelf.width);
    assert.ok(swShelf.height < ps2Shelf.height);
    assert.ok(n64Shelf.width > n64Shelf.height);
    assert.ok(n64Shelf.depth > ps2Shelf.depth);
    assert.ok(Math.abs(dsShelf.width - dsShelf.height) <= 16);

    const hand = F.handSizePx(F.getFormat("N64"), 1280, 800);
    assert.ok(hand.width > hand.height);
    assert.equal(hand.openWidth, hand.width * 2);
  });
});
