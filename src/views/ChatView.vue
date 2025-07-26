<template>
  <div class="chat-view">
    <van-nav-bar
      title="联系客服"
      left-arrow
      @click-left="onClickLeft"
      fixed
      placeholder
    />

    <div class="messages-container" ref="messagesContainer">
      <div v-for="msg in sortedMessages" :key="msg.id" :class="['message-item', (msg.sender_id === userId && msg.sender_type === 'customer') ? 'self' : 'other']">
        <div class="avatar">
          <van-image round width="36px" height="36px" :src="msg.sender_id === userId ? userAvatar : customerServiceAvatar" />
        </div>
        <div class="message-content">
          <div class="bubble">
            {{ msg.message }}
            <div class="timestamp">{{ formatTime(msg.timestamp) }}</div>
          </div>
          <van-loading v-if="msg.sending" size="16px" class="status-indicator" />
          <van-icon v-if="msg.sendError" name="warning-o" color="#ee0a24" class="status-indicator" />
        </div>
      </div>
    </div>

    <div class="input-area">
      <van-field
        v-model="newMessage"
        rows="1"
        autosize
        type="textarea"
        placeholder="请输入消息"
        class="message-input"
      />
      <van-button type="primary" size="small" :disabled="!newMessage.trim() || submitting" @click="sendMessage">发送</van-button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick, computed } from 'vue';
import { useRouter } from 'vue-router';
import { showToast, showFailToast } from 'vant';
import request from '@/utils/request';
import { useChatStore } from '@/stores/chatStore';




const router = useRouter();
const chatStore = useChatStore();

const messages = ref([]);
const newMessage = ref('');
const messagesContainer = ref(null);
const userId = ref(null); // 关键变量
const userAvatar = 'https://b.yzcdn.cn/vant/icon-demo-1126.png';
const customerServiceAvatar = 'https://img.yzcdn.cn/vant/cat.jpeg';
const submitting = ref(false);

let pollInterval = null;

const sortedMessages = computed(() => {
  return [...messages.value].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
});

const formatTime = (timestamp) => {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleString('zh-CN', { 
  year: 'numeric', 
  month: '2-digit', 
  day: '2-digit', 
  hour: '2-digit', 
  minute: '2-digit',
  hour12: false // 24小时制
});
};

const fetchMessages = async () => {

  if (!userId.value) {
  
    return;
  }
  try {
    const res = await request.get(`/client/chat/history`);
    if (res && res.data) {
  
      const newIncomingMessages = res.data.filter(
        remoteMsg => !messages.value.some(localMsg => localMsg.id === remoteMsg.id)
      );
      if (newIncomingMessages.length > 0) {
        messages.value.push(...newIncomingMessages);
        scrollToBottom();
      }
    }
  } catch (error) {
    console.error('[DEBUG] fetchMessages failed:', error);
  }
};

const sendMessage = async () => {


  if (!userId.value) {

    showFailToast('用户状态异常，无法发送消息');
    return;
  }

  const messageContent = newMessage.value.trim();
  if (!messageContent) return;
  submitting.value = true;
  const tempMessage = {
    id: `temp_${Date.now()}_${Math.random()}`,
    sender_id: userId.value, // 使用 userId.value
    message: messageContent,
    timestamp: new Date().toLocaleString(),
    sending: true,
    sendError: false,
  };



  messages.value.push(tempMessage);
  scrollToBottom();
  newMessage.value = '';
  try {
    const res = await request.post('/client/chat/send', { message: messageContent });
    const index = messages.value.findIndex(msg => msg.id === tempMessage.id);
    if (index !== -1) {
      if (res && res.code === 0 && res.data) {

        messages.value.splice(index, 1, res.data);
      } else {
 
        messages.value[index].sending = false;
        messages.value[index].sendError = true;
        showFailToast(res.message || '发送失败');
      }
    }
  } catch (error) {

    showFailToast('网络错误，发送失败');
    const index = messages.value.findIndex(msg => msg.id === tempMessage.id);
    if (index !== -1) {
      messages.value[index].sending = false;
      messages.value[index].sendError = true;
    }
  } finally {
    submitting.value = false;
    scrollToBottom();
  }
};

const scrollToBottom = () => {
  nextTick(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
    }
  });
};

const onClickLeft = () => {
  router.back();
};

onMounted(() => {


  chatStore.resetUnreadCount();
  
  const userDataString = localStorage.getItem('user');


  if (userDataString) {
    try {
      const userObject = JSON.parse(userDataString);
 

      if (userObject && userObject.id) {
        userId.value = userObject.id;



        fetchMessages();
        pollInterval = setInterval(fetchMessages, 5000);
      } else {

        showFailToast('用户信息不完整，请重新登录');
        router.replace('/login');
      }
    } catch (e) {

      showFailToast('用户信息解析失败，请重新登录');
      router.replace('/login');
    }
  } else {

    showFailToast('请先登录');
    router.replace('/login');
  }
});

onUnmounted(() => {

  if (pollInterval) clearInterval(pollInterval);
});
</script>

<style scoped>
/* 样式保持不变 */
.chat-view {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background-color: #f7f8fa;
}

.messages-container {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 70px;
}

.message-item {
  display: flex;
  margin-bottom: 20px;
  width: 100%;
}

.message-item .avatar {
  flex-shrink: 0;
}

.message-item.other {
  justify-content: flex-start;
}
.message-item.other .avatar {
  margin-right: 10px;
}
.message-item.other .message-content {
  align-items: flex-start;
}
.message-item.other .bubble {
  background-color: #ffffff;
  border: 1px solid #ebedf0;
  border-top-left-radius: 0;
}

.message-item.self {
  justify-content: flex-end;
}
.message-item.self .avatar {
  margin-left: 10px;
  order: 2;
}
.message-item.self .message-content {
  order: 1;
  align-items: flex-end;
}
.message-item.self .bubble {
  background-color: #95ec69;
  border-top-right-radius: 0;
}

.message-content {
  display: flex;
  flex-direction: column;
  max-width: calc(100% - 100px);
}

.bubble {
  padding: 10px 12px;
  border-radius: 8px;
  word-break: break-all;
  font-size: 14px;
  line-height: 1.5;
  position: relative;
}

.timestamp {
  font-size: 10px;
  color: #969799;
  margin-top: 5px;
}

.status-indicator {
  align-self: center;
  margin: 0 8px;
}
.message-item.self .status-indicator {
  order: 0;
}
.message-item.other .status-indicator {
  order: 3;
}

.input-area {
  display: flex;
  padding: 8px 10px;
  background-color: #fff;
  border-top: 1px solid #ebedf0;
  align-items: flex-end;
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  width: 100%;
  box-sizing: border-box;
  z-index: 100;
}

.message-input {
  flex: 1;
  margin-right: 10px;
  background-color: #f7f8fa;
  border-radius: 20px;
  padding: 8px 12px;
}
</style>