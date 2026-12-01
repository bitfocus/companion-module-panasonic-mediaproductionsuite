import type {
	CompanionMigrationAction,
	CompanionOptionValues,
	CompanionStaticUpgradeProps,
	CompanionStaticUpgradeResult,
	CompanionStaticUpgradeScript,
	CompanionUpgradeContext,
} from '@companion-module/base'
import { resolveModuleConfig, type ModuleConfig } from './config.js'

const mpsExecuteDefaults = {
	service: 'auto_tracking',
	at_command: 'camera_control',
	af_command: 'framing_enable',
	vm_command: 'spgm',
	id: 1,
	control: 'start',
	process: 'start',
	polling_process: 'start',
	af_polling_interval_ms: 500,
	enable: 'on',
	angle_mode: 'upper',
	face_mode: 'select',
	face_id: 1,
	crop_face_id: 1,
	mode01: '1',
	preset_mode: 'recall',
	preset_num: 1,
	function: 'on',
	target: 'yellow',
	output_mode: '0',
	target_source: 'slot',
	target_slot: 1,
	target_id_expression: '6239',
	next_target_direction: 'R',
	next_target_vertical_match_ratio: 70,
	af_tracking_param: 'sensitivity',
	af_tracking_value: '0',
	af_tracking_step_param: 'sensitivity',
	af_tracking_step_direction: 'inc',
	video_cell: 1,
	video_dsk_control: '1',
}

const legacyTrackingParameters = ['pt_speed', 'z_speed', 'sensitivity'] as const

function firstLegacyTrackingParameter(
	options: CompanionOptionValues,
): (typeof legacyTrackingParameters)[number] | undefined {
	return legacyTrackingParameters.find(
		(parameter) => options[parameter] !== undefined && options[parameter] !== 'unchanged',
	)
}

function migrateLegacyTrackingControl(action: CompanionMigrationAction): CompanionMigrationAction | undefined {
	if (action.options.id !== undefined && action.options.camera_id === undefined) return undefined
	const parameter = firstLegacyTrackingParameter(action.options)
	if (parameter === undefined) return undefined
	return {
		...action,
		actionId: 'trackingControl',
		options: {
			id: Number(action.options.camera_id ?? 1),
			af_tracking_param: parameter,
			af_tracking_value: String(action.options[parameter]),
		},
	}
}

const legacyFeedbackRenames: Record<string, { feedbackId: string; options?: CompanionOptionValues }> = {
	framingEnabled: { feedbackId: 'auto_framing_enabled' },
	framingRunning: { feedbackId: 'auto_framing_running' },
	autoZoomEnabled: { feedbackId: 'auto_framing_auto_zoom' },
	autoFaceSearchEnabled: { feedbackId: 'auto_framing_auto_face_search' },
	atTrackingActive: { feedbackId: 'auto_tracking_running', options: { state: 'on' } },
	atConnectionState: { feedbackId: 'auto_tracking_enabled', options: { state: 'enabled' } },
}

