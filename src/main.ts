import {
        InstanceBase,
        InstanceStatus,
        runEntrypoint,
        type SomeCompanionConfigField,
} from '@companion-module/base'
import { getConfigFields, resolveModuleConfig, type ModuleConfig, type ResolvedModuleConfig } from './config.js'
import { PanasonicAutoFramingApi, type FramingStateData, type TrackingControlDirection, type TrackingControlParameter } from './api.js'
import { AutoTrackingApi, type CameraStateResponse, type CropTarget } from './auto-tracking-api.js'
import { VideoMixerApi } from './video-mixer-api.js'
import { httpGet } from './http-client.js'
import { getActions } from './actions.js'
import { expandAutoTrackingFeedbackIds, getFeedbacks } from './feedbacks.js'
import { getPresets } from './presets.js'
import { getNextTrackingControlValue, getVariableDefinitions, updateSampleAutoTrackingVariables, updateVariablesFromState, updateVariablesFromAutoTracking, updateVariablesFromCropAngles, updateVideoMixerVariables } from './variables.js'
import { UpgradeScripts } from './upgrades.js'

export class PanasonicAutoFramingInstance extends InstanceBase<ModuleConfig> {
        public config: ResolvedModuleConfig = {
                host: '192.168.0.200',
                autoTrackingPort: 1337,
                autoFramingPort: 1338,
                videoMixerPort: 1337,
                pollInterval: 1000,
                cameraCount: 10,
        }

        public api: PanasonicAutoFramingApi | null = null
        public autoTrackingApi: AutoTrackingApi | null = null
        public videoMixerApi: VideoMixerApi | null = null
        public cameraStates: Map<number, FramingStateData> = new Map()
        public lastFramingStateCameraId: number | undefined = undefined
        public autoTrackingStates: Map<number, CameraStateResponse> = new Map()
        public autoTrackingControlEnabled: Map<number, boolean> = new Map()
        public sampleFeedbackCameraId = 1
        public autoTrackingCropFunctionEnabled: Map<number, boolean> = new Map()
        public autoTrackingCropRunning: Map<number, Record<CropTarget, boolean>> = new Map()
        public autoTrackingCropAutoFaceSearch: Map<number, Record<CropTarget, boolean>> = new Map()
        public videoMixerLayout: number = 1
        public videoMixerPgmCell: number = 1
        public videoMixerEnabled: boolean = false
        public videoMixerDskOn: boolean | null = null
        public videoMixerVolume: number = 100
        private videoMixerVolumeQueue: Promise<void> = Promise.resolve()
        private videoMixerVolumeRevision = 0
        public lastError = ''
        private videoMixerStatePollTimer: ReturnType<typeof setInterval> | null = null
        private isVideoMixerPolling = false
        private mpsConnectionCheckTimer: ReturnType<typeof setInterval> | null = null
        private isMpsConnectionCheckInProgress = false
        private mpsConnectionCheckGeneration = 0
        private pendingMpsConnectionCheckGeneration: number | null = null
        private isPolling = false
        private framingStatePollTimers: Map<number, ReturnType<typeof setInterval>> = new Map()
        private autoTrackingStatePollTimers: Map<number, ReturnType<typeof setInterval>> = new Map()
        private activeAutoTrackingPolls = new Set<number>()
        private trackingControlStepQueues: Map<number, Promise<void>> = new Map()

        constructor(internal: unknown) {
                super(internal as ConstructorParameters<typeof InstanceBase<ModuleConfig>>[0])
        }

        override checkFeedbacks(...feedbackTypes: string[]): void {
                super.checkFeedbacks(...expandAutoTrackingFeedbackIds(feedbackTypes))
        }

