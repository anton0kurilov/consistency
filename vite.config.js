import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {defineConfig} from 'vite'
import {svelte} from '@sveltejs/vite-plugin-svelte'

export default defineConfig({
    root: 'public',
    publicDir: '../src/icons',
    base: './',
    server: {port: 1234},
    build: {outDir: '../dist', emptyOutDir: true},
    plugins: [
        svelte({configFile: false}),
        {
            name: 'consistency-offline',
            apply: 'build',
            generateBundle(_, bundle) {
                const assets = Object.keys(bundle).filter((name) =>
                    name.startsWith('assets/'),
                )
                const worker = readFileSync(
                    new URL('./src/sw.js', import.meta.url),
                    'utf8',
                )
                const version = createHash('sha256')
                    .update(assets.join())
                    .digest('hex')
                    .slice(0, 12)
                this.emitFile({
                    type: 'asset',
                    fileName: 'sw.js',
                    source: worker
                        .replace('__VERSION__', version)
                        .replace('__ASSETS__', JSON.stringify(assets)),
                })
            },
        },
    ],
})
