import type { CompanionPresetDefinitions } from '@companion-module/base'

const defaultOptions = {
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

type PresetFeedback = {
	feedbackId: string
	options: Record<string, string | number>
	style: { bgcolor: number; color: number }
}

type PresetActionOptions = Partial<typeof defaultOptions> & {
	at_polling_interval_ms?: number
	vm_polling_interval_ms?: number
	volume_operation?: 'set' | 'inc' | 'dec'
	volume?: number
	volume_step?: number
}

type IndividualPresetAction = {
	actionId: string
	options: Record<string, string | number | boolean>
}

function toIndividualAction(options: PresetActionOptions): IndividualPresetAction {
	const id = Number(options.id ?? 1)
	const text = (key: keyof PresetActionOptions, fallback: string): string => String(options[key] ?? fallback)
	const number = (key: keyof PresetActionOptions, fallback: number): number => Number(options[key] ?? fallback)
	const target = text('target', 'yellow')
	const cameraAction = (actionId: string, values: Record<string, string | number | boolean>) => ({
		actionId,
		options: { id, ...values },
	})

	if (options.service === 'auto_tracking') {
		switch (options.at_command) {
			case 'camera_control':
				return cameraAction('atCameraControl', { control: text('control', 'start') })
			case 'tracking':
				return cameraAction('atTracking', { process: text('process', 'start') })
			case 'angle':
				return cameraAction('atAngle', { angle_mode: text('angle_mode', 'upper') })
			case 'target_face':
				return cameraAction('atTargetFace', { face_mode: text('face_mode', 'select'), face_id: number('face_id', 1) })
			case 'auto_face_search':
				return cameraAction('atAutoFaceSearch', { mode01: text('mode01', '1') })
			case 'preset':
				return cameraAction('atPreset', {
					preset_mode: text('preset_mode', 'recall'),
					preset_num: number('preset_num', 1),
				})
			case 'crop_function':
				return cameraAction('atCropFunction', { function: text('function', 'on') })
			case 'crop_start_stop':
				return cameraAction('atCropStartStop', { target, process: text('process', 'start') })
			case 'crop_angle':
				return cameraAction('atCropAngle', { target, angle_mode: text('angle_mode', 'upper') })
			case 'crop_target_face':
				return cameraAction('atCropTargetFace', {
					target,
					face_mode: text('face_mode', 'select'),
					crop_face_id: number('crop_face_id', number('face_id', 1)),
				})
			case 'crop_auto_face_search':
				return cameraAction('atCropAutoFaceSearch', { target, mode01: text('mode01', '1') })
			case 'crop_adjust':
				return cameraAction('atCropAdjust', { target })
			case 'crop_output':
				return cameraAction('atCropOutput', { target })
			case 'sdi_output':
				return cameraAction('atSdiOutputSelect', { output_mode: text('output_mode', '0') })
			case 'ndi_output':
				return cameraAction('atNdiOutputSelect', { output_mode: text('output_mode', '0') })
			case 'ip2_output':
				return cameraAction('atIp2OutputSelect', { output_mode: text('output_mode', '0') })
			case 'state_polling':
				return cameraAction('atStatePolling', {
					polling_process: text('polling_process', 'start'),
					at_polling_interval_ms: number('at_polling_interval_ms', 500),
				})
		}
	}

	if (options.service === 'auto_framing') {
		switch (options.af_command) {
			case 'framing_enable':
				return cameraAction('framingEnable', { enable: text('enable', 'on') })
			case 'framing_start_stop':
				return cameraAction('framingStartStop', { process: text('process', 'start') })
			case 'framing_state':
				return cameraAction('framingStatePolling', {
					polling_process: text('polling_process', 'start'),
					af_polling_interval_ms: number('af_polling_interval_ms', 500),
				})
			case 'target_id':
				return cameraAction('targetIdSelect', {
					target_source: text('target_source', 'slot'),
					target_slot: number('target_slot', 1),
					target_id_expression: text('target_id_expression', '6239'),
				})
			case 'next_target':
				return cameraAction('nextTarget', {
					next_target_direction: text('next_target_direction', 'R'),
					next_target_vertical_match_ratio: number('next_target_vertical_match_ratio', 70),
				})
			case 'tracking_control': {
				const parameter = text('af_tracking_param', 'sensitivity')
				return cameraAction('trackingControl', {
					af_tracking_param: parameter,
					af_tracking_value: text('af_tracking_value', '0'),
				})
			}
			case 'tracking_control_step':
				return cameraAction('trackingControlStep', {
					af_tracking_step_param: text('af_tracking_step_param', 'sensitivity'),
					af_tracking_step_direction: text('af_tracking_step_direction', 'inc'),
				})
			case 'auto_face_search':
				return cameraAction('autoFaceSearch', { mode01: text('mode01', '1') })
			case 'preset':
				return cameraAction('afPreset', {
					preset_mode: text('preset_mode', 'recall'),
					preset_num: number('preset_num', 1),
				})
			case 'target_frame':
				return cameraAction('afTargetFrame', {
					preset_mode: text('preset_mode', 'recall'),
					preset_num: number('preset_num', 1),
				})
			case 'auto_zoom':
				return cameraAction('autoZoom', { mode01: text('mode01', '1') })
		}
	}

	if (options.service === 'video_mixer') {
		switch (options.vm_command) {
			case 'spgm':
				return { actionId: 'vmSwitchPgm', options: { video_cell: number('video_cell', 1) } }
			case 'sdsk':
				return { actionId: 'vmDsk', options: { video_dsk_control: text('video_dsk_control', '1') } }
			case 'control_volume':
				return {
					actionId: 'vmControlVolume',
					options: {
						volume_operation: text('volume_operation', 'set'),
						volume: number('volume', 100),
						volume_step: number('volume_step', 1),
					},
				}
			case 'state_polling':
				return {
					actionId: 'vmStatePolling',
					options: {
						polling_process: text('polling_process', 'start'),
						vm_polling_interval_ms: number('vm_polling_interval_ms', 500),
					},
				}
		}
	}

	throw new Error(
		`Unsupported preset command: ${String(options.service)} / ${String(options.at_command ?? options.af_command ?? options.vm_command)}`,
	)
}

export function getPresets(): CompanionPresetDefinitions {
	const presets: CompanionPresetDefinitions = {}
	const add = (
		id: string,
		category: string,
		name: string,
		text: string,
		bgcolor: number,
		actionOptions: PresetActionOptions,
		feedbacks: PresetFeedback[] = [],
	): void => {
		const action = toIndividualAction({ ...defaultOptions, ...actionOptions })
		presets[id] = {
			type: 'button',
			category,
			name,
			style: { text, size: 'auto', color: 0xffffff, bgcolor },
			steps: [
				{
					down: [action],
					up: [],
				},
			],
			feedbacks,
		}
	}

	const at = (command: string, options: PresetActionOptions = {}) => ({
		...options,
		service: 'auto_tracking',
		at_command: command,
	})
	const af = (command: string, options: Partial<typeof defaultOptions> = {}) => ({
		...options,
		service: 'auto_framing',
		af_command: command,
	})
	const vm = (command: string, options: PresetActionOptions = {}) => ({
		...options,
		service: 'video_mixer',
		vm_command: command,
	})
	const feedback = (feedbackId: string, options: Record<string, string | number>, bgcolor: number): PresetFeedback => ({
		feedbackId,
		options,
		style: { bgcolor, color: 0xffffff },
	})

	add(
		'at_enable_on',
		'Auto Tracking',
		'AT Enable ON',
		'AT\nENABLE ON',
		0x660000,
		at('camera_control', { control: 'start' }),
		[feedback('auto_tracking_enabled', {}, 0xff0000)],
	)
	add(
		'at_enable_off',
		'Auto Tracking',
		'AT Enable OFF',
		'AT\nENABLE OFF',
		0x221111,
		at('camera_control', { control: 'stop' }),
	)
	add(
		'at_tracking_start',
		'Auto Tracking',
		'AT Tracking START',
		'AT\nTRACK START',
		0x774400,
		at('tracking', { process: 'start' }),
		[feedback('auto_tracking_running', {}, 0xff8800)],
	)
	add(
		'at_tracking_stop',
		'Auto Tracking',
		'AT Tracking STOP',
		'AT\nTRACK STOP',
		0x332200,
		at('tracking', { process: 'stop' }),
	)
	add(
		'at_auto_face_on',
		'Auto Tracking',
		'AT AutoFace ON',
		'AT\nAFACE ON',
		0x772222,
		at('auto_face_search', { mode01: '1' }),
		[feedback('auto_tracking_auto_face_search', {}, 0xcc0000)],
	)
	add(
		'at_auto_face_off',
		'Auto Tracking',
		'AT AutoFace OFF',
		'AT\nAFACE OFF',
		0x331111,
		at('auto_face_search', { mode01: '0' }),
	)
	add(
		'at_crop_function_on',
		'Auto Tracking',
		'AT CropFunction ON',
		'AT\nCROP FUNC ON',
		0x665500,
		at('crop_function', { function: 'on' }),
		[feedback('auto_tracking_crop_function', {}, 0xaa8800)],
	)
	add(
		'at_crop_function_off',
		'Auto Tracking',
		'AT CropFunction OFF',
		'AT\nCROP FUNC OFF',
		0x332a11,
		at('crop_function', { function: 'off' }),
		[feedback('auto_tracking_crop_function', { state: 'off' }, 0x665500)],
	)
	add(
		'at_crop_start_yellow',
		'Auto Tracking',
		'AT Crop START (Y)',
		'AT\nCROP START (Y)',
		0x775500,
		at('crop_start_stop', { target: 'yellow', process: 'start' }),
		[feedback('auto_tracking_crop_running_yellow', {}, 0xee6600)],
	)
	add(
		'at_crop_stop_yellow',
		'Auto Tracking',
		'AT Crop STOP (Y)',
		'AT\nCROP STOP (Y)',
		0x332a00,
		at('crop_start_stop', { target: 'yellow', process: 'stop' }),
		[feedback('auto_tracking_crop_stopped_yellow', {}, 0x775500)],
	)
	add(
		'at_crop_start_green',
		'Auto Tracking',
		'AT Crop START (G)',
		'AT\nCROP START (G)',
		0x005522,
		at('crop_start_stop', { target: 'green', process: 'start' }),
		[feedback('auto_tracking_crop_running_green', {}, 0x00aa44)],
	)
	add(
		'at_crop_stop_green',
		'Auto Tracking',
		'AT Crop STOP (G)',
		'AT\nCROP STOP (G)',
		0x113322,
		at('crop_start_stop', { target: 'green', process: 'stop' }),
		[feedback('auto_tracking_crop_stopped_green', {}, 0x005522)],
	)
	add(
		'at_crop_start_magenta',
		'Auto Tracking',
		'AT Crop START (MG)',
		'AT\nCROP START (MG)',
		0x550055,
		at('crop_start_stop', { target: 'magenta', process: 'start' }),
		[feedback('auto_tracking_crop_running_magenta', {}, 0xcc00cc)],
	)
	add(
		'at_crop_stop_magenta',
		'Auto Tracking',
		'AT Crop STOP (MG)',
		'AT\nCROP STOP (MG)',
		0x331133,
		at('crop_start_stop', { target: 'magenta', process: 'stop' }),
		[feedback('auto_tracking_crop_stopped_magenta', {}, 0x550055)],
	)
	add(
		'at_preset_recall_1',
		'Auto Tracking',
		'AT Preset Recall 1',
		'AT\nPRESET 1',
		0x551100,
		at('preset', { preset_mode: 'recall', preset_num: 1 }),
	)
	add(
		'at_preset_recall_2',
		'Auto Tracking',
		'AT Preset Recall 2',
		'AT\nPRESET 2',
		0x662200,
		at('preset', { preset_mode: 'recall', preset_num: 2 }),
	)
	add(
		'at_preset_recall_3',
		'Auto Tracking',
		'AT Preset Recall 3',
		'AT\nPRESET 3',
		0x773300,
		at('preset', { preset_mode: 'recall', preset_num: 3 }),
	)
	add(
		'at_crop_auto_face_on_yellow',
		'Auto Tracking',
		'AT Crop AutoFace ON (Y)',
		'AT\nCROP AF ON (Y)',
		0x775500,
		at('crop_auto_face_search', { target: 'yellow', mode01: '1' }),
		[feedback('auto_tracking_crop_auto_face_search_yellow', {}, 0xeeaa00)],
	)
	add(
		'at_crop_auto_face_off_yellow',
		'Auto Tracking',
		'AT Crop AutoFace OFF (Y)',
		'AT\nCROP AF OFF (Y)',
		0x332a00,
		at('crop_auto_face_search', { target: 'yellow', mode01: '0' }),
		[feedback('auto_tracking_crop_auto_face_search_yellow', { state: 'off' }, 0x775500)],
	)
	add(
		'at_crop_auto_face_on_green',
		'Auto Tracking',
		'AT Crop AutoFace ON (G)',
		'AT\nCROP AF ON (G)',
		0x005522,
		at('crop_auto_face_search', { target: 'green', mode01: '1' }),
		[feedback('auto_tracking_crop_auto_face_search_green', {}, 0x00aa44)],
	)
	add(
		'at_crop_auto_face_off_green',
		'Auto Tracking',
		'AT Crop AutoFace OFF (G)',
		'AT\nCROP AF OFF (G)',
		0x113322,
		at('crop_auto_face_search', { target: 'green', mode01: '0' }),
		[feedback('auto_tracking_crop_auto_face_search_green', { state: 'off' }, 0x005522)],
	)
	add(
		'at_crop_auto_face_on_magenta',
		'Auto Tracking',
		'AT Crop AutoFace ON (MG)',
		'AT\nCROP AF ON (MG)',
		0x550055,
		at('crop_auto_face_search', { target: 'magenta', mode01: '1' }),
		[feedback('auto_tracking_crop_auto_face_search_magenta', {}, 0xcc00cc)],
	)
	add(
		'at_crop_auto_face_off_magenta',
		'Auto Tracking',
		'AT Crop AutoFace OFF (MG)',
		'AT\nCROP AF OFF (MG)',
		0x331133,
		at('crop_auto_face_search', { target: 'magenta', mode01: '0' }),
		[feedback('auto_tracking_crop_auto_face_search_magenta', { state: 'off' }, 0x550055)],
	)
	add(
		'at_angle_upper',
		'Auto Tracking',
		'AT Angle Upper',
		'AT\nANGLE UPPER',
		0x664400,
		at('angle', { angle_mode: 'upper' }),
	)
	add(
		'at_angle_body',
		'Auto Tracking',
		'AT Angle Body',
		'AT\nANGLE BODY',
		0x665500,
		at('angle', { angle_mode: 'body' }),
	)
	add(
		'at_angle_full',
		'Auto Tracking',
		'AT Angle Full',
		'AT\nANGLE FULL',
		0x666600,
		at('angle', { angle_mode: 'full' }),
	)
	add('at_angle_off', 'Auto Tracking', 'AT Angle Off', 'AT\nANGLE OFF', 0x332200, at('angle', { angle_mode: 'off' }))
	add(
		'at_crop_angle_upper_yellow',
		'Auto Tracking',
		'AT Crop Angle Upper (Y)',
		'AT\nCROP ANGLE UPPER (Y)',
		0x775500,
		at('crop_angle', { target: 'yellow', angle_mode: 'upper' }),
	)
	add(
		'at_crop_angle_body_yellow',
		'Auto Tracking',
		'AT Crop Angle Body (Y)',
		'AT\nCROP ANGLE BODY (Y)',
		0x775500,
		at('crop_angle', { target: 'yellow', angle_mode: 'body' }),
	)
	add(
		'at_crop_angle_full_yellow',
		'Auto Tracking',
		'AT Crop Angle Full (Y)',
		'AT\nCROP ANGLE FULL (Y)',
		0x775500,
		at('crop_angle', { target: 'yellow', angle_mode: 'full' }),
	)
	add(
		'at_crop_angle_off_yellow',
		'Auto Tracking',
		'AT Crop Angle Off (Y)',
		'AT\nCROP ANGLE OFF (Y)',
		0x332a00,
		at('crop_angle', { target: 'yellow', angle_mode: 'off' }),
	)
	add(
		'at_crop_angle_upper_green',
		'Auto Tracking',
		'AT Crop Angle Upper (G)',
		'AT\nCROP ANGLE UPPER (G)',
		0x005522,
		at('crop_angle', { target: 'green', angle_mode: 'upper' }),
	)
	add(
		'at_crop_angle_body_green',
		'Auto Tracking',
		'AT Crop Angle Body (G)',
		'AT\nCROP ANGLE BODY (G)',
		0x005522,
		at('crop_angle', { target: 'green', angle_mode: 'body' }),
	)
	add(
		'at_crop_angle_full_green',
		'Auto Tracking',
		'AT Crop Angle Full (G)',
		'AT\nCROP ANGLE FULL (G)',
		0x005522,
		at('crop_angle', { target: 'green', angle_mode: 'full' }),
	)
	add(
		'at_crop_angle_off_green',
		'Auto Tracking',
		'AT Crop Angle Off (G)',
		'AT\nCROP ANGLE OFF (G)',
		0x113322,
		at('crop_angle', { target: 'green', angle_mode: 'off' }),
	)
	add(
		'at_crop_angle_upper_magenta',
		'Auto Tracking',
		'AT Crop Angle Upper (MG)',
		'AT\nCROP ANGLE UPPER (MG)',
		0x550055,
		at('crop_angle', { target: 'magenta', angle_mode: 'upper' }),
	)
	add(
		'at_crop_angle_body_magenta',
		'Auto Tracking',
		'AT Crop Angle Body (MG)',
		'AT\nCROP ANGLE BODY (MG)',
		0x550055,
		at('crop_angle', { target: 'magenta', angle_mode: 'body' }),
	)
	add(
		'at_crop_angle_full_magenta',
		'Auto Tracking',
		'AT Crop Angle Full (MG)',
		'AT\nCROP ANGLE FULL (MG)',
		0x550055,
		at('crop_angle', { target: 'magenta', angle_mode: 'full' }),
	)
	add(
		'at_crop_angle_off_magenta',
		'Auto Tracking',
		'AT Crop Angle Off (MG)',
		'AT\nCROP ANGLE OFF (MG)',
		0x331133,
		at('crop_angle', { target: 'magenta', angle_mode: 'off' }),
	)
	add(
		'at_crop_adjust_yellow',
		'Auto Tracking',
		'AT Crop Adjust (Y)',
		'AT\nCROP ADJUST (Y)',
		0x775500,
		at('crop_adjust', { target: 'yellow' }),
	)
	add(
		'at_crop_adjust_green',
		'Auto Tracking',
		'AT Crop Adjust (G)',
		'AT\nCROP ADJUST (G)',
		0x005522,
		at('crop_adjust', { target: 'green' }),
	)
	add(
		'at_crop_adjust_magenta',
		'Auto Tracking',
		'AT Crop Adjust (MG)',
		'AT\nCROP ADJUST (MG)',
		0x550055,
		at('crop_adjust', { target: 'magenta' }),
	)
	add(
		'at_crop_output_yellow',
		'Auto Tracking',
		'AT Crop Output (Y)',
		'AT\nCROP OUTPUT (Y)',
		0x775500,
		at('crop_output', { target: 'yellow' }),
	)
	add(
		'at_crop_output_green',
		'Auto Tracking',
		'AT Crop Output (G)',
		'AT\nCROP OUTPUT (G)',
		0x005522,
		at('crop_output', { target: 'green' }),
	)
	add(
		'at_crop_output_magenta',
		'Auto Tracking',
		'AT Crop Output (MG)',
		'AT\nCROP OUTPUT (MG)',
		0x550055,
		at('crop_output', { target: 'magenta' }),
	)
	add(
		'at_sdi_output_full',
		'Auto Tracking',
		'AT SDI Output Full',
		'AT\nSDI FULL',
		0x445500,
		at('sdi_output', { output_mode: '0' }),
	)
	add(
		'at_sdi_output_crop',
		'Auto Tracking',
		'AT SDI Output Crop',
		'AT\nSDI CROP',
		0x775500,
		at('sdi_output', { output_mode: '1' }),
	)
	add(
		'at_ndi_output_full',
		'Auto Tracking',
		'AT NDI Output Full',
		'AT\nNDI FULL',
		0x004455,
		at('ndi_output', { output_mode: '0' }),
	)
	add(
		'at_ndi_output_crop',
		'Auto Tracking',
		'AT NDI Output Crop',
		'AT\nNDI CROP',
		0x005577,
		at('ndi_output', { output_mode: '1' }),
	)
	add(
		'at_ip2_output_full',
		'Auto Tracking',
		'AT IP2 Output Full',
		'AT\nIP2 FULL',
		0x554400,
		at('ip2_output', { output_mode: '0' }),
	)
	add(
		'at_ip2_output_crop',
		'Auto Tracking',
		'AT IP2 Output Crop',
		'AT\nIP2 CROP',
		0x775500,
		at('ip2_output', { output_mode: '1' }),
	)
	add(
		'at_state_poll_start_500',
		'Auto Tracking',
		'AT CameraState/CropState Poll START 500ms',
		'AT\nSTATE POLL ON',
		0x005577,
		at('state_polling', { id: 1, polling_process: 'start', at_polling_interval_ms: 500 }),
		[feedback('auto_tracking_state_polling', { camera_id: 1 }, 0x00aacc)],
	)
	add(
		'at_state_poll_stop',
		'Auto Tracking',
		'AT CameraState/CropState Poll STOP',
		'AT\nSTATE POLL OFF',
		0x113344,
		at('state_polling', { id: 1, polling_process: 'stop' }),
		[feedback('auto_tracking_state_polling', { camera_id: 1 }, 0x00aacc)],
	)

	add(
		'af_enable_on',
		'Auto Framing',
		'AF Enable ON',
		'AF\nENABLE ON',
		0x004400,
		af('framing_enable', { enable: 'on' }),
		[feedback('auto_framing_enabled', {}, 0x00aa00)],
	)
	add(
		'af_enable_off',
		'Auto Framing',
		'AF Enable OFF',
		'AF\nENABLE OFF',
		0x112211,
		af('framing_enable', { enable: 'off' }),
	)
	add(
		'af_start',
		'Auto Framing',
		'AF Framing START',
		'AF\nFRM START',
		0x003366,
		af('framing_start_stop', { process: 'start' }),
		[feedback('auto_framing_running', {}, 0x0077cc)],
	)
	add(
		'af_stop',
		'Auto Framing',
		'AF Framing STOP',
		'AF\nFRM STOP',
		0x112244,
		af('framing_start_stop', { process: 'stop' }),
	)
	add(
		'af_poll_start_500',
		'Auto Framing',
		'AF Poll START 500ms',
		'AF\nPOLL ON',
		0x005577,
		af('framing_state', { polling_process: 'start', af_polling_interval_ms: 500 }),
		[feedback('auto_framing_state_polling', {}, 0x00aacc)],
	)
	add(
		'af_poll_stop',
		'Auto Framing',
		'AF Poll STOP',
		'AF\nPOLL OFF',
		0x113344,
		af('framing_state', { polling_process: 'stop' }),
	)
	add(
		'af_target_slot_1',
		'Auto Framing',
		'AF Target Slot 1',
		'AF\nTARGET 1',
		0x003333,
		af('target_id', { target_source: 'slot', target_slot: 1 }),
	)
	add(
		'af_target_slot_2',
		'Auto Framing',
		'AF Target Slot 2',
		'AF\nTARGET 2',
		0x004444,
		af('target_id', { target_source: 'slot', target_slot: 2 }),
	)
	add(
		'af_target_slot_3',
		'Auto Framing',
		'AF Target Slot 3',
		'AF\nTARGET 3',
		0x005555,
		af('target_id', { target_source: 'slot', target_slot: 3 }),
	)
	add(
		'af_next_target_left',
		'Auto Framing',
		'AF Next Target LEFT',
		'AF\nNEXT L',
		0x114433,
		af('next_target', { next_target_direction: 'L' }),
	)
	add(
		'af_next_target_right',
		'Auto Framing',
		'AF Next Target RIGHT',
		'AF\nNEXT R',
		0x115544,
		af('next_target', { next_target_direction: 'R' }),
	)
	const trackingParameters = [
		{ id: 'sensitivity', label: 'Sensitivity', short: 'SENS', color: 0x005544 },
		{ id: 'pt_speed', label: 'Pan/Tilt Speed', short: 'PT', color: 0x004466 },
		{ id: 'z_speed', label: 'Zoom Speed', short: 'ZOOM', color: 0x003355 },
	] as const
	const trackingValues = [
		{ id: '-2', suffix: 'm2' },
		{ id: '-1', suffix: 'm1' },
		{ id: '0', suffix: '0' },
		{ id: '1', suffix: 'p1' },
		{ id: '2', suffix: 'p2' },
	] as const
	for (const parameter of trackingParameters) {
		for (const value of trackingValues) {
			const directionLabel = value.id.startsWith('-') ? value.id : `+${value.id}`
			add(
				`af_tracking_control_${parameter.id}_${value.suffix}`,
				'Auto Framing',
				`AF ${parameter.label} ${directionLabel}`,
				`AF\n${parameter.short} ${directionLabel}`,
				parameter.color,
				af('tracking_control', { af_tracking_param: parameter.id, af_tracking_value: value.id }),
			)
		}
	}
	for (const parameter of trackingParameters) {
		for (const [direction, suffix, label] of [
			['inc', 'inc', 'INC'],
			['dec', 'dec', 'DEC'],
		] as const) {
			add(
				`af_tracking_step_${parameter.id}_${suffix}`,
				'Auto Framing',
				`AF ${parameter.label} ${label}`,
				`AF\n${parameter.short} ${label}`,
				parameter.color,
				af('tracking_control_step', { af_tracking_step_param: parameter.id, af_tracking_step_direction: direction }),
			)
		}
	}
	add(
		'af_preset_recall_1',
		'Auto Framing',
		'AF Preset Recall 1',
		'AF\nPRESET 1',
		0x004466,
		af('preset', { preset_mode: 'recall', preset_num: 1 }),
	)
	add(
		'af_preset_recall_2',
		'Auto Framing',
		'AF Preset Recall 2',
		'AF\nPRESET 2',
		0x005577,
		af('preset', { preset_mode: 'recall', preset_num: 2 }),
	)
	add(
		'af_preset_recall_3',
		'Auto Framing',
		'AF Preset Recall 3',
		'AF\nPRESET 3',
		0x006688,
		af('preset', { preset_mode: 'recall', preset_num: 3 }),
	)
	for (const presetNum of [1, 2, 3]) {
		add(
			`af_target_frame_recall_${presetNum}`,
			'Auto Framing',
			`AF Target Frame Recall ${presetNum}`,
			`AF\nFRAME ${presetNum}`,
			0x115544,
			af('target_frame', { preset_mode: 'recall', preset_num: presetNum }),
		)
	}
	add('af_auto_zoom_on', 'Auto Framing', 'AF AutoZoom ON', 'AF\nAZ ON', 0x004488, af('auto_zoom', { mode01: '1' }), [
		feedback('auto_framing_auto_zoom', {}, 0x0055aa),
	])
	add('af_auto_zoom_off', 'Auto Framing', 'AF AutoZoom OFF', 'AF\nAZ OFF', 0x112244, af('auto_zoom', { mode01: '0' }))

	add('vm_pgm_1', 'Video Mixer', 'VM PGM 1', 'VM\nPGM 1', 0x111111, vm('spgm', { video_cell: 1 }))
	add('vm_pgm_2', 'Video Mixer', 'VM PGM 2', 'VM\nPGM 2', 0x1a1a1a, vm('spgm', { video_cell: 2 }))
	add('vm_pgm_3', 'Video Mixer', 'VM PGM 3', 'VM\nPGM 3', 0x222222, vm('spgm', { video_cell: 3 }))
	add('vm_dsk_on', 'Video Mixer', 'VM DSK ON', 'VM\nDSK ON', 0x550055, vm('sdsk', { video_dsk_control: '1' }), [
		feedback('video_mixer_dsk_on', {}, 0xaa00aa),
	])
	add('vm_dsk_off', 'Video Mixer', 'VM DSK OFF', 'VM\nDSK OFF', 0x331133, vm('sdsk', { video_dsk_control: '0' }))
	add(
		'vm_audio_volume_inc',
		'Video Mixer',
		'VideoMixer Audio Volume Inc',
		'VM\nAUDIO VOL +',
		0x004466,
		vm('control_volume', { volume_operation: 'inc', volume_step: 1 }),
	)
	add(
		'vm_audio_volume_dec',
		'Video Mixer',
		'VideoMixer Audio Volume Dec',
		'VM\nAUDIO VOL -',
		0x223344,
		vm('control_volume', { volume_operation: 'dec', volume_step: 1 }),
	)

	return presets
}
