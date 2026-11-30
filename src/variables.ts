import type { CompanionVariableDefinition, CompanionVariableValues } from '@companion-module/base'
import type { FramingStateData, PersonData, TrackingControlDirection } from './api.js'
import type { CameraStateResponse, CropTarget } from './auto-tracking-api.js'

export function getVariableDefinitions(): CompanionVariableDefinition[] {
        const variables: CompanionVariableDefinition[] = []

        for (let cam = 1; cam <= 10; cam++) {
                variables.push(
                        {
                                variableId: `cam${cam}_ip`,
                                name: `Camera ${cam} IP Address`,
                        },
                        {
                                variableId: `cam${cam}_name`,
                                name: `Camera ${cam} Name`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_enabled`,
                                name: `Camera ${cam} Auto Tracking Enabled (ON/OFF/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_running`,
                                name: `Camera ${cam} Auto Tracking Running (RUNNING/STOPPED/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_angle`,
                                name: `Camera ${cam} AT Angle Mode`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_auto_face_search`,
                                name: `Camera ${cam} Auto Tracking Face Search (ON/OFF/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_function`,
                                name: `Camera ${cam} Auto Tracking Crop Function (ON/OFF/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_running`,
                                name: `Camera ${cam} Auto Tracking Crop Running (RUNNING/STOPPED/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_running_yellow`,
                                name: `Camera ${cam} Auto Tracking Crop Yellow Running (RUNNING/STOPPED/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_running_green`,
                                name: `Camera ${cam} Auto Tracking Crop Green Running (RUNNING/STOPPED/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_running_magenta`,
                                name: `Camera ${cam} Auto Tracking Crop Magenta Running (RUNNING/STOPPED/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_angle_yellow`,
                                name: `Camera ${cam} Auto Tracking Crop Yellow Angle (Upper/Body/Full/Off/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_angle_green`,
                                name: `Camera ${cam} Auto Tracking Crop Green Angle (Upper/Body/Full/Off/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_angle_magenta`,
                                name: `Camera ${cam} Auto Tracking Crop Magenta Angle (Upper/Body/Full/Off/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_auto_face_search`,
                                name: `Camera ${cam} Auto Tracking Crop Face Search (ON/OFF/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_auto_face_search_yellow`,
                                name: `Camera ${cam} Auto Tracking Crop Yellow Face Search (ON/OFF/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_auto_face_search_green`,
                                name: `Camera ${cam} Auto Tracking Crop Green Face Search (ON/OFF/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_auto_tracking_crop_auto_face_search_magenta`,
                                name: `Camera ${cam} Auto Tracking Crop Magenta Face Search (ON/OFF/UNKNOWN)`,
                        },
                        {
                                variableId: `cam${cam}_framing_enabled`,
                                name: `Camera ${cam} Framing Enabled`,
                        },
                        {
                                variableId: `cam${cam}_framing_running`,
                                name: `Camera ${cam} Framing Running`,
                        },
                        {
                                variableId: `cam${cam}_framing_status`,
                                name: `Camera ${cam} Framing Status`,
                        },
                        {
                                variableId: `cam${cam}_framing_auto_zoom`,
                                name: `Camera ${cam} Framing Auto Zoom`,
                        },
                        {
                                variableId: `cam${cam}_framing_pt_speed`,
                                name: `Camera ${cam} Pan/Tilt Speed`,
                        },
                        {
                                variableId: `cam${cam}_framing_zoom_speed`,
                                name: `Camera ${cam} Zoom Speed`,
                        },
                        {
                                variableId: `cam${cam}_framing_sensitivity`,
                                name: `Camera ${cam} Sensitivity`,
                        },
                        {
                                variableId: `cam${cam}_framing_auto_face_search`,
                                name: `Camera ${cam} Auto Face Search`,
                        },
                        {
                                variableId: `cam${cam}_framing_person_count`,
                                name: `Camera ${cam} Person Count`,
                        },
                        ...Array.from({ length: 5 }, (_, index) => ({
                                variableId: `cam${cam}_framing_person_id_${index + 1}`,
                                name: `Camera ${cam} Framing Person ID Slot ${index + 1}`,
                        })),
                        {
                                variableId: `cam${cam}_framing_ptz_moving`,
                                name: `Camera ${cam} PTZ Moving`,
                        },
                        {
                                variableId: `cam${cam}_framing_target_count`,
                                name: `Camera ${cam} Target Count`,
                        },
                        {
                                variableId: `cam${cam}_framing_target_zoom`,
                                name: `Camera ${cam} Target Zoom`,
                        }
                )
        }

        variables.push(
                { variableId: 'video_mixer_dsk', name: 'VideoMixer DSK state (ON/OFF)' },
                { variableId: 'last_error', name: 'Last HTTP/API error message' },
                { variableId: 'auto_framing_last_camera_id', name: 'Last FramingState Camera ID' },
        )
        for (let slot = 1; slot <= 20; slot++) {
                variables.push({
                        variableId: `auto_framing_person_id_${slot}`,
                        name: `FramingState Person ID Slot ${slot}`,
                })
        }

        variables.push(
                {
                        variableId: 'vm_pgm_cell',
                        name: 'Video Mixer PGM Cell',
                },
                {
                        variableId: 'vm_layout',
                        name: 'Video Mixer Layout',
                },
                {
                        variableId: 'vm_enabled',
                        name: 'Video Mixer Enabled',
                },
                {
                        variableId: 'vm_dsk',
                        name: 'Video Mixer DSK State (ON/OFF/UNKNOWN; last acknowledged Action)',
                },
                {
                        variableId: 'vm_volume',
                        name: 'Video Mixer Volume',
                },
        )

        return variables
}

export function getFramingStatusText(status: number): string {
        switch (status) {
                case 0:
                        return 'Stopped'
                case 1:
                        return 'Tracking'
                case 2:
                        return 'Lost'
                case 3:
                        return 'Searching'
                default:
                        return 'Unknown'
        }
}

export function getFramingEnableText(enable: number): string {
        switch (enable) {
                case 0:
                        return 'Off'
                case 1:
                        return 'Built-in'
                case 2:
                        return 'PC_GPU'
                case 6:
                        return 'Reference'
                default:
                        return 'Unknown'
        }
}

export function getNextTrackingControlValue(current: number, direction: TrackingControlDirection): number {
        const step = direction === 'inc' ? 1 : -1
        return Math.max(-2, Math.min(2, current + step))
}

export function getFramingPersonIdAtSlot(state: FramingStateData | undefined, slot: number): number | null {
        if (!state || !Number.isInteger(slot) || slot < 1 || slot > 20) {
                return null
        }

        const personId = state.person?.[slot - 1]?.id
        return Number.isSafeInteger(personId) && personId > 0 ? personId : null
}

export function findNextFramingPersonId(
        state: FramingStateData | undefined,
        direction: 'L' | 'R',
        verticalMatchRatioPercent: number,
        currentPersonId?: number,
): number | null {
        if (!state?.person?.length) {
                return null
        }

        let currentPerson: PersonData | undefined
        if (currentPersonId !== undefined) {
                if (!Number.isSafeInteger(currentPersonId) || currentPersonId <= 0) return null
                currentPerson = state.person.find((person) => person.id === currentPersonId)
        } else {
                const firstTargetId = state.target_id?.[0]
                const targetPerson = Number.isSafeInteger(firstTargetId) && firstTargetId > 0
                        ? state.person.find((person) => person.id === firstTargetId)
                        : undefined
                const selectedId = state.selected_id
                const selectedPerson = Number.isSafeInteger(selectedId) && selectedId > 0
                        ? state.person.find((person) => person.id === selectedId)
                        : undefined
                currentPerson = targetPerson ?? selectedPerson
        }
        if (!currentPerson) {
                return null
        }

        const threshold = Number.isFinite(verticalMatchRatioPercent)
                ? Math.max(0, Math.min(100, Math.floor(verticalMatchRatioPercent))) / 100
                : 0.7
        const current = currentPerson.body
        const candidates = state.person.filter((person) => {
                if (person.id === currentPerson.id) return false
                if (direction === 'R' ? person.body.x <= current.x : person.body.x >= current.x) return false

                const overlap = Math.max(
                        0,
                        Math.min(current.y + current.height, person.body.y + person.body.height) -
                                Math.max(current.y, person.body.y),
                )
                const minHeight = Math.min(Math.abs(current.height), Math.abs(person.body.height))
                return minHeight === 0 || overlap / minHeight >= threshold
        })

        candidates.sort((left, right) => {
                const distanceDifference = Math.abs(left.body.x - current.x) - Math.abs(right.body.x - current.x)
                return distanceDifference || left.id - right.id
        })

        return candidates[0]?.id ?? null
}

export function updateVariablesFromState(cameraId: number, state: FramingStateData): CompanionVariableValues {
        const values: CompanionVariableValues = {}

        values[`cam${cameraId}_framing_enabled`] = getFramingEnableText(state.FramingEnable)
        values[`cam${cameraId}_framing_running`] = state.FramingStartStop === 1 ? 'Running' : 'Stopped'
        values[`cam${cameraId}_framing_status`] = getFramingStatusText(state.FramingStatus)
        values[`cam${cameraId}_framing_auto_zoom`] = state.AutoZoom ? 'On' : 'Off'
        values[`cam${cameraId}_framing_auto_face_search`] = state.AutoFaceSearch ? 'On' : 'Off'
        values[`cam${cameraId}_framing_person_count`] = state.person?.length ?? 0
        values[`cam${cameraId}_framing_target_count`] = state.target_id?.length ?? 0
        values[`cam${cameraId}_framing_ptz_moving`] = state.ptz_status?.ptz_move ? 'Moving' : 'Idle'
        values[`cam${cameraId}_framing_target_zoom`] = state.target_frame?.zoom ?? 0
        values[`cam${cameraId}_framing_pt_speed`] = state.TrackingControl?.PanTiltSpeed ?? 0
        values[`cam${cameraId}_framing_zoom_speed`] = state.TrackingControl?.AutoZoomSpeed ?? 0
        values[`cam${cameraId}_framing_sensitivity`] = state.TrackingControl?.Sensitivity ?? 0
        const people = state.person ?? []
        for (let slot = 1; slot <= 5; slot++) {
                values[`cam${cameraId}_framing_person_id_${slot}`] = people[slot - 1]?.id ? String(people[slot - 1].id) : ''
        }
        values.auto_framing_last_camera_id = String(cameraId)
        for (let slot = 1; slot <= 20; slot++) {
                values[`auto_framing_person_id_${slot}`] = people[slot - 1]?.id ? String(people[slot - 1].id) : ''
        }

        if (state.camera_info) {
                values[`cam${cameraId}_name`] = state.camera_info.name
                values[`cam${cameraId}_ip`] = state.camera_info.IP_address
        }

        return values
}

export function getAngleModeText(angle: number | undefined): string {
        switch (angle) {
                case 0:
                        return 'Upper'
                case 1:
                        return 'Body'
                case 2:
                        return 'Full'
                case 3:
                        return 'Off'
                default:
                        return 'Unknown'
        }
}

export function updateVariablesFromAutoTracking(
        cameraId: number,
        state: CameraStateResponse,
): CompanionVariableValues {
        const values: CompanionVariableValues = {}

        values[`cam${cameraId}_auto_tracking_angle`] = getAngleModeText(state.angle_type)
        return values
}

export function updateSampleAutoTrackingVariables(
        cameraId: number,
        state: CameraStateResponse | undefined,
        controlEnabled: boolean | undefined,
        cropFunctionEnabled: boolean | undefined,
        cropRunning: Record<CropTarget, boolean> | undefined,
        cropAutoFaceSearch: Record<CropTarget, boolean> | undefined,
): CompanionVariableValues {
        const values: CompanionVariableValues = {}
        const value = (enabled: boolean | undefined): string => enabled === undefined ? 'UNKNOWN' : enabled ? 'ON' : 'OFF'
        const running = (active: boolean | undefined): string => active === undefined ? 'UNKNOWN' : active ? 'RUNNING' : 'STOPPED'
        const anyCropRunning = cropRunning === undefined ? undefined : Object.values(cropRunning).some(Boolean)
        const anyCropFaceSearch = cropAutoFaceSearch === undefined ? undefined : Object.values(cropAutoFaceSearch).some(Boolean)

        values[`cam${cameraId}_auto_tracking_enabled`] = value(controlEnabled)
        values[`cam${cameraId}_auto_tracking_running`] = running(state?.tracking === undefined ? undefined : state.tracking === 1)
        values[`cam${cameraId}_auto_tracking_auto_face_search`] = value(
                state?.auto_face_search === undefined ? undefined : state.auto_face_search === 1,
        )
        values[`cam${cameraId}_auto_tracking_crop_function`] = value(cropFunctionEnabled)
        values[`cam${cameraId}_auto_tracking_crop_running`] = running(anyCropRunning)
        values[`cam${cameraId}_auto_tracking_crop_running_yellow`] = running(cropRunning?.yellow)
        values[`cam${cameraId}_auto_tracking_crop_running_green`] = running(cropRunning?.green)
        values[`cam${cameraId}_auto_tracking_crop_running_magenta`] = running(cropRunning?.magenta)
        values[`cam${cameraId}_auto_tracking_crop_auto_face_search`] = value(anyCropFaceSearch)
        values[`cam${cameraId}_auto_tracking_crop_auto_face_search_yellow`] = value(cropAutoFaceSearch?.yellow)
        values[`cam${cameraId}_auto_tracking_crop_auto_face_search_green`] = value(cropAutoFaceSearch?.green)
        values[`cam${cameraId}_auto_tracking_crop_auto_face_search_magenta`] = value(cropAutoFaceSearch?.magenta)
        return values
}

export function updateVariablesFromCropAngles(cameraId: number, angles: string[] | undefined): CompanionVariableValues {
        const values: CompanionVariableValues = {}
        const targets: CropTarget[] = ['yellow', 'green', 'magenta']
        const validArray = Array.isArray(angles) && angles.length === 3
        const angleLabels: Record<string, string> = {
                upper: 'Upper',
                upperbody: 'Upper',
                body: 'Body',
                fullbody: 'Body',
                full: 'Full',
                off: 'Off',
        }
        for (const [index, target] of targets.entries()) {
                const rawAngle = validArray ? angles[index] : undefined
                const angle = rawAngle?.trim().toLowerCase()
                values[`cam${cameraId}_auto_tracking_crop_angle_${target}`] = angleLabels[angle ?? ''] ?? 'UNKNOWN'
        }
        return values
}

export function updateVideoMixerVariables(
        pgmCell: number,
        layout: number,
        enabled: boolean,
        volume?: number,
        dskOn: boolean | null = null,
): CompanionVariableValues {
        const values: CompanionVariableValues = {
                vm_pgm_cell: pgmCell,
                vm_layout: layout,
                vm_enabled: enabled ? 'Enabled' : 'Disabled',
                vm_dsk: dskOn === null ? 'UNKNOWN' : dskOn ? 'ON' : 'OFF',
                video_mixer_dsk: dskOn ? 'ON' : 'OFF',
        }
        if (volume !== undefined) {
                values.vm_volume = volume
        }
        return values
}


