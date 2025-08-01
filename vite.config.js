// vite.config.js
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import vue from '@vitejs/plugin-vue'
import path from 'path'

// 引入 Vant 和 Element Plus 的按需导入解析器
// 即使你主要用 Vant，保留 Element Plus 的解析器也无妨，以备不时之需
import Components from 'unplugin-vue-components/vite'
import { VantResolver } from '@vant/auto-import-resolver'
import { terser } from 'rollup-plugin-terser';

// https://vitejs.dev/config/
export default defineConfig({
   build: {
    rollupOptions: {
      plugins: [
        terser({
          compress: {
            drop_console: true, // 启用此选项以删除 console.log
          },
        }),
      ],
    },
  },
  /**
   * base: 部署应用时的基本 URL。
   * 由于移动端应用通常部署在域名的根目录，所以这里设置为 '/'。
   * 如果未来你需要将它部署在子目录（如 /m/），再修改此项。
   */
  base: '/',

  plugins: [
    vue(),
    Components({
      resolvers: [
        // --- 核心修改点 ---
        // 将 VantResolver 的 importStyle 设置为 false
        VantResolver({ importStyle: false }),
      ],
    }),
    VitePWA({
      strategies: 'generateSW',
      manifest: {
        name: '钰锦轩',
        short_name: '钰锦轩',
        description: '钰锦轩',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#41b883',
        icons: [
          { src: 'icon-192x192.svg', sizes: '192x192', type: 'image/svg+xml' },
          { src: 'icon-512x512.svg', sizes: '512x512', type: 'image/svg+xml' }
        ]
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true
      }
    })
  ],

  resolve: {
    alias: {
      // 设置 '@' 别名，使其指向 'src' 目录的绝对路径
      '@': path.resolve(__dirname, './src'),
    },
  },

  /**
   * server: 开发服务器配置。
   * 这部分配置只在运行 'npm run dev' 时生效。
   */
  server: {
    // 代理配置，用于解决开发时的跨域问题
    proxy: {
      // 当开发服务器收到一个以 '/api' 开头的请求时，会触发此代理规则
      '/api': {
        // 将请求转发到的目标后端服务器地址
       target: 'http://117.72.211.227:3000',
       // target: 'http://192.168.3.8:3000',
        // 必须设置为 true，它会修改请求头中的 'Host' 字段，
        // 绕过后端的同源策略检查。
        changeOrigin: true,

        // 在我们的项目中，前后端 API 路径都以 /api 开头，所以不需要重写路径。
      }
    }
  },

  /**
   * css: CSS 相关的配置
   * 在这里可以配置 CSS 预处理器，比如 Less。
   */
  css: {
    preprocessorOptions: {
      less: {
        // 如果你需要修改 Vant 的主题色，可以在这里配置
        // modifyVars: {
        //   '--van-primary-color': '#1989fa',
        // },
        javascriptEnabled: true,
      },
    },
  },
})