//--//Values//--
function rgb01(hex) {
  const h = (hex || '#000000').replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0')
  return [0, 2, 4].map(i => round(parseInt(full.slice(i, i + 2), 16) / 255, 4))
}

function round(v, d = 2) {
  const m = Math.pow(10, d)
  return Math.round(v * m) / m
}

const RV = {
  color: hex => ({ t: 'Color3', v: rgb01(hex) }),
  udim2: (a, b, c, d) => ({ t: 'UDim2', v: [round(a, 4), round(b), round(c, 4), round(d)] }),
  udim: (a, b) => ({ t: 'UDim', v: [round(a, 4), round(b)] }),
  vec2: (x, y) => ({ t: 'Vector2', v: [round(x, 4), round(y, 4)] }),
  e: (e, v) => ({ t: 'Enum', e, v }),
  font: (family, weight, italic) => ({ t: 'Font', family: `rbxasset://fonts/families/${family}.json`, weight: WEIGHT_NAMES[weight] || 'Regular', style: italic ? 'Italic' : 'Normal' }),
  colorSeq: stops => ({ t: 'ColorSequence', v: sequence(stops, s => rgb01(s.color)) }),
  numSeq: stops => ({ t: 'NumberSequence', v: sequence(stops, s => [round(1 - s.alpha, 3)]) }),
}

function sequence(stops, pick) {
  const sorted = stops.slice().sort((a, b) => a.pos - b.pos).slice(0, 18)
  const out = sorted.map(s => [round(Math.min(1, Math.max(0, s.pos)), 4), ...pick(s)])
  if (out[0][0] > 0) out.unshift([0, ...out[0].slice(1)])
  else out[0][0] = 0
  const last = out[out.length - 1]
  if (last[0] < 1) out.push([1, ...last.slice(1)])
  else last[0] = 1
  return out
}

function cleanName(name) {
  return (name || 'Element').replace(/\[[^\]]*\]/g, '').trim() || 'Element'
}

function tagOf(name) {
  const m = (name || '').toLowerCase().match(/\[(button|btn|scroll|input|group|image)\]/)
  return m ? m[1] : null
}

//--//Classes//--
function isButton(n) {
  const tag = tagOf(n.name)
  return n.rb.cls === 'auto' && (tag === 'button' || tag === 'btn' || n.rb.action !== 'none' || n.rb.hover || n.rb.press)
}

function resolveClass(n) {
  const forced = n.rb.cls
  if (forced && forced !== 'auto') return forced
  const tag = tagOf(n.name)
  if (tag === 'scroll') return 'ScrollingFrame'
  if (tag === 'input') return 'TextBox'
  if (tag === 'group') return 'CanvasGroup'
  if (isButton(n)) return n.type === 'image' || n.type === 'vector' ? 'ImageButton' : 'TextButton'
  if (n.type === 'text') return 'TextLabel'
  if (n.type === 'image' || n.type === 'vector') return 'ImageLabel'
  if (n.opacity < 1 && n.children.length) return 'CanvasGroup'
  return 'Frame'
}

//--//Geometry//--
function geometry(n, parent, settings, props, extras) {
  if (parent && hasLayout(parent)) {
    const L = parent.layout
    if (L.mode === 'grid') {
      props.Size = RV.udim2(0, n.w, 0, n.h)
      return
    }
    const vertical = L.mode === 'vertical'
    const fillMain = vertical ? n.fillH : n.fillW
    const fillCrossW = vertical ? n.fillW : false
    const fillCrossH = vertical ? false : n.fillH
    props.Size = RV.udim2(fillCrossW ? 1 : 0, fillCrossW ? 0 : n.w, fillCrossH ? 1 : 0, fillCrossH ? 0 : n.h)
    if (fillMain) extras.push({ c: 'UIFlexItem', n: 'UIFlexItem', p: { FlexMode: RV.e('UIFlexMode', 'Fill') } })
    return
  }
  const pw = parent.w
  const ph = parent.h
  const axis = (mode, pos, size, total) => {
    if (settings.sizing === 'scale' || mode === 'scale') return { anchor: 0, ps: pos / total, po: 0, ss: size / total, so: 0 }
    if (mode === 'right' || mode === 'bottom') return { anchor: 1, ps: 1, po: -(total - pos - size), ss: 0, so: size }
    if (mode === 'center') return { anchor: 0.5, ps: 0.5, po: pos + size / 2 - total / 2, ss: 0, so: size }
    if (mode === 'stretch') return { anchor: 0, ps: 0, po: pos, ss: 1, so: size - total }
    return { anchor: 0, ps: 0, po: pos, ss: 0, so: size }
  }
  const ax = axis(n.rb.cx, n.x, n.w, pw)
  const ay = axis(n.rb.cy, n.y, n.h, ph)
  if (ax.anchor || ay.anchor) props.AnchorPoint = RV.vec2(ax.anchor, ay.anchor)
  props.Position = RV.udim2(ax.ps, ax.po, ay.ps, ay.po)
  props.Size = RV.udim2(ax.ss, ax.so, ay.ss, ay.so)
}