        async init(config: ModuleConfig): Promise<void> {
                this.config = resolveModuleConfig(config)

                this.log('info', `Initializing connection to ${this.config.host}:${this.config.autoFramingPort}`)

                const logFn = (level: 'info' | 'warn' | 'error' | 'debug', message: string) => {
                        if (level === 'error') {
                                this.lastError = message
                                this.setVariableValues({ last_error: message })
                        }
                        this.log(level, message)
                }

                this.api = new PanasonicAutoFramingApi(this.config, logFn)
                this.autoTrackingApi = new AutoTrackingApi(this.config, logFn)
                this.videoMixerApi = new VideoMixerApi(this.config, logFn)

                this.setActionDefinitions(getActions(this))
                this.setFeedbackDefinitions(getFeedbacks(this))
                this.setPresetDefinitions(getPresets())
                this.setVariableDefinitions(getVariableDefinitions())
                for (let cameraId = 1; cameraId <= 10; cameraId++) {
                        this.setVariableValues(updateSampleAutoTrackingVariables(cameraId, undefined, undefined, undefined, undefined, undefined))
                        this.setVariableValues(updateVariablesFromCropAngles(cameraId, undefined))
                }

                this.updateStatus(InstanceStatus.Connecting)
                this.startMpsConnectionCheck()
                this.log('info', `Starting connection to Media Production Suite at http://${this.config.host}:${this.config.autoFramingPort}`)
        }

        async destroy(): Promise<void> {
                this.stopPolling()
                this.api = null
                this.autoTrackingApi = null
                this.videoMixerApi = null
                this.cameraStates.clear()
                this.autoTrackingStates.clear()
                this.autoTrackingControlEnabled.clear()
                this.autoTrackingCropFunctionEnabled.clear()
                this.autoTrackingCropRunning.clear()
                this.autoTrackingCropAutoFaceSearch.clear()
        }

        async configUpdated(config: ModuleConfig): Promise<void> {
                this.config = resolveModuleConfig(config)

                if (this.api) {
                                this.api.updateConfig(this.config)
                }
                if (this.autoTrackingApi) {
                                this.autoTrackingApi.updateConfig(this.config)
                }
                if (this.videoMixerApi) {
                                this.videoMixerApi.updateConfig(this.config)
                }

                this.stopPolling()
                this.updateStatus(InstanceStatus.Connecting)
                this.startMpsConnectionCheck()
        }

        private startMpsConnectionCheck(): void {
                this.stopMpsConnectionCheck()
                const generation = this.mpsConnectionCheckGeneration
                this.mpsConnectionCheckTimer = setInterval(() => {
                        void this.checkMpsConnection(generation)
                }, 10000)
                void this.checkMpsConnection(generation, true)
        }

        private stopMpsConnectionCheck(): void {
                this.mpsConnectionCheckGeneration++
                this.pendingMpsConnectionCheckGeneration = null
                if (this.mpsConnectionCheckTimer) {
                        clearInterval(this.mpsConnectionCheckTimer)
                        this.mpsConnectionCheckTimer = null
                }
        }

        private async requestMpsConnectionProbe(): Promise<void> {
                const url = `http://${this.config.host}:${this.config.videoMixerPort}/cgi-bin/license?cmd=GetLicenseData`
                await httpGet(url, 'text/plain', false)
        }

        private async checkMpsConnection(generation: number, queueIfBusy = false): Promise<void> {
                if (generation !== this.mpsConnectionCheckGeneration) return
                if (this.isMpsConnectionCheckInProgress) {
                        if (queueIfBusy) this.pendingMpsConnectionCheckGeneration = generation
                        return
                }

                this.isMpsConnectionCheckInProgress = true
                try {
                        await this.requestMpsConnectionProbe()
                        if (generation === this.mpsConnectionCheckGeneration) {
                                this.updateStatus(InstanceStatus.Ok)
                        }
                } catch (error) {
                        if (generation === this.mpsConnectionCheckGeneration) {
                                this.updateStatus(InstanceStatus.ConnectionFailure)
                                const message = error instanceof Error ? error.message : 'Unknown error'
                                this.log('warn', `MPS connection check failed: ${message}`)
                        }
                } finally {
                        this.isMpsConnectionCheckInProgress = false
                        if (this.pendingMpsConnectionCheckGeneration === this.mpsConnectionCheckGeneration) {
                                this.pendingMpsConnectionCheckGeneration = null
                                void this.checkMpsConnection(this.mpsConnectionCheckGeneration)
                        }
                }
        }

