<!-- src/views/MobileLayout.vue -->
<template>
  <div class="mobile-layout">
    <!-- 顶部内容 - 假设你有一个可配置的顶部栏 -->
    <van-nav-bar
      v-if="!$route.meta.hideHeader"
      :fixed="true"
      :placeholder="true"
    >
      <!-- PWA安装按钮 -->
      <template #right>
        <van-button
          v-if="pwaStore.showInstallButton"
          @click="pwaStore.triggerInstallPrompt"
          type="primary"
          size="small"
        >
          安装应用
        </van-button>
      </template>","}]}}}
      <!-- 添加搜索栏插槽 -->
      <template #left>
        <div class="search-bar" @click="goToSearch">
          <van-icon name="search" />
          <span>输入搜索内容</span>
        </div>
      </template>
    </van-nav-bar>
    
    <!-- 主要内容区域 -->
    <div class="main-content">
      <!-- 
        使用 router-view v-slot 和 keep-alive
        可以缓存页面状态，提升用户体验。
        注意：如果某些页面（如详情页）不希望被缓存，
        可以在路由元信息中添加 meta: { keepAlive: false } 来排除。
      -->
      <router-view v-slot="{ Component }">
        <keep-alive :include="keepAliveInclude">
          <component :is="Component" :key="$route.name" />
        </keep-alive>
      </router-view>
    </div>

    <!-- 底部导航栏 -->
    <van-tabbar v-if="!$route.meta.hideFooter" v-model="activeTab" route>
      <van-tabbar-item to="/home" icon="home-o">首页</van-tabbar-item>
      
      <!-- 假设你有一个购物车状态管理 -->
      <van-tabbar-item to="/cart" icon="shopping-cart-o" :badge="cartStore.cartItemCount || ''">购物车</van-tabbar-item>
 
      
      <!-- '我的' 标签页，并绑定未读消息徽标 -->
      <van-tabbar-item 
        to="/user-center" 
        icon="user-o"
        :badge="chatStore.unreadCount > 0 ? chatStore.unreadCount : ''"
        :badge-props="{ 'offset': [-2, 2], max: 99 }"
      >
        我的
      </van-tabbar-item>
    </van-tabbar>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useChatStore } from '@/stores/chatStore'; // 引入 chat store
import { usePwaStore } from '@/stores/pwaStore'; // 引入 PWA store
import { useCartStore } from '@/stores/useCartStore'; // 引入 cart store
const route = useRoute();
const router = useRouter();

// 新增跳转方法
const goToSearch = () => {
  router.push('/search');
};

// ---- 底部 Tabbar 状态 ----
const activeTab = ref(0);
const cartStore = useCartStore();
// ---- 聊天未读消息通知 ----
const chatStore = useChatStore();
const pwaStore = usePwaStore(); // 初始化 PWA store
let pollInterval = null;

// ---- 返回按钮逻辑 ----
const showBackButton = computed(() => {
  // 定义哪些一级路由页面不显示返回按钮
  const topLevelRoutes = ['/home', '/cart', '/user-center'];
  return !topLevelRoutes.includes(route.path);
});

const goBack = () => {
  router.back();
};

// ---- KeepAlive 缓存列表 ----
// 只有这几个核心页面会被缓存
const keepAliveInclude = ['MobileHome', 'CartView']; 

// 监听路由变化，确保在登录状态改变后能及时刷新未读数
watch(() => localStorage.getItem('token'), (newToken, oldToken) => {
  if (newToken && !oldToken) {
    // 用户从登出状态变为登录状态，立即获取未读数并开启轮询
    console.log('User logged in, starting chat poll.');
    startPolling();
  } else if (!newToken && oldToken) {
    // 用户从登录状态变为登出状态，停止轮询并清空未读数
    console.log('User logged out, stopping chat poll.');
    stopPolling();
    chatStore.resetUnreadCount();
  }
});

// 封装轮询逻辑
const startPolling = () => {
    // 如果已经存在一个定时器，先清除它
    if (pollInterval) {
        clearInterval(pollInterval);
    }
    // 立即获取一次
    chatStore.fetchUnreadCount();
    // 设置定时器，每 20 秒轮询一次
    pollInterval = setInterval(() => {
        chatStore.fetchUnreadCount();
    }, 20000); // 20秒轮询一次
};

const stopPolling = () => {
    if (pollInterval) {
        clearInterval(pollInterval);
        pollInterval = null;
    }
};


onMounted(() => {
  // 组件挂载时，如果用户已登录，则开始轮询
  //console.log(cartStore.cartItemCount);
  //应用首次加载时，需要初始化购物车。
  cartStore.initializeCart();
  if (localStorage.getItem('token')) {
    startPolling();
  }
});

onUnmounted(() => {
  // 组件卸载时清除定时器
  stopPolling();
});
</script>

<style scoped>
.mobile-layout {
  /* 确保布局占满整个视口高度 */
  min-height: 100vh; 
  display: flex;
  flex-direction: column;
}

/* 新增搜索栏样式 */
.search-bar {
  display: flex;
  align-items: center;
  padding: 0 16px;
  width: 100%;
  box-sizing: border-box;
}

.search-bar .van-icon {
  margin-right: 8px;
}

.main-content {
  flex: 1; /* 占据剩余的所有空间 */
  overflow-x: hidden;
  /* 预留出顶部和底部导航栏的空间 */
  /* 如果你的 van-nav-bar 和 van-tabbar 是固定的，这可以防止内容被遮挡 */
  /* 但因为我们使用了 placeholder 属性，所以这里不需要手动设置 padding */
}

/* 覆盖 Vant Badge 的默认样式，使其更醒目 */
:deep(.van-badge) {
  background-color: #ee0a24;
}
</style>