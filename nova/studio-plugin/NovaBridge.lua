--//Services//--
local HttpService = game:GetService("HttpService")
local StarterGui = game:GetService("StarterGui")
local ChangeHistoryService = game:GetService("ChangeHistoryService")
local Selection = game:GetService("Selection")
local AssetService = game:GetService("AssetService")
local RunService = game:GetService("RunService")

if RunService:IsRunning() then
	return
end

--//Config//--
local BRIDGE = "http://127.0.0.1:34872"
local SETTING_CONNECTED = "NovaConnected"
local SETTING_IMAGES = "NovaImageIds"
local ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

--//Variables//--
local toolbar = plugin:CreateToolbar("Nova")
local connectButton = toolbar:CreateButton("NovaConnect", "Receive UI from the Nova app straight into StarterGui", "rbxasset://textures/StudioToolbox/AssetPreview/rating_small.png", "Connect")
connectButton.ClickableWhenViewportHidden = true

local connected = plugin:GetSetting(SETTING_CONNECTED) ~= false
local imageIds = plugin:GetSetting(SETTING_IMAGES) or {}
local previews = {}
local session = 0
local online = nil
local lastFailure = nil
local lookup = {}
for i = 1, #ALPHABET do
	lookup[string.byte(ALPHABET, i)] = i - 1
end

--//Functions//--
local function say(message)
	print("[Nova] " .. message)
end

local function setOnline(state)
	if online == state then
		return
	end
	online = state
	if state then
		say("Connected to the Nova app. Designs you send will appear in StarterGui.")
	else
		say("Waiting for the Nova app (open it, or run npm run bridge)...")
	end
end

