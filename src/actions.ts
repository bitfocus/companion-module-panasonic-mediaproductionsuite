import type { CompanionActionDefinition, CompanionActionDefinitions, DropdownChoice } from '@companion-module/base'
import type { PanasonicAutoFramingInstance } from './main.js'
import type { CropTarget, TrackingAngle } from './auto-tracking-api.js'
import type { TrackingControlDirection, TrackingControlParameter } from './api.js'
import { findNextFramingPersonId, getFramingPersonIdAtSlot, updateSampleAutoTrackingVariables, updateVariablesFromState } from './variables.js'

async function selectFramingTarget(instance: PanasonicAutoFramingInstance, cameraId: number, targetId: number): Promise<void> {
        const response = await instance.api?.selectTargetId(cameraId, targetId)
        if (response?.Response !== 'ack') return

        const state = instance.cameraStates.get(cameraId)
        if (!state) return

        const updatedState = { ...state, selected_id: targetId, target_id: [targetId] }
        instance.cameraStates.set(cameraId, updatedState)
        instance.lastFramingStateCameraId = cameraId
        instance.setVariableValues(updateVariablesFromState(cameraId, updatedState))
        instance.checkFeedbacks()
}

function updateAutoTrackingSampleVariables(instance: PanasonicAutoFramingInstance, cameraId: number): void {
        instance.setVariableValues(updateSampleAutoTrackingVariables(
                cameraId,
                instance.autoTrackingStates.get(cameraId),
                instance.autoTrackingControlEnabled.get(cameraId),
                instance.autoTrackingCropFunctionEnabled.get(cameraId),
                instance.autoTrackingCropRunning.get(cameraId),
                instance.autoTrackingCropAutoFaceSearch.get(cameraId),
        ))
}

type VisibilityFunction = NonNullable<CompanionActionDefinition['options'][number]['isVisible']>

function createSerializableVisibility(
        visibility: VisibilityFunction,
        routeOptions: Record<string, string>,
): VisibilityFunction {
        const source = `function(values, context) {
                const routeOptions = ${JSON.stringify(routeOptions)}
                const visibility = (${visibility.toString()})
                return visibility({ ...routeOptions, ...values }, context)
        }`
        return new Function(`return (${source})`)() as VisibilityFunction
}

async function invokeExistingAction(
        instance: PanasonicAutoFramingInstance,
        actionId: string,
        options: Record<string, unknown>,
): Promise<void> {
        const action = getActionDefinitions(instance)[actionId as keyof CompanionActionDefinitions]
        if (!action) {
                throw new Error(`Unsupported MPS command mapping: ${actionId}`)
        }
        await action.callback({ options } as never, undefined as never)
}

