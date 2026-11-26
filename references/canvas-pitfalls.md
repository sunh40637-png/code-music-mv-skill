# Canvas 2D Craft, Anatomy & Cover Design Pitfalls

Battle-tested engineering rules learned from building full-length Canvas 2D Paper-Collage and 16-Bit Pixel RPG MVs.

---

## 1. Pure-Function Rendering (`window.renderAt(t)`)
- Every frame MUST be a deterministic pure function of timestamp `t` (seconds):
  - Same `t` → byte-identical `<canvas>` output.
  - Never accumulate state across frames (`x += dx` breaks random-access QA and parallel rendering).
  - Never use `Math.random()` inside draw calls — use a seeded PRNG (`mulberry32(seed)`) so torn-paper borders, paper fibers, and crayon strokes never flicker chaotically.
- For intentional hand-made stop-motion charm, derive a discrete frame index (`const stopFrame = Math.floor(t * 8)`) for subtle paper wobble while keeping camera pans and karaoke sweeps smooth at 24fps.

---

## 2. Character Anatomy Invariants (No Missing Limbs!)
1. **Explicitly draw every limb in every pose**:
   - Both ears, both arms + hands, both legs + shoes must be explicitly placed in proper z-order.
   - When sitting at a desk or stool, align the stool directly under the character's center and place the hand directly on the target prop (e.g., TV back cover or notebook) — never leave an awkward floating gap.
2. **NEVER chain disjoint `ctx.arc()` calls in one `beginPath()` when stroking**:
   - Calling `ctx.beginPath(); ctx.arc(x1, y, r, ...); ctx.arc(x2, y, r, ...); ctx.stroke();` automatically draws a straight chord line connecting the two circles (which draws "glasses" across a face between two ears or a horizontal bar between two buttons!).
   - **Rule**: Always use a separate `ctx.beginPath()` for every stroked circle, ear, button, or puff cloud.
3. **Avoid hiding faces behind props**:
   - When holding a box overhead (`carry_walk`), align the bottom edge of the box squarely on top of the raised hands (`boxBottom ≈ handY`) and well above the top of the head.

---

## 3. Array Bounds & Clean Text
- **Prevent `"undefined"` in animated sequences**:
  ```js
  // BAD: Math.floor(2 + p * (items.length - 1)) can reach items.length + 1!
  // GOOD:
  const count = Math.min(items.length, Math.floor(2 + p * (items.length - 2) + 0.5));
  ```
- **Zero meta/explanatory copy**:
  - Do NOT draw `REC 00:12`, `MV`, `试看`, era tags (`90后`), or bullet-point character bio cards inside frames or covers. Let visuals, props, and lyrics tell the story.
- **Hybrid lyrics without duplication**:
  - When a line is rendered kinetically inside the artwork (e.g., full-screen chorus typography, chalkboard handwriting, or cinematic ending), omit that timestamp range from the bottom karaoke bar array.

---

## 4. Authentic 16-Bit Pixel Art Mode (`320×180` × 4 = `1280×720`)
- Draw the pixel world on an offscreen `320×180` canvas using integer coordinates (`Math.round`), Bresenham lines/circles, and 2×2 Bayer dithering gradients for skies.
- Blit to the `1280×720` stage with `ctx.imageSmoothingEnabled = false` plus subtle CRT scanlines (`rgba(12,10,22,0.08)` every 4px).
- Draw Chinese RPG dialogue boxes, HP HUDs, and big kinetic Chinese characters directly on the `1280×720` canvas snapped to a `4px` pixel grid so Chinese strokes remain razor-sharp while matching the pixel aesthetic.

---

## 5. Matching Douyin Cover Layout (`16:9` + `3:4`)
- Always export **both** `1280×720` (`16:9` landscape video cover) and `900×1200` (`3:4` Douyin profile grid cover) from the same Canvas engine (`mv/covers.html`).
- Keep the main song title inside the central visual safe zone with clear vertical margin from character heads, halos, and prop badges (`>= 30px` clearance).
- Always inspect stitched grids (`grid_16x9.png` and `grid_3x4.png`) via `read_file` before delivering to catch any head-to-subtitle overlap.
