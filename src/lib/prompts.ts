/**
 * Prompt reference library.
 *
 * Seedance responds well to explicit cinematography language. These are the
 * terms the model was trained to recognise; clicking one appends it to the
 * prompt. Grouped the way a shot actually gets described: subject, then camera,
 * then lens, then light, then grade.
 */

export interface PromptGroup {
  id: string;
  title: string;
  note: string;
  terms: { term: string; hint?: string }[];
}

export const PROMPT_LIBRARY: PromptGroup[] = [
  {
    id: "camera-move",
    title: "Camera movement",
    note: "Pick one primary move. Stacking three moves in one prompt is the most common cause of incoherent motion.",
    terms: [
      { term: "slow dolly in", hint: "Camera physically advances toward the subject." },
      { term: "dolly out", hint: "Pulls back to reveal context." },
      { term: "truck left", hint: "Lateral slide, camera stays parallel." },
      { term: "truck right" },
      { term: "crane up", hint: "Rises vertically; good for reveals." },
      { term: "crane down" },
      { term: "orbit around the subject", hint: "Arc shot. Needs a clear single subject." },
      { term: "handheld follow", hint: "Adds organic shake; reads as documentary." },
      { term: "steadicam tracking shot" },
      { term: "whip pan", hint: "Fast rotational blur; use as a transition." },
      { term: "push in on the face" },
      { term: "static locked-off shot", hint: "Pair with the Lock camera toggle." },
      { term: "aerial drone shot descending" },
      { term: "FPV drone flythrough" },
    ],
  },
  {
    id: "shot-size",
    title: "Shot size & framing",
    note: "State the framing explicitly. Without it the model tends to default to a medium shot.",
    terms: [
      { term: "extreme close-up" },
      { term: "close-up" },
      { term: "medium close-up" },
      { term: "medium shot" },
      { term: "wide shot" },
      { term: "extreme wide establishing shot" },
      { term: "over-the-shoulder shot" },
      { term: "low angle looking up", hint: "Reads as powerful or imposing." },
      { term: "high angle looking down", hint: "Reads as vulnerable or small." },
      { term: "dutch angle", hint: "Tilted horizon; unease." },
      { term: "top-down overhead shot" },
      { term: "profile shot" },
    ],
  },
  {
    id: "lens",
    title: "Lens & optics",
    note: "Focal length changes perceived distance and distortion more than any other single term.",
    terms: [
      { term: "shot on 24mm wide lens", hint: "Exaggerates depth and movement." },
      { term: "shot on 50mm lens", hint: "Closest to human vision." },
      { term: "shot on 85mm portrait lens", hint: "Compresses features flatteringly." },
      { term: "shot on 135mm telephoto", hint: "Strong background compression." },
      { term: "shallow depth of field", hint: "Blurred background; isolates subject." },
      { term: "deep focus" },
      { term: "anamorphic lens flare" },
      { term: "macro detail" },
      { term: "rack focus from foreground to background" },
      { term: "fisheye distortion" },
      { term: "subtle lens breathing" },
    ],
  },
  {
    id: "lighting",
    title: "Lighting",
    note: "Naming a light direction and quality is the fastest way to lift perceived production value.",
    terms: [
      { term: "golden hour backlight" },
      { term: "soft diffused window light" },
      { term: "hard directional key light" },
      { term: "rim lighting separating subject from background" },
      { term: "high-key lighting", hint: "Bright, low contrast, commercial." },
      { term: "low-key chiaroscuro lighting", hint: "Deep shadows, dramatic." },
      { term: "practical lights in frame" },
      { term: "neon signage glow" },
      { term: "overcast diffused daylight" },
      { term: "candlelit warm flicker" },
      { term: "moonlit blue ambience" },
      { term: "volumetric god rays through haze" },
    ],
  },
  {
    id: "look",
    title: "Film stock & grade",
    note: "One grade term is plenty. Two conflicting ones muddy the output.",
    terms: [
      { term: "shot on 35mm film, natural grain" },
      { term: "shot on 16mm, heavy grain" },
      { term: "cinematic teal and orange grade" },
      { term: "desaturated muted palette" },
      { term: "high contrast black and white" },
      { term: "warm nostalgic Kodak Portra tones" },
      { term: "cold clinical blue grade" },
      { term: "vibrant saturated commercial look" },
      { term: "bleach bypass" },
      { term: "VHS analogue artefacts" },
      { term: "IMAX large format clarity" },
    ],
  },
  {
    id: "motion",
    title: "Subject motion & pacing",
    note: "Seedance 2.x reads timing cues. Describe what changes over the clip, not just the still image.",
    terms: [
      { term: "slow motion at 120fps" },
      { term: "real-time natural pacing" },
      { term: "time-lapse of clouds moving" },
      { term: "hair and fabric moving in the wind" },
      { term: "subject turns to face the camera" },
      { term: "subject walks toward camera and stops" },
      { term: "liquid pouring in slow motion" },
      { term: "steam rising gently" },
      { term: "crowd moving in the background" },
      { term: "gradual smile forming" },
    ],
  },
  {
    id: "audio",
    title: "Audio direction",
    note: "Only affects models with native audio (Seedance 2.x with Generate audio on).",
    terms: [
      { term: "ambient room tone" },
      { term: "natural foley footsteps" },
      { term: "distant city traffic hum" },
      { term: "gentle wind and rustling leaves" },
      { term: "ocean waves in the background" },
      { term: "soft piano underscore" },
      { term: "no music, diegetic sound only" },
      { term: "character says: \"\"", hint: "Put the exact line in the quotes for lip-synced dialogue." },
    ],
  },
  {
    id: "reference",
    title: "Reference-mode phrasing",
    note: "In reference-to-video, tell the model what each reference is for. Say @1, @2 to index your uploads in order.",
    terms: [
      { term: "keep the character in @1 consistent throughout" },
      { term: "use the outfit from @2" },
      { term: "place the subject from @1 into the environment from @2" },
      { term: "match the colour grade of @3" },
      { term: "maintain the same face and hairstyle across the shot" },
      { term: "adopt the art style of the reference image" },
      { term: "preserve the product label exactly as shown" },
    ],
  },
];