//--//Build//--
function exportRoot(rootId, rasters) {
  const doc = Nova.doc
  const settings = doc.settings
  const root = getNode(rootId)
  const ctx = { behaviors: [], hovers: [], presses: [], images: [], warnings: [], settings, rasters: rasters || new Map() }
  let mode = root.rb.rootMode
  if (mode === 'auto') mode = root.w >= 960 && root.h >= 540 ? 'screen' : 'center'

  const rootInst = buildNode(root, null, ctx, 0)
  if (mode === 'screen') {
    delete rootInst.p.AnchorPoint
    rootInst.p.Position = RV.udim2(0, 0, 0, 0)
    rootInst.p.Size = RV.udim2(1, 0, 1, 0)
  } else {
    rootInst.p.AnchorPoint = RV.vec2(0.5, 0.5)
    rootInst.p.Position = RV.udim2(0.5, 0, 0.5, 0)
    rootInst.p.Size = RV.udim2(0, root.w, 0, root.h)
    if (root.rb.autoScale) rootInst.k.push({ c: 'UIScale', n: 'NovaScale', p: {} })
  }

  const gui = {
    c: 'ScreenGui',
    n: cleanName(root.name),
    p: { ResetOnSpawn: false, IgnoreGuiInset: mode === 'screen', ZIndexBehavior: RV.e('ZIndexBehavior', 'Sibling') },
    a: { NovaSource: root.id },
    k: [rootInst],
  }
  const autoScale = mode === 'center' && root.rb.autoScale ? { id: root.id, w: settings.refW, h: settings.refH } : null
  if (ctx.behaviors.length || ctx.hovers.length || ctx.presses.length || autoScale) {
    gui.k.push({ c: 'LocalScript', n: 'NovaBehaviors', src: behaviorScript(ctx, autoScale) })
  }
  return { sourceId: root.id, name: gui.n, gui, images: ctx.images, warnings: ctx.warnings }
}

