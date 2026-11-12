import assert from 'node:assert/strict'
import { createServer, IncomingMessage } from 'node:http'
import { test } from 'node:test'
import { AutoTrackingApi } from '../dist/auto-tracking-api.js'
import { PanasonicAutoFramingApi } from '../dist/api.js'
import { httpGet } from '../dist/http-client.js'
import { VideoMixerApi } from '../dist/video-mixer-api.js'

test('HTTP clients drain redirect responses before following locations', async () => {
	let port
	const redirectTargets = new Map([
		['/cgi-bin/auto_framing', '/framing-final'],
		['/cgi-bin/auto_tracking', '/tracking-final'],
		['/cgi-bin/video_mixer', '/mixer-final'],
		['/license-redirect', '/license-final'],
	])
	const server = createServer((request, response) => {
		const requestPath = new URL(request.url, `http://${request.headers.host}`).pathname
		const redirectTarget = redirectTargets.get(requestPath)

		if (redirectTarget) {
			response.writeHead(302, {
				Location: `http://127.0.0.1:${port}${redirectTarget}`,
			})
			response.end('redirect response body')
			return
		}

		if (requestPath === '/framing-final') {
			response.writeHead(200, { 'Content-Type': 'application/json' })
			response.end(JSON.stringify({ Response: 'ack' }))
		} else if (requestPath === '/tracking-final') {
			response.writeHead(200, { 'Content-Type': 'text/plain' })
			response.end('resp:ack')
		} else if (requestPath === '/mixer-final') {
			response.writeHead(200, { 'Content-Type': 'text/plain' })
			response.end('resp:enable:1')
		} else if (requestPath === '/license-final') {
			response.writeHead(200, { 'Content-Type': 'text/plain' })
			response.end('license response')
		} else {
			response.writeHead(404)
			response.end()
		}
	})

	port = await new Promise((resolve, reject) => {
		server.once('error', reject)
		server.listen(0, '127.0.0.1', () => resolve(server.address().port))
	})

	const originalResume = IncomingMessage.prototype.resume
	let drainedRedirects = 0
	IncomingMessage.prototype.resume = function (...args) {
		if (this.statusCode >= 300 && this.statusCode < 400) drainedRedirects += 1
		return originalResume.apply(this, args)
	}

	try {
		const config = {
			host: '127.0.0.1',
			autoFramingPort: port,
			autoTrackingPort: port,
			videoMixerPort: port,
		}
		const log = () => {}

		const framing = await new PanasonicAutoFramingApi(config, log).framingState(1)
		assert.equal(framing.Response, 'ack')

		const tracking = await new AutoTrackingApi(config, log).cameraControl(1, 'start')
		assert.equal(tracking.resp, 'ack')

		const mixer = await new VideoMixerApi(config, log).getVmEnableStatus()
		assert.equal(mixer.resp, 'ack')
		assert.equal(mixer.enable, 1)

		const probe = await httpGet(`http://127.0.0.1:${port}/license-redirect`, 'text/plain', false)
		assert.equal(probe.status, 200)
		assert.equal(probe.data.length, 0)
		assert.equal(drainedRedirects, 4)
	} finally {
		IncomingMessage.prototype.resume = originalResume
		await new Promise((resolve, reject) => {
			server.close((error) => (error ? reject(error) : resolve()))
		})
	}
})
