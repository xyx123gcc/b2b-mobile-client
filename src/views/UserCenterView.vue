<!-- src/views/UserCenterView.vue -->
<template>
  <div class="user-center-page">
    <div class="user-card" @click="goToLoginOrProfile">
      <van-image
        round
        width="60px"
        height="60px"
        :src="user?.avatar_url || 'https://b.yzcdn.cn/vant/icon-demo-1126.png'"
      />
      <div class="user-info">
        <h3 class="name">{{ user?.customer_name || '点击登录/注册' }}</h3>
        <span v-if="user" class="id">客户ID: {{ user.id }}</span>
      </div>
    </div>

    <div class="finance-board" @click="goToFinance">
      <!-- 新增：顶部额度展示区 -->
      <div v-if="isLoggedIn" class="credit-summary-section">
        <div class="available-credit">
          <span class="label">可用信用额度 (元)</span>
          <span class="value">¥ {{ parseFloat(financeSummary?.available_credit || 0).toFixed(2) }}</span>
        </div>
        <div class="credit-details">
          <span>总额度: ¥{{ parseFloat(financeSummary?.credit_limit || 0).toFixed(2) }}</span>
          <span>已用额度: ¥{{ usedCredit.toFixed(2) }}</span>
        </div>
      </div>
      
      <!-- 原有的三栏布局 -->
      <div class="finance-items-container">
        <div class="finance-item">
          <span class="value">{{ parseFloat(financeSummary?.outstanding_balance || 0).toFixed(2) }}</span>
          <span class="label">待付款总额 (元)</span>
        </div>
        <div class="finance-item">
          <span class="value">{{ parseFloat(financeSummary?.frozen_amount || 0).toFixed(2) }}</span>
          <span class="label">未完成订单 (元)</span>
        </div>
        <div class="finance-item">
          <van-icon name="balance-list-o" size="20" />
          <span class="label">财务中心</span>
        </div>
      </div>
    </div>

    <van-cell-group inset title="我的订单">
      <van-cell title="全部订单" is-link to="/orders"></van-cell>
      <van-grid :column-num="4" :border="false">
        <van-grid-item 
            icon="pending-payment" 
            text="待确认" 
            :badge="orderStats?.['待确认'] || ''" 
            @click="goToOrders('待确认')"
        />
        <van-grid-item 
            icon="logistics" 
            text="待配送" 
            :badge="orderStats?.['待配送'] || ''" 
            @click="goToOrders('待配送')"
        />
        <van-grid-item 
            icon="send-gift-o" 
            text="待收货" 
            :badge="orderStats?.['待收货'] || ''"
            @click="goToOrders('待收货')"
        />
        <van-grid-item 
            icon="comment-o" 
            text="已完成" 
            :badge="orderStats?.['已完成'] || ''"
            @click="goToOrders('已完成')"
        />
      </van-grid>
    </van-cell-group>

    <van-cell-group inset title="我的服务">
      <van-cell title="地址管理" is-link icon="location-o" to="/address-management" />
      <van-cell title="退货/售后" is-link icon="after-sale" to="/return-list" />
      <van-cell title="留言版" is-link icon="service-o" @click="goToChat">
        <template #value>
          <van-badge :content="chatStore.unreadCount > 0 ? chatStore.unreadCount : ''" :max="99" />
        </template>
      </van-cell>
      <van-cell title="设置" is-link icon="setting-o" to="/settings" />

    </van-cell-group>

    <div class="logout-button-container" v-if="isLoggedIn">
        <van-button type="danger" block round @click="handleLogout">退出登录</van-button>
    </div>

        <div class="page-footer">
      <p class="contact-info">联系方式：<a href="tel:18908953528">189-0895-3528</a></p>
      <p class="icp-info">
        <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
          备案许可证号：藏ICP备2025002959号
        </a>
      </p>
    </div>

  </div>
</template>

<script setup>
import { ref, onMounted, onActivated, computed } from 'vue';
import { useRouter } from 'vue-router';
import request from '@/utils/request';
import { showConfirmDialog, showFailToast, showSuccessToast } from 'vant';
import { useChatStore } from '@/stores/chatStore';
import { useUserStore } from '@/stores/useUserStore';
import { useCartStore } from '@/stores/useCartStore';

const router = useRouter();
const chatStore = useChatStore();
const userStore = useUserStore();
const cartStore = useCartStore();

const user = ref(null);
const isLoggedIn = computed(() => userStore.isLoggedIn);

const financeSummary = ref({
  outstanding_balance: 0,
  frozen_amount: 0,
  credit_limit: 0,
  available_credit: 0,
});
const orderStats = ref({
    '待确认': 0,
    '待配送': 0,
    '待收货': 0,
    '已完成': 0,
});

// 计算已用额度
const usedCredit = computed(() => {
  const totalLimit = parseFloat(financeSummary.value?.credit_limit || 0);
  const available = parseFloat(financeSummary.value?.available_credit || 0);
  return totalLimit - available;
});