        getConfigFields(): SomeCompanionConfigField[] {
                return getConfigFields()
        }

        startVideoMixerStatePolling(intervalMs: number): void {
                const safeIntervalMs = Number.isFinite(intervalMs) ? Math.min(60000, Math.max(100, Math.floor(intervalMs))) : 500
                this.stopVideoMixerStatePolling()
                this.videoMixerStatePollTimer = setInterval(() => {
                        void this.pollMpsServices()
                }, safeIntervalMs)
                this.checkFeedbacks('video_mixer_state_polling')
                void this.pollMpsServices()
                this.log('info', `Started Video Mixer state polling: interval=${safeIntervalMs}ms`)
        }

        stopVideoMixerStatePolling(): void {
                if (this.videoMixerStatePollTimer) {
                        clearInterval(this.videoMixerStatePollTimer)
                        this.videoMixerStatePollTimer = null
                        this.log('info', 'Stopped Video Mixer state polling')
                }
                this.checkFeedbacks('video_mixer_state_polling')
        }

        isVideoMixerStatePolling(): boolean {
                return this.videoMixerStatePollTimer !== null
        }

        async controlVideoMixerVolume(operation: 'set' | 'inc' | 'dec', value: number): Promise<number> {
                const previousOperation = this.videoMixerVolumeQueue
                let releaseOperation!: () => void
                const operationLock = new Promise<void>((resolve) => {
                        releaseOperation = resolve
                })
                const queuedOperation = previousOperation.then(() => operationLock)
                this.videoMixerVolumeQueue = queuedOperation

                await previousOperation
                try {
                        if (operation !== 'set' && operation !== 'inc' && operation !== 'dec') {
                                throw new Error(`Unsupported Video Mixer volume operation: ${operation}`)
                        }
                        if (!this.videoMixerApi) {
                                throw new Error('Video Mixer API is unavailable')
                        }
                        if (!Number.isFinite(value)) {
                                throw new Error('Video Mixer volume value must be a finite number')
                        }

                        let volume: number
                        if (operation === 'set') {
                                volume = Math.max(0, Math.min(100, Math.round(value)))
                        } else {
                                const current = await this.videoMixerApi.getAudioVolume()
                                if (current.resp !== 'ack' || current.volume === undefined || !Number.isInteger(current.volume) || current.volume < 0 || current.volume > 100) {
                                        throw new Error('Video Mixer current volume is unavailable')
                                }
                                const step = Math.max(1, Math.min(100, Math.round(value)))
                                const delta = operation === 'inc' ? step : -step
                                volume = Math.max(0, Math.min(100, current.volume + delta))
                                if (volume === current.volume) {
                                        return current.volume
                                }
                        }

                        const response = await this.videoMixerApi.controlVolume(volume)
                        if (response.resp !== 'ack') {
                                throw new Error('Video Mixer volume command returned NACK')
                        }

                        this.videoMixerVolume = volume
                        this.videoMixerVolumeRevision += 1
                        this.setVariableValues({ vm_volume: volume })
                        this.log('info', `Video Mixer volume set to ${volume}`)
                        return volume
                } finally {
                        releaseOperation()
                        if (this.videoMixerVolumeQueue === queuedOperation) {
                                this.videoMixerVolumeQueue = Promise.resolve()
                        }
                }
        }