function buildNode(n, parent, ctx, index) {
  const cls = resolveClass(n)
  const props = {}
  const extras = []
  const inst = { c: cls, n: cleanName(n.name), p: props, a: { NovaId: n.id }, k: extras }
  const isText = cls === 'TextLabel' || cls === 'TextButton' || cls === 'TextBox'
  const isImage = cls === 'ImageLabel' || cls === 'ImageButton'
  const group = cls === 'CanvasGroup'
  const op = group ? 1 : n.opacity

  if (parent) geometry(n, parent, ctx.settings, props, extras)
  props.BorderSizePixel = 0
  props.ZIndex = (index + 1) * 2
  props.LayoutOrder = index
  if (!n.visible || n.rb.startHidden) props.Visible = false
  if (n.rotation) props.Rotation = round(n.rotation, 2)
  if (group) props.GroupTransparency = round(1 - n.opacity, 3)
  if (n.clip && n.type === 'frame') props.ClipsDescendants = true

  const f = n.type === 'vector' ? { type: 'none' } : n.fill
  if (f.type === 'none') {
    props.BackgroundTransparency = 1
  } else if (f.type === 'solid') {
    props.BackgroundColor3 = RV.color(f.color)
    props.BackgroundTransparency = round(1 - f.alpha * op, 3)
  } else {
    props.BackgroundColor3 = RV.color('#ffffff')
    props.BackgroundTransparency = round(1 - op, 3)
    extras.push({ c: 'UIGradient', n: 'UIGradient', p: { Color: RV.colorSeq(f.stops), Transparency: RV.numSeq(f.stops), Rotation: round(f.angle, 2) } })
  }

  if (n.type === 'ellipse') extras.push({ c: 'UICorner', n: 'UICorner', p: { CornerRadius: RV.udim(0.5, 0) } })
  else if (n.radius > 0 && n.type !== 'vector') extras.push({ c: 'UICorner', n: 'UICorner', p: { CornerRadius: RV.udim(0, n.radius) } })

  if (n.stroke.enabled && n.stroke.width > 0 && n.type !== 'vector') {
    extras.push({ c: 'UIStroke', n: 'UIStroke', p: { Color: RV.color(n.stroke.color), Thickness: n.stroke.width, Transparency: round(1 - n.stroke.alpha * op, 3), ApplyStrokeMode: RV.e('ApplyStrokeMode', 'Border') } })
  }

  if (isText) {
    const t = n.text || { content: '', font: 'BuilderSans', weight: 400, size: 14, color: '#000000', alpha: 1, alignX: 'center', alignY: 'center', lineHeight: 1 }
    props.Text = n.type === 'text' ? caseText(t) : ''
    if (t.truncate) props.TextTruncate = RV.e('TextTruncate', 'AtEnd')
    if (t.rich) props.RichText = true
    props.FontFace = RV.font(t.font, t.weight, t.italic)
    props.TextSize = t.size
    props.TextColor3 = RV.color(t.color)
    props.TextTransparency = round(1 - t.alpha * op, 3)
    props.TextXAlignment = RV.e('TextXAlignment', { left: 'Left', center: 'Center', right: 'Right' }[t.alignX])
    props.TextYAlignment = RV.e('TextYAlignment', { top: 'Top', center: 'Center', bottom: 'Bottom' }[t.alignY])
    props.TextWrapped = t.autoSize !== 'width'
    if (t.lineHeight !== 1) props.LineHeight = t.lineHeight
    if (t.scaled || ctx.settings.sizing === 'scale') {
      props.TextScaled = true
      extras.push({ c: 'UITextSizeConstraint', n: 'UITextSizeConstraint', p: { MaxTextSize: t.size } })
    }
    if (n.type === 'text' && t.autoSize !== 'fixed' && !props.TextScaled && props.Size) {
      const s = props.Size.v
      if (t.autoSize === 'width' && !s[0]) s[1] = 0
      if (!s[2]) s[3] = 0
      props.AutomaticSize = RV.e('AutomaticSize', t.autoSize === 'width' && !s[0] ? 'XY' : 'Y')
    }
    if (n.type === 'text' && t.stroke) {
      extras.push({ c: 'UIStroke', n: 'TextStroke', p: { Color: RV.color(t.strokeColor), Thickness: t.strokeWidth, ApplyStrokeMode: RV.e('ApplyStrokeMode', 'Contextual') } })
    }
    if (cls === 'TextBox') {
      props.PlaceholderText = n.rb.placeholder || ''
      props.ClearTextOnFocus = false
    }
    if (cls === 'TextButton') props.AutoButtonColor = false
  }
  if (cls === 'TextButton' && n.type !== 'text') {
    props.Text = ''
    props.AutoButtonColor = false
  }

  if (isImage && n.type === 'vector') {
    props.ImageTransparency = round(1 - op, 3)
    props.ScaleType = RV.e('ScaleType', n.vector.kind === 'icon' ? 'Fit' : 'Stretch')
    if (cls === 'ImageButton') props.AutoButtonColor = false
    const r = ctx.rasters.get('vec:' + n.id)
    if (r) {
      inst.img = r.hash
      if (!ctx.images.find(i => i.hash === r.hash)) ctx.images.push(r)
    } else {
      ctx.warnings.push(`${n.name}: vector could not be prepared`)
    }
  } else if (isImage) {
    const img = n.image || {}
    props.ImageTransparency = round(1 - op, 3)
    props.ScaleType = RV.e('ScaleType', { stretch: 'Stretch', fit: 'Fit', crop: 'Crop' }[img.fit || 'stretch'])
    props.ImageColor3 = RV.color(img.tint || '#ffffff')
    if (cls === 'ImageButton') props.AutoButtonColor = false
    const id = String(img.assetId || '').replace(/\D/g, '')
    if (id) {
      props.Image = `rbxassetid://${id}`
    } else if (img.ref && ctx.rasters.get(img.ref)) {
      const r = ctx.rasters.get(img.ref)
      inst.img = r.hash
      if (!ctx.images.find(i => i.hash === r.hash)) ctx.images.push(r)
    } else if (img.ref) {
      ctx.warnings.push(`${n.name}: image could not be prepared`)
    }
  }

  if (cls === 'ScrollingFrame') {
    props.ScrollBarThickness = 6
    props.ScrollBarImageColor3 = RV.color('#8a8a8a')
    props.ScrollingDirection = RV.e('ScrollingDirection', n.rb.scrollDir)
    props.ClipsDescendants = true
    if (hasLayout(n)) {
      props.CanvasSize = RV.udim2(0, 0, 0, 0)
      props.AutomaticCanvasSize = RV.e('AutomaticSize', n.rb.scrollDir === 'XY' ? 'XY' : n.rb.scrollDir)
    } else {
      let maxX = n.w
      let maxY = n.h
      for (const id of n.children) {
        const c = getNode(id)
        maxX = Math.max(maxX, c.x + c.w)
        maxY = Math.max(maxY, c.y + c.h)
      }
      props.CanvasSize = RV.udim2(0, n.rb.scrollDir === 'Y' ? 0 : maxX, 0, n.rb.scrollDir === 'X' ? 0 : maxY)
    }
  }

  if (hasLayout(n)) {
    const L = n.layout
    if (L.padT || L.padR || L.padB || L.padL) {
      extras.push({ c: 'UIPadding', n: 'UIPadding', p: { PaddingTop: RV.udim(0, L.padT), PaddingRight: RV.udim(0, L.padR), PaddingBottom: RV.udim(0, L.padB), PaddingLeft: RV.udim(0, L.padL) } })
    }
    const H = { start: 'Left', center: 'Center', end: 'Right', between: 'Left' }
    const VA = { start: 'Top', center: 'Center', end: 'Bottom', between: 'Top' }
    if (L.mode === 'grid') {
      const first = getNode(n.children[0])
      extras.push({ c: 'UIGridLayout', n: 'UIGridLayout', p: { CellSize: RV.udim2(0, first ? first.w : 100, 0, first ? first.h : 100), CellPadding: RV.udim2(0, L.gap, 0, L.gap), SortOrder: RV.e('SortOrder', 'LayoutOrder'), HorizontalAlignment: RV.e('HorizontalAlignment', H[L.alignMain]), FillDirection: RV.e('FillDirection', 'Horizontal') } })
    } else {
      const vertical = L.mode === 'vertical'
      const p = { FillDirection: RV.e('FillDirection', vertical ? 'Vertical' : 'Horizontal'), Padding: RV.udim(0, L.gap), SortOrder: RV.e('SortOrder', 'LayoutOrder') }
      p.HorizontalAlignment = RV.e('HorizontalAlignment', vertical ? H[L.alignCross] : H[L.alignMain])
      p.VerticalAlignment = RV.e('VerticalAlignment', vertical ? VA[L.alignMain] : VA[L.alignCross])
      if (L.alignMain === 'between') p[vertical ? 'VerticalFlex' : 'HorizontalFlex'] = RV.e('UIFlexAlignment', 'SpaceBetween')
      if (L.wrap) p.Wraps = true
      extras.push({ c: 'UIListLayout', n: 'UIListLayout', p })
    }
    if (parent && (L.hugW || L.hugH)) {
      props.AutomaticSize = RV.e('AutomaticSize', L.hugW && L.hugH ? 'XY' : L.hugW ? 'X' : 'Y')
      const s = props.Size.v
      if (L.hugW) s[1] = 0
      if (L.hugH) s[3] = 0
    }
  }

  if (studLayer(n)) {
    if (hasLayout(n)) {
      ctx.warnings.push(`${n.name}: stud textures are skipped on auto layout frames`)
    } else {
      const studP = { BackgroundTransparency: 1, BorderSizePixel: 0, Size: RV.udim2(1, 0, 1, 0), ZIndex: 0, Image: `rbxassetid://${studAssetId(n.studs.type)}`, ImageColor3: RV.color('#ffffff'), ImageTransparency: round(1 - n.studs.opacity * op, 3), ScaleType: RV.e('ScaleType', 'Tile'), TileSize: RV.udim2(0, n.studs.size, 0, n.studs.size) }
      const studK = []
      if (n.type === 'ellipse') studK.push({ c: 'UICorner', n: 'UICorner', p: { CornerRadius: RV.udim(0.5, 0) } })
      else if (n.radius > 0) studK.push({ c: 'UICorner', n: 'UICorner', p: { CornerRadius: RV.udim(0, n.radius) } })
      extras.push({ c: 'ImageLabel', n: 'Studs', p: studP, a: {}, k: studK })
    }
  }

  if (n.rb.action !== 'none' && n.rb.target && getNode(n.rb.target)) {
    if (cls === 'TextButton' || cls === 'ImageButton') ctx.behaviors.push({ id: n.id, action: n.rb.action, target: n.rb.target, anim: n.rb.anim })
    else ctx.warnings.push(`${n.name}: actions need a button class`)
  }
  if (n.rb.hover && (cls === 'TextButton' || cls === 'ImageButton')) ctx.hovers.push({ id: n.id, color: rgb01(n.rb.hoverColor) })
  if (n.rb.press && (cls === 'TextButton' || cls === 'ImageButton')) ctx.presses.push(n.id)

  n.children.forEach((id, i) => {
    const child = getNode(id)
    const built = buildNode(child, n, ctx, i)
    if (child.shadow && child.shadow.enabled && child.visible && child.type === 'vector') ctx.warnings.push(`${child.name}: vector shadows are not exported`)
    else if (child.shadow && child.shadow.enabled && child.visible) {
      if (!hasLayout(n)) {
        inst.k.push(buildShadow(child, built, false))
      } else if (built.p.AutomaticSize) {
        ctx.warnings.push(`${child.name}: shadows are skipped on hugging layers inside auto layout`)
      } else {
        const flex = built.k.filter(k => k.c === 'UIFlexItem')
        const holder = { c: 'Frame', n: cleanName(child.name) + 'Holder', p: { BackgroundTransparency: 1, BorderSizePixel: 0, Size: built.p.Size, LayoutOrder: built.p.LayoutOrder, ZIndex: built.p.ZIndex }, a: {}, k: flex.slice() }
        built.k = built.k.filter(k => k.c !== 'UIFlexItem')
        built.p.Position = RV.udim2(0, 0, 0, 0)
        built.p.Size = RV.udim2(1, 0, 1, 0)
        delete built.p.AnchorPoint
        holder.k.push(buildShadow(child, built, true), built)
        inst.k.push(holder)
        return
      }
    }
    inst.k.push(built)
  })
  return inst
}

