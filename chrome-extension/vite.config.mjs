import { defineConfig } from 'vite';
import { resolve } from 'path';
import { viteStaticCopy } from 'vite-plugin-static-copy';

export default defineConfig({
  // Point to the public directory
  publicDir: 'public',

  plugins: [
    viteStaticCopy({
      targets: [
        // Copy manifest and icons to the output directory
        { src: 'manifest.json', dest: '.' },
        { src: 'public/icons', dest: 'icons' },
        { src: 'public/popup.html', dest: '.' },
        { src: 'public/lib', dest: 'lib' },
        { src: 'public/img', dest: 'img' },
      ]
    })
  ],
  build: {
    // Set the output directory to 'dist'
    outDir: 'dist',
    // Empty the output directory before each build
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/js/popup.js'),
        // Define the entry points for the build
        background: resolve(__dirname, 'src/background.js')
      },
      output: {
        // Configure the output file names
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/chunks/[name].js',
        assetFileNames: (assetInfo) => {
          // Keep lib files in their own directory
          if (assetInfo.name.includes('intlTelInput') || assetInfo.name.includes('utils')) {
            return 'lib/[name].[ext]';
          }
          return 'assets/[name].[ext]';
        },
      }
    }
  }
}); 