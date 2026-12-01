# Panasonic Media Production Suite Module

This module provides control of Panasonic Media Production Suite plugins including:

- **Auto Framing Plugin** (Web API v1.11.1)
- **Auto Tracking Plugin** - Camera auto tracking control
- **Video Mixer Plugin** - Video switching, DSK, and volume control

## Configuration

- **IP Address**: The IP address of the PC running Media Production Suite
- **Auto Tracking Port**: Port for Auto Tracking Plugin API (default: 1337)
- **Auto Framing Port**: Port for Auto Framing Plugin API (default: 1338)
- **Video Mixer Port**: Port for Video Mixer Plugin API (default: 1337)
- Auto Framing and Auto Tracking state are polled only by their explicit per-camera `【AutoFraming】 FramingState Polling (Start/Stop)` and `【AutoTracking】 TrackingState Polling (Start/Stop)` Actions (100-60000ms, default 500ms); neither service has all-camera background state polling. Video Mixer polling is also explicit: `【VideoMixer】 VideoMixerState Polling (Start/Stop)` starts module-wide polling immediately and repeats at 100-60000ms (default 500ms). Polling stops on Stop, config update, or module destruction.

## Actions

The module registers the following 32 operation-level Actions. These are the names displayed in Companion; Service and Command selectors are not exposed.

Choice labels: `【AutoTracking】 Tracking Function (Enable/Disable)` and `【AutoTracking】 Crop Tracking Function (Enable/Disable)` use Enable/Disable; `【AutoTracking】 AutoFace Search (On/Off)`, `【AutoTracking】 Crop Y/G/MG AutoFace Search (On/Off)`, `【AutoFraming】 AutoFace Search (On/Off)`, and `【AutoFraming】 AutoZoom (On/Off)` use On/Off; the `【AutoTracking】 SDI Output Select (Full/Crop)`, `【AutoTracking】 NDI Output Select (Full/Crop)`, and `【AutoTracking】 IP2 Output Select (Full/Crop)` use Full/Crop. These are display-label changes only; option IDs, defaults, selected values, and callbacks are unchanged.

- **Auto Tracking (17)**
  - `【AutoTracking】 Tracking Function (Enable/Disable)`
  - `【AutoTracking】 Tracking (Start/Stop)`
  - `【AutoTracking】 Angle (Upper Body, Full Body, Full, Off)`
  - `【AutoTracking】 Target Face (Select/Clear)`
  - `【AutoTracking】 AutoFace Search (On/Off)`
  - `【AutoTracking】 Preset (Recall/Set/Clear)`
  - `【AutoTracking】 Crop Tracking Function (Enable/Disable)`
  - `【AutoTracking】 Crop Tracking (Start/Stop)`
  - `【AutoTracking】 Crop Y/G/MG Angle (Upper Body, Full Body, Full, Off)`
  - `【AutoTracking】 Crop Y/G/MG Target Face (Select/Clear)`
  - `【AutoTracking】 Crop Y/G/MG AutoFace Search (On/Off)`
  - `【AutoTracking】 Crop Adjust Select (Y/G/MG)`
  - `【AutoTracking】 Crop Output Select (Y/G/MG)`
  - `【AutoTracking】 SDI Output Select (Full/Crop)`
  - `【AutoTracking】 NDI Output Select (Full/Crop)`
  - `【AutoTracking】 IP2 Output Select (Full/Crop)`
  - `【AutoTracking】 TrackingState Polling (Start/Stop)`
- **Auto Framing (11)**
  - `【AutoFraming】 Framing Function (Enable/Disable)`
  - `【AutoFraming】 Framing (Start/Stop)`
  - `【AutoFraming】 FramingState Polling (Start/Stop)`
  - `【AutoFraming】 Target Select by ID`
  - `【AutoFraming】 Next Target (Left/Right)`
  - `【AutoFraming】 Tracking Parameters (Sensitivity, Pan/Tilt Speed, Zoom Speed)`
  - `【AutoFraming】 Tracking Parameters (Inc/Dec)`
  - `【AutoFraming】 AutoFace Search (On/Off)`
  - `【AutoFraming】 Advanced Preset (Recall/Set/Clear)`
  - `【AutoFraming】 Target Frame (Recall/Set/Clear)`
  - `【AutoFraming】 AutoZoom (On/Off)`