// 获取所有页面数据
const fetchAllData = async () => {
  if (!isLoggedIn.value) return;
  
  try {
    const [financeRes, statsRes] = await Promise.all([
      request.get('/client/finance/summary'),
      request.get('/client/orders/stats')
    ]);

    if (financeRes && financeRes.data) {
      financeSummary.value = financeRes.data;
    }
    if (statsRes && statsRes.data) {
      orderStats.value = statsRes.data;
    }
  } catch (error) {
    showFailToast('加载页面数据失败');
    console.error("Failed to fetch user center data:", error);
  }
};

// 检查登录状态并获取数据
const checkLoginStatusAndFetchData = () => {
    user.value = userStore.user;
    if (user.value) {
        fetchAllData();
        chatStore.fetchUnreadCount();
    } else {
        user.value = null;
        // 未登录时，重置财务数据，避免显示旧数据
        financeSummary.value = { outstanding_balance: 0, frozen_amount: 0, credit_limit: 0, available_credit: 0 };
    }
};

// 点击顶部用户卡片
const goToLoginOrProfile = () => {
    if (isLoggedIn.value) {
        router.push('/settings/profile');
    } else {
        router.push('/login');
    }
};

// 跳转到财务中心
const goToFinance = () => router.push('/finance');

// 跳转到订单列表，并带上状态
const goToOrders = (status) => {
  router.push({ path: '/orders', query: { status } });
};

// 跳转到聊天页面
const goToChat = () => {
    if (!isLoggedIn.value) {
        showFailToast('请先登录才能联系客服');
        router.push('/login');
        return;
    }
    chatStore.resetUnreadCount();
    router.push('/chat');
};

// 处理退出登录
const handleLogout = () => {
    showConfirmDialog({ 
        title: '确认退出', 
        message: '您确定要退出登录吗？' 
    }).then(() => {
      console.log("点击退出按钮")
        // 清理 Pinia store 和 localStorage
        userStore.logout();
        cartStore.clearCartOnLogout();
        localStorage.removeItem('token');

        // 重置页面上的响应式数据
        user.value = null;
        financeSummary.value = { outstanding_balance: 0, frozen_amount: 0, credit_limit: 0, available_credit: 0 };
        orderStats.value = { '待确认': 0, '待配送': 0, '待收货': 0, '已完成': 0 };
              // 【新增】清空 store 中的购物车数据
        console.log("点击退出按钮")
        showSuccessToast('已安全退出');
        router.push('/');
    }).catch(() => {});
};


// onMounted: 组件第一次被创建并挂载时触发
onMounted(() => {
    checkLoginStatusAndFetchData();
});

// onActivated: 对于被 <keep-alive> 缓存的组件，每次进入时触发
onActivated(() => {
    checkLoginStatusAndFetchData();
});
</script>

<style scoped>
.user-center-page {
  /* 确保有足够的内边距，让页脚不会紧贴底部 */
  padding-bottom: 70px; 
  background-color: #f7f8fa;
  min-height: 100vh;
}
.user-card {
  display: flex;
  align-items: center;
  padding: 20px 15px;
  background: linear-gradient(to right, #39a9ed, #1989fa);
  color: white;
  cursor: pointer;
}
.user-info {
  margin-left: 15px;
  flex-grow: 1;
}
.user-info .name {
  font-size: 18px;
  font-weight: bold;
  margin: 0 0 5px;
}
.user-info .id {
  font-size: 12px;
  opacity: 0.8;
}
.finance-board {
  display: flex;
  flex-direction: column;
  background-color: #fff;
  margin: -10px 15px 10px;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0,0,0,0.05);
  position: relative;
  z-index: 1;
  padding: 0;
  cursor: pointer;
}

.credit-summary-section {
  padding: 16px;
  border-bottom: 1px solid #f7f8fa;
  text-align: center;
}

.available-credit {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 8px;
}

.available-credit .label {
  font-size: 14px;
  color: #646566;
}

.available-credit .value {
  font-size: 24px;
  font-weight: bold;
  color: #ee0a24;
  margin-top: 4px;
}

.credit-details {
  display: flex;
  justify-content: space-around;
  font-size: 12px;
  color: #969799;
}

.finance-items-container {
  display: flex;
  padding: 15px 0;
}

.finance-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #646566;
}
.finance-item .value {
  font-size: 18px;
  font-weight: bold;
  color: #323233;
  margin-bottom: 4px;
}
.logout-button-container {
    padding: 20px 15px;
}
:deep(.van-cell-group) {
    margin: 0 10px 10px;
    border-radius: 8px;
    overflow: hidden;
}
:deep(.van-cell-group__title) {
    padding: 16px 16px 8px;
}
:deep(.van-grid-item__text) {
    font-size: 12px;
}
:deep(.van-cell__value) {
    display: flex;
    align-items: center;
    justify-content: flex-end;
}
:deep(.van-cell__value .van-badge) {
    margin-right: 4px;
}
.page-footer {
  width: 100%;
  padding: 20px 15px;
  text-align: center;
  font-size: 12px;
  color: #969799; /* 使用 Vant 的灰色 */
  line-height: 1.5;
}

.page-footer p {
  margin: 0;
  padding: 0;
}

/* 电话号码和备案号的链接样式 */
.page-footer a {
  color: #969799; /* 链接颜色与文本一致 */
  text-decoration: none; /* 去掉下划线 */
}

.contact-info {
  margin-bottom: 8px;
}

</style>