// src/stores/chatStore.js
import { defineStore } from 'pinia';
import { ref } from 'vue';
import request from '@/utils/request';

export const useChatStore = defineStore('chat', () => {
  // state
  const unreadCount = ref(0);

  // action
  async function fetchUnreadCount() {
    try {
      // 仅在有 token 的情况下请求，避免未登录时报错
      if (localStorage.getItem('token')) {
        const res = await request.get('client/chat/unread-count');
        if (res && res.code === 0) {
          unreadCount.value = res.data.unreadCount;
        }
      } else {
        unreadCount.value = 0; // 未登录则未读数为0
      }
    } catch (error) {
      console.error("Failed to fetch unread count:", error);
      // 可以在这里处理错误，但轮询时通常静默处理
    }
  }

  // action to reset count locally
  function resetUnreadCount() {
    unreadCount.value = 0;
  }

  return { unreadCount, fetchUnreadCount, resetUnreadCount };
});