- **Video Mixer (4)**
  - `【VideoMixer】 Select PGM source`
  - `【VideoMixer】 DSK Control (On/Off)`
  - `【VideoMixer】 Audio Volume Controll`
  - `【VideoMixer】 VideoMixerState Polling (Start/Stop)`

## Auto Framing Action Descriptions

### Basic Controls

- **`【AutoFraming】 Framing Function (Enable/Disable)`** - Enable or disable Auto Framing for a camera
- **`【AutoFraming】 Framing (Start/Stop)`** - Start or stop framing
- **`【AutoFraming】 FramingState Polling (Start/Stop)`** - Poll one camera every 100-60000ms (default 500ms); stopped on module/config lifecycle changes

### Tracking Controls

- **`【AutoFraming】 Tracking Parameters (Sensitivity, Pan/Tilt Speed, Zoom Speed)`** - Select one parameter group and set its value (-2 to 2)
- **`【AutoFraming】 Tracking Parameters (Inc/Dec)`** - Increase or decrease one setting by one, clamped to -2..2; requires current FramingState
- **Auto Framing Presets** - Set Sensitivity, Pan/Tilt Speed, or Zoom Speed to -2..2; increment/decrement each value; recall Advanced Presets 2/3 and Target Frames 1/2/3; select Target ID slots 2/3
- **`【AutoFraming】 AutoFace Search (On/Off)`** - Enable or disable automatic face search
- **`【AutoFraming】 AutoZoom (On/Off)`** - Enable or disable automatic zoom

### Preset Management

- **`【AutoFraming】 Advanced Preset (Recall/Set/Clear)`** - Manage advanced presets (1-999)
- **`【AutoFraming】 Target Frame (Recall/Set/Clear)`** - Manage target frame presets (1-999)

### Target Selection

- **`【AutoFraming】 Target Select by ID`** - Select a detected person by slot 1-20 or direct ID/variable
- **`【AutoFraming】 Next Target (Left/Right)`** - Select the nearest detected person left/right using vertical overlap

For `【AutoFraming】 Target Select by ID`, `Target ID Source` retains `Person ID Slot (1-20)` and `Direct ID / Variable`. `Camera ID` is the always-visible TargetID control destination. When using a slot, the visible `Slot Data Source` choices are `Global Variable Slot (1-20)` and `Camera-specific Variable Slot (1-5)`; new Actions default to Camera-specific Variable Slot. Global Variable Slot reads the ID from the cached FramingState associated with `auto_framing_last_camera_id`; it does not evaluate the displayed Variable text as an expression. Camera-specific Variable Slot reads from `Reference Camera ID` (Camera 1-20, default 1). The reference and control IDs may match or differ. Empty or unavailable slots do not send a TargetID request. For saved Actions with `target_slot_source=framing_state` or no source option, the legacy `target_slot` (1-20) still reads the Action Camera ID's FramingState; this compatibility value and its numeric input are never shown in the picker. Direct ID / Variable sends to the control camera.

`【AutoFraming】 Next Target (Left/Right)` uses the existing `Camera ID` as the TargetID control destination. `FramingState Source` is `Control Camera` (default) or `Reference Camera`; the latter shows `Reference Camera ID` (Camera 1-20, default 1). The action gets the current selected person ID from Control Camera Status (`selected_id` when in its person list, otherwise in-list `target_id[0]`). Reference Camera mode finds the same ID in Reference Camera Status, compares positions from that matching box, and sends the chosen Left/Right TargetID to the control camera. When the IDs match, one Status response is shared; when they differ, both cameras are queried. If the matching reference person is absent, no request is sent. Global Latest Camera is not used. Saved `global_latest`, missing, or unrecognized source values fall back to Control Camera. A failed Status fetch or missing candidate sends no TargetID request.

## Auto Tracking Action Descriptions