function migrateAction(action: CompanionMigrationAction): CompanionMigrationAction | undefined {
	const oldOptions = action.options
	if (action.actionId === 'mps_execute') {
		const options: CompanionOptionValues = { ...mpsExecuteDefaults, ...oldOptions }
		if (oldOptions.function === undefined && oldOptions.function_mode !== undefined) {
			options.function = String(oldOptions.function_mode)
		}
		if (
			oldOptions.service === 'auto_tracking' &&
			oldOptions.at_command === 'crop_target_face' &&
			oldOptions.crop_face_id === undefined &&
			oldOptions.face_id !== undefined
		) {
			options.crop_face_id = Number(oldOptions.face_id)
		}
		delete options.function_mode
		return { ...action, options }
	}
	const cameraId = Number(oldOptions.camera_id ?? 1)
	const options: Record<string, string | number | boolean> = { ...mpsExecuteDefaults, id: cameraId }
	const set = (service: string, command: string, values: Record<string, string | number | boolean> = {}): void => {
		Object.assign(options, values)
		options.service = service
		if (service === 'auto_tracking') options.at_command = command
		else if (service === 'auto_framing') options.af_command = command
		else options.vm_command = command
	}
	const copyString = (key: string, fallback: string): string => String(oldOptions[key] ?? fallback)
	const copyNumber = (key: string, fallback: number): number => Number(oldOptions[key] ?? fallback)

	switch (action.actionId) {
		case 'atCameraControl':
			set('auto_tracking', 'camera_control', { control: copyString('control', 'start') })
			break
		case 'atTracking':
			set('auto_tracking', 'tracking', { process: copyString('process', 'start') })
			break
		case 'atAngle':
			set('auto_tracking', 'angle', { angle_mode: copyString('mode', 'upper') })
			break
		case 'atTargetFace':
			set('auto_tracking', 'target_face', {
				face_mode: copyString('mode', 'select'),
				face_id: copyNumber('face_id', 1),
			})
			break
		case 'atAutoFaceSearch':
			set('auto_tracking', 'auto_face_search', { mode01: copyString('mode', '1') })
			break
		case 'atPreset':
			set('auto_tracking', 'preset', {
				preset_mode: copyString('mode', 'recall'),
				preset_num: copyNumber('preset_num', 1),
			})
			break
		case 'atCropFunction':
			set('auto_tracking', 'crop_function', { function: copyString('function_mode', 'on') })
			break
		case 'atCropStartStop':
			set('auto_tracking', 'crop_start_stop', {
				target: copyString('target', 'yellow'),
				process: copyString('process', 'start'),
			})
			break
		case 'atCropAngle':
			set('auto_tracking', 'crop_angle', {
				target: copyString('target', 'yellow'),
				angle_mode: copyString('mode', 'upper'),
			})
			break
		case 'atCropTargetFace':
			set('auto_tracking', 'crop_target_face', {
				target: copyString('target', 'yellow'),
				face_mode: copyString('mode', 'select'),
				crop_face_id: copyNumber('face_id', 1),
			})
			break
		case 'atCropAutoFaceSearch':
			set('auto_tracking', 'crop_auto_face_search', {
				target: copyString('target', 'yellow'),
				mode01: copyString('mode', '1'),
			})
			break
		case 'atCropAdjust':
			set('auto_tracking', 'crop_adjust', { target: copyString('target', 'yellow') })
			break
		case 'atCropOutput':
			set('auto_tracking', 'crop_output', { target: copyString('target', 'yellow') })
			break
		case 'atSdiOutputSelect':
			set('auto_tracking', 'sdi_output', { output_mode: copyString('mode', '0') })
			break
		case 'atNdiOutputSelect':
			set('auto_tracking', 'ndi_output', { output_mode: copyString('mode', '0') })
			break
		case 'atIp2OutputSelect':
			set('auto_tracking', 'ip2_output', { output_mode: copyString('mode', '0') })
			break
		case 'framingEnable':
			set('auto_framing', 'framing_enable', { enable: copyString('enable', 'on') })
			break
		case 'framingStart':
			set('auto_framing', 'framing_start_stop', { process: 'start' })
			break
		case 'framingStop':
			set('auto_framing', 'framing_start_stop', { process: 'stop' })
			break
		case 'framingStatePolling':
			set('auto_framing', 'framing_state', {
				polling_process: copyString('polling_process', 'start'),
				af_polling_interval_ms: copyNumber('poll_interval_ms', 500),
			})
			break
		case 'trackingControl': {
			const parameter = firstLegacyTrackingParameter(oldOptions)
			if (parameter === undefined) return undefined
			set('auto_framing', 'tracking_control', {
				af_tracking_param: parameter,
				af_tracking_value: String(oldOptions[parameter]),
			})
			break
		}
		case 'trackingControlStep':
			set('auto_framing', 'tracking_control_step', {
				af_tracking_step_param: copyString('parameter', 'sensitivity'),
				af_tracking_step_direction: copyString('direction', 'inc'),
			})
			break
		case 'autoFaceSearch':
			set('auto_framing', 'auto_face_search', { mode01: copyString('mode', '1') })
			break
		case 'presetRecall':
		case 'presetSet':
		case 'presetClear':
			set('auto_framing', 'preset', {
				preset_mode: action.actionId.slice('preset'.length).toLowerCase(),
				preset_num: copyNumber('preset_num', 1),
			})
			break
		case 'targetFrameRecall':
		case 'targetFrameSet':
		case 'targetFrameClear':
			set('auto_framing', 'target_frame', {
				preset_mode: action.actionId.slice('targetFrame'.length).toLowerCase(),
				preset_num: copyNumber('preset_num', 1),
			})
			break
		case 'targetIdSelect':
			set('auto_framing', 'target_id', {
				target_source: copyString('target_source', 'slot'),
				target_slot: copyNumber('target_slot', 1),
				target_id_expression: copyString('target_id_expression', '6239'),
			})
			break
		case 'nextTarget':
			set('auto_framing', 'next_target', {
				next_target_direction: copyString('direction', 'R'),
				next_target_vertical_match_ratio: copyNumber('vertical_match_ratio', 70),
			})
			break
		case 'autoZoom':
			set('auto_framing', 'auto_zoom', { mode01: copyString('mode', '1') })
			break
		case 'vmSwitchPgm':
			set('video_mixer', 'spgm', { video_cell: copyNumber('cell', 1) })
			break
		case 'vmDsk':
			set('video_mixer', 'sdsk', { video_dsk_control: String(oldOptions.control ?? '1') })
			break
		default:
			return undefined
	}

	return { ...action, actionId: 'mps_execute', options }
}