function buildShadow(n, built, relative) {
  const sh = n.shadow
  const p = built.p
  const isText = n.type === 'text'
  const props = {
    BorderSizePixel: 0,
    ZIndex: p.ZIndex - 1,
    LayoutOrder: p.LayoutOrder,
    BackgroundColor3: RV.color(sh.color),
    BackgroundTransparency: isText ? 1 : round(1 - sh.alpha * 0.85 * n.opacity, 3),
  }
  if (p.AnchorPoint) props.AnchorPoint = p.AnchorPoint
  if (p.Rotation) props.Rotation = p.Rotation
  if (p.Visible === false) props.Visible = false
  const pos = relative ? [0, 0, 0, 0] : p.Position.v.slice()
  const size = relative ? [1, 0, 1, 0] : p.Size.v.slice()
  pos[1] += sh.x - sh.spread
  pos[3] += sh.y - sh.spread
  size[1] += sh.spread * 2
  size[3] += sh.spread * 2
  props.Position = { t: 'UDim2', v: pos }
  props.Size = { t: 'UDim2', v: size }
  const kids = []
  if (isText) {
    for (const key of ['Text', 'FontFace', 'TextSize', 'TextXAlignment', 'TextYAlignment', 'TextWrapped', 'LineHeight', 'TextScaled', 'AutomaticSize']) if (p[key] !== undefined) props[key] = p[key]
    props.TextColor3 = RV.color(sh.color)
    props.TextTransparency = round(1 - sh.alpha * n.text.alpha * n.opacity, 3)
  } else {
    const corner = built.k.find(k => k.c === 'UICorner')
    if (corner) kids.push({ c: 'UICorner', n: 'UICorner', p: { CornerRadius: corner.p.CornerRadius.v[0] ? corner.p.CornerRadius : RV.udim(0, corner.p.CornerRadius.v[1] + sh.spread) } })
    if (sh.blur > 0) kids.push({ c: 'UIStroke', n: 'Softness', p: { Color: RV.color(sh.color), Thickness: Math.max(1, round(sh.blur / 2, 1)), Transparency: round(1 - sh.alpha * 0.35 * n.opacity, 3) } })
  }
  return { c: isText ? 'TextLabel' : 'Frame', n: cleanName(n.name) + 'Shadow', p: props, a: {}, k: kids }
}

