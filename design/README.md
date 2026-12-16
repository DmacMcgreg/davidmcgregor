# How the home page media was made

Three pieces of motion on the home page, all in `public/media/`. Each is a set of WebP files plus a
`manifest.json`; the code in `src/components/motion/` plays them.

| Piece | Where | Made with | Files |
|---|---|---|---|
| Brass agent-graph sculpture | Hero, right half | Blender turntable | `sculpture/` 72 frames, desktop 820 px and phone 480 px |
| Four disciplines film | Practice section, pinned | Nano Banana 3 stills + Omni transitions | `practice/` 183 frames, desktop 1600×900 and phone 640×655 |
| Writer's desk at night | Contact section | One Nano Banana 3 image split into layers | `contact/` room, desk and papers, desktop and phone |

Images and videos come from Google Flow through the `gflow` CLI: images with Nano Banana 3
(`--model nano3 --aspect 16:9`), videos with Omni (`--model omni-1.2-flash`).

## Sculpture (hero)

`design/blender/sculpture.py` builds the piece: brass nodes on a jittered sphere, rods to
neighbouring nodes, a glass sphere with a warm core, two orbiting rings. The film is transparent,
so the page's marble shader shows around it.

```bash
USE_METAL=1 blender -b --factory-startup --python-exit-code 1 -P design/blender/sculpture.py -- out/turn turn 1000 64 0 72
USE_METAL=1 blender -b --factory-startup --python-exit-code 1 -P design/blender/sculpture.py -- out/still still 1600 160 6
```

Frames were encoded with `cwebp -q 70 -alpha_q 70 -m 6`, resized to 820 px (desktop) and 480 px
(phone). The poster is the 1600 px still of frame 6. The page holds on the poster until half the
frames are in, then turns from frame 6.

## Four disciplines film (practice)

Four keyframe stills in one studio style, then three Omni transitions between them, each with a
start and an end frame.

Shared still style: "Editorial still-life photograph in a dark navy studio: deep navy to near-black
blue background, a single warm brass-gold key light from the upper left, cream paper accents, subtle
gold-ink marbling motifs, light haze, 50mm lens, shallow depth of field, rich deep shadows, premium
magazine quality. The subject sits in the right 60 percent of the frame; the left 40 percent falls
off into deep navy darkness with nothing in it. No text, no letters, no numbers, no logos, no
people, no screens."

| Key | Subject | Prompt (before the shared style) |
|---|---|---|
| K1 | Agent Workflows | i2i from the Blender still: "Use the brass-and-glass sculpture from the reference image as the subject, keeping its design … floats on the right side of the frame just above a dark navy surface, mid-turn, rings in motion." |
| K2 | Context Engineering | "neat stacks of cream manuscripts and index cards, bound together by fine taut gold threads that link one stack to the next like a network, a small glass inkwell, a sheet of paper with gold-ink marbling" |
| K3 | AI Development | "a fountain pen writing on a sheet of cream paper; the wet ink lifts off the page as thin luminous gold lines that rise and assemble into a precise floating schematic of connected nodes and boxes" |
| K4 | Evals & Infrastructure | "precise brass measuring instruments, a vernier caliper, a small balance scale and a round dial gauge, arranged around a softly glowing glass sphere" |

Transitions: `gflow video i2v --model omni-1.2-flash --initial-frame Kn --end-frame Kn+1
--duration 6 --aspect 16:9 --resolution 720p`, then `gflow video upscale <id> --scale 1080p`.
Each prompt starts "One continuous, seamless shot in a dark navy studio, warm brass key light from
the upper left, soft haze, shallow depth of field. Smooth, slow, elegant motion." and describes the
morph: rods unwinding into the threads that tie the manuscripts; the threads drawing into the
pen's ink, which rises as the schematic; the schematic condensing into the glass sphere as the
instruments slide in.

`design/film/encode.py` turns the three videos into the frame sets. It keeps frames at equal steps
of visual change rather than time, so fast moments keep every frame and settling moments keep
few; scrolling then shows about the same change per pixel. Phones get the right 55% of each frame,
where the subjects are, and the page pans that crop per chapter.

## Writer's desk (contact)

One 16:9 Nano Banana 3 image (a writer's desk at night by an arched window, a brass lamp, floating
sheets of paper, the left 45% left empty for the form), split with `gflow image layers` into the
room, the desk, the lamp, the notebook and the floating papers. The layer tool returned the
notebook enlarged and off-centre; it was put back by template matching against the source image.
The desk, lamp and notebook are merged into one plane so nothing slides across the desk; the room,
desk and papers move at depths 0.12, 0.45 and 1.0 with scroll and pointer. Phones get the right part
of the image.