- **`【AutoTracking】 Tracking Function (Enable/Disable)`** - Enable or disable the Auto Tracking function
- **`【AutoTracking】 Tracking (Start/Stop)`** - Start or stop tracking
- **`【AutoTracking】 Angle (Upper Body, Full Body, Full, Off)`** - Set camera angle mode
- **`【AutoTracking】 Target Face (Select/Clear)`** - Select a face by ID or clear the Auto Tracking face target
- **`【AutoTracking】 AutoFace Search (On/Off)`** - Enable or disable auto face search
- **`【AutoTracking】 Preset (Recall/Set/Clear)`** - Set, clear, or recall camera presets (1-100)
- **`【AutoTracking】 Crop Tracking Function (Enable/Disable)`** - Enable or disable crop output
- **`【AutoTracking】 Crop Tracking (Start/Stop)`** - Start or stop tracking for a selected crop target
- **`【AutoTracking】 Crop Y/G/MG Angle (Upper Body, Full Body, Full, Off)`** - Set angle mode for a selected crop target
- **`【AutoTracking】 Crop Y/G/MG Target Face (Select/Clear)`** - Select or clear the face target for a selected crop target
- **`【AutoTracking】 Crop Y/G/MG AutoFace Search (On/Off)`** - Enable or disable auto face search for a selected crop target
- **`【AutoTracking】 Crop Adjust Select (Y/G/MG)`** - Select the crop frame to adjust
- **`【AutoTracking】 Crop Output Select (Y/G/MG)`** - Select the crop output
- **`【AutoTracking】 SDI Output Select (Full/Crop)`**, **`【AutoTracking】 NDI Output Select (Full/Crop)`**, **`【AutoTracking】 IP2 Output Select (Full/Crop)`** - Select Full or Crop output for each interface
- **`【AutoTracking】 TrackingState Polling (Start/Stop)`** - Fetch CameraState then CropState for the selected camera immediately and at the configured interval (100-60000ms, default 500ms); Stop clears that camera's timer
- **Auto Tracking Presets** - Companion includes CropFunction ON/OFF, Crop START/STOP for Yellow/Green/Magenta, and Preset Recall 2/3 buttons. These invoke their corresponding public Actions.
- **Auto Framing Presets** - Companion includes Tracking Control values and steps, Advanced Preset Recall 2/3, Target Frame Recall 1/2/3, and Target ID slots 2/3.
- Additional presets cover Crop AutoFace Search On/Off per color, AutoTracking and per-color Crop Angle modes (Upper/Body/Full/Off), Crop Adjust and Crop Output per color, SDI/NDI/IP2 Full/Crop selection, and CameraState/CropState Polling Start/Stop. Poll Start uses camera 1 at 500ms.
- Crop Start/Stop button text and preset names identify the target as `(Y)`, `(G)`, or `(MG)` for Yellow, Green, and Magenta.

## Video Mixer Action Descriptions

- **`【VideoMixer】 Select PGM source`** - Switch PGM to a specific cell (1-14, where 13=A, 14=B)
- **`【VideoMixer】 DSK Control (On/Off)`** - Turn Down Stream Key on or off
- **`【VideoMixer】 Audio Volume Controll`** - Set an absolute volume from 0-100, or Inc/Dec by a step from 1-100 (default 1). Inc/Dec reads the current volume with QVOL before sending SCVL; changes are clamped to 0-100 and serialized for rotary input. `vm_volume` updates only after an SCVL ACK.
- **Video Mixer Audio Volume Presets** - The `VideoMixer Audio Volume Inc` and `VideoMixer Audio Volume Dec` presets adjust volume by one step.
- **`【VideoMixer】 VideoMixerState Polling (Start/Stop)`** - Start or stop module-wide Video Mixer state polling. Start fetches immediately, then repeats at `vm_polling_interval_ms` (100-60000ms, default 500ms); config updates and module destruction stop the timer.

## Feedbacks

The picker registers 23 Feedbacks without a group prefix. The previous 28 Old Feedback IDs are no longer registered. Reassign saved buttons to a corresponding remaining Feedback where available; several retired status checks have no replacement.

Camera-specific Feedbacks with Camera ID 0 follow the camera selected by the most recently executed Action; IDs 1-99 select a fixed camera.

### Auto Framing Feedbacks

| Feedback                             | True when                                                           | Options                   |
| ------------------------------------ | ------------------------------------------------------------------- | ------------------------- |
| **AutoFraming Enabled**              | `【AutoFraming】 Framing Function (Enable/Disable)` is enabled      | Camera ID 0-99, default 0 |
| **AutoFraming Running**              | `【AutoFraming】 Framing (Start/Stop)` is running                   | Camera ID 0-99, default 0 |
| **AutoFraming AutoFaceSearch**       | Auto Face Search is enabled                                         | Camera ID 0-99, default 0 |
| **AutoFraming AutoZoom**             | Auto Zoom is enabled                                                | Camera ID 0-99, default 0 |
| **AutoFraming FramingState Polling** | The selected camera's explicit FramingState polling timer is active | Camera ID 1-99, default 1 |