//--//Script//--
function luaList(items, fmt) {
  if (!items.length) return '{}'
  return '{\n' + items.map(i => '\t' + fmt(i) + ',').join('\n') + '\n}'
}

function behaviorScript(ctx, autoScale) {
  const actions = luaList(ctx.behaviors, b => `{id = "${b.id}", action = "${b.action}", target = "${b.target}", anim = "${b.anim}"}`)
  const hovers = luaList(ctx.hovers, h => `{id = "${h.id}", color = Color3.new(${h.color.join(', ')})}`)
  const presses = luaList(ctx.presses, p => `"${p}"`)
  const scale = autoScale ? `{id = "${autoScale.id}", width = ${autoScale.w}, height = ${autoScale.h}}` : 'nil'
  return `--//Services//--
local TweenService = game:GetService("TweenService")
local Workspace = game:GetService("Workspace")

--//Config//--
local ACTIONS = ${actions}
local HOVERS = ${hovers}
local PRESSES = ${presses}
local AUTO_SCALE = ${scale}
local POP_INFO = TweenInfo.new(0.22, Enum.EasingStyle.Back, Enum.EasingDirection.Out)
local CLOSE_INFO = TweenInfo.new(0.16, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
local QUICK_INFO = TweenInfo.new(0.12, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)

--//References//--
local gui = script.Parent
local byId = {}
local homes = {}
for _, obj in gui:GetDescendants() do
	local id = obj:GetAttribute("NovaId")
	if id then
		byId[id] = obj
	end
end

--//Functions//--
local function scaleOf(obj, name)
	local scale = obj:FindFirstChild(name)
	if not scale then
		scale = Instance.new("UIScale")
		scale.Name = name
		scale.Parent = obj
	end
	return scale
end

local function show(obj, anim)
	obj.Visible = true
	if anim == "pop" then
		local scale = scaleOf(obj, "NovaPop")
		scale.Scale = 0.6
		TweenService:Create(scale, POP_INFO, {Scale = 1}):Play()
	elseif anim == "slide" then
		local home = homes[obj] or obj.Position
		homes[obj] = home
		obj.Position = home + UDim2.fromScale(0, 0.15)
		TweenService:Create(obj, POP_INFO, {Position = home}):Play()
	end
end

local function hide(obj, anim)
	if anim == "pop" then
		local tween = TweenService:Create(scaleOf(obj, "NovaPop"), CLOSE_INFO, {Scale = 0.6})
		tween.Completed:Once(function(state)
			if state == Enum.PlaybackState.Completed then
				obj.Visible = false
			end
		end)
		tween:Play()
	elseif anim == "slide" then
		local home = homes[obj] or obj.Position
		homes[obj] = home
		local tween = TweenService:Create(obj, CLOSE_INFO, {Position = home + UDim2.fromScale(0, 0.15)})
		tween.Completed:Once(function(state)
			if state == Enum.PlaybackState.Completed then
				obj.Visible = false
				obj.Position = home
			end
		end)
		tween:Play()
	else
		obj.Visible = false
	end
end

local function updateScale()
	local target = byId[AUTO_SCALE.id]
	local camera = Workspace.CurrentCamera
	if not target or not camera then
		return
	end
	local size = camera.ViewportSize
	scaleOf(target, "NovaScale").Scale = math.min(size.X / AUTO_SCALE.width, size.Y / AUTO_SCALE.height)
end

--//Connections//--
for _, info in ACTIONS do
	local button = byId[info.id]
	local target = byId[info.target]
	if button and target and button:IsA("GuiButton") then
		button.Activated:Connect(function()
			if info.action == "open" or (info.action == "toggle" and not target.Visible) then
				show(target, info.anim)
			else
				hide(target, info.anim)
			end
		end)
	end
end

for _, info in HOVERS do
	local button = byId[info.id]
	if button then
		local base = button.BackgroundColor3
		button.MouseEnter:Connect(function()
			TweenService:Create(button, QUICK_INFO, {BackgroundColor3 = info.color}):Play()
		end)
		button.MouseLeave:Connect(function()
			TweenService:Create(button, QUICK_INFO, {BackgroundColor3 = base}):Play()
		end)
	end
end

for _, id in PRESSES do
	local button = byId[id]
	if button and button:IsA("GuiButton") then
		local scale = scaleOf(button, "NovaPress")
		button.MouseButton1Down:Connect(function()
			TweenService:Create(scale, QUICK_INFO, {Scale = 0.94}):Play()
		end)
		local function release()
			TweenService:Create(scale, QUICK_INFO, {Scale = 1}):Play()
		end
		button.MouseButton1Up:Connect(release)
		button.MouseLeave:Connect(release)
	end
end

if AUTO_SCALE then
	updateScale()
	Workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(updateScale)
	if Workspace.CurrentCamera then
		Workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(updateScale)
	end
end
`
}

