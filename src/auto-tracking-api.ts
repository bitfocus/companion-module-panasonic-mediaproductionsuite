import type { ResolvedModuleConfig } from './config.js'
import http from 'http'
import https from 'https'
import { URL } from 'url'

async function httpGet(urlString: string): Promise<{ status: number; data: string }> {
	return new Promise((resolve, reject) => {
		const url = new URL(urlString)
		const isHttps = url.protocol === 'https:'
		const httpModule = isHttps ? https : http

		const options = {
			hostname: url.hostname,
			port: url.port || (isHttps ? 443 : 80),
			path: url.pathname + url.search,
			method: 'GET',
			headers: { Accept: 'text/plain' },
			timeout: 10000,
		}

		const request = httpModule.request(options, (response) => {
			if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
				response.resume()
				httpGet(response.headers.location).then(resolve).catch(reject)
				return
			}

			const chunks: Buffer[] = []
			response.on('data', (chunk: Buffer) => chunks.push(chunk))
			response.on('end', () => {
				resolve({
					status: response.statusCode ?? 500,
					data: Buffer.concat(chunks).toString('utf-8'),
				})
			})
			response.on('error', reject)
		})

		request.on('error', reject)
		request.on('timeout', () => {
			request.destroy()
			reject(new Error('Request timeout'))
		})

		request.end()
	})
}

export interface AutoTrackingResponse {
	resp: 'ack' | 'nack'
	message?: string
}

export interface CameraStateResponse {
	resp: 'ack' | 'nack'
	id?: number
	connection?: number
	detection?: number
	tracking?: number
	lost?: number
	angle?: number
	preset?: number[]
	angle_type?: number
	target_position?: number[]
	target_position_area?: number[]
	pan_tilt_limit?: number[]
	face_recognition?: number
	auto_face_search?: number
	auto_zoom?: number
}

export type CropTarget = 'yellow' | 'green' | 'magenta'
export type TrackingAngle = 'upper' | 'body' | 'full' | 'off'

export interface CropStateResponse extends AutoTrackingResponse {
	id?: number
	function?: number
	start_stop?: number[]
	tracking_status?: string[]
	angle?: string[]
	target_face?: number | number[]
	auto_face_search?: number[]
	crop_adjust?: CropTarget
	crop_output?: CropTarget
	sdi_output_select?: number
	ndi_output_select?: number
	ip2_output_select?: number
}

export class AutoTrackingApi {
	private config: ResolvedModuleConfig
	private log: (level: 'info' | 'warn' | 'error' | 'debug', message: string) => void

	constructor(
		config: ResolvedModuleConfig,
		log: (level: 'info' | 'warn' | 'error' | 'debug', message: string) => void,
	) {
		this.config = config
		this.log = log
	}

	updateConfig(config: ResolvedModuleConfig): void {
		this.config = config
	}

	private buildUrl(command: string, params: Record<string, string | number> = {}): string {
		const baseUrl = `http://${this.config.host}:${this.config.autoTrackingPort}/cgi-bin/auto_tracking`
		const queryParams = new URLSearchParams()
		queryParams.set('cmd', command)
		for (const [key, value] of Object.entries(params)) {
			queryParams.set(key, String(value))
		}
		return `${baseUrl}?${queryParams.toString()}`
	}