        private async pollMpsServices(): Promise<void> {
                if (!this.videoMixerApi || this.isVideoMixerPolling) return
                this.isVideoMixerPolling = true
                try {
                        this.log('debug', 'Polling MPS services...')

                        try {
                                this.log('debug', 'Polling Video Mixer API...')
                                const vmEnabled = await this.videoMixerApi.getVmEnableStatus()
                                if (vmEnabled.resp === 'ack' && vmEnabled.enable !== undefined) {
                                        this.videoMixerEnabled = vmEnabled.enable === 1
                                }

                                const pgmResponse = await this.videoMixerApi.getPgmCell()
                                this.log('debug', `Video Mixer PGM Response: ${JSON.stringify(pgmResponse)}`)
                                if (pgmResponse.resp === 'ack' && pgmResponse.cell !== undefined) {
                                        const newCell = pgmResponse.cell
                                        if (this.videoMixerPgmCell !== newCell) {
                                                this.log('info', `Video Mixer PGM Cell changed: ${this.videoMixerPgmCell} -> ${newCell}`)
                                        }
                                        this.videoMixerPgmCell = newCell
                                }

                                const layoutResponse = await this.videoMixerApi.getMultiViewLayout()
                                if (layoutResponse.resp === 'ack' && layoutResponse.layout !== undefined) {
                                        this.videoMixerLayout = layoutResponse.layout
                                }

                                const volumeRevision = this.videoMixerVolumeRevision
                                const volumeResponse = await this.videoMixerApi.getAudioVolume()
                                if (volumeRevision === this.videoMixerVolumeRevision && volumeResponse.resp === 'ack' && volumeResponse.volume !== undefined) {
                                        this.videoMixerVolume = volumeResponse.volume
                                }

                                const vmVariables = updateVideoMixerVariables(
                                        this.videoMixerPgmCell,
                                        this.videoMixerLayout,
                                        this.videoMixerEnabled,
                                        this.videoMixerVolume,
                                        this.videoMixerDskOn,
                                )
                                this.setVariableValues(vmVariables)
                        } catch (error) {
                                this.log('debug', `Video Mixer poll error: ${error instanceof Error ? error.message : 'Unknown error'}`)
                        }

                } finally {
                        this.isVideoMixerPolling = false
                }
        }

        private stopPolling(): void {
                this.stopMpsConnectionCheck()
                this.stopVideoMixerStatePolling()
                for (const timer of this.framingStatePollTimers.values()) {
                        clearInterval(timer)
                }
                this.framingStatePollTimers.clear()
                for (const timer of this.autoTrackingStatePollTimers.values()) {
                        clearInterval(timer)
                }
                this.autoTrackingStatePollTimers.clear()
                this.checkFeedbacks('auto_framing_state_polling', 'auto_tracking_state_polling')
        }

        startAutoTrackingStatePolling(cameraId: number, intervalMs: number): void {
                const safeCameraId = Number.isInteger(cameraId) && cameraId > 0 ? cameraId : 1
                const safeIntervalMs = Number.isFinite(intervalMs) ? Math.min(60000, Math.max(100, Math.floor(intervalMs))) : 500
                this.stopAutoTrackingStatePolling(safeCameraId)

                const pollOnce = async (): Promise<void> => {
                        if (!this.autoTrackingApi || this.activeAutoTrackingPolls.has(safeCameraId)) return
                        this.activeAutoTrackingPolls.add(safeCameraId)
                        try {
                                await this.pollAutoTrackingCamera(safeCameraId)
                        } catch (error) {
                                this.log('warn', `Auto Tracking polling failed for camera ${safeCameraId}: ${error instanceof Error ? error.message : 'Unknown error'}`)
                        } finally {
                                this.activeAutoTrackingPolls.delete(safeCameraId)
                        }
                }

                const timer = setInterval(() => {
                        void pollOnce()
                }, safeIntervalMs)
                this.autoTrackingStatePollTimers.set(safeCameraId, timer)
                void pollOnce()
                this.checkFeedbacks('auto_tracking_state_polling')
                this.log('info', `Started Auto Tracking state polling: id=${safeCameraId}, interval=${safeIntervalMs}ms`)
        }

        stopAutoTrackingStatePolling(cameraId: number): void {
                const timer = this.autoTrackingStatePollTimers.get(cameraId)
                if (timer) {
                        clearInterval(timer)
                        this.autoTrackingStatePollTimers.delete(cameraId)
                        this.checkFeedbacks('auto_tracking_state_polling')
                        this.log('info', `Stopped Auto Tracking state polling: id=${cameraId}`)
                }
        }

        isAutoTrackingStatePolling(cameraId: number): boolean {
                return this.autoTrackingStatePollTimers.has(cameraId)
        }

