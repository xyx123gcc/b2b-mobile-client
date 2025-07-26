// src/main.js
import 'amfe-flexible';

import { createApp } from 'vue';
import { register } from 'register-service-worker';
import App from './App.vue'
import router from './router'
import { createPinia } from 'pinia'; // 引入 createPinia
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'; // 引入插件
// 1. 手动、全局地引入 Vant 的完整样式文件
import 'vant/lib/index.css';

// 2. 如果你使用了需要 JS 逻辑的组件（如 Toast, Dialog），也需要手动引入
//    但我们这里主要是为了样式，所以只引入 CSS 就够了。
//    Lazyload 插件我们之前已经引入了。
import { Lazyload  } from 'vant';
import { usePwaStore } from '@/stores/pwaStore';

const app = createApp(App);

// --- 新增：创建并使用 Pinia 实例 ---
const pinia = createPinia();
pinia.use(piniaPluginPersistedstate); // 使用插件
app.use(pinia);

// 在Pinia安装后初始化store
const pwaStore = usePwaStore();
// --- 结束新增 ---

app.use(Lazyload);
app.use(router);

let deferredPrompt;

window.addEventListener('beforeinstallprompt', (e) => {
  // 阻止浏览器默认的安装提示
  e.preventDefault();
  // 将事件对象存储到pwaStore
  pwaStore.setDeferredPrompt(e);
  console.log('beforeinstallprompt event captured and stored');
});

register({
  ready(registration) {
    console.log('Service worker is active.')
  },
  registered(registration) {
    console.log('Service worker has been registered.')
  },
  cached(registration) {
    console.log('Content has been cached for offline use.')
  },
  updatefound(registration) {
    console.log('New content is downloading.')
  },
  updated(registration) {
    console.log('New content is available; please refresh.')
  },
  offline() {
    console.log('No internet connection found. App is running in offline mode.')
  },
  error(error) {
    console.error('Error during service worker registration:', error)
  }
})

app.mount('#app')