export interface PromptRecipe {
  title: string;
  useCase: string;
  mode: string;
  prompt: string;
}

/** Full worked examples. These are the fastest way to see the format that works. */
export const RECIPES: PromptRecipe[] = [
  {
    title: "Product hero shot",
    useCase: "E-commerce / ad b-roll",
    mode: "Text to video",
    prompt:
      "A matte black wireless headphone rests on a polished concrete surface. Slow dolly in, medium close-up, shot on 85mm lens with shallow depth of field. Soft diffused window light from the left with a subtle rim light separating the product from the dark background. Fine dust particles drift through the light. Cinematic teal and orange grade, shot on 35mm film with natural grain. Ambient room tone, no music.",
  },
  {
    title: "Character consistency across shots",
    useCase: "Narrative / series work",
    mode: "Reference to video",
    prompt:
      "Keep the character in @1 consistent throughout. She walks slowly through a rain-soaked neon-lit alley at night, then turns to face the camera. Medium shot, steadicam tracking shot, 50mm lens. Neon signage glow with practical lights in frame, low-key chiaroscuro lighting. Desaturated muted palette. Natural foley footsteps on wet ground, distant city traffic hum.",
  },
  {
    title: "Still photo to living moment",
    useCase: "Photo animation",
    mode: "Image to video",
    prompt:
      "Bring this still to life with subtle, believable motion. Hair and fabric moving gently in the wind, gradual smile forming, eyes blinking naturally. Static locked-off shot with very slight handheld drift. Preserve the existing lighting and colour exactly. Real-time natural pacing. Ambient room tone.",
  },
  {
    title: "Landscape establishing shot",
    useCase: "Documentary / opener",
    mode: "Text to video",
    prompt:
      "Extreme wide establishing shot of a mist-filled valley at dawn, layered ridgelines fading into haze. Aerial drone shot descending slowly toward the treeline. Golden hour backlight with volumetric god rays through the mist. Shot on 24mm wide lens, deep focus, IMAX large format clarity. Time-lapse of clouds moving across the peaks. Gentle wind and rustling leaves.",
  },
  {
    title: "Talking-head dialogue",
    useCase: "Explainer / avatar",
    mode: "Image to video",
    prompt:
      'Medium close-up, static locked-off shot, 85mm portrait lens with shallow depth of field. Soft diffused key light from camera-left, subtle rim lighting. The subject looks directly at the camera and speaks naturally with relaxed expression. Character says: "The results came back this morning, and they changed everything." Clean ambient room tone, no music, diegetic sound only.',
  },
  {
    title: "Place a product in a new scene",
    useCase: "Compositing without a shoot",
    mode: "Reference to video",
    prompt:
      "Place the subject from @1 into the environment from @2. Preserve the product label exactly as shown. Slow orbit around the subject, medium shot, 50mm lens. Match the colour grade of @2. Soft diffused daylight with practical lights in frame. Shallow depth of field. Ambient room tone.",
  },
];

export const NEGATIVE_PRESETS: { label: string; value: string }[] = [
  {
    label: "General quality",
    value: "blurry, low resolution, distorted, watermark, text overlay, jpeg artifacts",
  },
  {
    label: "Anatomy",
    value: "extra fingers, deformed hands, malformed limbs, distorted face, warped features",
  },
  {
    label: "Motion",
    value: "jittery motion, flickering, morphing, warping, unstable camera, frame stutter",
  },
  {
    label: "Style",
    value: "cartoon, anime, illustration, 3d render, video game graphics, oversaturated",
  },
];