	private parseResponse(data: string): AutoTrackingResponse {
		const text = data.trim()
		const fields = /\s*([a-zA-Z_]\w*)\s*:\s*(\[[^\]]*\]|"(?:\\.|[^"\\])*"|[^,]+?)\s*(?:,|$)/gy
		const result: Record<string, string | number | number[] | string[]> = {}

		while (fields.lastIndex < text.length) {
			const field = fields.exec(text)
			if (!field) throw new Error('Invalid Auto Tracking response fields')
			const key = field[1]
			const rawValue = field[2].trim()
			if (rawValue.startsWith('[') || rawValue.startsWith('"')) {
				let value: unknown
				try {
					value = JSON.parse(rawValue)
				} catch (error) {
					const entries = rawValue.slice(1, -1).trim()
					if (
						(key !== 'angle' && key !== 'tracking_status') ||
						!rawValue.startsWith('[') ||
						!rawValue.endsWith(']') ||
						!/^\s*[A-Za-z][A-Za-z0-9_]*(?:\s*,\s*[A-Za-z][A-Za-z0-9_]*)*\s*$/.test(entries)
					) {
						throw error
					}
					value = entries.split(',').map((entry) => entry.trim())
				}
				if (
					typeof value === 'string' ||
					(Array.isArray(value) &&
						(value.every((entry: unknown) => typeof entry === 'number' && Number.isFinite(entry)) ||
							value.every((entry: unknown) => typeof entry === 'string')))
				) {
					Object.defineProperty(result, key, { value, enumerable: true, configurable: true })
				} else {
					throw new Error('Invalid Auto Tracking response value')
				}
			} else {
				const value = rawValue !== '' && Number.isFinite(Number(rawValue)) ? Number(rawValue) : rawValue
				Object.defineProperty(result, key, { value, enumerable: true, configurable: true })
			}
		}

		if (result.resp !== 'ack' && result.resp !== 'nack') {
			throw new Error('Invalid Auto Tracking response status')
		}
		return result as unknown as AutoTrackingResponse
	}

	private async sendCommand(
		command: string,
		params: Record<string, string | number> = {},
	): Promise<AutoTrackingResponse> {
		const url = this.buildUrl(command, params)
		this.log('debug', `Auto Tracking API: ${url}`)

		try {
			const response = await httpGet(url)

			if (response.status < 200 || response.status >= 300) {
				throw new Error(`HTTP error: ${response.status}`)
			}

			return this.parseResponse(response.data)
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error'
			this.log('error', `Auto Tracking API error: ${errorMessage}`)
			throw error
		}
	}

	async cameraControl(id: number, control: 'start' | 'stop'): Promise<AutoTrackingResponse> {
		return this.sendCommand('CameraControl', { id, control })
	}

	async tracking(id: number, process: 'start' | 'stop'): Promise<AutoTrackingResponse> {
		return this.sendCommand('Tracking', { id, process })
	}

	async angle(id: number, mode: 'upper' | 'body' | 'full' | 'off'): Promise<AutoTrackingResponse> {
		return this.sendCommand('Angle', { id, mode })
	}

	async cameraState(id: number): Promise<CameraStateResponse> {
		const url = this.buildUrl('CameraState', { id })
		this.log('debug', `Auto Tracking API: ${url}`)

		try {
			const response = await httpGet(url)

			if (response.status < 200 || response.status >= 300) {
				throw new Error(`HTTP error: ${response.status}`)
			}

			return this.parseResponse(response.data)
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error'
			this.log('error', `Auto Tracking API error: ${errorMessage}`)
			throw error
		}
	}

	async trackingControl(id: number, enable: 'on' | 'off'): Promise<AutoTrackingResponse> {
		return this.sendCommand('TrackingControl', { id, enable })
	}

	async cropState(id: number): Promise<CropStateResponse> {
		return this.sendCommand('CropState', { id })
	}

	async cameraControlView(id: number, control: 'start' | 'stop'): Promise<AutoTrackingResponse> {
		return this.sendCommand('CameraControlView', { id, control })
	}

	async autoFaceSearch(id: number, mode: 0 | 1): Promise<AutoTrackingResponse> {
		return this.sendCommand('AutoFaceSearch', { id, mode })
	}

	async preset(id: number, mode: 'set' | 'clear' | 'recall', presetNum: number): Promise<AutoTrackingResponse> {
		return this.sendCommand('Preset', { id, mode, preset_num: presetNum })
	}

	async targetFace(id: number, mode: 'select' | 'clear', faceId?: number): Promise<AutoTrackingResponse> {
		const params: Record<string, string | number> = { id, mode }
		if (mode === 'select') {
			if (faceId === undefined) {
				throw new Error('faceId is required when selecting an Auto Tracking target face')
			}
			params.face_id = faceId
		}
		return this.sendCommand('TargetFace', params)
	}

	async cropFunction(id: number, functionMode: 'on' | 'off'): Promise<AutoTrackingResponse> {
		return this.sendCommand('CropFunction', { id, function: functionMode })
	}

	async cropStartStop(id: number, target: CropTarget, process: 'start' | 'stop'): Promise<AutoTrackingResponse> {
		return this.sendCommand('CropStartStop', { id, target, process })
	}

	async cropAngle(id: number, target: CropTarget, mode: TrackingAngle): Promise<AutoTrackingResponse> {
		return this.sendCommand('CropAngle', { id, target, mode })
	}

	async cropTargetFace(
		id: number,
		target: CropTarget,
		mode: 'select' | 'clear',
		faceId?: number,
	): Promise<AutoTrackingResponse> {
		const params: Record<string, string | number> = { id, target, mode }
		if (mode === 'select') {
			if (faceId === undefined) {
				throw new Error('faceId is required when selecting a crop target face')
			}
			params.face_id = faceId
		}
		return this.sendCommand('CropTargetFace', params)
	}

	async cropAutoFaceSearch(id: number, target: CropTarget, mode: 0 | 1): Promise<AutoTrackingResponse> {
		return this.sendCommand('CropAutoFaceSearch', { id, target, mode })
	}

	async cropAdjust(id: number, target: CropTarget): Promise<AutoTrackingResponse> {
		return this.sendCommand('CropAdjust', { id, target })
	}

	async cropOutput(id: number, target: CropTarget): Promise<AutoTrackingResponse> {
		return this.sendCommand('CropOutput', { id, target })
	}

	async sdiOutputSelect(id: number, mode: 0 | 1): Promise<AutoTrackingResponse> {
		return this.sendCommand('SDIOutputSelect', { id, mode })
	}

	async ndiOutputSelect(id: number, mode: 0 | 1): Promise<AutoTrackingResponse> {
		return this.sendCommand('NDIOutputSelect', { id, mode })
	}

	async ip2OutputSelect(id: number, mode: 0 | 1): Promise<AutoTrackingResponse> {
		return this.sendCommand('IP2OutputSelect', { id, mode })
	}
}
