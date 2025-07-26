import { defineStore } from 'pinia';

export const usePwaStore = defineStore('pwa', {
  state: () => ({
    deferredPrompt: null,
    showInstallButton: false
  }),
  actions: {
    setDeferredPrompt(promptEvent) {
      this.deferredPrompt = promptEvent;
      this.showInstallButton = true;
    },
    async triggerInstallPrompt() {
      if (!this.deferredPrompt) return;
      
      // 显示浏览器内置的安装提示
      const { outcome } = await this.deferredPrompt.prompt();
      
      // 无论用户选择如何，都清除保存的事件
      this.deferredPrompt = null;
      this.showInstallButton = false;
      
      console.log('User install choice outcome:', outcome);
    },
    clearInstallPrompt() {
      this.deferredPrompt = null;
      this.showInstallButton = false;
    }
  },
  persist: {
    storage: sessionStorage
  }
});