export function getActionDefinitions(instance: PanasonicAutoFramingInstance): CompanionActionDefinitions {
        const cameraIdChoices: DropdownChoice[] = []
        for (let i = 1; i <= 20; i++) {
                cameraIdChoices.push({ id: i, label: `Camera ${i}` })
        }

        const cropTargetChoices: DropdownChoice[] = [
                { id: 'yellow', label: 'Yellow' },
                { id: 'green', label: 'Green' },
                { id: 'magenta', label: 'Magenta' },
        ]

        const mpsExecuteAction: CompanionActionDefinition = {
                        name: 'MPS / Execute (Service -> Command)',
                        description: 'Select a Media Production Suite service and command',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'service',
                                        label: 'Service',
                                        choices: [
                                                { id: 'auto_tracking', label: 'Auto Tracking' },
                                                { id: 'auto_framing', label: 'Auto Framing' },
                                                { id: 'video_mixer', label: 'Video Mixer' },
                                        ],
                                        default: 'auto_tracking',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'at_command',
                                        label: 'Auto Tracking Command',
                                        choices: [
                                                { id: 'camera_control', label: '1) Enable On/Off (CameraControl)' },
                                                { id: 'tracking', label: '2) Tracking Start/Stop (Tracking)' },
                                                { id: 'angle', label: '3) Angle (Angle)' },
                                                { id: 'target_face', label: '4) Target Face select by id (TargetFace)' },
                                                { id: 'auto_face_search', label: '5) AutoFace Search On/Off (AutoFaceSearch)' },
                                                { id: 'preset', label: '6) Preset Recall/Set/Clear (Preset)' },
                                                { id: 'crop_function', label: '7) CropFunction On/Off (CropFunction)' },
                                                { id: 'crop_start_stop', label: '8) Crop Tracking Start/Stop (CropStartStop)' },
                                                { id: 'crop_angle', label: '9) Crop Angle (CropAngle)' },
                                                { id: 'crop_target_face', label: '10) Crop Target Face select by id (CropTargetFace)' },
                                                { id: 'crop_auto_face_search', label: '11) Crop AutoFace Search On/Off (CropAutoFaceSearch)' },
                                                { id: 'crop_adjust', label: '12) Crop Adjust (CropAdjust)' },
                                                { id: 'crop_output', label: '13) Crop Output target switch (CropOutput)' },
                                                { id: 'sdi_output', label: '14) Crop SDI Output Full/Crop (SDIOutputSelect)' },
                                                { id: 'ndi_output', label: '15) Crop NDI Output Full/Crop (NDIOutputSelect)' },
                                                { id: 'ip2_output', label: '16) Crop IP2 Output Full/Crop (IP2OutputSelect)' },
                                                { id: 'state_polling', label: '17) CameraState/CropState Polling Start/Stop' },
                                        ],
                                        default: 'camera_control',
                                        isVisible: (options) => options.service === 'auto_tracking',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'af_command',
                                        label: 'Auto Framing Command',
                                        choices: [
                                                { id: 'framing_enable', label: '1) Enable On/Off (FramingEnable)' },
                                                { id: 'framing_start_stop', label: '2) Framing Start/Stop (FramingStartStop)' },
                                                { id: 'framing_state', label: '3) FramingState fetch Start/Stop (FramingState)' },
                                                { id: 'target_id', label: '4) Target select by ID (TargetID)' },
                                                { id: 'next_target', label: '5) Next Target Left/Right (TargetID)' },
                                                { id: 'tracking_control', label: '6) TrackingControl' },
                                                { id: 'tracking_control_step', label: '7) TrackingControl Inc/Dec (TrackingControl)' },
                                                { id: 'auto_face_search', label: '8) AutoFace Search On/Off (AutoFaceSearch)' },
                                                { id: 'preset', label: '9) Advanced Preset Recall/Set/Clear (Preset)' },
                                                { id: 'target_frame', label: '10) Target Frame Recall/Set/Clear (TargetFrame)' },
                                                { id: 'auto_zoom', label: '11) AutoZoom On/Off (AutoZoom)' },
                                        ],
                                        default: 'framing_enable',
                                        isVisible: (options) => options.service === 'auto_framing',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'vm_command',
                                        label: 'Video Mixer Command',
                                        choices: [
                                                { id: 'spgm', label: '1) Switch PGM (SPGM)' },
                                                { id: 'sdsk', label: '2) DSK On/Off (SDSK)' },
                                                { id: 'control_volume', label: '3) Control Volume (SCVL)' },
                                                { id: 'state_polling', label: '4) State Polling Start/Stop' },
                                        ],
                                        default: 'spgm',
                                        isVisible: (options) => options.service === 'video_mixer',
                                },
                                {
                                        type: 'number',
                                        id: 'id',
                                        label: 'Camera ID',
                                        default: 1,
                                        min: 1,
                                        max: 99,
                                        isVisible: (options) => {
                                                if (options.service === 'video_mixer') return false
                                                return true
                                        },
                                },
                                {
                                        type: 'dropdown',
                                        id: 'control',
                                        label: 'Control',
                                        choices: [
                                                { id: 'start', label: 'Enable' },
                                                { id: 'stop', label: 'Disable' },
                                        ],
                                        default: 'start',
                                        isVisible: (options) => options.service === 'auto_tracking' && options.at_command === 'camera_control',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'process',
                                        label: 'Process',
                                        choices: [
                                                { id: 'start', label: 'Start' },
                                                { id: 'stop', label: 'Stop' },
                                        ],
                                        default: 'start',
                                        isVisible: (options) =>
                                                (options.service === 'auto_tracking' && (options.at_command === 'tracking' || options.at_command === 'crop_start_stop')) ||
                                                (options.service === 'auto_framing' && options.af_command === 'framing_start_stop'),
                                },
                                {
                                        type: 'dropdown',
                                        id: 'polling_process',
                                        label: 'Polling',
                                        choices: [
                                                { id: 'start', label: 'Start' },
                                                { id: 'stop', label: 'Stop' },
                                        ],
                                        default: 'start',
                                        isVisible: (options) =>
                                                (options.service === 'auto_framing' && options.af_command === 'framing_state') ||
                                                (options.service === 'auto_tracking' && options.at_command === 'state_polling') ||
                                                (options.service === 'video_mixer' && options.vm_command === 'state_polling'),
                                },
                                {
                                        type: 'number',
                                        id: 'af_polling_interval_ms',
                                        label: 'FramingState Poll Interval (ms)',
                                        default: 500,
                                        min: 100,
                                        max: 60000,
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'framing_state',
                                },
                                {
                                        type: 'number',
                                        id: 'at_polling_interval_ms',
                                        label: 'Auto Tracking Poll Interval (ms)',
                                        default: 500,
                                        min: 100,
                                        max: 60000,
                                        isVisible: (options) => options.service === 'auto_tracking' && options.at_command === 'state_polling',
                                },
                                {
                                        type: 'number',
                                        id: 'vm_polling_interval_ms',
                                        label: 'Video Mixer Poll Interval (ms)',
                                        default: 500,
                                        min: 100,
                                        max: 60000,
                                        isVisible: (options) =>
                                                options.service === 'video_mixer' &&
                                                options.vm_command === 'state_polling' &&
                                                options.polling_process !== 'stop',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'enable',
                                        label: 'Enable',
                                        choices: [
                                                { id: 'on', label: 'Enable' },
                                                { id: 'off', label: 'Disable' },
                                        ],
                                        default: 'on',
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'framing_enable',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'angle_mode',
                                        label: 'Angle Mode',
                                        choices: [
                                                { id: 'upper', label: 'Upper Body' },
                                                { id: 'body', label: 'Full Body' },
                                                { id: 'full', label: 'Full' },
                                                { id: 'off', label: 'Off' },
                                        ],
                                        default: 'upper',
                                        isVisible: (options) =>
                                                options.service === 'auto_tracking' && (options.at_command === 'angle' || options.at_command === 'crop_angle'),
                                },
                                {
                                        type: 'dropdown',
                                        id: 'face_mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 'select', label: 'Select' },
                                                { id: 'clear', label: 'Clear' },
                                        ],
                                        default: 'select',
                                        isVisible: (options) =>
                                                options.service === 'auto_tracking' && (options.at_command === 'target_face' || options.at_command === 'crop_target_face'),
                                },
                                {
                                        type: 'number',
                                        id: 'face_id',
                                        label: 'Face ID',
                                        default: 1,
                                        min: 1,
                                        max: 999999,
                                        isVisible: (options) =>
                                                options.service === 'auto_tracking' &&
                                                options.at_command === 'target_face' &&
                                                options.face_mode === 'select',
                                },
                                {
                                        type: 'number',
                                        id: 'crop_face_id',
                                        label: 'Face ID',
                                        default: 1,
                                        min: 1,
                                        max: 999999,
                                        isVisible: (options) =>
                                                options.service === 'auto_tracking' &&
                                                options.at_command === 'crop_target_face' &&
                                                options.face_mode === 'select',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'mode01',
                                        label: 'Mode',
                                        choices: [
                                                { id: '1', label: 'On' },
                                                { id: '0', label: 'Off' },
                                        ],
                                        default: '1',
                                        isVisible: (options) =>
                                                (options.service === 'auto_tracking' && (options.at_command === 'auto_face_search' || options.at_command === 'crop_auto_face_search')) ||
                                                (options.service === 'auto_framing' && (options.af_command === 'auto_face_search' || options.af_command === 'auto_zoom')),
                                },
                                {
                                        type: 'dropdown',
                                        id: 'preset_mode',
                                        label: 'Preset Mode',
                                        choices: [
                                                { id: 'recall', label: 'Recall' },
                                                { id: 'set', label: 'Set' },
                                                { id: 'clear', label: 'Clear' },
                                        ],
                                        default: 'recall',
                                        isVisible: (options) =>
                                                (options.service === 'auto_tracking' && options.at_command === 'preset') ||
                                                (options.service === 'auto_framing' && (options.af_command === 'preset' || options.af_command === 'target_frame')),
                                },
                                {
                                        type: 'number',
                                        id: 'preset_num',
                                        label: 'Preset Number',
                                        default: 1,
                                        min: 1,
                                        max: 999,
                                        isVisible: (options) =>
                                                (options.service === 'auto_tracking' && options.at_command === 'preset') ||
                                                (options.service === 'auto_framing' && (options.af_command === 'preset' || options.af_command === 'target_frame')),
                                },
                                {
                                        type: 'dropdown',
                                        id: 'function',
                                        label: 'Crop Function',
                                        choices: [
                                                { id: 'on', label: 'Enable' },
                                                { id: 'off', label: 'Disable' },
                                        ],
                                        default: 'on',
                                        isVisible: (options) => options.service === 'auto_tracking' && options.at_command === 'crop_function',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'target',
                                        label: 'Target',
                                        choices: cropTargetChoices,
                                        default: 'yellow',
                                        isVisible: (options) =>
                                                options.service === 'auto_tracking' &&
                                                ['crop_start_stop', 'crop_angle', 'crop_target_face', 'crop_auto_face_search', 'crop_adjust', 'crop_output'].includes(String(options.at_command)),
                                },
                                {
                                        type: 'dropdown',
                                        id: 'output_mode',
                                        label: 'Output Mode',
                                        choices: [
                                                { id: '0', label: 'Full' },
                                                { id: '1', label: 'Crop' },
                                        ],
                                        default: '0',
                                        isVisible: (options) =>
                                                options.service === 'auto_tracking' && ['sdi_output', 'ndi_output', 'ip2_output'].includes(String(options.at_command)),
                                },
                                {
                                        type: 'dropdown',
                                        id: 'target_source',
                                        label: 'Target Source',
                                        choices: [
                                                { id: 'slot', label: 'Person ID Slot (1-20)' },
                                                { id: 'direct', label: 'Direct ID / variable expression' },
                                        ],
                                        default: 'slot',
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'target_id',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'target_slot_source',
                                        label: 'Slot Data Source',
                                        choices: [
                                                { id: 'global_variable', label: 'Global Variable Slot (1-20)' },
                                                { id: 'camera_variable', label: 'Camera-specific Variable Slot (1-5)' },
                                        ],
                                        default: 'camera_variable',
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'target_id' && options.target_source === 'slot',
                                },
                                {
                                        type: 'number',
                                        id: 'target_slot',
                                        label: 'FramingState Person ID Slot (1-20)',
                                        default: 1,
                                        min: 1,
                                        max: 20,
                                        isVisible: () => false,
                                },
                                {
                                        type: 'number',
                                        id: 'global_person_slot',
                                        label: 'Global Person ID Slot (1-20)',
                                        default: 1,
                                        min: 1,
                                        max: 20,
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'target_id' && options.target_source === 'slot' && options.target_slot_source === 'global_variable',
                                },
                                {
                                        type: 'number',
                                        id: 'camera_person_slot',
                                        label: 'Camera Person ID Slot (1-5)',
                                        default: 1,
                                        min: 1,
                                        max: 5,
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'target_id' && options.target_source === 'slot' && options.target_slot_source === 'camera_variable',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'reference_camera_id',
                                        label: 'Reference Camera ID',
                                        choices: cameraIdChoices,
                                        default: 1,
                                        isVisible: (options) =>
                                                options.service === 'auto_framing' &&
                                                ((options.af_command === 'target_id' && options.target_source === 'slot' && options.target_slot_source === 'camera_variable') ||
                                                        (options.af_command === 'next_target' && options.framing_state_source === 'reference_camera')),
                                },
                                {
                                        type: 'textinput',
                                        id: 'target_id_expression',
                                        label: 'Direct Target ID (variables supported)',
                                        default: '6239',
                                        useVariables: true,
                                        tooltip: 'Use a variable/expression resolving to target_id, for example $(panasonic-mediaproductionsuite:auto_framing_person_id_1).',
                                        isVisible: (options) =>
                                                options.service === 'auto_framing' && options.af_command === 'target_id' && options.target_source === 'direct',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'framing_state_source',
                                        label: 'FramingState Source',
                                        choices: [
                                                { id: 'camera_id', label: 'Control Camera' },
                                                { id: 'reference_camera', label: 'Reference Camera' },
                                        ],
                                        default: 'camera_id',
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'next_target',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'next_target_direction',
                                        label: 'Direction (L/R)',
                                        choices: [
                                                { id: 'L', label: 'Left (L)' },
                                                { id: 'R', label: 'Right (R)' },
                                        ],
                                        default: 'R',
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'next_target',
                                },
                                {
                                        type: 'number',
                                        id: 'next_target_vertical_match_ratio',
                                        label: 'Vertical Overlap Threshold (%)',
                                        default: 70,
                                        min: 0,
                                        max: 100,
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'next_target',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'af_tracking_param',
                                        label: 'Options',
                                        choices: [
                                                { id: 'sensitivity', label: 'Sensitivity' },
                                                { id: 'pt_speed', label: 'Pan/Tilt Speed' },
                                                { id: 'z_speed', label: 'Zoom Speed' },
                                        ],
                                        default: 'sensitivity',
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'tracking_control',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'af_tracking_value',
                                        label: 'Parameter',
                                        choices: [
                                                { id: '-2', label: '-2' },
                                                { id: '-1', label: '-1' },
                                                { id: '0', label: '0' },
                                                { id: '1', label: '1' },
                                                { id: '2', label: '2' },
                                        ],
                                        default: '0',
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'tracking_control',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'af_tracking_step_param',
                                        label: 'Step Parameter',
                                        choices: [
                                                { id: 'sensitivity', label: 'Sensitivity' },
                                                { id: 'pt_speed', label: 'Pan/Tilt speed' },
                                                { id: 'z_speed', label: 'Zoom speed' },
                                        ],
                                        default: 'sensitivity',
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'tracking_control_step',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'af_tracking_step_direction',
                                        label: 'Step Direction',
                                        choices: [
                                                { id: 'inc', label: 'Inc (+1)' },
                                                { id: 'dec', label: 'Dec (-1)' },
                                        ],
                                        default: 'inc',
                                        isVisible: (options) => options.service === 'auto_framing' && options.af_command === 'tracking_control_step',
                                },
                                {
                                        type: 'number',
                                        id: 'video_cell',
                                        label: 'Cell (1-14)',
                                        default: 1,
                                        min: 1,
                                        max: 14,
                                        isVisible: (options) => options.service === 'video_mixer' && options.vm_command === 'spgm',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'video_dsk_control',
                                        label: 'DSK Control',
                                        choices: [
                                                { id: '1', label: 'On' },
                                                { id: '0', label: 'Off' },
                                        ],
                                        default: '1',
                                        isVisible: (options) => options.service === 'video_mixer' && options.vm_command === 'sdsk',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'volume_operation',
                                        label: 'Operation',
                                        choices: [
                                                { id: 'set', label: 'Set' },
                                                { id: 'inc', label: 'Inc' },
                                                { id: 'dec', label: 'Dec' },
                                        ],
                                        default: 'set',
                                        isVisible: (options) => options.service === 'video_mixer' && options.vm_command === 'control_volume',
                                },
                                {
                                        type: 'number',
                                        id: 'volume',
                                        label: 'Volume (0-100)',
                                        default: 100,
                                        min: 0,
                                        max: 100,
                                        isVisible: (options) =>
                                                options.service === 'video_mixer' &&
                                                options.vm_command === 'control_volume' &&
                                                options.volume_operation === 'set',
                                },
                                {
                                        type: 'number',
                                        id: 'volume_step',
                                        label: 'Step (1-100)',
                                        default: 1,
                                        min: 1,
                                        max: 100,
                                        isVisible: (options) =>
                                                options.service === 'video_mixer' &&
                                                options.vm_command === 'control_volume' &&
                                                (options.volume_operation === 'inc' || options.volume_operation === 'dec'),
                                },
                        ],
                        callback: async (action) => {
                                const service = String(action.options.service)
                                const cameraId = Number(action.options.id ?? 1)
                                const run = async (actionId: string, options: Record<string, unknown>): Promise<void> => {
                                        await invokeExistingAction(instance, actionId, options)
                                }

                                if (service === 'auto_tracking') {
                                        const command = String(action.options.at_command)
                                        const cropTarget = String(action.options.target ?? 'yellow')
                                        switch (command) {
                                                case 'camera_control':
                                                        await run('atCameraControl', { camera_id: cameraId, control: action.options.control })
                                                        return
                                                case 'tracking':
                                                        await run('atTracking', { camera_id: cameraId, process: action.options.process })
                                                        return
                                                case 'angle':
                                                        await run('atAngle', { camera_id: cameraId, mode: action.options.angle_mode })
                                                        return
                                                case 'target_face':
                                                        await run('atTargetFace', { camera_id: cameraId, mode: action.options.face_mode, face_id: action.options.face_id })
                                                        return
                                                case 'auto_face_search':
                                                        await run('atAutoFaceSearch', { camera_id: cameraId, mode: Number(action.options.mode01) })
                                                        return
                                                case 'preset':
                                                        await run('atPreset', { camera_id: cameraId, mode: action.options.preset_mode, preset_num: action.options.preset_num })
                                                        return
                                                case 'crop_function':
                                                        await run('atCropFunction', { camera_id: cameraId, function_mode: action.options.function })
                                                        return
                                                case 'crop_start_stop':
                                                        await run('atCropStartStop', { camera_id: cameraId, target: cropTarget, process: action.options.process })
                                                        return
                                                case 'crop_angle':
                                                        await run('atCropAngle', { camera_id: cameraId, target: cropTarget, mode: action.options.angle_mode })
                                                        return
                                                case 'crop_target_face':
                                                        await run('atCropTargetFace', { camera_id: cameraId, target: cropTarget, mode: action.options.face_mode, face_id: action.options.crop_face_id })
                                                        return
                                                case 'crop_auto_face_search':
                                                        await run('atCropAutoFaceSearch', { camera_id: cameraId, target: cropTarget, mode: Number(action.options.mode01) })
                                                        return
                                                case 'crop_adjust':
                                                        await run('atCropAdjust', { camera_id: cameraId, target: cropTarget })
                                                        return
                                                case 'crop_output':
                                                        await run('atCropOutput', { camera_id: cameraId, target: cropTarget })
                                                        return
                                                case 'sdi_output':
                                                        await run('atSdiOutputSelect', { camera_id: cameraId, mode: Number(action.options.output_mode) })
                                                        return
                                                case 'ndi_output':
                                                        await run('atNdiOutputSelect', { camera_id: cameraId, mode: Number(action.options.output_mode) })
                                                        return
                                                case 'ip2_output':
                                                        await run('atIp2OutputSelect', { camera_id: cameraId, mode: Number(action.options.output_mode) })
                                                        return
                                                case 'state_polling':
                                                        if (action.options.polling_process === 'start' || action.options.polling_process === undefined) {
                                                                instance.startAutoTrackingStatePolling(
                                                                        cameraId,
                                                                        Number(action.options.at_polling_interval_ms ?? 500),
                                                                )
                                                        } else if (action.options.polling_process === 'stop') {
                                                                instance.stopAutoTrackingStatePolling(cameraId)
                                                        } else {
                                                                throw new Error(`Unsupported Auto Tracking polling operation: ${String(action.options.polling_process)}`)
                                                        }
                                                        return
                                        }
                                }

                                if (service === 'auto_framing') {
                                        const command = String(action.options.af_command)
                                        switch (command) {
                                                case 'framing_enable':
                                                        await run('framingEnable', { camera_id: cameraId, enable: action.options.enable })
                                                        return
                                                case 'framing_start_stop':
                                                        await run(action.options.process === 'stop' ? 'framingStop' : 'framingStart', { camera_id: cameraId })
                                                        return
                                                case 'framing_state':
                                                        await run('framingStatePolling', {
                                                                camera_id: cameraId,
                                                                polling_process: action.options.polling_process,
                                                                poll_interval_ms: action.options.af_polling_interval_ms,
                                                        })
                                                        return
                                                case 'target_id':
                                                        await run('targetIdSelect', {
                                                                camera_id: cameraId,
                                                                target_source: action.options.target_source,
                                                                target_slot_source: action.options.target_slot_source,
                                                                target_slot: action.options.target_slot,
                                                                global_person_slot: action.options.global_person_slot,
                                                                camera_person_slot: action.options.camera_person_slot,
                                                                reference_camera_id: action.options.reference_camera_id,
                                                                target_id_expression: action.options.target_id_expression,
                                                        })
                                                        return
                                                case 'next_target':
                                                        await run('nextTarget', {
                                                                camera_id: cameraId,
                                                                framing_state_source: action.options.framing_state_source,
                                                                reference_camera_id: action.options.reference_camera_id,
                                                                direction: action.options.next_target_direction,
                                                                vertical_match_ratio: action.options.next_target_vertical_match_ratio,
                                                        })
                                                        return
                                                case 'tracking_control': {
                                                        const parameter = String(action.options.af_tracking_param) as TrackingControlParameter
                                                        const options: Record<string, unknown> = {
                                                                camera_id: cameraId,
                                                                pt_speed: 'unchanged',
                                                                z_speed: 'unchanged',
                                                                sensitivity: 'unchanged',
                                                        }
                                                        options[parameter] = action.options.af_tracking_value
                                                        await run('trackingControl', options)
                                                        return
                                                }
                                                case 'tracking_control_step':
                                                        await run('trackingControlStep', {
                                                                camera_id: cameraId,
                                                                parameter: action.options.af_tracking_step_param,
                                                                direction: action.options.af_tracking_step_direction,
                                                        })
                                                        return
                                                case 'auto_face_search':
                                                        await run('autoFaceSearch', { camera_id: cameraId, mode: Number(action.options.mode01) })
                                                        return
                                                case 'preset':
                                                case 'target_frame': {
                                                        const actionPrefix = command === 'preset' ? 'preset' : 'targetFrame'
                                                        const actionSuffix = String(action.options.preset_mode).replace(/^./, (character) => character.toUpperCase())
                                                        await run(`${actionPrefix}${actionSuffix}`, { camera_id: cameraId, preset_num: action.options.preset_num })
                                                        return
                                                }
                                                case 'auto_zoom':
                                                        await run('autoZoom', { camera_id: cameraId, mode: Number(action.options.mode01) })
                                                        return
                                        }
                                }

                                if (service === 'video_mixer') {
                                        const command = String(action.options.vm_command)
                                        if (command === 'state_polling') {
                                                if (action.options.polling_process === 'stop') {
                                                        instance.stopVideoMixerStatePolling()
                                                } else {
                                                        instance.startVideoMixerStatePolling(Number(action.options.vm_polling_interval_ms ?? 500))
                                                }
                                                return
                                        }
                                        if (command === 'spgm') {
                                                await run('vmSwitchPgm', { cell: action.options.video_cell })
                                                return
                                        }
                                        if (command === 'sdsk') {
                                                await run('vmDsk', { control: Number(action.options.video_dsk_control) })
                                                return
                                        }
                                        if (command === 'control_volume') {
                                                const operation = String(action.options.volume_operation ?? 'set')
                                                if (operation !== 'set' && operation !== 'inc' && operation !== 'dec') {
                                                        throw new Error(`Unsupported Video Mixer volume operation: ${operation}`)
                                                }
                                                const value = Number(operation === 'set' ? action.options.volume : action.options.volume_step)
                                                await instance.controlVideoMixerVolume(operation, value)
                                                return
                                        }
                                }

                                throw new Error(`Unsupported MPS service/command: ${service}`)
                        },
        }

        const presetChoices: DropdownChoice[] = []
        for (let i = 1; i <= 20; i++) {
                presetChoices.push({ id: i, label: `Preset ${i}` })
        }

        const speedChoices: DropdownChoice[] = [
                { id: -2, label: 'Very Slow (-2)' },
                { id: -1, label: 'Slow (-1)' },
                { id: 0, label: 'Normal (0)' },
                { id: 1, label: 'Fast (1)' },
                { id: 2, label: 'Very Fast (2)' },
        ]

        const maskAreaChoices: DropdownChoice[] = [
                { id: 1, label: 'Mask Area 1' },
                { id: 2, label: 'Mask Area 2' },
                { id: 3, label: 'Mask Area 3' },
        ]

        const definitions: CompanionActionDefinitions = {
                mps_execute: mpsExecuteAction,
                framingEnable: {
                        name: 'Framing Enable',
                        description: 'Enable or disable Auto Framing for a camera',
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
                                        id: 'enable',
                                        label: 'Enable',
                                        choices: [
                                                { id: 'on', label: 'On' },
                                                { id: 'off', label: 'Off' },
                                        ],
                                        default: 'on',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const enable = action.options.enable === 'on'
                                const response = await instance.api?.framingEnable(cameraId, enable)
                                if (response?.Response === 'ack') {
                                        instance.sampleFeedbackCameraId = cameraId
                                        const state = instance.cameraStates.get(cameraId)
                                        if (state) instance.cameraStates.set(cameraId, { ...state, FramingEnable: enable ? 1 : 0 })
                                        instance.checkFeedbacks('auto_framing_enabled')
                                }
                        },
                },

                framingStart: {
                        name: 'Framing Start',
                        description: 'Start tracking framing for a camera',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const response = await instance.api?.framingStartStop(cameraId, 'start')
                                if (response?.Response === 'ack') {
                                        instance.sampleFeedbackCameraId = cameraId
                                        const state = instance.cameraStates.get(cameraId)
                                        if (state) instance.cameraStates.set(cameraId, { ...state, FramingStartStop: 1 })
                                        instance.checkFeedbacks('auto_framing_running')
                                }
                        },
                },

                framingStop: {
                        name: 'Framing Stop',
                        description: 'Stop tracking framing for a camera',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const response = await instance.api?.framingStartStop(cameraId, 'stop')
                                if (response?.Response === 'ack') {
                                        instance.sampleFeedbackCameraId = cameraId
                                        const state = instance.cameraStates.get(cameraId)
                                        if (state) instance.cameraStates.set(cameraId, { ...state, FramingStartStop: 0 })
                                        instance.checkFeedbacks('auto_framing_running')
                                }
                        },
                },

                framingToggle: {
                        name: 'Framing Start/Stop Toggle',
                        description: 'Toggle tracking framing for a camera',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                const isRunning = state?.FramingStartStop === 1
                                await instance.api?.framingStartStop(cameraId, isRunning ? 'stop' : 'start')
                        },
                },

                framingStatePolling: {
                        name: 'FramingState Polling Start/Stop',
                        description: 'Start or stop polling FramingState for a camera',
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
                                        id: 'polling_process',
                                        label: 'Polling',
                                        choices: [
                                                { id: 'start', label: 'Start' },
                                                { id: 'stop', label: 'Stop' },
                                        ],
                                        default: 'start',
                                },
                                {
                                        type: 'number',
                                        id: 'poll_interval_ms',
                                        label: 'Poll Interval (ms)',
                                        default: 500,
                                        min: 100,
                                        max: 60000,
                                        isVisible: (options) => options.polling_process === 'start',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const process = String(action.options.polling_process ?? 'start')
                                if (process === 'start') {
                                        instance.startFramingStatePolling(cameraId, Number(action.options.poll_interval_ms ?? 500))
                                } else if (process === 'stop') {
                                        instance.stopFramingStatePolling(cameraId)
                                } else {
                                        throw new Error(`Unsupported FramingState polling operation: ${process}`)
                                }
                        },
                },

                trackingControl: {
                        name: 'Tracking Control',
                        description: 'Set framing speed and sensitivity',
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
                                        id: 'pt_speed',
                                        label: 'Pan/Tilt Speed',
                                        choices: [{ id: 'unchanged', label: 'Unchanged' }, ...speedChoices],
                                        default: 'unchanged',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'z_speed',
                                        label: 'Zoom Speed',
                                        choices: [{ id: 'unchanged', label: 'Unchanged' }, ...speedChoices],
                                        default: 'unchanged',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'sensitivity',
                                        label: 'Sensitivity',
                                        choices: [{ id: 'unchanged', label: 'Unchanged' }, ...speedChoices],
                                        default: 'unchanged',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const options: { pt_speed?: number; z_speed?: number; sensitivity?: number } = {}
                                if (action.options.pt_speed !== 'unchanged') options.pt_speed = Number(action.options.pt_speed)
                                if (action.options.z_speed !== 'unchanged') options.z_speed = Number(action.options.z_speed)
                                if (action.options.sensitivity !== 'unchanged') options.sensitivity = Number(action.options.sensitivity)
                                const response = await instance.api?.trackingControl(cameraId, options)
                                if (response?.Response === 'ack') {
                                        instance.sampleFeedbackCameraId = cameraId
                                        const state = instance.cameraStates.get(cameraId)
                                        if (state) {
                                                const trackingControl = { ...state.TrackingControl }
                                                if (options.pt_speed !== undefined) trackingControl.PanTiltSpeed = options.pt_speed
                                                if (options.z_speed !== undefined) trackingControl.AutoZoomSpeed = options.z_speed
                                                if (options.sensitivity !== undefined) trackingControl.Sensitivity = options.sensitivity
                                                instance.cameraStates.set(cameraId, { ...state, TrackingControl: trackingControl })
                                        }
                                        instance.checkFeedbacks()
                                }
                        },
                },

                trackingControlStep: {
                        name: 'Tracking Control Step',
                        description: 'Increase or decrease a TrackingControl value by one within -2 to 2',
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
                                        id: 'parameter',
                                        label: 'Tracking Parameter',
                                        choices: [
                                                { id: 'sensitivity', label: 'Sensitivity' },
                                                { id: 'pt_speed', label: 'Pan/Tilt Speed' },
                                                { id: 'z_speed', label: 'Zoom Speed' },
                                        ],
                                        default: 'sensitivity',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'direction',
                                        label: 'Direction',
                                        choices: [
                                                { id: 'inc', label: 'Increase (+1)' },
                                                { id: 'dec', label: 'Decrease (-1)' },
                                        ],
                                        default: 'inc',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const parameter = String(action.options.parameter) as TrackingControlParameter
                                const direction = String(action.options.direction) as TrackingControlDirection
                                await instance.stepTrackingControl(cameraId, parameter, direction)
                        },
                },

                autoFaceSearch: {
                        name: 'Auto Face Search',
                        description: 'Enable or disable Auto Face Search',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 1, label: 'Enable' },
                                                { id: 0, label: 'Disable' },
                                        ],
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = Number(action.options.mode) as 0 | 1
                                const response = await instance.api?.autoFaceSearch(cameraId, mode)
                                if (response?.Response === 'ack') {
                                        instance.sampleFeedbackCameraId = cameraId
                                        const state = instance.cameraStates.get(cameraId)
                                        if (state) instance.cameraStates.set(cameraId, { ...state, AutoFaceSearch: mode === 1 })
                                        instance.checkFeedbacks('auto_framing_auto_face_search')
                                }
                        },
                },

                presetRecall: {
                        name: 'Advanced Preset Recall',
                        description: 'Recall an Advanced Preset',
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
                                        id: 'preset_num',
                                        label: 'Preset Number',
                                        choices: presetChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const presetNum = Number(action.options.preset_num)
                                await instance.api?.preset(cameraId, 'recall', presetNum)
                        },
                },

                presetSet: {
                        name: 'Advanced Preset Set',
                        description: 'Save current position to an Advanced Preset',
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
                                        id: 'preset_num',
                                        label: 'Preset Number',
                                        choices: presetChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const presetNum = Number(action.options.preset_num)
                                await instance.api?.preset(cameraId, 'set', presetNum)
                        },
                },

                presetClear: {
                        name: 'Advanced Preset Clear',
                        description: 'Clear an Advanced Preset',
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
                                        id: 'preset_num',
                                        label: 'Preset Number',
                                        choices: presetChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const presetNum = Number(action.options.preset_num)
                                await instance.api?.preset(cameraId, 'clear', presetNum)
                        },
                },

                targetFrameRecall: {
                        name: 'Target Frame Recall',
                        description: 'Recall a Target Frame preset',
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
                                        id: 'preset_num',
                                        label: 'Preset Number',
                                        choices: presetChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const presetNum = Number(action.options.preset_num)
                                await instance.api?.targetFrame(cameraId, 'recall', presetNum)
                        },
                },

                targetFrameSet: {
                        name: 'Target Frame Set',
                        description: 'Save current frame as Target Frame preset',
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
                                        id: 'preset_num',
                                        label: 'Preset Number',
                                        choices: presetChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const presetNum = Number(action.options.preset_num)
                                await instance.api?.targetFrame(cameraId, 'set', presetNum)
                        },
                },

                targetFrameClear: {
                        name: 'Target Frame Clear',
                        description: 'Clear a Target Frame preset',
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
                                        id: 'preset_num',
                                        label: 'Preset Number',
                                        choices: presetChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const presetNum = Number(action.options.preset_num)
                                await instance.api?.targetFrame(cameraId, 'clear', presetNum)
                        },
                },

                targetPosition: {
                        name: 'Target Position',
                        description: 'Select, add, or remove framing targets at coordinates',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 'select', label: 'Select' },
                                                { id: 'plus', label: 'Add (+)' },
                                                { id: 'minus', label: 'Remove (-)' },
                                        ],
                                        default: 'select',
                                },
                                {
                                        type: 'number',
                                        id: 'target_x',
                                        label: 'X Coordinate (0-1920)',
                                        default: 960,
                                        min: 0,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'target_y',
                                        label: 'Y Coordinate (0-1080)',
                                        default: 540,
                                        min: 0,
                                        max: 1080,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = String(action.options.mode) as 'select' | 'plus' | 'minus'
                                const targetX = Number(action.options.target_x)
                                const targetY = Number(action.options.target_y)
                                await instance.api?.targetPosition(cameraId, mode, targetX, targetY)
                        },
                },

                targetIdSelect: {
                        name: 'Target ID Select',
                        description: 'Select a detected person by slot or direct ID',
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
                                        id: 'target_source',
                                        label: 'Target ID Source',
                                        choices: [
                                                { id: 'slot', label: 'Person ID Slot (1-20)' },
                                                { id: 'direct', label: 'Direct ID / Variable' },
                                        ],
                                        default: 'slot',
                                },
                                {
                                        type: 'number',
                                        id: 'target_slot',
                                        label: 'Person ID Slot',
                                        default: 1,
                                        min: 1,
                                        max: 20,
                                        isVisible: (options) => options.target_source === 'slot',
                                },
                                {
                                        type: 'textinput',
                                        id: 'target_id_expression',
                                        label: 'Direct Target ID',
                                        default: '$(panasonic-mediaproductionsuite:auto_framing_person_id_1)',
                                        useVariables: true,
                                        isVisible: (options) => options.target_source === 'direct',
                                },
                        ],
                        callback: async (action) => {
                                const source = String(action.options.target_source ?? 'slot')
                                let cameraId = Number(action.options.camera_id)
                                let targetId: number

                                if (source === 'slot') {
                                        let slot: number
                                        let referenceCameraId = cameraId
                                        const slotSource = action.options.target_slot_source
                                        if (slotSource === undefined || slotSource === 'framing_state') {
                                                slot = Number(action.options.target_slot)
                                        } else if (slotSource === 'global_variable') {
                                                slot = Number(action.options.global_person_slot)
                                                referenceCameraId = Number(instance.lastFramingStateCameraId)
                                                if (!Number.isInteger(referenceCameraId) || referenceCameraId < 1) {
                                                        throw new Error('No camera is available for the global FramingState person ID slots')
                                                }
                                        } else if (slotSource === 'camera_variable') {
                                                slot = Number(action.options.camera_person_slot)
                                                if (!Number.isInteger(slot) || slot < 1 || slot > 5) {
                                                        throw new Error(`Invalid camera-specific person ID slot: ${slot}`)
                                                }
                                                referenceCameraId = action.options.reference_camera_id === undefined
                                                        ? cameraId
                                                        : Number(action.options.reference_camera_id)
                                                if (!Number.isInteger(referenceCameraId) || referenceCameraId < 1) {
                                                        throw new Error('Invalid reference camera ID for the camera-specific person ID slot')
                                                }
                                        } else {
                                                throw new Error(`Unsupported slot data source: ${slotSource}`)
                                        }
                                        const personId = getFramingPersonIdAtSlot(instance.cameraStates.get(referenceCameraId), slot)
                                        if (personId === null) {
                                                throw new Error(`No detected person ID in slot ${slot} for reference camera ${referenceCameraId}`)
                                        }
                                        targetId = personId
                                } else if (source === 'direct') {
                                        const expression = String(action.options.target_id_expression ?? '').trim()
                                        const parsedId = Number(expression)
                                        if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
                                                throw new Error(`Invalid Target ID: ${expression}`)
                                        }
                                        targetId = parsedId
                                } else {
                                        throw new Error(`Unsupported Target ID source: ${source}`)
                                }

                                await selectFramingTarget(instance, cameraId, targetId)
                        },
                },

                nextTarget: {
                        name: 'Next Framing Target',
                        description: 'Select the nearest detected person to the left or right',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Control Camera ID',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                                {
                                        type: 'dropdown',
                                        id: 'direction',
                                        label: 'Direction',
                                        choices: [
                                                { id: 'L', label: 'Left' },
                                                { id: 'R', label: 'Right' },
                                        ],
                                        default: 'R',
                                },
                                {
                                        type: 'number',
                                        id: 'vertical_match_ratio',
                                        label: 'Vertical Overlap Threshold (%)',
                                        default: 70,
                                        min: 0,
                                        max: 100,
                                },
                        ],
                        callback: async (action) => {
                                const source = String(action.options.framing_state_source ?? 'camera_id')
                                const controlCameraId = Number(action.options.camera_id)
                                const referenceCameraId = source === 'reference_camera' ? Number(action.options.reference_camera_id) : controlCameraId
                                if (!Number.isInteger(controlCameraId) || controlCameraId < 1) {
                                        throw new Error('Invalid control camera ID')
                                }
                                if (!Number.isInteger(referenceCameraId) || referenceCameraId < 1) {
                                        throw new Error('Invalid reference camera ID')
                                }
                                const fetchFramingState = async (cameraId: number) => {
                                        const response = await instance.api?.framingState(cameraId)
                                        if (response?.Response !== 'ack' || !response.FramingState?.[0]) {
                                                throw new Error(`Unable to read FramingState for camera ${cameraId}`)
                                        }
                                        const state = response.FramingState[0]
                                        instance.cameraStates.set(cameraId, state)
                                        return state
                                }
                                const controlState = await fetchFramingState(controlCameraId)
                                const controlPersonId = [controlState.selected_id, controlState.target_id?.[0]]
                                        .find((personId) =>
                                                Number.isSafeInteger(personId) &&
                                                personId > 0 &&
                                                controlState.person.some((person) => person.id === personId),
                                        )
                                if (controlPersonId === undefined) {
                                        throw new Error(`No selected person found in control camera ${controlCameraId}`)
                                }
                                const framingState = referenceCameraId === controlCameraId
                                        ? controlState
                                        : await fetchFramingState(referenceCameraId)
                                const direction = String(action.options.direction) as 'L' | 'R'
                                const threshold = Number(action.options.vertical_match_ratio)
                                const targetId = findNextFramingPersonId(framingState, direction, threshold, controlPersonId)
                                if (targetId === null) {
                                        throw new Error(`No adjacent target found for control person ${controlPersonId} in reference camera ${referenceCameraId}`)
                                }

                                await selectFramingTarget(instance, controlCameraId, targetId)
                        },
                },

                targetFaceSelect: {
                        name: 'Target Face Select',
                        description: 'Select face(s) for tracking by ID or name',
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
                                        id: 'select_by',
                                        label: 'Select By',
                                        choices: [
                                                { id: 'id', label: 'Face ID' },
                                                { id: 'name', label: 'Name' },
                                        ],
                                        default: 'id',
                                },
                                {
                                        type: 'textinput',
                                        id: 'value',
                                        label: 'Face ID(s) or Name(s) (comma-separated)',
                                        default: '1',
                                        tooltip: 'For IDs: 1,2,3. For names: "BOB","EMI"',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const selectBy = String(action.options.select_by)
                                const value = String(action.options.value)
                                const options = selectBy === 'id' ? { face_id: value } : { name: value }
                                await instance.api?.targetFace(cameraId, 'select', options)
                        },
                },

                targetFaceClear: {
                        name: 'Target Face Clear',
                        description: 'Clear face selection',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                await instance.api?.targetFace(cameraId, 'clear')
                        },
                },

                autoZoom: {
                        name: 'Auto Zoom',
                        description: 'Enable or disable Auto Zoom',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 1, label: 'Enable' },
                                                { id: 0, label: 'Disable' },
                                        ],
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = Number(action.options.mode) as 0 | 1
                                const response = await instance.api?.autoZoom(cameraId, mode)
                                if (response?.Response === 'ack') {
                                        instance.sampleFeedbackCameraId = cameraId
                                        const state = instance.cameraStates.get(cameraId)
                                        if (state) instance.cameraStates.set(cameraId, { ...state, AutoZoom: mode === 1 })
                                        instance.checkFeedbacks('auto_framing_auto_zoom')
                                }
                        },
                },

                autoZoomToggle: {
                        name: 'Auto Zoom Toggle',
                        description: 'Toggle Auto Zoom on/off',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                const isEnabled = state?.AutoZoom === true
                                await instance.api?.autoZoom(cameraId, isEnabled ? 0 : 1)
                        },
                },

                autoStartArea: {
                        name: 'Auto Start Area',
                        description: 'Configure Auto Start Area',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 1, label: 'Enable' },
                                                { id: 0, label: 'Disable' },
                                        ],
                                        default: 1,
                                },
                                {
                                        type: 'number',
                                        id: 'area_x',
                                        label: 'Area X (optional)',
                                        default: 0,
                                        min: 0,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'area_y',
                                        label: 'Area Y (optional)',
                                        default: 0,
                                        min: 0,
                                        max: 1080,
                                },
                                {
                                        type: 'number',
                                        id: 'area_width',
                                        label: 'Area Width (optional)',
                                        default: 1920,
                                        min: 0,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'area_height',
                                        label: 'Area Height (optional)',
                                        default: 1080,
                                        min: 0,
                                        max: 1080,
                                },
                                {
                                        type: 'checkbox',
                                        id: 'use_area',
                                        label: 'Set Area Coordinates',
                                        default: false,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = Number(action.options.mode) as 0 | 1
                                const useArea = Boolean(action.options.use_area)
                                const area = useArea
                                        ? {
                                                        x: Number(action.options.area_x),
                                                        y: Number(action.options.area_y),
                                                        width: Number(action.options.area_width),
                                                        height: Number(action.options.area_height),
                                                }
                                        : undefined
                                await instance.api?.autoStartArea(cameraId, mode, area)
                        },
                },

                maskArea: {
                        name: 'Mask Area',
                        description: 'Configure Mask Area',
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
                                        id: 'area_id',
                                        label: 'Mask Area Number',
                                        choices: maskAreaChoices,
                                        default: 1,
                                },
                                {
                                        type: 'number',
                                        id: 'area_x',
                                        label: 'Area X',
                                        default: 0,
                                        min: 0,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'area_y',
                                        label: 'Area Y',
                                        default: 0,
                                        min: 0,
                                        max: 1080,
                                },
                                {
                                        type: 'number',
                                        id: 'area_width',
                                        label: 'Area Width',
                                        default: 200,
                                        min: 0,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'area_height',
                                        label: 'Area Height',
                                        default: 200,
                                        min: 0,
                                        max: 1080,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const areaId = Number(action.options.area_id)
                                const area = {
                                        x: Number(action.options.area_x),
                                        y: Number(action.options.area_y),
                                        width: Number(action.options.area_width),
                                        height: Number(action.options.area_height),
                                }
                                await instance.api?.maskArea(cameraId, areaId, area)
                        },
                },

                frameMapping: {
                        name: 'Frame Mapping',
                        description: 'Execute Frame Mapping',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                await instance.api?.frameMapping(cameraId)
                        },
                },

                currentFrameAbsolute: {
                        name: 'Current Frame (Absolute)',
                        description: 'Adjust current framing using absolute coordinates',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                                {
                                        type: 'number',
                                        id: 'target_x',
                                        label: 'Target X (0-1920)',
                                        default: 960,
                                        min: 0,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'target_y',
                                        label: 'Target Y (0-1080)',
                                        default: 540,
                                        min: 0,
                                        max: 1080,
                                },
                                {
                                        type: 'number',
                                        id: 'auto_zoom_ratio',
                                        label: 'Zoom Ratio (10-70, 0 = unchanged)',
                                        default: 0,
                                        min: 0,
                                        max: 70,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const options: { target_x?: number; target_y?: number; auto_zoom_ratio?: number } = {
                                        target_x: Number(action.options.target_x),
                                        target_y: Number(action.options.target_y),
                                }
                                const zoomRatio = Number(action.options.auto_zoom_ratio)
                                if (zoomRatio >= 10) {
                                        options.auto_zoom_ratio = zoomRatio
                                }
                                await instance.api?.currentFrame(cameraId, 'absolute', options)
                        },
                },

                currentFrameRelative: {
                        name: 'Current Frame (Relative)',
                        description: 'Adjust current framing using relative values',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                                {
                                        type: 'number',
                                        id: 'target_x',
                                        label: 'Target X (-100 to 100)',
                                        default: 0,
                                        min: -100,
                                        max: 100,
                                },
                                {
                                        type: 'number',
                                        id: 'target_y',
                                        label: 'Target Y (-100 to 100)',
                                        default: 0,
                                        min: -100,
                                        max: 100,
                                },
                                {
                                        type: 'number',
                                        id: 'auto_zoom_ratio',
                                        label: 'Zoom Change (-60 to 60)',
                                        default: 0,
                                        min: -60,
                                        max: 60,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const options: { target_x?: number; target_y?: number; auto_zoom_ratio?: number } = {}
                                const targetX = Number(action.options.target_x)
                                const targetY = Number(action.options.target_y)
                                const zoomRatio = Number(action.options.auto_zoom_ratio)
                                if (targetX !== 0) options.target_x = targetX
                                if (targetY !== 0) options.target_y = targetY
                                if (zoomRatio !== 0) options.auto_zoom_ratio = zoomRatio
                                await instance.api?.currentFrame(cameraId, 'relative', options)
                        },
                },

                panLeft: {
                        name: 'Pan Left',
                        description: 'Pan the current frame left (relative: -100~100 step, absolute: 0~1920 pixel)',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 'relative', label: 'Relative (-100~100)' },
                                                { id: 'absolute', label: 'Absolute (0~1920x1080)' },
                                        ],
                                        default: 'relative',
                                },
                                {
                                        type: 'number',
                                        id: 'target_x',
                                        label: 'Target X (relative: -100~100, absolute: 0~1920)',
                                        default: -10,
                                        min: -100,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'target_y',
                                        label: 'Target Y (relative: -100~100, absolute: 0~1080)',
                                        default: 0,
                                        min: -100,
                                        max: 1080,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = String(action.options.mode) as 'relative' | 'absolute'
                                const targetX = Number(action.options.target_x)
                                const targetY = Number(action.options.target_y)
                                await instance.api?.currentFrame(cameraId, mode, { target_x: targetX, target_y: targetY })
                        },
                },

                panRight: {
                        name: 'Pan Right',
                        description: 'Pan the current frame right (relative: -100~100 step, absolute: 0~1920 pixel)',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 'relative', label: 'Relative (-100~100)' },
                                                { id: 'absolute', label: 'Absolute (0~1920x1080)' },
                                        ],
                                        default: 'relative',
                                },
                                {
                                        type: 'number',
                                        id: 'target_x',
                                        label: 'Target X (relative: -100~100, absolute: 0~1920)',
                                        default: 10,
                                        min: -100,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'target_y',
                                        label: 'Target Y (relative: -100~100, absolute: 0~1080)',
                                        default: 0,
                                        min: -100,
                                        max: 1080,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = String(action.options.mode) as 'relative' | 'absolute'
                                const targetX = Number(action.options.target_x)
                                const targetY = Number(action.options.target_y)
                                await instance.api?.currentFrame(cameraId, mode, { target_x: targetX, target_y: targetY })
                        },
                },

                tiltUp: {
                        name: 'Tilt Up',
                        description: 'Tilt the current frame up (relative: -100~100 step, absolute: 0~1080 pixel)',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 'relative', label: 'Relative (-100~100)' },
                                                { id: 'absolute', label: 'Absolute (0~1920x1080)' },
                                        ],
                                        default: 'relative',
                                },
                                {
                                        type: 'number',
                                        id: 'target_x',
                                        label: 'Target X (relative: -100~100, absolute: 0~1920)',
                                        default: 0,
                                        min: -100,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'target_y',
                                        label: 'Target Y (relative: -100~100, absolute: 0~1080)',
                                        default: -10,
                                        min: -100,
                                        max: 1080,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = String(action.options.mode) as 'relative' | 'absolute'
                                const targetX = Number(action.options.target_x)
                                const targetY = Number(action.options.target_y)
                                await instance.api?.currentFrame(cameraId, mode, { target_x: targetX, target_y: targetY })
                        },
                },

                tiltDown: {
                        name: 'Tilt Down',
                        description: 'Tilt the current frame down (relative: -100~100 step, absolute: 0~1080 pixel)',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 'relative', label: 'Relative (-100~100)' },
                                                { id: 'absolute', label: 'Absolute (0~1920x1080)' },
                                        ],
                                        default: 'relative',
                                },
                                {
                                        type: 'number',
                                        id: 'target_x',
                                        label: 'Target X (relative: -100~100, absolute: 0~1920)',
                                        default: 0,
                                        min: -100,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'target_y',
                                        label: 'Target Y (relative: -100~100, absolute: 0~1080)',
                                        default: 10,
                                        min: -100,
                                        max: 1080,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = String(action.options.mode) as 'relative' | 'absolute'
                                const targetX = Number(action.options.target_x)
                                const targetY = Number(action.options.target_y)
                                await instance.api?.currentFrame(cameraId, mode, { target_x: targetX, target_y: targetY })
                        },
                },

                zoomIn: {
                        name: 'Zoom In',
                        description: 'Zoom in the current frame',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                                {
                                        type: 'number',
                                        id: 'amount',
                                        label: 'Amount (1-60)',
                                        default: 5,
                                        min: 1,
                                        max: 60,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const amount = Math.abs(Number(action.options.amount))
                                await instance.api?.currentFrame(cameraId, 'relative', { auto_zoom_ratio: amount })
                        },
                },

                zoomOut: {
                        name: 'Zoom Out',
                        description: 'Zoom out the current frame',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                                {
                                        type: 'number',
                                        id: 'amount',
                                        label: 'Amount (1-60)',
                                        default: 5,
                                        min: 1,
                                        max: 60,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const amount = -Math.abs(Number(action.options.amount))
                                await instance.api?.currentFrame(cameraId, 'relative', { auto_zoom_ratio: amount })
                        },
                },

                autoFaceSearchToggle: {
                        name: 'Auto Face Search Toggle',
                        description: 'Toggle Auto Face Search on/off',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                const isEnabled = state?.AutoFaceSearch === true
                                await instance.api?.autoFaceSearch(cameraId, isEnabled ? 0 : 1)
                        },
                },

                autoStartAreaToggle: {
                        name: 'Auto Start Area Toggle',
                        description: 'Toggle Auto Start Area on/off',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                const isEnabled = state?.auto_start_area?.AutoStartAreaEnable === 1
                                await instance.api?.autoStartArea(cameraId, isEnabled ? 0 : 1)
                        },
                },

                maskAreaClear: {
                        name: 'Mask Area Clear',
                        description: 'Clear a Mask Area by setting it to zero',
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
                                        id: 'area_id',
                                        label: 'Mask Area Number',
                                        choices: maskAreaChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const areaId = Number(action.options.area_id)
                                await instance.api?.clearMaskArea(cameraId, areaId)
                        },
                },

                framingEnableToggle: {
                        name: 'Framing Enable Toggle',
                        description: 'Toggle Auto Framing enable/disable',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const state = instance.cameraStates.get(cameraId)
                                const isEnabled = state?.FramingEnable !== undefined && state.FramingEnable > 0
                                await instance.api?.framingEnable(cameraId, !isEnabled)
                        },
                },

                targetPositionOnRefCam: {
                        name: 'Target Position (Reference Camera)',
                        description: 'Select, add, or remove framing targets on reference camera',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 'select', label: 'Select' },
                                                { id: 'plus', label: 'Add (+)' },
                                                { id: 'minus', label: 'Remove (-)' },
                                        ],
                                        default: 'select',
                                },
                                {
                                        type: 'number',
                                        id: 'target_x',
                                        label: 'X Coordinate (0-1920)',
                                        default: 960,
                                        min: 0,
                                        max: 1920,
                                },
                                {
                                        type: 'number',
                                        id: 'target_y',
                                        label: 'Y Coordinate (0-1080)',
                                        default: 540,
                                        min: 0,
                                        max: 1080,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = String(action.options.mode) as 'select' | 'plus' | 'minus'
                                const targetX = Number(action.options.target_x)
                                const targetY = Number(action.options.target_y)
                                await instance.api?.targetPosition(cameraId, mode, targetX, targetY, 1)
                        },
                },

                getImage: {
                        name: 'Get Image (Log URL)',
                        description: 'Log the URL for retrieving a thumbnail image from the Auto Framing Plugin',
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
                                        id: 'category',
                                        label: 'Image Category',
                                        choices: [
                                                { id: 'CurrentFrame', label: 'Current Frame' },
                                                { id: 'TargetFrame', label: 'Target Frame' },
                                                { id: 'AdvancedPreset', label: 'Advanced Preset' },
                                        ],
                                        default: 'CurrentFrame',
                                },
                                {
                                        type: 'number',
                                        id: 'number',
                                        label: 'Preset/Frame Number (for TargetFrame/AdvancedPreset)',
                                        default: 1,
                                        min: 1,
                                        max: 20,
                                },
                        ],
                        callback: async (action) => {
                                if (!instance.api) return
                                const cameraId = Number(action.options.camera_id)
                                const category = String(action.options.category) as 'CurrentFrame' | 'TargetFrame' | 'AdvancedPreset'
                                const number = category !== 'CurrentFrame' ? Number(action.options.number) : undefined
                                const url = instance.api.getImageUrl(category, cameraId, number)
                                instance.log('info', `GetImage URL: ${url}`)
                        },
                },

                atCameraControl: {
                        name: 'Auto Tracking: Camera Control',
                        description: 'Enable or disable Auto Tracking function for a camera',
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
                                        id: 'control',
                                        label: 'Control',
                                        choices: [
                                                { id: 'start', label: 'Start (Enable)' },
                                                { id: 'stop', label: 'Stop (Disable)' },
                                        ],
                                        default: 'start',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const control = String(action.options.control) as 'start' | 'stop'
                                const response = await instance.autoTrackingApi?.cameraControl(cameraId, control)
                                if (response?.resp === 'ack') {
                                        instance.autoTrackingControlEnabled?.set(cameraId, control === 'start')
                                        instance.sampleFeedbackCameraId = cameraId
                                        updateAutoTrackingSampleVariables(instance, cameraId)
                                        instance.checkFeedbacks('auto_tracking_enabled')
                                }
                        },
                },

                atTracking: {
                        name: 'Auto Tracking: Tracking',
                        description: 'Start or stop the tracking process',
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
                                        id: 'process',
                                        label: 'Process',
                                        choices: [
                                                { id: 'start', label: 'Start' },
                                                { id: 'stop', label: 'Stop' },
                                        ],
                                        default: 'start',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const process = String(action.options.process) as 'start' | 'stop'
                                const response = await instance.autoTrackingApi?.tracking(cameraId, process)
                                if (response?.resp === 'ack') {
                                        const state = instance.autoTrackingStates.get(cameraId) ?? { resp: 'ack' as const }
                                        instance.autoTrackingStates.set(cameraId, { ...state, tracking: process === 'start' ? 1 : 0 })
                                        instance.sampleFeedbackCameraId = cameraId
                                        updateAutoTrackingSampleVariables(instance, cameraId)
                                        instance.checkFeedbacks('auto_tracking_running')
                                }
                        },
                },

                atAngle: {
                        name: 'Auto Tracking: Angle',
                        description: 'Set camera angle mode during auto tracking',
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
                                        id: 'mode',
                                        label: 'Angle Mode',
                                        choices: [
                                                { id: 'upper', label: 'Upper Body' },
                                                { id: 'body', label: 'Full Body' },
                                                { id: 'full', label: 'Full Shot' },
                                                { id: 'off', label: 'Off' },
                                        ],
                                        default: 'upper',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = String(action.options.mode) as 'upper' | 'body' | 'full' | 'off'
                                await instance.autoTrackingApi?.angle(cameraId, mode)
                        },
                },

                atCameraState: {
                        name: 'Auto Tracking: Get Camera State',
                        description: 'Get the auto tracking state of a camera',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'camera_id',
                                        label: 'Camera',
                                        choices: cameraIdChoices,
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                if (!instance.autoTrackingApi) return
                                const cameraId = Number(action.options.camera_id)
                                try {
                                        const response = await instance.autoTrackingApi.cameraState(cameraId)
                                        if (response.resp === 'ack') {
                                                instance.autoTrackingStates.set(cameraId, response)
                                                instance.log('info', `Camera ${cameraId} state: tracking=${response.tracking}, detection=${response.detection}`)
                                                instance.checkFeedbacks()
                                        }
                                } catch (error) {
                                        instance.log('error', `Failed to get camera state: ${error}`)
                                }
                        },
                },

                atTrackingControl: {
                        name: 'Auto Tracking: Tracking Control',
                        description: 'Start or stop tracking (alternative command)',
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
                                        id: 'enable',
                                        label: 'Enable',
                                        choices: [
                                                { id: 'on', label: 'On' },
                                                { id: 'off', label: 'Off' },
                                        ],
                                        default: 'on',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const enable = String(action.options.enable) as 'on' | 'off'
                                await instance.autoTrackingApi?.trackingControl(cameraId, enable)
                        },
                },

                atAutoFaceSearch: {
                        name: 'Auto Tracking: Auto Face Search',
                        description: 'Enable or disable Auto Face Search',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 1, label: 'Enable' },
                                                { id: 0, label: 'Disable' },
                                        ],
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = Number(action.options.mode) as 0 | 1
                                const response = await instance.autoTrackingApi?.autoFaceSearch(cameraId, mode)
                                if (response?.resp === 'ack') {
                                        const state = instance.autoTrackingStates.get(cameraId) ?? { resp: 'ack' as const }
                                        instance.autoTrackingStates.set(cameraId, { ...state, auto_face_search: mode })
                                        instance.sampleFeedbackCameraId = cameraId
                                        updateAutoTrackingSampleVariables(instance, cameraId)
                                        instance.checkFeedbacks('auto_tracking_auto_face_search')
                                }
                        },
                },

                atPreset: {
                        name: 'Auto Tracking: Preset',
                        description: 'Set, clear, or recall a camera preset',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 'recall', label: 'Recall' },
                                                { id: 'set', label: 'Set' },
                                                { id: 'clear', label: 'Clear' },
                                        ],
                                        default: 'recall',
                                },
                                {
                                        type: 'number',
                                        id: 'preset_num',
                                        label: 'Preset Number (1-100)',
                                        default: 1,
                                        min: 1,
                                        max: 100,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = String(action.options.mode) as 'set' | 'clear' | 'recall'
                                const presetNum = Number(action.options.preset_num)
                                await instance.autoTrackingApi?.preset(cameraId, mode, presetNum)
                        },
                },

                atTargetFace: {
                        name: 'Auto Tracking: Target Face',
                        description: 'Select a face by ID or clear the Auto Tracking face target',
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
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 'select', label: 'Select' },
                                                { id: 'clear', label: 'Clear' },
                                        ],
                                        default: 'select',
                                },
                                {
                                        type: 'number',
                                        id: 'face_id',
                                        label: 'Face ID',
                                        default: 1,
                                        min: 1,
                                        max: 999999,
                                        isVisible: (options) => options.mode === 'select',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const mode = String(action.options.mode) as 'select' | 'clear'
                                const faceId = mode === 'select' ? Number(action.options.face_id) : undefined
                                await instance.autoTrackingApi?.targetFace(cameraId, mode, faceId)
                        },
                },

                atCropFunction: {
                        name: 'Auto Tracking: Crop Function',
                        description: 'Enable or disable crop output',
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
                                        id: 'function_mode',
                                        label: 'Crop Function',
                                        choices: [
                                                { id: 'on', label: 'On' },
                                                { id: 'off', label: 'Off' },
                                        ],
                                        default: 'on',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const functionMode = String(action.options.function_mode) as 'on' | 'off'
                                const response = await instance.autoTrackingApi?.cropFunction(cameraId, functionMode)
                                if (response?.resp === 'ack') {
                                        instance.autoTrackingCropFunctionEnabled.set(cameraId, functionMode === 'on')
                                        instance.sampleFeedbackCameraId = cameraId
                                        updateAutoTrackingSampleVariables(instance, cameraId)
                                        instance.checkFeedbacks('auto_tracking_crop_function')
                                }
                        },
                },

                atCropStartStop: {
                        name: 'Auto Tracking: Crop Tracking Start/Stop',
                        description: 'Start or stop crop tracking for a color target',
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
                                        id: 'target',
                                        label: 'Crop Target',
                                        choices: cropTargetChoices,
                                        default: 'yellow',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'process',
                                        label: 'Process',
                                        choices: [
                                                { id: 'start', label: 'Start' },
                                                { id: 'stop', label: 'Stop' },
                                        ],
                                        default: 'start',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const target = String(action.options.target) as CropTarget
                                const process = String(action.options.process) as 'start' | 'stop'
                                const response = await instance.autoTrackingApi?.cropStartStop(cameraId, target, process)
                                if (response?.resp === 'ack') {
                                        const states = instance.autoTrackingCropRunning.get(cameraId) ?? {
                                                yellow: false,
                                                green: false,
                                                magenta: false,
                                        }
                                        instance.autoTrackingCropRunning.set(cameraId, {
                                                ...states,
                                                [target]: process === 'start',
                                        })
                                        instance.sampleFeedbackCameraId = cameraId
                                        updateAutoTrackingSampleVariables(instance, cameraId)
                                        instance.checkFeedbacks('auto_tracking_crop_running')
                                }
                        },
                },

                atCropAngle: {
                        name: 'Auto Tracking: Crop Angle',
                        description: 'Set the crop framing angle for a color target',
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
                                        id: 'target',
                                        label: 'Crop Target',
                                        choices: cropTargetChoices,
                                        default: 'yellow',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'mode',
                                        label: 'Angle Mode',
                                        choices: [
                                                { id: 'upper', label: 'Upper Body' },
                                                { id: 'body', label: 'Full Body' },
                                                { id: 'full', label: 'Full' },
                                                { id: 'off', label: 'Off' },
                                        ],
                                        default: 'upper',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const target = String(action.options.target) as CropTarget
                                const mode = String(action.options.mode) as TrackingAngle
                                await instance.autoTrackingApi?.cropAngle(cameraId, target, mode)
                        },
                },

                atCropTargetFace: {
                        name: 'Auto Tracking: Crop Target Face',
                        description: 'Select or clear a face for a color crop target',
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
                                        id: 'target',
                                        label: 'Crop Target',
                                        choices: cropTargetChoices,
                                        default: 'yellow',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 'select', label: 'Select' },
                                                { id: 'clear', label: 'Clear' },
                                        ],
                                        default: 'select',
                                },
                                {
                                        type: 'number',
                                        id: 'face_id',
                                        label: 'Face ID',
                                        default: 1,
                                        min: 1,
                                        max: 999999,
                                        isVisible: (options) => options.mode === 'select',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const target = String(action.options.target) as CropTarget
                                const mode = String(action.options.mode) as 'select' | 'clear'
                                const faceId = mode === 'select' ? Number(action.options.face_id) : undefined
                                await instance.autoTrackingApi?.cropTargetFace(cameraId, target, mode, faceId)
                        },
                },

                atCropAutoFaceSearch: {
                        name: 'Auto Tracking: Crop Auto Face Search',
                        description: 'Enable or disable auto face search for a color crop target',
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
                                        id: 'target',
                                        label: 'Crop Target',
                                        choices: cropTargetChoices,
                                        default: 'green',
                                },
                                {
                                        type: 'dropdown',
                                        id: 'mode',
                                        label: 'Mode',
                                        choices: [
                                                { id: 1, label: 'Enable' },
                                                { id: 0, label: 'Disable' },
                                        ],
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const target = String(action.options.target) as CropTarget
                                const mode = Number(action.options.mode) as 0 | 1
                                const response = await instance.autoTrackingApi?.cropAutoFaceSearch(cameraId, target, mode)
                                if (response?.resp === 'ack') {
                                        const states = instance.autoTrackingCropAutoFaceSearch.get(cameraId) ?? {
                                                yellow: false,
                                                green: false,
                                                magenta: false,
                                        }
                                        instance.autoTrackingCropAutoFaceSearch.set(cameraId, {
                                                ...states,
                                                [target]: mode === 1,
                                        })
                                        instance.sampleFeedbackCameraId = cameraId
                                        updateAutoTrackingSampleVariables(instance, cameraId)
                                        instance.checkFeedbacks('auto_tracking_crop_auto_face_search')
                                }
                        },
                },

                atCropAdjust: {
                        name: 'Auto Tracking: Crop Adjust',
                        description: 'Select which color crop frame to adjust',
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
                                        id: 'target',
                                        label: 'Crop Target',
                                        choices: cropTargetChoices,
                                        default: 'green',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const target = String(action.options.target) as CropTarget
                                await instance.autoTrackingApi?.cropAdjust(cameraId, target)
                        },
                },

                atCropOutput: {
                        name: 'Auto Tracking: Crop Output',
                        description: 'Select the color crop output',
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
                                        id: 'target',
                                        label: 'Crop Target',
                                        choices: cropTargetChoices,
                                        default: 'magenta',
                                },
                        ],
                        callback: async (action) => {
                                const cameraId = Number(action.options.camera_id)
                                const target = String(action.options.target) as CropTarget
                                await instance.autoTrackingApi?.cropOutput(cameraId, target)
                        },
                },

                atSdiOutputSelect: {
                        name: 'Auto Tracking: SDI Output Select',
                        description: 'Select Full or Crop output for SDI',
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
                                        id: 'mode',
                                        label: 'Output Mode',
                                        choices: [
                                                { id: 0, label: 'Full' },
                                                { id: 1, label: 'Crop' },
                                        ],
                                        default: 0,
                                },
                        ],
                        callback: async (action) => {
                                await instance.autoTrackingApi?.sdiOutputSelect(
                                        Number(action.options.camera_id),
                                        Number(action.options.mode) as 0 | 1,
                                )
                        },
                },

                atNdiOutputSelect: {
                        name: 'Auto Tracking: NDI Output Select',
                        description: 'Select Full or Crop output for NDI',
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
                                        id: 'mode',
                                        label: 'Output Mode',
                                        choices: [
                                                { id: 0, label: 'Full' },
                                                { id: 1, label: 'Crop' },
                                        ],
                                        default: 0,
                                },
                        ],
                        callback: async (action) => {
                                await instance.autoTrackingApi?.ndiOutputSelect(
                                        Number(action.options.camera_id),
                                        Number(action.options.mode) as 0 | 1,
                                )
                        },
                },

                atIp2OutputSelect: {
                        name: 'Auto Tracking: IP2 Output Select',
                        description: 'Select Full or Crop output for IP2',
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
                                        id: 'mode',
                                        label: 'Output Mode',
                                        choices: [
                                                { id: 0, label: 'Full' },
                                                { id: 1, label: 'Crop' },
                                        ],
                                        default: 0,
                                },
                        ],
                        callback: async (action) => {
                                await instance.autoTrackingApi?.ip2OutputSelect(
                                        Number(action.options.camera_id),
                                        Number(action.options.mode) as 0 | 1,
                                )
                        },
                },

                vmSwitchPgm: {
                        name: 'Video Mixer: Switch PGM',
                        description: 'Switch PGM to a specific cell',
                        options: [
                                {
                                        type: 'number',
                                        id: 'cell',
                                        label: 'Cell Number (1-14, where 13=A, 14=B)',
                                        default: 1,
                                        min: 1,
                                        max: 14,
                                },
                        ],
                        callback: async (action) => {
                                const cell = Number(action.options.cell)
                                await instance.videoMixerApi?.switchPgm(cell)
                        },
                },

                vmDsk: {
                        name: 'Video Mixer: DSK Control',
                        description: 'Turn Down Stream Key on or off',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'control',
                                        label: 'Control',
                                        choices: [
                                                { id: 1, label: 'On' },
                                                { id: 0, label: 'Off' },
                                        ],
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const control = Number(action.options.control) as 0 | 1
                                const response = await instance.videoMixerApi?.dsk(control)
                                if (response?.resp === 'ack') {
                                        instance.videoMixerDskOn = control === 1
                                        instance.setVariableValues({
                                                vm_dsk: instance.videoMixerDskOn ? 'ON' : 'OFF',
                                                video_mixer_dsk: instance.videoMixerDskOn ? 'ON' : 'OFF',
                                        })
                                        instance.checkFeedbacks('video_mixer_dsk_on')
                                }
                        },
                },

                vmCaptureScreenshot: {
                        name: 'Video Mixer: Capture Screenshot',
                        description: 'Capture PGM or KEY image',
                        options: [
                                {
                                        type: 'dropdown',
                                        id: 'control',
                                        label: 'Capture Type',
                                        choices: [
                                                { id: 1, label: 'PGM Video' },
                                                { id: 2, label: 'KEY Video' },
                                        ],
                                        default: 1,
                                },
                        ],
                        callback: async (action) => {
                                const control = Number(action.options.control) as 1 | 2
                                await instance.videoMixerApi?.captureScreenshot(control, 0)
                        },
                },

                vmCaptureAiBackground: {
                        name: 'Video Mixer: Capture AI Background',
                        description: 'Capture background image for AI Keying',
                        options: [
                                {
                                        type: 'number',
                                        id: 'input',
                                        label: 'Input Number (1-4)',
                                        default: 1,
                                        min: 1,
                                        max: 4,
                                },
                                {
                                        type: 'number',
                                        id: 'bkgd',
                                        label: 'Background Number (1-4)',
                                        default: 1,
                                        min: 1,
                                        max: 4,
                                },
                        ],
                        callback: async (action) => {
                                const input = Number(action.options.input)
                                const bkgd = Number(action.options.bkgd)
                                await instance.videoMixerApi?.captureAiBackground(input, bkgd)
                        },
                },

                vmGetMultiViewLayout: {
                        name: 'Video Mixer: Get Multi View Layout',
                        description: 'Get current Multi View layout setting',
                        options: [],
                        callback: async () => {
                                if (!instance.videoMixerApi) return
                                try {
                                        const response = await instance.videoMixerApi.getMultiViewLayout()
                                        if (response.resp === 'ack' && response.layout !== undefined) {
                                                instance.videoMixerLayout = response.layout
                                                instance.log('info', `Multi View Layout: ${response.layout}`)
                                                instance.checkFeedbacks()
                                        }
                                } catch (error) {
                                        instance.log('error', `Failed to get layout: ${error}`)
                                }
                        },
                },

                vmGetPgmCell: {
                        name: 'Video Mixer: Get PGM Cell',
                        description: 'Get current PGM selection cell',
                        options: [],
                        callback: async () => {
                                if (!instance.videoMixerApi) return
                                try {
                                        const response = await instance.videoMixerApi.getPgmCell()
                                        if (response.resp === 'ack' && response.cell !== undefined) {
                                                instance.videoMixerPgmCell = response.cell
                                                instance.log('info', `PGM Cell: ${response.cell}`)
                                                instance.checkFeedbacks()
                                        }
                                } catch (error) {
                                        instance.log('error', `Failed to get PGM cell: ${error}`)
                                }
                        },
                },

                vmControlVolume: {
                        name: 'Video Mixer: Control Volume',
                        description: 'Set output audio volume',
                        options: [
                                {
                                        type: 'number',
                                        id: 'volume',
                                        label: 'Volume (0-100)',
                                        default: 100,
                                        min: 0,
                                        max: 100,
                                },
                        ],
                        callback: async (action) => {
                                const volume = Number(action.options.volume)
                                await instance.videoMixerApi?.controlVolume(volume)
                        },
                },

                vmGetVmEnableStatus: {
                        name: 'Video Mixer: Get Enable Status',
                        description: 'Get Video Mixer enable status',
                        options: [],
                        callback: async () => {
                                if (!instance.videoMixerApi) return
                                try {
                                        const response = await instance.videoMixerApi.getVmEnableStatus()
                                        if (response.resp === 'ack' && response.enable !== undefined) {
                                                instance.videoMixerEnabled = response.enable === 1
                                                instance.log('info', `Video Mixer Enabled: ${instance.videoMixerEnabled}`)
                                                instance.checkFeedbacks()
                                        }
                                } catch (error) {
                                        instance.log('error', `Failed to get VM status: ${error}`)
                                }
                        },
                },
        }

        const sampleHandlerIds = new Set([
                'atCameraControl', 'atTracking', 'atAngle', 'atTargetFace', 'atAutoFaceSearch', 'atPreset',
                'atCropFunction', 'atCropStartStop', 'atCropAngle', 'atCropTargetFace', 'atCropAutoFaceSearch',
                'atCropAdjust', 'atCropOutput', 'atSdiOutputSelect', 'atNdiOutputSelect', 'atIp2OutputSelect',
                'framingEnable', 'framingStart', 'framingStop', 'framingStatePolling', 'targetIdSelect', 'nextTarget',
                'trackingControl', 'trackingControlStep', 'autoFaceSearch', 'presetRecall', 'presetSet', 'presetClear',
                'targetFrameRecall', 'targetFrameSet', 'targetFrameClear', 'autoZoom', 'vmSwitchPgm', 'vmDsk',
        ])
        return Object.fromEntries(
                Object.entries(definitions).filter(([actionId]) => actionId === 'mps_execute' || sampleHandlerIds.has(actionId)),
        ) as CompanionActionDefinitions
}