function splitUnifiedAction(action: CompanionMigrationAction): CompanionMigrationAction | undefined {
	if (action.actionId === 'trackingControl') return migrateLegacyTrackingControl(action)
	if (action.actionId === 'vmControlVolume') {
		if (action.options.volume_operation !== undefined) return undefined
		return {
			...action,
			actionId: 'vmControlVolume',
			options: { volume_operation: 'set', volume: Number(action.options.volume ?? 100) },
		}
	}
	if (action.actionId !== 'mps_execute') return undefined

	const oldOptions = action.options
	const cameraId = Number(oldOptions.id ?? 1)
	const value = (key: string, fallback: string): string => String(oldOptions[key] ?? fallback)
	const number = (key: string, fallback: number): number => Number(oldOptions[key] ?? fallback)
	const map = (actionId: string, options: Record<string, string | number | boolean>): CompanionMigrationAction => ({
		...action,
		actionId,
		options,
	})

	if (oldOptions.service === 'auto_tracking') {
		switch (oldOptions.at_command) {
			case 'camera_control':
				return map('atCameraControl', { id: cameraId, control: value('control', 'start') })
			case 'tracking':
				return map('atTracking', { id: cameraId, process: value('process', 'start') })
			case 'angle':
				return map('atAngle', { id: cameraId, angle_mode: value('angle_mode', 'upper') })
			case 'target_face':
				return map('atTargetFace', {
					id: cameraId,
					face_mode: value('face_mode', 'select'),
					face_id: number('face_id', 1),
				})
			case 'auto_face_search':
				return map('atAutoFaceSearch', { id: cameraId, mode01: value('mode01', '1') })
			case 'preset':
				return map('atPreset', {
					id: cameraId,
					preset_mode: value('preset_mode', 'recall'),
					preset_num: number('preset_num', 1),
				})
			case 'crop_function':
				return map('atCropFunction', { id: cameraId, function: value('function', 'on') })
			case 'crop_start_stop':
				return map('atCropStartStop', {
					id: cameraId,
					target: value('target', 'yellow'),
					process: value('process', 'start'),
				})
			case 'crop_angle':
				return map('atCropAngle', {
					id: cameraId,
					target: value('target', 'yellow'),
					angle_mode: value('angle_mode', 'upper'),
				})
			case 'crop_target_face':
				return map('atCropTargetFace', {
					id: cameraId,
					target: value('target', 'yellow'),
					face_mode: value('face_mode', 'select'),
					crop_face_id: number('crop_face_id', 1),
				})
			case 'crop_auto_face_search':
				return map('atCropAutoFaceSearch', {
					id: cameraId,
					target: value('target', 'yellow'),
					mode01: value('mode01', '1'),
				})
			case 'crop_adjust':
				return map('atCropAdjust', { id: cameraId, target: value('target', 'yellow') })
			case 'crop_output':
				return map('atCropOutput', { id: cameraId, target: value('target', 'yellow') })
			case 'sdi_output':
				return map('atSdiOutputSelect', { id: cameraId, output_mode: value('output_mode', '0') })
			case 'ndi_output':
				return map('atNdiOutputSelect', { id: cameraId, output_mode: value('output_mode', '0') })
			case 'ip2_output':
				return map('atIp2OutputSelect', { id: cameraId, output_mode: value('output_mode', '0') })
			case 'state_polling':
				return map('atStatePolling', {
					id: cameraId,
					polling_process: value('polling_process', 'start'),
					at_polling_interval_ms: number('at_polling_interval_ms', 500),
				})
		}
	}

	if (oldOptions.service === 'auto_framing') {
		switch (oldOptions.af_command) {
			case 'framing_enable':
				return map('framingEnable', { id: cameraId, enable: value('enable', 'on') })
			case 'framing_start_stop':
				return map('framingStartStop', { id: cameraId, process: value('process', 'start') })
			case 'framing_state':
				return map('framingStatePolling', {
					id: cameraId,
					polling_process: value('polling_process', 'start'),
					af_polling_interval_ms: number('af_polling_interval_ms', 500),
				})
			case 'target_id':
				return map('targetIdSelect', {
					id: cameraId,
					target_source: value('target_source', 'slot'),
					target_slot: number('target_slot', 1),
					target_id_expression: value('target_id_expression', '6239'),
				})
			case 'next_target':
				return map('nextTarget', {
					id: cameraId,
					next_target_direction: value('next_target_direction', 'R'),
					next_target_vertical_match_ratio: number('next_target_vertical_match_ratio', 70),
				})
			case 'tracking_control': {
				const parameter = value('af_tracking_param', 'sensitivity')
				if (!['pt_speed', 'z_speed', 'sensitivity'].includes(parameter)) return undefined
				return map('trackingControl', {
					id: cameraId,
					af_tracking_param: parameter,
					af_tracking_value: value('af_tracking_value', '0'),
				})
			}
			case 'tracking_control_step':
				return map('trackingControlStep', {
					id: cameraId,
					af_tracking_step_param: value('af_tracking_step_param', 'sensitivity'),
					af_tracking_step_direction: value('af_tracking_step_direction', 'inc'),
				})
			case 'auto_face_search':
				return map('autoFaceSearch', { id: cameraId, mode01: value('mode01', '1') })
			case 'preset':
				return map('afPreset', {
					id: cameraId,
					preset_mode: value('preset_mode', 'recall'),
					preset_num: number('preset_num', 1),
				})
			case 'target_frame':
				return map('afTargetFrame', {
					id: cameraId,
					preset_mode: value('preset_mode', 'recall'),
					preset_num: number('preset_num', 1),
				})
			case 'auto_zoom':
				return map('autoZoom', { id: cameraId, mode01: value('mode01', '1') })
		}
	}

	if (oldOptions.service === 'video_mixer') {
		switch (oldOptions.vm_command) {
			case 'spgm':
				return map('vmSwitchPgm', { video_cell: number('video_cell', 1) })
			case 'sdsk':
				return map('vmDsk', { video_dsk_control: value('video_dsk_control', '1') })
			case 'control_volume':
				return map('vmControlVolume', {
					volume_operation: value('volume_operation', 'set'),
					volume: number('volume', 100),
					volume_step: number('volume_step', 1),
				})
			case 'state_polling':
				return map('vmStatePolling', {
					polling_process: value('polling_process', 'start'),
					vm_polling_interval_ms: number('vm_polling_interval_ms', 500),
				})
		}
	}

	return undefined
}

