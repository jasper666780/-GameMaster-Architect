# Texture & Material Prompt Library

Reusable prompts for AI texture and material tools. Tool choice, resolution and engine settings are in `references/specialists/textures-materials.md`.

**How to use:**
1. Pick the closest prompt type below.
2. Replace every `<...>` placeholder. Use the project's style words and material palette.
3. For model texturing, fill the prompt from the handoff record (`templates/asset-handoff-template.md`).
4. Adjust phrasing for the tool (see "Tool notes").
5. Give the user the final prompt in a code block with the recommended settings. Say clearly that nothing has been generated until they run it.

---

## Master template

```
<Material/surface>, <art style>, <color palette>, <surface details and real-world scale>, <map type or full PBR set>, flat even lighting, no baked shadows or highlights, <seamless tileable | mapped to the model>, <resolution>
```

## PBR material set

Use with tools that output several maps at once.
```
<Material>, <style>, <colors>, <details with sizes>, full PBR material set (base color, normal, roughness, metallic, ambient occlusion), flat even lighting, no baked shadows, seamless tileable, <resolution>
```
- **Example:** `Mossy cobblestone ground, realistic, dark grey stones with green moss in the gaps, irregular rounded stones 15 to 25 cm across, slightly damp, full PBR material set, top-down view, flat even lighting, no baked shadows, seamless tileable, 2048 x 2048`

## Base color / albedo

```
<Material>, <style>, <colors>, <details>, base color only, flat even lighting, no shadows, no highlights, no ambient occlusion, no reflections, top-down orthographic view, <seamless tileable>, <resolution>
```
- **Example:** `Weathered oak planks, realistic, warm mid-brown with grey sun-bleached edges, planks 20 cm wide with visible grain and a few knots, base color only, flat even lighting, no shadows, no highlights, no ambient occlusion, top-down orthographic view, seamless tileable, 2048 x 2048`

## Normal maps

Derive normal maps from the base color or height with the tool's PBR or Image to Material feature. Do not ask a general image generator to paint a normal map. Describe what the bumps should be:
```
Surface relief for <material>: <which features are raised or recessed and how deep>. Fine detail <strength>. Export normal map in <OpenGL (Y+) | DirectX (Y-)> format.
```
- **Example:** `Surface relief for cobblestone: stones raised, deep gaps between stones, moss slightly raised and soft, small chips on stone edges. Fine detail medium. Export normal map in OpenGL (Y+) format.`

## Roughness maps

Describe roughness per area for the tool's PBR generator (white = rough/matte, black = smooth/glossy):
```
Roughness for <material>: <area> <low|medium|high> roughness, <area> <low|medium|high> roughness, <wear pattern>.
```
- **Example:** `Roughness for a sword: polished steel blade low roughness with rougher scratches along the edge, brass crossguard medium roughness, leather grip high roughness, worn grip area slightly smoother.`

## Metallic maps

Metallic is almost always pure white (metal) or pure black (non-metal):
```
Metallic for <asset>: metal parts <list> fully metallic; non-metal parts <list> not metallic; <rust/paint/dirt> on metal is not metallic.
```
- **Example:** `Metallic for a sword: blade and crossguard fully metallic; leather grip and wooden pommel core not metallic; rust spots on the blade not metallic.`

## Stylized and hand-painted

```
Hand-painted stylized <material>, <colors>, painted edge highlights, soft visible brush strokes, simplified shapes, low detail for readability at <camera distance>, flat lighting, no photographic detail, <seamless tileable | mapped to the model>, <resolution>
```
- **Example (tileable):** `Hand-painted stylized wooden planks, warm browns and orange highlights, painted edge highlights, soft visible brush strokes, simplified wood grain, low detail for readability from a top-down camera, flat lighting, no photographic detail, seamless tileable, 1024 x 1024`
- **Example (model):** `Hand-painted stylized treasure chest, warm brown wood, dark iron bands with painted highlights, gold padlock, soft visible brush strokes, simplified shapes, flat lighting, mapped to the model`

## Realistic materials

```
Realistic <material>, <colors>, <real-world details with sizes>, physically based, <wear and dirt level>, flat even lighting, no baked shadows or highlights, <seamless tileable | mapped to the model>, <resolution>
```
- **Example:** `Realistic brushed stainless steel, neutral grey, fine directional brushing lines, physically based, light fingerprints and small scratches, flat even lighting, no baked shadows or highlights, seamless tileable, 2048 x 2048`

## Seamless and tileable

Add these to any tileable prompt:
```
seamless tileable, edges match on all sides, even distribution of features, no unique focal features, no large stains or cracks, consistent lighting across the whole image, top-down orthographic view
```
- **Example:** `Sandy desert ground, realistic, pale warm beige, fine sand with small scattered pebbles 1 to 3 cm, gentle wind ripples, seamless tileable, edges match on all sides, even distribution of features, no unique focal features, consistent lighting, top-down orthographic view, 2048 x 2048`

## Model texturing from a handoff record

Build one clause per part from the handoff's "Parts and Materials" table:
```
<Asset>, <style>: <part 1> <material, color> (<metallic or non-metal>, <roughness>), <part 2> ..., <wear level>, flat even lighting, no baked shadows or highlights, mapped to the model
```
- **Example:** `Arming sword, realistic: steel blade with a fuller (metallic, low roughness, light scratches), brass crossguard (metallic, medium roughness), dark brown leather-wrapped grip (non-metal, high roughness), round brass pommel (metallic, medium roughness), light wear, flat even lighting, no baked shadows or highlights, mapped to the model`

---

## Tool notes

| Tool | Phrasing and settings |
|---|---|
| Tripo AI (texture tools) | Use the model-texturing prompt on the Tripo model. Turn PBR on if offered. Keep part names matching what is visible on the model. |
| Meshy (AI Texturing) | Upload the model (OBJ, FBX or GLB). Use the model-texturing prompt. Enable PBR and the remove-lighting option if available. |
| Polycam (AI Texture Generator) | Use short tileable prompts (material, style, colors, details). Check which maps it exports. |
| Substance 3D Sampler | Give it a base color image (from any source); use Image to Material to create the other maps; check tiling and adjust. |
| Any image generator | Use only the base color or stylized prompts; derive the other maps elsewhere. |
