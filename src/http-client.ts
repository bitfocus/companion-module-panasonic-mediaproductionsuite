import http from 'http'
import https from 'https'
import { URL } from 'url'

export interface HttpResponse {
	status: number
	data: Buffer
	contentType: string
}

export async function httpGet(urlString: string, acceptType = 'text/plain', includeBody = true): Promise<HttpResponse> {
	return new Promise((resolve, reject) => {
		const url = new URL(urlString)
		const isHttps = url.protocol === 'https:'
		const httpModule = isHttps ? https : http

		const options = {
			hostname: url.hostname,
			port: url.port || (isHttps ? 443 : 80),
			path: url.pathname + url.search,
			method: 'GET',
			headers: { Accept: acceptType },
			timeout: 10000,
		}

		const request = httpModule.request(options, (response) => {
			if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
				response.resume()
				httpGet(response.headers.location, acceptType, includeBody).then(resolve).catch(reject)
				return
			}

			const chunks: Buffer[] = []
			response.on('data', (chunk: Buffer) => {
				if (includeBody) chunks.push(chunk)
			})
			response.on('end', () => {
				resolve({
					status: response.statusCode ?? 500,
					data: includeBody ? Buffer.concat(chunks) : Buffer.alloc(0),
					contentType: response.headers['content-type'] ?? '',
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