export const UpgradeScripts: CompanionStaticUpgradeScript<ModuleConfig>[] = [
	(
		_context: CompanionUpgradeContext<ModuleConfig>,
		props: CompanionStaticUpgradeProps<ModuleConfig>,
	): CompanionStaticUpgradeResult<ModuleConfig> => {
		if (!props.config) {
			return {
				updatedConfig: null,
				updatedActions: [],
				updatedFeedbacks: [],
			}
		}

		const resolved = resolveModuleConfig(props.config)
		const hasPortChanges =
			props.config.autoTrackingPort !== resolved.autoTrackingPort ||
			props.config.autoFramingPort !== resolved.autoFramingPort ||
			props.config.videoMixerPort !== resolved.videoMixerPort

		return {
			updatedConfig: hasPortChanges
				? {
						...props.config,
						autoTrackingPort: resolved.autoTrackingPort,
						autoFramingPort: resolved.autoFramingPort,
						videoMixerPort: resolved.videoMixerPort,
					}
				: null,
			updatedActions: [],
			updatedFeedbacks: [],
		}
	},
	(
		_context: CompanionUpgradeContext<ModuleConfig>,
		props: CompanionStaticUpgradeProps<ModuleConfig>,
	): CompanionStaticUpgradeResult<ModuleConfig> => ({
		updatedConfig: null,
		updatedActions: props.actions.flatMap((action) => {
			const migrated = migrateAction(action)
			return migrated ? [migrated] : []
		}),
		updatedFeedbacks: [],
	}),
	(
		_context: CompanionUpgradeContext<ModuleConfig>,
		props: CompanionStaticUpgradeProps<ModuleConfig>,
	): CompanionStaticUpgradeResult<ModuleConfig> => ({
		updatedConfig: null,
		updatedActions: props.actions.flatMap((action) => {
			const migrated = splitUnifiedAction(action)
			return migrated ? [migrated] : []
		}),
		updatedFeedbacks: [],
	}),
	(
		_context: CompanionUpgradeContext<ModuleConfig>,
		props: CompanionStaticUpgradeProps<ModuleConfig>,
	): CompanionStaticUpgradeResult<ModuleConfig> => ({
		updatedConfig: null,
		updatedActions: props.actions.flatMap((action) => {
			if (action.actionId !== 'trackingControl') return []
			const migrated = migrateLegacyTrackingControl(action)
			return migrated ? [migrated] : []
		}),
		updatedFeedbacks: props.feedbacks.flatMap((feedback) => {
			const rename = legacyFeedbackRenames[feedback.feedbackId]
			if (!rename) return []
			return [{ ...feedback, feedbackId: rename.feedbackId, options: { ...feedback.options, ...rename.options } }]
		}),
	}),
]