//--//Luau//--
function luauScript(payloads) {
  const json = JSON.stringify(payloads.map(p => ({ sourceId: p.sourceId, gui: p.gui })))
  let eq = '='
  while (json.includes(']' + eq + ']')) eq += '='
  return `--//Services//--
local HttpService = game:GetService("HttpService")
local StarterGui = game:GetService("StarterGui")

--//Config//--
local DATA = HttpService:JSONDecode([${eq}[${json}]${eq}])

--//Functions//--
local function decode(value)
	if type(value) ~= "table" then
		return value
	end
	local v = value.v
	if value.t == "Color3" then
		return Color3.new(v[1], v[2], v[3])
	elseif value.t == "UDim2" then
		return UDim2.new(v[1], v[2], v[3], v[4])
	elseif value.t == "UDim" then
		return UDim.new(v[1], v[2])
	elseif value.t == "Vector2" then
		return Vector2.new(v[1], v[2])
	elseif value.t == "Enum" then
		return Enum[value.e][value.v]
	elseif value.t == "Font" then
		return Font.new(value.family, Enum.FontWeight[value.weight], Enum.FontStyle[value.style])
	elseif value.t == "ColorSequence" then
		local points = {}
		for _, k in v do
			table.insert(points, ColorSequenceKeypoint.new(k[1], Color3.new(k[2], k[3], k[4])))
		end
		return ColorSequence.new(points)
	elseif value.t == "NumberSequence" then
		local points = {}
		for _, k in v do
			table.insert(points, NumberSequenceKeypoint.new(k[1], k[2]))
		end
		return NumberSequence.new(points)
	end
	return nil
end

local function build(node)
	local inst = Instance.new(node.c)
	inst.Name = node.n
	if node.src then
		pcall(function()
			inst.Source = node.src
		end)
	end
	for key, value in node.p or {} do
		local ok, err = pcall(function()
			inst[key] = decode(value)
		end)
		if not ok then
			warn("[Nova] " .. node.n .. "." .. key .. ": " .. tostring(err))
		end
	end
	for key, value in node.a or {} do
		inst:SetAttribute(key, value)
	end
	for _, child in node.k or {} do
		build(child).Parent = inst
	end
	return inst
end

--//Logic//--
for _, payload in DATA do
	for _, child in StarterGui:GetChildren() do
		if child:GetAttribute("NovaSource") == payload.sourceId then
			child.Parent = nil
		end
	end
	build(payload.gui).Parent = StarterGui
end
print("[Nova] Built " .. #DATA .. " ScreenGui(s) in StarterGui")
`
}