        private async pollAutoTrackingCamera(cameraId: number): Promise<void> {
                const autoTrackingApi = this.autoTrackingApi
                if (!autoTrackingApi) return

                try {
                        const response = await autoTrackingApi.cameraState(cameraId)
                        if (response.resp === 'ack') {
                                this.autoTrackingStates.set(cameraId, response)
                                if (response.connection === 0 || response.connection === 1) {
                                        this.autoTrackingControlEnabled.set(cameraId, response.connection === 1)
                                } else {
                                        this.autoTrackingControlEnabled.delete(cameraId)
                                }
                                this.setVariableValues(updateVariablesFromAutoTracking(cameraId, response))
                                this.setVariableValues(updateSampleAutoTrackingVariables(
                                        cameraId,
                                        response,
                                        this.autoTrackingControlEnabled.get(cameraId),
                                        this.autoTrackingCropFunctionEnabled.get(cameraId),
                                        this.autoTrackingCropRunning.get(cameraId),
                                        this.autoTrackingCropAutoFaceSearch.get(cameraId),
                                ))
                        }
                } catch {
                        this.log('debug', `Failed to poll Auto Tracking camera ${cameraId}`)
                }

                try {
                        const response = await autoTrackingApi.cropState(cameraId)
                        if (response.resp === 'ack') {
                                this.setVariableValues(updateVariablesFromCropAngles(cameraId, response.angle))
                                if (response.function === 0 || response.function === 1) {
                                        this.autoTrackingCropFunctionEnabled.set(cameraId, response.function === 1)
                                } else {
                                        this.autoTrackingCropFunctionEnabled.delete(cameraId)
                                }
                                const colorFields = [
                                        { values: response.start_stop, states: this.autoTrackingCropRunning },
                                        { values: response.auto_face_search, states: this.autoTrackingCropAutoFaceSearch },
                                ]
                                for (const field of colorFields) {
                                        const values = field.values
                                        if (Array.isArray(values) && values.length === 3 && values.every((value) => value === 0 || value === 1)) {
                                                field.states.set(cameraId, {
                                                        yellow: values[0] === 1,
                                                        green: values[1] === 1,
                                                        magenta: values[2] === 1,
                                                })
                                        } else {
                                                field.states.delete(cameraId)
                                        }
                                }
                                this.setVariableValues(updateSampleAutoTrackingVariables(
                                        cameraId,
                                        this.autoTrackingStates.get(cameraId),
                                        this.autoTrackingControlEnabled.get(cameraId),
                                        this.autoTrackingCropFunctionEnabled.get(cameraId),
                                        this.autoTrackingCropRunning.get(cameraId),
                                        this.autoTrackingCropAutoFaceSearch.get(cameraId),
                                ))
                        }
                } catch {
                        this.log('debug', `Failed to poll Auto Tracking Crop camera ${cameraId}`)
                }

                this.checkFeedbacks(
                        'auto_tracking_enabled', 'auto_tracking_running', 'auto_tracking_auto_face_search',
                        'auto_tracking_crop_function', 'auto_tracking_crop_running', 'auto_tracking_crop_auto_face_search',
                )
        }

