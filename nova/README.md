# Nova

<img src="assets/logo.svg" width="72" alt="Nova logo">

Design Roblox UI on a canvas, then send it straight into Roblox Studio's StarterGui as real instances: Frames, TextLabels, TextButtons, ImageLabels, ScrollingFrames, with UICorner, UIStroke, UIGradient, UIListLayout, UIGridLayout, UIPadding and working button scripts.

## Start it

1. Install [Node.js](https://nodejs.org) (LTS) if you don't have it.
2. Double-click **Start Nova.bat**. The first run installs the app. It also copies the Studio plugin into your Roblox plugins folder.
3. Open Roblox Studio. In the **Plugins** tab you'll see **Nova → Connect**. It's on by default; the Output window prints `[Nova] Connected` once it can see the app. The first time, Studio asks whether the plugin may talk to `127.0.0.1`. Allow it.
4. Design something and press **Send to Studio** (Ctrl+Enter). Turn on **Live** to push every change as you make it.

You can also run just the bridge with `npm run bridge` and use the editor in a browser at http://127.0.0.1:34872, or from the hosted copy of this folder. The bridge must be running for anything to reach Studio.

## What's inside

- **Monochrome interface:** the whole app is black, grays and white, so only your designs bring color. Selection, guides and measurements use inverted white lines that stay visible on any background; components use dashed outlines.
- **Home screen** with a 3D wall of your own files (or friendly "New design" cards when you have none), recent files, stars, rename, duplicate and delete. Files are saved automatically in the app.
- **Stud textures:** give any frame or rectangle a Studs, Inlet, Universal, Weld or Glue texture with tile size and opacity. The editor draws a matching preview over the fill, and export adds a tiled ImageLabel named `Studs` using the Roblox texture asset. The Assets tab has one-click stud panel, button, header and tile presets. (Textures are skipped on auto layout frames.)
- **Styles:** save color and text styles from a layer, apply them from the Fill and Typography sections, and edits flow to every linked layer.
- **Selection colors**, **find and replace text (Ctrl+F)**, **batch rename (Ctrl+R)**, **Tab / Shift+Tab** to move between siblings.
- **Comments (C):** drop numbered pins on the canvas, resolve or delete them. They are never exported.
- **Version history:** File, Save version, then restore any of the last 30 versions.
- **Export PNG** at 1x or 2x from the Export section or the context menu.
- **Canvas:** frames, rectangles, ellipses, text and images; zoom and pan; rulers; snapping guides; hold Alt to measure distances; right-click menus.
- **Pages, layers and assets:** collapsible pages, layer tree with indent guides, search, drag to reorder or nest, Shift+click range select, Alt+click a caret to expand or collapse everything, hover eye and lock. Drag the inner edge of the left or right panel to resize it (double-click resets).
- **Equal spacing:** while dragging, Nova snaps to equal gaps between neighbours and shows the distances.
- **Zoom menu** in the right panel header: zoom in/out, fit, selection, 50/100/200%, pixel grid and rulers.
- **Components and instances:** changes to the main component flow into every instance, and your overrides are kept. You can detach, reset or go to the main component.
- **Properties panel:** a full color picker with eyedropper and document colors, gradients, strokes, drop shadows and opacity.
- **Layout:** auto layout with the alignment grid, gap, padding, wrap, hug and fill; a constraints widget.
- **Typography:** every Roblox font (read from your Studio install), weights, case, line height, outline, TextScaled, truncate and RichText.
- **Quick actions (Ctrl+K)**, a full shortcut sheet (Ctrl+Shift+?), main menu, undo and redo.
- **Preview (Ctrl+Alt+Enter):** play your UI with working buttons, hover colors, press shrink and pop or slide animations.
- **Drawing tools:** pen (P), line (L), arrow (Shift+L), polygon, star, and shape combining (union, subtract, intersect, exclude, flatten with Ctrl+E). Vectors and arrows are sent to Roblox as uploaded images; lines stay native Frames.
- **Vector point editing:** double-click a pen-drawn path to move anchors and bezier handles. Enter or Escape finishes, double-click an anchor to toggle its handles.
- **Icon library (Shift+I):** the Icons tab opens on the UI Pack catalog (currency, eggs, gamepasses, menu buttons, items, ranks, emojis, keyboard keys) as real images with folder chips and search, plus 2,100+ vector icons, with 1,200+ colorful cartoon icons and 900 game icons you can recolor with a cartoon outline. Click or drag them onto the canvas.
- **Roblox output:** Send to Studio, Live sync, Copy Luau for the command bar (works without the plugin), Roblox JSON.

## How it maps to Roblox

| Nova | Roblox |
| --- | --- |
| Top-level frame | ScreenGui + Frame (fills the screen, or a centered window with auto UIScale) |
| Fill / gradient | BackgroundColor3 / UIGradient |
| Stroke | UIStroke (Border) |
| Text outline | UIStroke (Contextual) |
| Corner radius / ellipse | UICorner |
| Auto layout | UIListLayout or UIGridLayout + UIPadding, hug → AutomaticSize, fill → UIFlexItem |
| Constraints | AnchorPoint + UDim2 scale/offset |
| Opacity on a frame with children | CanvasGroup |
| Drop shadow | A soft frame behind the layer |
| Interactions | One LocalScript named NovaBehaviors |

Sending again replaces the same ScreenGui (matched by its NovaSource attribute), and every send can be undone in Studio with Ctrl+Z.

## Keyboard

Press Ctrl+Shift+? in the app for the full list.


V move · F frame · R rectangle · O ellipse · T text · I image · H hand · Space+drag pan · Ctrl+wheel zoom · Shift+1 fit · Shift+2 selection · Shift+A auto layout · Ctrl+G / Ctrl+Shift+G group / ungroup · Ctrl+D duplicate · [ ] reorder · Ctrl+Shift+H hide · Ctrl+Shift+L lock · Alt while dragging skips snapping · Ctrl+Enter send to Studio

## Credits

Icon pack: https://noobiscool0.github.io/UI-Icon-Pack-Catalog/ is loaded on demand and cached by the bridge (cache/catalog), nothing from it is bundled. Rank and keyboard icons are by RhosGFX (CC0). Icons: Fluent Emoji by Microsoft (MIT) and game-icons.net by Lorc, Delapouite and contributors (CC BY 3.0). Shape combining uses Paper.js (MIT). See vendor/LICENSES.md.