local function base64ToBuffer(text)
	local length = #text
	local padding = 0
	if string.sub(text, -2) == "==" then
		padding = 2
	elseif string.sub(text, -1) == "=" then
		padding = 1
	end
	local size = (length // 4) * 3 - padding
	local out = buffer.create(size)
	local o = 0
	for i = 1, length, 4 do
		local a, b, c, d = string.byte(text, i, i + 3)
		local n = bit32.lshift(lookup[a] or 0, 18) + bit32.lshift(lookup[b] or 0, 12) + bit32.lshift(lookup[c] or 0, 6) + (lookup[d] or 0)
		if o < size then
			buffer.writeu8(out, o, bit32.rshift(n, 16))
		end
		if o + 1 < size then
			buffer.writeu8(out, o + 1, bit32.band(bit32.rshift(n, 8), 255))
		end
		if o + 2 < size then
			buffer.writeu8(out, o + 2, bit32.band(n, 255))
		end
		o += 3
		if i % 200000 == 1 and i > 1 then
			task.wait()
		end
	end
	return out
end

local function decode(value)
	if type(value) ~= "table" then
		return value
	end
	local kind = value.t
	local v = value.v
	if kind == "Color3" then
		return Color3.new(v[1], v[2], v[3])
	elseif kind == "UDim2" then
		return UDim2.new(v[1], v[2], v[3], v[4])
	elseif kind == "UDim" then
		return UDim.new(v[1], v[2])
	elseif kind == "Vector2" then
		return Vector2.new(v[1], v[2])
	elseif kind == "Enum" then
		return Enum[value.e][value.v]
	elseif kind == "Font" then
		return Font.new(value.family, Enum.FontWeight[value.weight], Enum.FontStyle[value.style])
	elseif kind == "ColorSequence" then
		local points = {}
		for _, k in v do
			table.insert(points, ColorSequenceKeypoint.new(k[1], Color3.new(k[2], k[3], k[4])))
		end
		return ColorSequence.new(points)
	elseif kind == "NumberSequence" then
		local points = {}
		for _, k in v do
			table.insert(points, NumberSequenceKeypoint.new(k[1], k[2]))
		end
		return NumberSequence.new(points)
	end
	return nil
end

local function makeEditable(image)
	if previews[image.hash] then
		return previews[image.hash]
	end
	local ok, editable = pcall(function()
		local size = Vector2.new(image.w, image.h)
		local result = AssetService:CreateEditableImage({ Size = size })
		result:WritePixelsBuffer(Vector2.zero, size, base64ToBuffer(image.data))
		return result
	end)
	if not ok then
		warn("[Nova] Could not preview an image: " .. tostring(editable))
		return nil
	end
	previews[image.hash] = editable
	return editable
end

local function prepareImages(images, live)
	local result = {}
	for _, image in images or {} do
		local known = imageIds[image.hash]
		if known then
			result[image.hash] = known
			continue
		end
		local editable = makeEditable(image)
		if editable and not live then
			local ok, status, assetId = pcall(function()
				return AssetService:CreateAssetAsync(editable, Enum.AssetType.Image, { Name = "Nova image " .. image.hash, Description = "Uploaded by Nova" })
			end)
			if ok and status == Enum.CreateAssetResult.Success and assetId then
				imageIds[image.hash] = assetId
				plugin:SetSetting(SETTING_IMAGES, imageIds)
				result[image.hash] = assetId
				say("Uploaded image " .. image.hash .. " as rbxassetid://" .. assetId)
				continue
			elseif ok then
				warn("[Nova] Image upload did not finish (" .. tostring(status) .. "). Showing a preview for now.")
			else
				warn("[Nova] Image upload failed: " .. tostring(status) .. ". Showing a preview for now.")
			end
		end
		result[image.hash] = editable
	end
	return result
end

local function build(node, images)
	local ok, inst = pcall(Instance.new, node.c)
	if not ok then
		warn("[Nova] Unknown class " .. tostring(node.c) .. ", using Frame")
		inst = Instance.new("Frame")
	end
	inst.Name = node.n
	if node.src then
		local good, err = pcall(function()
			inst.Source = node.src
		end)
		if not good then
			warn("[Nova] Could not write script source: " .. tostring(err))
		end
	end
	for key, value in node.p or {} do
		local good, err = pcall(function()
			inst[key] = decode(value)
		end)
		if not good then
			warn(string.format("[Nova] %s.%s: %s", node.n, key, tostring(err)))
		end
	end
	for key, value in node.a or {} do
		inst:SetAttribute(key, value)
	end
	if node.img then
		local image = images[node.img]
		if type(image) == "number" then
			inst.Image = "rbxassetid://" .. image
		elseif image then
			pcall(function()
				inst.ImageContent = Content.fromObject(image)
			end)
		end
	end
	for _, child in node.k or {} do
		build(child, images).Parent = inst
	end
	return inst
end

local function findExisting(sourceId)
	for _, child in StarterGui:GetChildren() do
		if child:GetAttribute("NovaSource") == sourceId then
			return child
		end
	end
	return nil
end

local function apply(payload, live)
	local images = prepareImages(payload.images, live)
	local gui = build(payload.gui, images)
	local recording = ChangeHistoryService:TryBeginRecording("Nova: " .. payload.name)
	local old = findExisting(payload.sourceId)
	if old then
		gui.Enabled = old.Enabled
		old.Parent = nil
	end
	gui.Parent = StarterGui
	if recording then
		ChangeHistoryService:FinishRecording(recording, Enum.FinishRecordingOperation.Commit)
	end
	if not live then
		Selection:Set({ gui })
		say(string.format("%s %s in StarterGui", old and "Updated" or "Added", payload.name))
	end
end

local function listen(id)
	local since = 0
	local waitTime = 2
	while connected and session == id do
		local ok, response = pcall(function()
			return HttpService:RequestAsync({ Url = BRIDGE .. "/pull?since=" .. since, Method = "GET" })
		end)
		if not (connected and session == id) then
			break
		end
		if ok and response.Success then
			waitTime = 2
			lastFailure = nil
			setOnline(true)
			local decoded, data = pcall(HttpService.JSONDecode, HttpService, response.Body)
			if decoded then
				for _, item in data.items or {} do
					for _, payload in item.payloads or {} do
						local good, err = pcall(apply, payload, item.live)
						if not good then
							warn("[Nova] Could not build " .. tostring(payload.name) .. ": " .. tostring(err))
						end
					end
				end
				since = data.version or since
			end
		else
			setOnline(false)
			local reason = ok and ("status " .. tostring(response.StatusCode)) or tostring(response)
			if reason ~= lastFailure then
				lastFailure = reason
				if not ok and string.find(string.lower(reason), "enabled") then
					warn("[Nova] Studio is blocking HTTP requests. Turn on Game Settings > Security > Allow HTTP Requests, or accept the plugin permission prompt.")
				elseif not ok and string.find(string.lower(reason), "permission") then
					warn("[Nova] The Nova plugin needs permission to reach 127.0.0.1. Open the Plugins tab, Manage Plugins, and allow HTTP for Nova.")
				end
			end
			task.wait(waitTime)
			waitTime = math.min(waitTime + 1, 6)
		end
	end
end

local function setConnected(state)
	connected = state
	plugin:SetSetting(SETTING_CONNECTED, state)
	connectButton:SetActive(state)
	session += 1
	online = nil
	if state then
		task.spawn(listen, session)
	else
		say("Disconnected. Click Connect in the Plugins tab to listen again.")
	end
end

--//Connections//--
connectButton.Click:Connect(function()
	setConnected(not connected)
end)

plugin.Unloading:Connect(function()
	connected = false
	session += 1
end)

setConnected(connected)