The four state Feedbacks read the selected camera's existing FramingState/Action state. Polling is started separately with `【AutoFraming】 FramingState Polling (Start/Stop)`. For legacy polling Feedback assignments without Camera ID, the most recent Action camera is used.

### Auto Tracking Feedbacks

| Feedback                                     | True when                                                                         | Options                                                                                                                 |
| -------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **AutoTracking Enabled**                     | `【AutoTracking】 Tracking Function (Enable/Disable)` is enabled (`connection=1`) | Camera ID 0-99, default 0; state: Enabled (On) / Disabled (Off)                                                         |
| **AutoTracking Running**                     | Tracking is running                                                               | Camera ID 0-99, default 0; state: Running (Start) / Stopped (Stop)                                                      |
| **AutoTracking AutoFaceSearch**              | Auto Face Search is enabled                                                       | Camera ID 0-99, default 0; state: On / Off                                                                              |
| **AutoTracking CropFunction**                | Crop Function is enabled                                                          | Camera ID 0-99, default 0; state: On / Off                                                                              |
| **AutoTracking Crop Running**                | The selected Crop target is running                                               | Camera ID 0-99, default 0; state: Running (Start) / Stopped (Stop); target: Any / Yellow / Green / Magenta, default Any |
| **AutoTracking Crop Yellow Running**         | Yellow Crop is running                                                            | Camera ID 0-99, default 0; state: Running (Start) / Stopped (Stop)                                                      |
| **AutoTracking Crop Green Running**          | Green Crop is running                                                             | Camera ID 0-99, default 0; state: Running (Start) / Stopped (Stop)                                                      |
| **AutoTracking Crop Magenta Running**        | Magenta Crop is running                                                           | Camera ID 0-99, default 0; state: Running (Start) / Stopped (Stop)                                                      |
| **AutoTracking Crop Yellow Stopped**         | Yellow Crop is stopped                                                            | Camera ID 0-99, default 0; default state: Stopped                                                                       |
| **AutoTracking Crop Green Stopped**          | Green Crop is stopped                                                             | Camera ID 0-99, default 0; default state: Stopped                                                                       |
| **AutoTracking Crop Magenta Stopped**        | Magenta Crop is stopped                                                           | Camera ID 0-99, default 0; default state: Stopped                                                                       |
| **AutoTracking Crop AutoFaceSearch**         | Auto Face Search is enabled for the selected Crop target                          | Camera ID 0-99, default 0; state: On / Off; target: Any / Yellow / Green / Magenta, default Any                         |
| **AutoTracking Crop AutoFaceSearch Yellow**  | Yellow Crop Auto Face Search is enabled                                           | Camera ID 0-99, default 0; state: On / Off                                                                              |
| **AutoTracking Crop AutoFaceSearch Green**   | Green Crop Auto Face Search is enabled                                            | Camera ID 0-99, default 0; state: On / Off                                                                              |
| **AutoTracking Crop AutoFaceSearch Magenta** | Magenta Crop Auto Face Search is enabled                                          | Camera ID 0-99, default 0; state: On / Off                                                                              |
| **AutoTracking State Polling**               | The selected camera's CameraState/CropState polling timer is active               | Camera ID 1-99, default 1                                                                                               |

For aggregate Crop Feedbacks, Any/On or Any/Running is true when at least one color is active; Any/Off or Any/Stopped is true only when all colors are inactive. Tracking and Auto Face Search use Action ACK and explicitly polled CameraState; Crop Feedbacks use Action ACK and explicitly polled CropState. Unknown state does not match On/Off or Running/Stopped. Polling Feedbacks report timer state only and do not start requests.

### Video Mixer Feedbacks

| Feedback                      | True when                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------- |
| **VideoMixer DSK On**         | The most recently acknowledged `【VideoMixer】 DSK Control (On/Off)` Action enabled DSK |
| **VideoMixer Status Polling** | The module-wide Video Mixer state polling timer is active                               |

Video Mixer state Feedbacks update from explicit `【VideoMixer】 VideoMixerState Polling (Start/Stop)`, except DSK On, which reflects the last acknowledged `【VideoMixer】 DSK Control (On/Off)` Action.