export function getActions(instance: PanasonicAutoFramingInstance): CompanionActionDefinitions {
        const definitions = getActionDefinitions(instance)
        const execute = definitions.mps_execute
        if (!execute) return {}

        const actionSpecs = [
                { id: 'atCameraControl', name: '【AutoTracking】 Tracking Function (Enable/Disable)', service: 'auto_tracking', command: 'camera_control', optionIds: ['id', 'control'] },
                { id: 'atTracking', name: '【AutoTracking】 Tracking (Start/Stop)', service: 'auto_tracking', command: 'tracking', optionIds: ['id', 'process'] },
                { id: 'atAngle', name: '【AutoTracking】 Angle (Upper Body, Full Body, Full, Off)', service: 'auto_tracking', command: 'angle', optionIds: ['id', 'angle_mode'] },
                { id: 'atTargetFace', name: '【AutoTracking】 Target Face (Select/Clear)', service: 'auto_tracking', command: 'target_face', optionIds: ['id', 'face_mode', 'face_id'] },
                { id: 'atAutoFaceSearch', name: '【AutoTracking】 AutoFace Search (On/Off)', service: 'auto_tracking', command: 'auto_face_search', optionIds: ['id', 'mode01'] },
                { id: 'atPreset', name: '【AutoTracking】 Preset (Recall/Set/Clear)', service: 'auto_tracking', command: 'preset', optionIds: ['id', 'preset_mode', 'preset_num'] },
                { id: 'atCropFunction', name: '【AutoTracking】 Crop Tracking Function (Enable/Disable)', service: 'auto_tracking', command: 'crop_function', optionIds: ['id', 'function'] },
                { id: 'atCropStartStop', name: '【AutoTracking】 Crop Tracking (Start/Stop)', service: 'auto_tracking', command: 'crop_start_stop', optionIds: ['id', 'target', 'process'] },
                { id: 'atCropAngle', name: '【AutoTracking】 Crop Y/G/MG Angle (Upper Body, Full Body, Full, Off)', service: 'auto_tracking', command: 'crop_angle', optionIds: ['id', 'target', 'angle_mode'] },
                { id: 'atCropTargetFace', name: '【AutoTracking】 Crop Y/G/MG Target Face (Select/Clear)', service: 'auto_tracking', command: 'crop_target_face', optionIds: ['id', 'target', 'face_mode', 'crop_face_id'] },
                { id: 'atCropAutoFaceSearch', name: '【AutoTracking】 Crop Y/G/MG AutoFace Search (On/Off)', service: 'auto_tracking', command: 'crop_auto_face_search', optionIds: ['id', 'target', 'mode01'] },
                { id: 'atCropAdjust', name: '【AutoTracking】 Crop Adjust Select (Y/G/MG)', service: 'auto_tracking', command: 'crop_adjust', optionIds: ['id', 'target'] },
                { id: 'atCropOutput', name: '【AutoTracking】 Crop Output Select (Y/G/MG)', service: 'auto_tracking', command: 'crop_output', optionIds: ['id', 'target'] },
                { id: 'atSdiOutputSelect', name: '【AutoTracking】 SDI Output Select (Full/Crop)', service: 'auto_tracking', command: 'sdi_output', optionIds: ['id', 'output_mode'] },
                { id: 'atNdiOutputSelect', name: '【AutoTracking】 NDI Output Select (Full/Crop)', service: 'auto_tracking', command: 'ndi_output', optionIds: ['id', 'output_mode'] },
                { id: 'atIp2OutputSelect', name: '【AutoTracking】 IP2 Output Select (Full/Crop)', service: 'auto_tracking', command: 'ip2_output', optionIds: ['id', 'output_mode'] },
                { id: 'atStatePolling', name: '【AutoTracking】 TrackingState Polling (Start/Stop)', service: 'auto_tracking', command: 'state_polling', optionIds: ['id', 'polling_process', 'at_polling_interval_ms'] },
                { id: 'framingEnable', name: '【AutoFraming】 Framing Function (Enable/Disable)', service: 'auto_framing', command: 'framing_enable', optionIds: ['id', 'enable'] },
                { id: 'framingStartStop', name: '【AutoFraming】 Framing (Start/Stop)', service: 'auto_framing', command: 'framing_start_stop', optionIds: ['id', 'process'] },
                { id: 'framingStatePolling', name: '【AutoFraming】 FramingState Polling (Start/Stop)', service: 'auto_framing', command: 'framing_state', optionIds: ['id', 'polling_process', 'af_polling_interval_ms'] },
                { id: 'targetIdSelect', name: '【AutoFraming】 Target Select by ID', service: 'auto_framing', command: 'target_id', optionIds: ['id', 'reference_camera_id', 'target_source', 'target_slot_source', 'target_slot', 'global_person_slot', 'camera_person_slot', 'target_id_expression'] },
                { id: 'nextTarget', name: '【AutoFraming】 Next Target (Left/Right)', service: 'auto_framing', command: 'next_target', optionIds: ['id', 'reference_camera_id', 'framing_state_source', 'next_target_direction', 'next_target_vertical_match_ratio'] },
                { id: 'trackingControl', name: '【AutoFraming】 Tracking Parameters (Sensitivity, Pan/Tilt Speed, Zoom Speed)', service: 'auto_framing', command: 'tracking_control', optionIds: ['id', 'af_tracking_param', 'af_tracking_value'] },
                { id: 'trackingControlStep', name: '【AutoFraming】 Tracking Parameters (Inc/Dec)', service: 'auto_framing', command: 'tracking_control_step', optionIds: ['id', 'af_tracking_step_param', 'af_tracking_step_direction'] },
                { id: 'autoFaceSearch', name: '【AutoFraming】 AutoFace Search (On/Off)', service: 'auto_framing', command: 'auto_face_search', optionIds: ['id', 'mode01'] },
                { id: 'afPreset', name: '【AutoFraming】 Advanced Preset (Recall/Set/Clear)', service: 'auto_framing', command: 'preset', optionIds: ['id', 'preset_mode', 'preset_num'] },
                { id: 'afTargetFrame', name: '【AutoFraming】 Target Frame (Recall/Set/Clear)', service: 'auto_framing', command: 'target_frame', optionIds: ['id', 'preset_mode', 'preset_num'] },
                { id: 'autoZoom', name: '【AutoFraming】 AutoZoom (On/Off)', service: 'auto_framing', command: 'auto_zoom', optionIds: ['id', 'mode01'] },
                { id: 'vmSwitchPgm', name: '【VideoMixer】 Select PGM source', service: 'video_mixer', command: 'spgm', optionIds: ['video_cell'] },
                { id: 'vmDsk', name: '【VideoMixer】 DSK Control (On/Off)', service: 'video_mixer', command: 'sdsk', optionIds: ['video_dsk_control'] },
                { id: 'vmControlVolume', name: '【VideoMixer】 Audio Volume Controll', service: 'video_mixer', command: 'control_volume', optionIds: ['volume_operation', 'volume', 'volume_step'] },
                { id: 'vmStatePolling', name: '【VideoMixer】 VideoMixerState Polling (Start/Stop)', service: 'video_mixer', command: 'state_polling', optionIds: ['polling_process', 'vm_polling_interval_ms'] },
        ] as const

        const commandOptionId = (service: string): string => {
                if (service === 'auto_tracking') return 'at_command'
                if (service === 'auto_framing') return 'af_command'
                return 'vm_command'
        }

        const actions: CompanionActionDefinitions = {}
        for (const spec of actionSpecs) {
                const routeOptions = { service: spec.service, [commandOptionId(spec.service)]: spec.command }
                const optionSource = spec.optionIds.map((optionId) => execute.options.find((option) => option.id === optionId))
                const options = optionSource.map((option) => {
                        if (!option) throw new Error(`Missing option definition for ${spec.id}`)
                        if (!option.isVisible) return option
                        return {
                                ...option,
                                label: option.id === 'id' && spec.service === 'auto_framing' && ['target_id', 'next_target'].includes(spec.command)
                                        ? 'Control Camera ID'
                                        : option.label,
                                isVisible: createSerializableVisibility(option.isVisible, routeOptions),
                        }
                })
                const action: CompanionActionDefinition = {
                        name: spec.name,
                        description: `Run the ${spec.name.slice(spec.name.indexOf(']') + 2)} operation`,
                        options,
                        callback: async (action, context) => {
                                await execute.callback({ options: { ...routeOptions, ...action.options } } as never, context)
                        },
                }
                actions[spec.id] = action
        }
        return actions
}
