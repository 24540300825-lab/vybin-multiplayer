# LUMINA UI implementation
Reference: FIGMA-DESIGN-VIBELAB, LUMINA / 02 Game screens (359:56).
This is an adaptation of the art direction, not a reconstruction of placeholder content or Figma gameplay mockups.
- Pearl/mint focus surfaces, petrol HUD glass, fine champagne rim, 4px controls, Be Vietnam Pro.
- `lumina.css` is the shared theme layer over legacy UI selectors; 3D/camera/animation/game asset logic remains untouched.
- Settings now use category tabs over the existing live controls (no duplicated settings, and no fake Apply button).
- Toolbar prioritizes communications, quests, inventory, map, notifications and settings; secondary features are available in Explore.
- Feature panels, cinema, workroom, photo and photo booth share the palette. Photobooth setup groups participant and scene selections above preview.
- Xmas ride QTE ring displays real remaining interaction-window time and confirms the local input; original timestamps and scoring remain unchanged.
- Responsive policy desktop-first; mobile uses compact controls and horizontally scrolling setting categories.
- Static QA: all changed JS parsed as ESM; index contains unique static IDs. Real multiplayer, WebGL scene and all feature states require live end-to-end QA.