## Presets

There are 102 presets: 26 Sample presets, 46 AutoTracking additions, 28 AutoFraming additions, and two Video Mixer Audio Volume presets. Each preset calls its corresponding operation-level Action. Use the Video Mixer Inc and Dec presets for one-step rotary adjustments; they use `volume_step=1`.

## Variables

Use the camera number in place of `{N}` (1-10). Auto Tracking state is available as `cam{N}_auto_tracking_*`; Auto Framing state uses `cam{N}_framing_*`. Crop Running, Crop Angle, and Crop AutoFaceSearch also have `_yellow`, `_green`, and `_magenta` variants. Renamed Variable IDs have no old-ID aliases, so update saved Companion button references. `cam{N}_at_connection`, `cam{N}_at_detection`, and `cam{N}_at_tracking` are not provided.

FramingState person IDs are available in camera-specific and global slots. `cam{N}_framing_person_id_1` through `cam{N}_framing_person_id_5` hold the first five people for cameras 1-10 in response order; missing slots are empty strings and failed polls retain previous values. The existing `auto_framing_person_id_1` through `auto_framing_person_id_20` continue to show the first 20 people from the latest camera update, identified by `auto_framing_last_camera_id`. Video Mixer Variables are global:

- `vm_pgm_cell` - Current PGM cell number
- `vm_layout` - Current Multi View layout
- `vm_enabled` - Video Mixer enabled status
- `vm_dsk` - Last acknowledged DSK state, ON/OFF/UNKNOWN
- `video_mixer_dsk` - DSK value, ON/OFF
- `vm_volume` - Video Mixer audio volume, 0-100
- `last_error` - Most recent logged error message

### State Polling and Variable Updates

- Auto Framing has no all-camera background state polling. `【AutoFraming】 FramingState Polling (Start/Stop)` fetches the selected camera immediately, then at its 100-60000ms interval (default 500ms). Stop clears that camera's timer.
- Auto Tracking has no all-camera background CameraState/CropState polling. `【AutoTracking】 TrackingState Polling (Start/Stop)` fetches CameraState followed by CropState immediately and at the selected 100-60000ms interval (default 500ms). Stop clears that camera's timer; config updates and module destruction clear all polling timers.
- Polling Feedback callbacks only read timer state; they do not issue requests or mutate state. Start/Stop, config updates, and module destruction reevaluate the relevant Feedbacks.
- Auto Framing and Auto Tracking command ACKs still update the Variables supported by those Actions immediately. CameraState/CropState-derived values update only after the selected camera's Polling Action fetches a successful state. Missing/invalid fields in a successful ACK become UNKNOWN; NACK, transport, and parse failures retain prior values. CameraState and CropState failures are isolated.
- Auto Tracking CameraState `connection` maps to Enabled (1=ON, 0=OFF), and `tracking` is the separate Tracking Start/Stop state. CropState `function` maps to Crop Function; three-element `start_stop` and `auto_face_search` arrays update Yellow/Green/Magenta values. CropState `angle` updates the three color-specific Crop Angle Variables. Bare-word angle arrays such as `angle:[UpperBody,UpperBody,UpperBody]` are supported; UpperBody displays as Upper.
- CropState angle values are trimmed and matched case-insensitively; for example, `off`, `OFF`, and `Off` all display as `Off` rather than `UNKNOWN`.
- Video Mixer status is fetched only while `【VideoMixer】 VideoMixerState Polling (Start/Stop)` is running. Start immediately queries QVME, QPGM, QMVL, and QVOL, then repeats at the configured interval. DSK state is not polled; its Variable reflects the last acknowledged `【VideoMixer】 DSK Control (On/Off)` Action.
- Retained global Variables include `auto_framing_last_camera_id`, `auto_framing_person_id_1` through `auto_framing_person_id_20`, `video_mixer_dsk`, and `last_error`.

## Notes

- Cameras must be registered in a single group (not multiple groups) for the Auto Framing API to work properly
- Auto Framing and Auto Tracking state polling is explicitly started/stopped per camera. Video Mixer state polling is explicitly started/stopped module-wide.
- Auto Tracking presets support 1-100 (vs 1-20 for Auto Framing)
- Video Mixer cells 13 and 14 correspond to inputs A and B respectively
