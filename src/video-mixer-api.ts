import type { ResolvedModuleConfig } from './config.js'
import { httpGet } from './http-client.js'

export interface VideoMixerResponse {
	resp: 'ack' | 'nack'
	layout?: number
	cell?: number
	volume?: number
	enable?: number
	cells?: CellData[]
}

export interface CellData {
	cell: number
	name: string
	type: string
}

export class VideoMixerApi {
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
		const baseUrl = `http://${this.config.host}:${this.config.videoMixerPort}/cgi-bin/video_mixer`
		const queryParams = new URLSearchParams()
		queryParams.set('cmd', command)
		for (const [key, value] of Object.entries(params)) {
			queryParams.set(key, String(value))
		}
		return `${baseUrl}?${queryParams.toString()}`
	}

	private parseResponse(data: string): VideoMixerResponse {
		const parts = data.split(',')
		const result: Record<string, string | number> = {}

		for (const part of parts) {
			const trimmedPart = part.trim()
			const colonIndex = trimmedPart.indexOf(':')
			if (colonIndex > 0) {
				const key = trimmedPart.substring(0, colonIndex).trim()
				const value = trimmedPart.substring(colonIndex + 1).trim()

				if (key === 'resp') {
					const nestedParts = value.split(':')
					const respValue = nestedParts[0]
					const nestedNumber = nestedParts[1]

					if (respValue === 'pgm' && nestedNumber !== undefined && !isNaN(Number(nestedNumber))) {
						result[key] = 'ack'
						result.cell = parseInt(nestedNumber, 10)
					} else if (respValue === 'volume' && nestedNumber !== undefined && !isNaN(Number(nestedNumber))) {
						result[key] = 'ack'
						result.volume = parseInt(nestedNumber, 10)
					} else if (respValue === 'enable' && nestedNumber !== undefined && !isNaN(Number(nestedNumber))) {
						result[key] = 'ack'
						result.enable = parseInt(nestedNumber, 10)
					} else if (respValue === 'nack') {
						result[key] = 'nack'
					} else {
						result[key] = respValue
					}
				} else if (!isNaN(Number(value))) {
					result[key] = parseInt(value, 10)
				} else {
					result[key] = value
				}
			}
		}

		return result as unknown as VideoMixerResponse
	}

	private async sendCommand(
		command: string,
		params: Record<string, string | number> = {},
	): Promise<VideoMixerResponse> {
		const url = this.buildUrl(command, params)
		this.log('debug', `Video Mixer API: ${url}`)

		try {
			const response = await httpGet(url)

			if (response.status < 200 || response.status >= 300) {
				throw new Error(`HTTP error: ${response.status}`)
			}

			return this.parseResponse(response.data.toString('utf-8'))
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error'
			this.log('error', `Video Mixer API error: ${errorMessage}`)
			throw error
		}
	}

	async switchPgm(cell: number): Promise<VideoMixerResponse> {
		return this.sendCommand('SPGM', { cell })
	}

	async dsk(control: 0 | 1): Promise<VideoMixerResponse> {
		return this.sendCommand('SDSK', { control })
	}

	async captureScreenshot(control: 1 | 2, image: 0 | 1): Promise<VideoMixerResponse | Buffer> {
		const url = this.buildUrl('SCAP', { control, image })
		this.log('debug', `Video Mixer API: ${url}`)

		try {
			const response = await httpGet(url, image === 1 ? 'image/png' : 'text/plain')

			if (response.status < 200 || response.status >= 300) {
				throw new Error(`HTTP error: ${response.status}`)
			}

			if (image === 1 && response.contentType.includes('image/png')) {
				return response.data
			}

			return this.parseResponse(response.data.toString('utf-8'))
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error'
			this.log('error', `Video Mixer API error: ${errorMessage}`)
			throw error
		}
	}

	async captureAiBackground(input: number, bkgd: number): Promise<VideoMixerResponse> {
		return this.sendCommand('SAIB', { input, bkgd })
	}

	async getMultiViewLayout(): Promise<VideoMixerResponse> {
		return this.sendCommand('QMVL')
	}

	async getMultiViewCell(cell: number): Promise<VideoMixerResponse> {
		return this.sendCommand('QMVC', { cell })
	}

	async getPgmCell(): Promise<VideoMixerResponse> {
		return this.sendCommand('QPGM')
	}

	async getMultiViewImage(cell: number): Promise<Buffer | null> {
		const url = this.buildUrl('QMVI', { cell })
		this.log('debug', `Video Mixer API: ${url}`)

		try {
			const response = await httpGet(url, 'image/png')

			if (response.status < 200 || response.status >= 300) {
				throw new Error(`HTTP error: ${response.status}`)
			}

			if (response.contentType.includes('image/png')) {
				return response.data
			}

			return null
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error'
			this.log('error', `Video Mixer API error: ${errorMessage}`)
			return null
		}
	}

	async controlVolume(volume: number): Promise<VideoMixerResponse> {
		return this.sendCommand('SCVL', { volume })
	}

	async getAudioVolume(): Promise<VideoMixerResponse> {
		return this.sendCommand('QVOL')
	}

	async getVmEnableStatus(): Promise<VideoMixerResponse> {
		return this.sendCommand('QVME')
	}
}
