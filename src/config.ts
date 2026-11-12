import { Regex, type SomeCompanionConfigField } from '@companion-module/base'

export interface ModuleConfig {
        host: string
        autoTrackingPort?: number
        autoFramingPort?: number
        videoMixerPort?: number
        port?: number
        mpsPort?: number
        pollInterval?: number
        cameraCount?: number
}

export interface ResolvedModuleConfig extends ModuleConfig {
        autoTrackingPort: number
        autoFramingPort: number
        videoMixerPort: number
        pollInterval: number
        cameraCount: number
}

export function resolveModuleConfig(config: ModuleConfig): ResolvedModuleConfig {
        const resolvePort = (preferred: number | undefined, legacy: number | undefined, fallback: number): number => {
                for (const port of [preferred, legacy]) {
                        if (Number.isInteger(port) && port! >= 1 && port! <= 65535) {
                                return port!
                        }
                }
                return fallback
        }

        return {
                ...config,
                autoTrackingPort: resolvePort(config.autoTrackingPort, config.mpsPort, 1337),
                autoFramingPort: resolvePort(config.autoFramingPort, config.port, 1338),
                videoMixerPort: resolvePort(config.videoMixerPort, config.mpsPort, 1337),
                pollInterval:
                        Number.isInteger(config.pollInterval) && config.pollInterval! >= 200 && config.pollInterval! <= 10000
                                ? config.pollInterval!
                                : 1000,
                cameraCount:
                        Number.isInteger(config.cameraCount) && config.cameraCount! >= 1 && config.cameraCount! <= 100
                                ? config.cameraCount!
                                : 10,
        }
}

export function getConfigFields(): SomeCompanionConfigField[] {
        return [
                {
                        type: 'textinput',
                        id: 'host',
                        label: 'IP Address',
                        width: 12,
                        regex: Regex.IP,
                        default: '192.168.0.200',
                        tooltip: 'IP address of the PC running Media Production Suite',
                },
                {
                        type: 'number',
                        id: 'autoTrackingPort',
                        label: 'Auto Tracking Port',
                        width: 4,
                        default: 1337,
                        min: 1,
                        max: 65535,
                        tooltip: 'Auto Tracking Plugin port (default: 1337)',
                },
                {
                        type: 'number',
                        id: 'autoFramingPort',
                        label: 'Auto Framing Port',
                        width: 4,
                        default: 1338,
                        min: 1,
                        max: 65535,
                        tooltip: 'Auto Framing Plugin port (default: 1338)',
                },
                {
                        type: 'number',
                        id: 'videoMixerPort',
                        label: 'Video Mixer Port',
                        width: 4,
                        default: 1337,
                        min: 1,
                        max: 65535,
                        tooltip: 'Video Mixer Plugin port (default: 1337)',
                },
        ]
}
