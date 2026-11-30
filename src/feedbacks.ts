import { combineRgb, type CompanionFeedbackDefinitions, type DropdownChoice } from '@companion-module/base'
import type { PanasonicAutoFramingInstance } from './main.js'
import type { CropTarget } from './auto-tracking-api.js'

function getSampleFeedbacks(instance: PanasonicAutoFramingInstance): CompanionFeedbackDefinitions {
        const selectedCameraId = () => instance.sampleFeedbackCameraId ?? 1
        const binaryState = (value: number | undefined): boolean | undefined => value === 1 ? true : value === 0 ? false : undefined
        const cropState = (states: Record<CropTarget, boolean> | undefined, target: CropTarget | 'any'): boolean | undefined =>
                states === undefined ? undefined : target === 'any' ? Object.values(states).some(Boolean) : states[target]
        const cameraFeedback = (
                name: string,
                readState: (cameraId: number, target: CropTarget | 'any') => boolean | undefined,
                config: { crop?: boolean; running?: boolean; target?: CropTarget; defaultState?: 'on' | 'off'; legacyUnknownStopped?: boolean } = {},
        ): CompanionFeedbackDefinitions[string] => ({
                type: 'boolean',
                name,
                description: 'Camera-specific Auto Tracking Feedback. Camera 0 follows the most recent Action camera. Tracking/AutoFaceSearch also use CameraState; Crop values use Action ACK and CropState polling.',
                defaultStyle: { bgcolor: combineRgb(0, 153, 204), color: combineRgb(255, 255, 255) },
                options: [
                        {
                                type: 'number',
                                id: 'camera_id',
                                label: 'Camera ID (0 = most recent Action camera)',
                                default: 0,
                                min: 0,
                                max: 99,
                        },
                        {
                                type: 'dropdown',
                                id: 'state',
                                label: 'State',
                                default: config.defaultState ?? 'on',
                                choices: [
                                        { id: 'on', label: config.running ? 'Running (Start)' : 'On' },
                                        { id: 'off', label: config.running ? 'Stopped (Stop)' : 'Off' },
                                ],
                        },
                        ...(config.crop ? [{
                                type: 'dropdown' as const,
                                id: 'target',
                                label: 'Crop Target',
                                default: 'any',
                                choices: [
                                        { id: 'any', label: 'Any color (Off = all stopped/off)' },
                                        { id: 'yellow', label: 'Yellow' },
                                        { id: 'green', label: 'Green' },
                                        { id: 'magenta', label: 'Magenta' },
                                ],
                        }] : []),
                ],
                callback: (feedback) => {
                        const cameraId = Number(feedback.options.camera_id ?? 0)
                        const target = config.target ?? String(feedback.options.target ?? 'any')
                        if (!['any', 'yellow', 'green', 'magenta'].includes(target)) return false
                        const active = readState(cameraId === 0 ? selectedCameraId() : cameraId, target as CropTarget | 'any')
                        if (active === undefined) {
                                return config.legacyUnknownStopped === true && cameraId === 0 && feedback.options.state === undefined
                        }
                        const state = String(feedback.options.state ?? config.defaultState ?? 'on')
                        return (state === 'on' || state === 'off') && active === (state === 'on')
                },
        })
        const booleanFeedback = (name: string, callback: () => boolean): CompanionFeedbackDefinitions[string] => ({
                type: 'boolean',
                name,
                description: 'Sample-compatible Feedback alias. Uses the camera selected by the most recent MPS / Execute Action; DSK is module-wide.',
                defaultStyle: { bgcolor: combineRgb(0, 153, 204), color: combineRgb(255, 255, 255) },
                options: [],
                callback,
        })
        const cameraBooleanFeedback = (
                name: string,
                readState: (cameraId: number) => boolean,
        ): CompanionFeedbackDefinitions[string] => ({
                type: 'boolean',
                name,
                description: 'Sample-compatible AutoFraming Feedback. Camera ID 0 follows the most recent Action camera.',
                defaultStyle: { bgcolor: combineRgb(0, 153, 204), color: combineRgb(255, 255, 255) },
                options: [
                        {
                                type: 'number',
                                id: 'camera_id',
                                label: 'Camera ID (0 = most recent Action camera)',
                                default: 0,
                                min: 0,
                                max: 99,
                        },
                ],
                callback: (feedback) => {
                        const cameraId = Number(feedback.options.camera_id ?? 0)
                        return readState(cameraId === 0 ? selectedCameraId() : cameraId)
                },
        })

        return {
                auto_tracking_enabled: {
                        type: 'boolean',
                        name: 'AutoTracking Enabled',
                        description: 'Check Auto Tracking Enable/Disable from CameraState connection (1=enabled, 0=disabled), or a successful Camera Control Action. Tracking Start/Stop is a separate state.',
                        defaultStyle: { bgcolor: combineRgb(0, 153, 204), color: combineRgb(255, 255, 255) },
                        options: [
                                {
                                        type: 'number',
                                        id: 'camera_id',
                                        label: 'Camera ID (0 = most recent Action camera)',
                                        default: 0,
                                        min: 0,
                                        max: 99,
                                },
                                {
                                        type: 'dropdown',
                                        id: 'state',
                                        label: 'Camera Control State',
                                        default: 'enabled',
                                        choices: [
                                                { id: 'enabled', label: 'Enabled (On)' },
                                                { id: 'disabled', label: 'Disabled (Off)' },
                                        ],
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id ?? 0)
                                const enabled = instance.autoTrackingControlEnabled.get(cameraId === 0 ? selectedCameraId() : cameraId)
                                return enabled !== undefined && enabled === (feedback.options.state !== 'disabled')
                        },
                },
                auto_tracking_running: cameraFeedback('AutoTracking Running', (cameraId) => binaryState(instance.autoTrackingStates.get(cameraId)?.tracking), { running: true }),
                auto_tracking_auto_face_search: cameraFeedback('AutoTracking AutoFaceSearch', (cameraId) => binaryState(instance.autoTrackingStates.get(cameraId)?.auto_face_search)),
                auto_tracking_crop_function: cameraFeedback('AutoTracking CropFunction', (cameraId) => instance.autoTrackingCropFunctionEnabled.get(cameraId)),
                auto_tracking_crop_running: cameraFeedback('AutoTracking Crop Running', (cameraId, target) => cropState(instance.autoTrackingCropRunning.get(cameraId), target), { crop: true, running: true }),
                auto_tracking_crop_running_yellow: cameraFeedback('AutoTracking Crop Yellow Running', (cameraId, target) => cropState(instance.autoTrackingCropRunning.get(cameraId), target), { target: 'yellow', running: true }),
                auto_tracking_crop_running_green: cameraFeedback('AutoTracking Crop Green Running', (cameraId, target) => cropState(instance.autoTrackingCropRunning.get(cameraId), target), { target: 'green', running: true }),
                auto_tracking_crop_running_magenta: cameraFeedback('AutoTracking Crop Magenta Running', (cameraId, target) => cropState(instance.autoTrackingCropRunning.get(cameraId), target), { target: 'magenta', running: true }),
                auto_tracking_crop_stopped_yellow: cameraFeedback('AutoTracking Crop Yellow Stopped', (cameraId, target) => cropState(instance.autoTrackingCropRunning.get(cameraId), target), { target: 'yellow', running: true, defaultState: 'off', legacyUnknownStopped: true }),
                auto_tracking_crop_stopped_green: cameraFeedback('AutoTracking Crop Green Stopped', (cameraId, target) => cropState(instance.autoTrackingCropRunning.get(cameraId), target), { target: 'green', running: true, defaultState: 'off', legacyUnknownStopped: true }),
                auto_tracking_crop_stopped_magenta: cameraFeedback('AutoTracking Crop Magenta Stopped', (cameraId, target) => cropState(instance.autoTrackingCropRunning.get(cameraId), target), { target: 'magenta', running: true, defaultState: 'off', legacyUnknownStopped: true }),
                auto_tracking_crop_auto_face_search: cameraFeedback('AutoTracking Crop AutoFaceSearch', (cameraId, target) => cropState(instance.autoTrackingCropAutoFaceSearch.get(cameraId), target), { crop: true }),
                auto_tracking_crop_auto_face_search_yellow: cameraFeedback('AutoTracking Crop AutoFaceSearch Yellow', (cameraId, target) => cropState(instance.autoTrackingCropAutoFaceSearch.get(cameraId), target), { target: 'yellow' }),
                auto_tracking_crop_auto_face_search_green: cameraFeedback('AutoTracking Crop AutoFaceSearch Green', (cameraId, target) => cropState(instance.autoTrackingCropAutoFaceSearch.get(cameraId), target), { target: 'green' }),
                auto_tracking_crop_auto_face_search_magenta: cameraFeedback('AutoTracking Crop AutoFaceSearch Magenta', (cameraId, target) => cropState(instance.autoTrackingCropAutoFaceSearch.get(cameraId), target), { target: 'magenta' }),
                auto_framing_enabled: cameraBooleanFeedback('AutoFraming Enabled', (cameraId) => (instance.cameraStates.get(cameraId)?.FramingEnable ?? 0) > 0),
                auto_framing_running: cameraBooleanFeedback('AutoFraming Running', (cameraId) => instance.cameraStates.get(cameraId)?.FramingStartStop === 1),
                auto_tracking_state_polling: {
                        type: 'boolean',
                        name: 'AutoTracking State Polling',
                        description: 'Checks whether explicit AutoTracking State Polling is active for the selected camera.',
                        defaultStyle: { bgcolor: combineRgb(0, 153, 204), color: combineRgb(255, 255, 255) },
                        options: [
                                {
                                        type: 'number',
                                        id: 'camera_id',
                                        label: 'Camera ID',
                                        default: 1,
                                        min: 1,
                                        max: 99,
                                },
                        ],
                        callback: (feedback) => instance.isAutoTrackingStatePolling(Number(feedback.options.camera_id ?? 1)),
                },
                auto_framing_state_polling: {
                        type: 'boolean',
                        name: 'AutoFraming FramingState Polling',
                        description: 'Checks whether explicit FramingState polling is active for the selected camera. Legacy assignments without a camera ID follow the most recent Action camera.',
                        defaultStyle: { bgcolor: combineRgb(0, 153, 204), color: combineRgb(255, 255, 255) },
                        options: [
                                {
                                        type: 'number',
                                        id: 'camera_id',
                                        label: 'Camera ID',
                                        default: 1,
                                        min: 1,
                                        max: 99,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = feedback.options.camera_id === undefined
                                        ? selectedCameraId()
                                        : Number(feedback.options.camera_id)
                                return instance.isFramingStatePolling(cameraId)
                        },
                },
                auto_framing_auto_face_search: cameraBooleanFeedback('AutoFraming AutoFaceSearch', (cameraId) => instance.cameraStates.get(cameraId)?.AutoFaceSearch === true),
                auto_framing_auto_zoom: cameraBooleanFeedback('AutoFraming AutoZoom', (cameraId) => instance.cameraStates.get(cameraId)?.AutoZoom === true),
                video_mixer_dsk_on: booleanFeedback('VideoMixer DSK On', () => instance.videoMixerDskOn === true),
        }
}

const sampleFeedbackIds = new Set([
        'auto_tracking_enabled',
        'auto_tracking_running',
        'auto_tracking_auto_face_search',
        'auto_tracking_crop_function',
        'auto_tracking_crop_running',
        'auto_tracking_crop_running_yellow',
        'auto_tracking_crop_running_green',
        'auto_tracking_crop_running_magenta',
        'auto_tracking_crop_stopped_yellow',
        'auto_tracking_crop_stopped_green',
        'auto_tracking_crop_stopped_magenta',
        'auto_tracking_crop_auto_face_search',
        'auto_tracking_crop_auto_face_search_yellow',
        'auto_tracking_crop_auto_face_search_green',
        'auto_tracking_crop_auto_face_search_magenta',
        'auto_framing_enabled',
        'auto_framing_running',
        'auto_tracking_state_polling',
        'auto_framing_state_polling',
        'auto_framing_auto_face_search',
        'auto_framing_auto_zoom',
        'video_mixer_dsk_on',
])

export function expandAutoTrackingFeedbackIds(feedbackIds: string[]): string[] {
        if (!feedbackIds.some((feedbackId) => feedbackId.startsWith('auto_tracking_') || feedbackId.startsWith('atCrop'))) {
                return feedbackIds
        }
        return [...new Set([...feedbackIds, ...[...sampleFeedbackIds].filter((feedbackId) => feedbackId.startsWith('auto_tracking_'))])]
}

export function getFeedbacks(instance: PanasonicAutoFramingInstance): CompanionFeedbackDefinitions {
        const cameraIdChoices: DropdownChoice[] = []
        for (let i = 1; i <= 20; i++) {
                cameraIdChoices.push({ id: i, label: `Camera ${i}` })
        }

        const definitions: CompanionFeedbackDefinitions = {
                ...getSampleFeedbacks(instance),
                framingEnabled: {
                        type: 'boolean',
                        name: 'Framing Enabled',
                        description: 'Check if Auto Framing is enabled for a camera',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 204, 0),
                                color: combineRgb(0, 0, 0),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                return state?.FramingEnable !== undefined && state.FramingEnable > 0
                        },
                },

                framingRunning: {
                        type: 'boolean',
                        name: 'Framing Running',
                        description: 'Check if tracking is currently running',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 204, 0),
                                color: combineRgb(0, 0, 0),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                return state?.FramingStartStop === 1
                        },
                },

                framingStatePolling: {
                        type: 'boolean',
                        name: 'FramingState Polling Active',
                        description: 'Check if explicit FramingState polling is active for a camera',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 170, 204),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => instance.isFramingStatePolling(Number(feedback.options.camera_id)),
                },

                framingStatus: {
                        type: 'boolean',
                        name: 'Framing Status',
                        description: 'Check current framing status',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 204, 0),
                                color: combineRgb(0, 0, 0),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                                {
                                        type: 'dropdown',
                                        id: 'status',
                                        label: 'Status',
                                        choices: [
                                                { id: 0, label: 'Stopped' },
                                                { id: 1, label: 'Tracking' },
                                                { id: 2, label: 'Lost' },
                                                { id: 3, label: 'Searching' },
                                        ],
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const targetStatus = Number(feedback.options.status)
                                const state = instance.cameraStates.get(cameraId)
                                return state?.FramingStatus === targetStatus
                        },
                },

                autoZoomEnabled: {
                        type: 'boolean',
                        name: 'Auto Zoom Enabled',
                        description: 'Check if Auto Zoom is enabled',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 153, 204),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                return state?.AutoZoom === true
                        },
                },

                autoFaceSearchEnabled: {
                        type: 'boolean',
                        name: 'Auto Face Search Enabled',
                        description: 'Check if Auto Face Search is enabled',
                        defaultStyle: {
                                bgcolor: combineRgb(204, 102, 0),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                return state?.AutoFaceSearch === true
                        },
                },

                ptzMoving: {
                        type: 'boolean',
                        name: 'PTZ Moving',
                        description: 'Check if camera PTZ is currently moving',
                        defaultStyle: {
                                bgcolor: combineRgb(255, 204, 0),
                                color: combineRgb(0, 0, 0),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                return state?.ptz_status?.ptz_move === true
                        },
                },

                hasTargets: {
                        type: 'boolean',
                        name: 'Has Tracking Targets',
                        description: 'Check if camera has active tracking targets',
                        defaultStyle: {
                                bgcolor: combineRgb(102, 51, 153),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                return state?.target_id !== undefined && state.target_id.length > 0
                        },
                },

                personDetected: {
                        type: 'boolean',
                        name: 'Person Detected',
                        description: 'Check if any person is detected in the frame',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 102, 204),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                return state?.person !== undefined && state.person.length > 0
                        },
                },

                autoStartAreaEnabled: {
                        type: 'boolean',
                        name: 'Auto Start Area Enabled',
                        description: 'Check if Auto Start Area is enabled',
                        defaultStyle: {
                                bgcolor: combineRgb(153, 102, 51),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                return state?.auto_start_area?.AutoStartAreaEnable === 1
                        },
                },

                atTrackingActive: {
                        type: 'boolean',
                        name: 'Auto Tracking: Tracking Active',
                        description: 'Check if Auto Tracking is currently tracking',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 204, 0),
                                color: combineRgb(0, 0, 0),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.autoTrackingStates.get(cameraId)
                                return state?.tracking === 1
                        },
                },

                atDetectionActive: {
                        type: 'boolean',
                        name: 'Auto Tracking: Detection Active',
                        description: 'Check if person detection is active',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 153, 204),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.autoTrackingStates.get(cameraId)
                                return state?.detection === 1
                        },
                },

                atConnectionState: {
                        type: 'boolean',
                        name: 'Auto Tracking: Camera Connected',
                        description: 'Check if camera is connected for Auto Tracking',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 204, 0),
                                color: combineRgb(0, 0, 0),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const cameraId = Number(feedback.options.camera_id)
                                const state = instance.autoTrackingStates.get(cameraId)
                                return state?.connection === 1
                        },
                },

                atCropFunctionEnabled: {
                        type: 'boolean',
                        name: 'Auto Tracking: Crop Function Enabled',
                        description: 'Check if the crop function is enabled for a camera',
                        defaultStyle: {
                                bgcolor: combineRgb(187, 51, 0),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                return instance.autoTrackingCropFunctionEnabled.get(Number(feedback.options.camera_id)) === true
                        },
                },

                atCropRunning: {
                        type: 'boolean',
                        name: 'Auto Tracking: Any Crop Running',
                        description: 'Check if crop tracking is running for any color target',
                        defaultStyle: {
                                bgcolor: combineRgb(238, 102, 0),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const states = instance.autoTrackingCropRunning.get(Number(feedback.options.camera_id))
                                return states ? Object.values(states).some(Boolean) : false
                        },
                },

                atCropRunningYellow: {
                        type: 'boolean',
                        name: 'Auto Tracking: Crop Yellow Running',
                        description: 'Check if yellow crop tracking is running',
                        defaultStyle: {
                                bgcolor: combineRgb(255, 204, 0),
                                color: combineRgb(0, 0, 0),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => instance.autoTrackingCropRunning.get(Number(feedback.options.camera_id))?.yellow === true,
                },

                atCropRunningGreen: {
                        type: 'boolean',
                        name: 'Auto Tracking: Crop Green Running',
                        description: 'Check if green crop tracking is running',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 204, 68),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => instance.autoTrackingCropRunning.get(Number(feedback.options.camera_id))?.green === true,
                },

                atCropRunningMagenta: {
                        type: 'boolean',
                        name: 'Auto Tracking: Crop Magenta Running',
                        description: 'Check if magenta crop tracking is running',
                        defaultStyle: {
                                bgcolor: combineRgb(255, 0, 204),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => instance.autoTrackingCropRunning.get(Number(feedback.options.camera_id))?.magenta === true,
                },

                atCropStoppedYellow: {
                        type: 'boolean',
                        name: 'Auto Tracking: Crop Yellow Stopped',
                        description: 'Check if yellow crop tracking is stopped',
                        defaultStyle: {
                                bgcolor: combineRgb(204, 170, 0),
                                color: combineRgb(0, 0, 0),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => instance.autoTrackingCropRunning.get(Number(feedback.options.camera_id))?.yellow !== true,
                },

                atCropStoppedGreen: {
                        type: 'boolean',
                        name: 'Auto Tracking: Crop Green Stopped',
                        description: 'Check if green crop tracking is stopped',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 153, 51),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => instance.autoTrackingCropRunning.get(Number(feedback.options.camera_id))?.green !== true,
                },

                atCropStoppedMagenta: {
                        type: 'boolean',
                        name: 'Auto Tracking: Crop Magenta Stopped',
                        description: 'Check if magenta crop tracking is stopped',
                        defaultStyle: {
                                bgcolor: combineRgb(204, 0, 153),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => instance.autoTrackingCropRunning.get(Number(feedback.options.camera_id))?.magenta !== true,
                },

                atCropAutoFaceSearch: {
                        type: 'boolean',
                        name: 'Auto Tracking: Any Crop Auto Face Search',
                        description: 'Check if auto face search is enabled for any color crop target',
                        defaultStyle: {
                                bgcolor: combineRgb(204, 85, 0),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => {
                                const states = instance.autoTrackingCropAutoFaceSearch.get(Number(feedback.options.camera_id))
                                return states ? Object.values(states).some(Boolean) : false
                        },
                },

                atCropAutoFaceSearchYellow: {
                        type: 'boolean',
                        name: 'Auto Tracking: Crop Yellow Auto Face Search',
                        description: 'Check if auto face search is enabled for the yellow crop target',
                        defaultStyle: {
                                bgcolor: combineRgb(255, 204, 0),
                                color: combineRgb(0, 0, 0),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => instance.autoTrackingCropAutoFaceSearch.get(Number(feedback.options.camera_id))?.yellow === true,
                },

                atCropAutoFaceSearchGreen: {
                        type: 'boolean',
                        name: 'Auto Tracking: Crop Green Auto Face Search',
                        description: 'Check if auto face search is enabled for the green crop target',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 204, 68),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => instance.autoTrackingCropAutoFaceSearch.get(Number(feedback.options.camera_id))?.green === true,
                },

                atCropAutoFaceSearchMagenta: {
                        type: 'boolean',
                        name: 'Auto Tracking: Crop Magenta Auto Face Search',
                        description: 'Check if auto face search is enabled for the magenta crop target',
                        defaultStyle: {
                                bgcolor: combineRgb(255, 0, 204),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: (feedback) => instance.autoTrackingCropAutoFaceSearch.get(Number(feedback.options.camera_id))?.magenta === true,
                },

                vmPgmCell: {
                        type: 'boolean',
                        name: 'Video Mixer: PGM Cell Active',
                        description: 'Check if a specific cell is active as PGM',
                        defaultStyle: {
                                bgcolor: combineRgb(204, 0, 0),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [
                                {
                                        type: 'number',
                                        id: 'cell',
                                        label: 'Cell Number',
                                        default: 1,
                                        min: 1,
                                        max: 14,
                                },
                        ],
                        callback: (feedback) => {
                                const cell = Number(feedback.options.cell)
                                return instance.videoMixerPgmCell === cell
                        },
                },

                vmEnabled: {
                        type: 'boolean',
                        name: 'Video Mixer: Enabled',
                        description: 'Check if Video Mixer is enabled',
                        defaultStyle: {
                                bgcolor: combineRgb(0, 204, 0),
                                color: combineRgb(0, 0, 0),
                        },
                        options: [],
                        callback: () => {
                                return instance.videoMixerEnabled
                        },
                },

                video_mixer_state_polling: {
                        type: 'boolean',
                                        name: 'VideoMixer Status Polling',
                        description: 'True while module-wide Video Mixer status polling is active.',
                        defaultStyle: { bgcolor: combineRgb(0, 170, 204), color: combineRgb(255, 255, 255) },
                        options: [],
                        callback: () => instance.isVideoMixerStatePolling(),
                },

                vmDskOn: {
                        type: 'boolean',
                        name: 'Video Mixer: DSK On',
                        description: 'True when the most recently acknowledged DSK command enabled DSK',
                        defaultStyle: {
                                bgcolor: combineRgb(170, 0, 170),
                                color: combineRgb(255, 255, 255),
                        },
                        options: [],
                        callback: () => instance.videoMixerDskOn === true,
                },

        }

        return Object.fromEntries(
                Object.entries(definitions).filter(([feedbackId]) =>
                        sampleFeedbackIds.has(feedbackId) || feedbackId === 'video_mixer_state_polling',
                ),
        ) as CompanionFeedbackDefinitions
}
