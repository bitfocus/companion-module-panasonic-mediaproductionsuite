# companion-module-panasonic-mps

Bitfocus Companion module for controlling **Panasonic Media Production Suite** Auto Framing, Auto Tracking, and Video Mixer plugins.

See [HELP.md](./companion/HELP.md) and [LICENSE](./LICENSE)



## Features

This module provides comprehensive control of the Panasonic Media Production Suite:

### Auto Framing Plugin (Port 1338)
- **Framing Control** - Enable and start/stop
- **FramingState** - Per-camera polling with a configurable Action interval
- **Target Selection** - Person ID slots/direct IDs and left/right next target
- **Tracking Settings** - Direct values and one-step control, auto zoom, face search
- **Presets** - Advanced presets and target frames

### Auto Tracking Plugin (Port 1337)
- **Tracking Control** - Camera control and tracking start/stop
- **Crop Tracking** - Per-color crop, face, angle, and output controls
- **Output Selection** - SDI, NDI, and IP2 Full/Crop

### Video Mixer Plugin (Port 1337)
- **PGM Control** - Select program cell (1-14)
- **DSK Effects** - Enable/disable downstream key
- **Audio and state** - Set or step audio volume, and explicitly poll mixer state

### Actions
The module registers 32 operation-level Actions: 17 Auto Tracking, 11 Auto Framing, and four Video Mixer Actions. Each display name starts with `【AutoTracking】`, `【AutoFraming】`, or `【VideoMixer】`; Service and Command selectors are not exposed.

### Feedbacks
Auto Framing, Auto Tracking, Crop, and Video Mixer state feedbacks, including Sample-compatible IDs.

### Variables
- Camera states for Auto Framing and Auto Tracking, including `cam{N}_auto_tracking_*` aliases for cameras 1-10
- Video Mixer configuration

### Presets (102)
Sample-compatible controls and Auto Tracking, Auto Framing, and Video Mixer additions. Each preset invokes its corresponding operation-level Action.

## API Coverage

### Auto Framing Plugin (11 commands)
FramingEnable, FramingStartStop, FramingState, TargetID, NextTarget, TrackingControl, AutoFaceSearch, Preset, TargetFrame, AutoZoom

### Auto Tracking Plugin (16 commands)
CameraControl, Tracking, Angle, TargetFace, AutoFaceSearch, Preset, CropFunction, CropStartStop, CropAngle, CropTargetFace, CropAutoFaceSearch, CropAdjust, CropOutput, SDIOutputSelect, NDIOutputSelect, IP2OutputSelect

### Video Mixer Plugin (2 commands)
SPGM, SDSK


## Compatibility

- **Companion**: v3.0+
- **Companion module runtime**: Node 26 (provided by Companion)
- **Local build/test engine**: Node.js `>=18.0.0` as declared in `package.json`; verified with v26.13.1
- **Panasonic Software**: Media Production Suite with Auto Framing, Auto Tracking, and Video Mixer Plugins

## License

MIT
