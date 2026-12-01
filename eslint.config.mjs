import { generateEslintConfig } from '@companion-module/tools/eslint/config.mjs'

export default [
	...(await generateEslintConfig({
		enableTypescript: true,
	})),
	{
		// Tests import the compiled output in dist/, which is not a published file
		files: ['test/**/*.mjs'],
		rules: {
			'n/no-unpublished-import': 'off',
		},
	},
]