        startFramingStatePolling(cameraId: number, intervalMs: number): void {
                const safeCameraId = Number.isInteger(cameraId) && cameraId > 0 ? cameraId : 1
                const safeIntervalMs = Number.isFinite(intervalMs) ? Math.min(60000, Math.max(100, Math.floor(intervalMs))) : 1000
                this.stopFramingStatePolling(safeCameraId)

                const pollOnce = async (): Promise<void> => {
                        if (!this.api || this.isPolling) return
                        this.isPolling = true
                        try {
                                const response = await this.api.framingState(safeCameraId)
                                if (response.Response === 'ack' && response.FramingState?.[0]) {
                                        const state = response.FramingState[0]
                                        this.cameraStates.set(safeCameraId, state)
                                        this.lastFramingStateCameraId = safeCameraId
                                        this.setVariableValues(updateVariablesFromState(safeCameraId, state))
                                        this.checkFeedbacks()
                                } else if (response.Response === 'nack') {
                                        this.log('warn', `FramingState polling returned NACK for camera ${safeCameraId}: ${response.NACKDetail || 'Unknown error'}`)
                                }
                        } catch (error) {
                                const message = error instanceof Error ? error.message : 'Unknown error'
                                this.log('warn', `FramingState polling failed for camera ${safeCameraId}: ${message}`)
                        } finally {
                                this.isPolling = false
                        }
                }

                const timer = setInterval(() => {
                        void pollOnce()
                }, safeIntervalMs)
                this.framingStatePollTimers.set(safeCameraId, timer)
                void pollOnce()
                this.checkFeedbacks('auto_framing_state_polling')
                this.log('info', `Started FramingState polling: id=${safeCameraId}, interval=${safeIntervalMs}ms`)
        }

        stopFramingStatePolling(cameraId: number): void {
                const timer = this.framingStatePollTimers.get(cameraId)
                if (timer) {
                        clearInterval(timer)
                        this.framingStatePollTimers.delete(cameraId)
                        this.checkFeedbacks('auto_framing_state_polling')
                        this.log('info', `Stopped FramingState polling: id=${cameraId}`)
                }
        }

        isFramingStatePolling(cameraId: number): boolean {
                return this.framingStatePollTimers.has(cameraId)
        }

        async stepTrackingControl(
                cameraId: number,
                parameter: TrackingControlParameter,
                direction: TrackingControlDirection,
        ): Promise<number> {
                const previousOperation = this.trackingControlStepQueues.get(cameraId) ?? Promise.resolve()
                let releaseOperation!: () => void
                const operationLock = new Promise<void>((resolve) => {
                        releaseOperation = resolve
                })
                const queuedOperation = previousOperation.then(() => operationLock)
                this.trackingControlStepQueues.set(cameraId, queuedOperation)

                await previousOperation
                try {
                        if (!this.api) {
                                throw new Error('Auto Framing API is unavailable')
                        }

                        const state = this.cameraStates.get(cameraId)
                        if (!state) {
                                throw new Error(`FramingState is not available for camera ${cameraId}`)
                        }

                        const currentValue = parameter === 'sensitivity'
                                ? state.TrackingControl.Sensitivity
                                : parameter === 'pt_speed'
                                        ? state.TrackingControl.PanTiltSpeed
                                        : state.TrackingControl.AutoZoomSpeed
                        if (!Number.isFinite(currentValue)) {
                                throw new Error(`Current TrackingControl value is not available for camera ${cameraId}`)
                        }

                        const nextValue = getNextTrackingControlValue(currentValue, direction)
                        const options: Partial<Record<TrackingControlParameter, number>> = { [parameter]: nextValue }
                        const response = await this.api.trackingControl(cameraId, options)
                        if (response.Response !== 'ack') {
                                throw new Error(`TrackingControl returned NACK for camera ${cameraId}: ${response.NACKDetail || 'Unknown error'}`)
                        }

                        const latestState = this.cameraStates.get(cameraId) ?? state
                        const trackingControl = { ...latestState.TrackingControl }
                        if (parameter === 'sensitivity') trackingControl.Sensitivity = nextValue
                        else if (parameter === 'pt_speed') trackingControl.PanTiltSpeed = nextValue
                        else trackingControl.AutoZoomSpeed = nextValue

                        const updatedState = { ...latestState, TrackingControl: trackingControl }
                        this.cameraStates.set(cameraId, updatedState)
                        this.lastFramingStateCameraId = cameraId
                        this.setVariableValues(updateVariablesFromState(cameraId, updatedState))
                        this.checkFeedbacks()
                        return nextValue
                } finally {
                        releaseOperation()
                        if (this.trackingControlStepQueues.get(cameraId) === queuedOperation) {
                                this.trackingControlStepQueues.delete(cameraId)
                        }
                }
        }

}

runEntrypoint(PanasonicAutoFramingInstance, UpgradeScripts)
