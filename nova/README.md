# Nova

Design Roblox UI on a canvas, then send it straight into Roblox Studio's StarterGui as real instances: Frames, TextLabels, TextButtons, ImageLabels, ScrollingFrames, with UICorner, UIStroke, UIGradient, UIListLayout, UIGridLayout, UIPadding and working button scripts.

## Start it

1. Install [Node.js](https://nodejs.org) (LTS) if you don't have it.
2. Double-click **Start Nova.bat**. The first run installs the app. It also copies the Studio plugin into your Roblox plugins folder.
3. Open Roblox Studio. In the **Plugins** tab you'll see **Nova → Connect**. It's on by default; the Output window prints `[Nova] Connected` once it can see the app. The first time, Studio asks whether the plugin may talk to `127.0.0.1`. Allow it.
4. Design something and press **Send to Studio** (Ctrl+Enter). Turn on **Live** to push every change as you make it.

You can also run just the bridge with `npm run bridge` and use the editor in a browser at http://127.0.0.1:34872, or from the hosted copy of this folder. The bridge must be running for anything to reach Studio.

## What you can design

- Frames, rectangles, ellipses, text and images on an infinite canvas with zoom, pan, snapping guides and a layers panel
- Fills (solid or gradient), strokes, corner radius, opacity, rotation, clip content
- Auto layout (vertical, horizontal, grid, wrap, padding, gap, space-between, hug, fill)
- Constraints (left, right, center, left & right, scale) that work on the canvas and in Roblox
- Text with Roblox fonts and weights, alignment, auto width/height, line height, outline, TextScaled
- Images: placed images upload automatically when you send, or paste an existing rbxassetid
- Behavior: open, close or toggle another layer on click with pop or slide animation, hover color, press shrink
- Layer-name tags like Framewisp's: `[button]`, `[scroll]`, `[input]`, `[group]`
- Undo/redo, copy/paste between files, duplicate, group/ungroup, align/distribute, autosave, save/open `.nova` files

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
| Behaviors | One LocalScript named NovaBehaviors |

Sending again replaces the same ScreenGui (matched by its NovaSource attribute), and every send can be undone in Studio with Ctrl+Z.

## Keyboard

V move · F frame · R rectangle · O ellipse · T text · I image · H hand · Space+drag pan · Ctrl+wheel zoom · Shift+1 fit · Shift+2 selection · Shift+A auto layout · Ctrl+G / Ctrl+Shift+G group / ungroup · Ctrl+D duplicate · [ ] reorder · Ctrl+Shift+H hide · Ctrl+Shift+L lock · Alt while dragging skips snapping · Ctrl+Enter send to Studio
