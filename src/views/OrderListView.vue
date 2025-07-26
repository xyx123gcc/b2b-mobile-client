<!-- src/views/OrderListView.vue -->
<template>
  <div class="order-list-page">
    <van-nav-bar
      title="我的订单"
      left-arrow
      @click-left="goBack"
      fixed
    />

    <van-tabs v-model:active="activeTab" @change="onTabChange" sticky offset-top="46px">
      <van-tab title="全部" name=""></van-tab>
      <van-tab title="待确认" name="待确认"></van-tab>
      <van-tab title="待配送" name="待配送"></van-tab>
      <van-tab title="待收货" name="待收货"></van-tab>
      <van-tab title="已完成" name="已完成"></van-tab>
      <van-tab title="已取消" name="已取消"></van-tab>
    </van-tabs>

    <div class="order-list-container">
      <van-pull-refresh v-model="isRefreshing" :disabled="!isAtTop" @refresh="onRefresh">
        <van-list
          v-model:loading="isLoading"
          :finished="isFinished"
          finished-text="没有更多订单了"
          @load="onLoad"
        >
          <div v-for="order in orderList" :key="order.id" class="order-card">
            <div class="card-header">
              <span class="order-sn">订单号: {{ order.order_sn }}</span>
              <span :class="`status status-${getStatusTagType(order.status)}`">{{ order.status }}</span>
            </div>
            <div class="product-list" @click="viewDetail(order.id)">
              <div v-if="order.items.length === 1" class="single-product">
                <van-image 
                  :src="order.items[0].image" 
                  width="80" 
                  height="80" 
                  radius="4" 
                  lazy-load
                  :error-icon="'photo-o'"
                  :loading-icon="'photo-o'"
                />
                <div class="product-info">
                  <p class="name">{{ order.items[0].product_name }}</p>
                  <p class="spec">{{ order.items[0].specifications_text }}</p>
                </div>
              </div>
              <div v-else class="multi-product-scroll">
                <van-image 
                  v-for="item in order.items" 
                  :key="item.id"
                  :src="item.image"
                  width="80" height="80" radius="4"
                  class="scroll-item"
                  lazy-load
                  :error-icon="'photo-o'"
                  :loading-icon="'photo-o'"
                />
              </div>
            </div>

            <div class="summary">
              共 {{ order.items.reduce((sum, item) => sum + item.quantity, 0) }} 件商品，合计 
              <span class="amount">¥{{ parseFloat(order.total_amount).toFixed(2) }}</span>
            </div>

            <div class="actions">
              <van-button size="small" plain round @click="viewDetail(order.id)">订单详情</van-button>
              <van-button v-if="['待确认', '待配送'].includes(order.status)" size="small" round plain type="danger" @click="handleCancel(order.id)">取消订单</van-button>
              <van-button v-if="order.status === '待收货'" size="small" round type="primary" @click="handleReceive(order.id)">确认收货</van-button>
            </div>
          </div>
        </van-list>
      </van-pull-refresh>
      <van-empty v-if="!isLoading && !isRefreshing && orderList.length === 0" description="暂无相关订单"></van-empty>
    </div>

    <van-popup v-model:show="detailDialogVisible" position="right" :style="{ width: '95%', height: '100%' }">
        <div v-if="selectedOrder" class="detail-container">
            <van-nav-bar
                title="订单详情"
                left-arrow
                @click-left="detailDialogVisible = false"
            />
            <van-cell-group inset title="订单信息">
                <van-cell title="订单号" :value="selectedOrder.order_sn" />
                <van-cell title="订单状态">
                    <template #value>
                      <van-tag :type="getStatusTagType(selectedOrder.status)">{{ selectedOrder.status }}</van-tag>
                    </template>
                </van-cell>
                <van-cell title="总金额" :value="`¥${parseFloat(selectedOrder.total_amount).toFixed(2)}`" />
                 <van-cell title="客户备注" :label="selectedOrder.remark || '无'" />
            </van-cell-group>
            <van-cell-group inset title="收货信息">
                <van-cell title="收货人" :value="selectedOrder.receiver_name" />
                <van-cell title="联系电话" :value="selectedOrder.receiver_phone" />
                <van-cell title="收货地址" :label="selectedOrder.receiver_address || '未填写'" />
            </van-cell-group>
            <van-cell-group inset title="商品明细">
                <van-card
                    v-for="item in selectedOrder.items"
                    :key="item.id"
                    :num="item.quantity"
                    :price="parseFloat(item.price).toFixed(2)"
                    :desc="item.specifications_text"
                    :title="item.product_name"
                    :thumb="item.image || '/placeholder-image.png'"
                >
                    <template #thumb>
                        <van-image 
                            :src="item.image" 
                            width="80" 
                            height="80" 
                            radius="4"
                            lazy-load
                            :error-icon="'photo-o'"
                            :loading-icon="'photo-o'"
                        />
                    </template>
                </van-card>
            </van-cell-group>
            
            <!-- 详情页底部操作栏 -->
            <div class="detail-actions-footer">
              <van-button
                v-if="canApplyForReturn(selectedOrder)"
                type="warning"
                plain
                block
                @click="goToReturnRequest(selectedOrder.id)"
              >
                申请退货
              </van-button>
            </div>
        </div>
        <div v-else class="loading-container"><van-loading /></div>
    </van-popup>
  </div>
</template>

<script setup>
import { ref, watch, onActivated, onMounted, onDeactivated, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import request from '@/utils/request';
import { showFailToast, showSuccessToast, showConfirmDialog } from 'vant';

const router = useRouter();
const route = useRoute();

const activeTab = ref(route.query.status || '');
const orderList = ref([]);
const isLoading = ref(false);
const isRefreshing = ref(false);
const isFinished = ref(false);
const isAtTop = ref(true);

const detailDialogVisible = ref(false);
const selectedOrder = ref(null);

// 定义退货有效期（天）
const RETURN_PERIOD_DAYS = 14;

// 判断订单是否可以申请退货
const canApplyForReturn = (order) => {
  if (!order || order.status !== '已完成' || !order.received_at) {
    return false;
  }
  const deadline = new Date(order.received_at);
  deadline.setDate(deadline.getDate() + RETURN_PERIOD_DAYS);
  return new Date() < deadline;
};

// 跳转到退货申请页面
const goToReturnRequest = (orderId) => {
  router.push({ name: 'return-request', query: { orderId: orderId } });
  detailDialogVisible.value = false; // 关闭详情弹窗
};

const getStatusTagType = (status) => {
  const map = {
    '待确认': 'primary',
    '待配送': 'warning',
    '待收货': 'warning', // 统一为 warning
    '已完成': 'success',
    '已取消': 'danger',
  };
  return map[status] || 'default';
};

const onLoad = async () => {
  try {
      const currentStatus = activeTab.value;
      const params = { 
        status: currentStatus,
        _t: Date.now() // 添加时间戳防止缓存
      };
      // 使用正确的接口路径
      const response = await request.get('/client/orders', { params });
      
      // 验证状态未变更才更新数据
      if (currentStatus === activeTab.value) {
        orderList.value = response.data;
        isFinished.value = true; // 假设一次性加载完
      }
    } catch (error) {
    showFailToast("获取订单列表失败");
    isFinished.value = true;
  } finally {
    isLoading.value = false;
  }
};

const onRefresh = async () => {
  orderList.value = [];
  isFinished.value = false;
  await nextTick();
  isLoading.value = true;
  await onLoad(); // 重新加载
  isRefreshing.value = false;
};

const onTabChange = async (name) => {
  activeTab.value = name;
  router.replace({ query: { status: name || undefined } });
  await nextTick();
  onRefresh();
};

const viewDetail = async (orderId) => {
    detailDialogVisible.value = true;
    selectedOrder.value = null;
    try {
        const response = await request.get(`/client/orders/${orderId}`);
        selectedOrder.value = response.data;
    } catch (error) {
        showFailToast("获取订单详情失败");
        detailDialogVisible.value = false;
    }
};

const handleReceive = (orderId) => {
    showConfirmDialog({ title: '确认收货', message: '您确定已经收到所有商品了吗？' })
    .then(async () => {
        try {
            await request.patch(`/client/orders/${orderId}/receive`);
            showSuccessToast('操作成功，订单已完成！');
            onRefresh();
        } catch (error) {
            const msg = error.response?.data?.message || '确认收货失败';
            showFailToast(msg);
        }
    }).catch(() => {});
};

const handleCancel = (orderId) => {
    showConfirmDialog({ title: '取消订单', message: '您确定要取消这个订单吗？此操作不可逆。' })
    .then(async () => {
        try {
            await request.patch(`/client/orders/${orderId}/cancel`);
            showSuccessToast('订单已成功取消！');
            onRefresh();
        } catch (error) {
            const msg = error.response?.data?.message || '取消订单失败';
            showFailToast(msg);
        }
    }).catch(() => {});
};

const goBack = () => {
    if (window.history.length > 1) {
        router.back();
    } else {
        router.push('/');
    }
};

const handleScroll = () => {
  isAtTop.value = window.scrollY === 0;
};

onMounted(() => {
  window.addEventListener('scroll', handleScroll);
  isAtTop.value = window.scrollY === 0;
  onLoad(); // 初始加载
});

onDeactivated(() => {
  window.removeEventListener('scroll', handleScroll);
});

onActivated(() => {
    window.addEventListener('scroll', handleScroll);
    isAtTop.value = window.scrollY === 0;
    // 如果 tab 状态和路由查询参数不一致，以路由为准并刷新
    const routeStatus = route.query.status || '';
    if (activeTab.value !== routeStatus) {
        activeTab.value = routeStatus;
    }
    onRefresh();
});
</script>

<style scoped>
.order-list-page {
  min-height: 100vh;
  background-color: #f7f8fa;
}
.order-list-container {
  padding-top: 10px;
}
.order-card {
  background-color: #fff;
  border-radius: 8px;
  margin: 0 10px 10px;
  padding: 10px 15px;
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: #969799;
  padding-bottom: 10px;
  border-bottom: 1px solid #ebedf0;
}
.card-header .status {
  font-weight: 500;
}
.status-primary { color: #1989fa; }
.status-warning { color: #ff976a; }
.status-success { color: #07c160; }
.status-danger { color: #ee0a24; }
.status-default { color: #969799; }
.product-list {
  padding: 10px 0;
  cursor: pointer;
}
.single-product {
  display: flex;
  align-items: center;
}
.single-product .product-info {
  margin-left: 10px;
  flex-grow: 1;
}
.product-info .name {
  font-size: 14px;
  color: #323233;
  margin: 0 0 5px;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  text-overflow: ellipsis;
}
.product-info .spec {
  font-size: 12px;
  color: #969799;
}
.multi-product-scroll {
  display: flex;
  overflow-x: auto;
  gap: 10px;
}
.multi-product-scroll::-webkit-scrollbar {
  display: none;
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.multi-product-scroll .scroll-item {
  flex-shrink: 0;
}
.summary {
  text-align: right;
  font-size: 12px;
  color: #646566;
  padding: 10px 0;
  border-top: 1px solid #ebedf0;
}
.summary .amount {
  font-size: 16px;
  color: #323233;
  font-weight: bold;
}
.actions {
  text-align: right;
  padding-top: 5px;
}
.actions .van-button {
  margin-left: 8px;
}
.detail-container {
  height: 100%;
  background-color: #f7f8fa;
  overflow-y: auto;
  padding-bottom: 70px; /* 为底部操作栏预留空间 */
}
:deep(.van-cell-group) {
    margin: 10px;
}
.loading-container {
    padding: 20px;
    text-align: center;
}
.detail-actions-footer {
  position: fixed;
  bottom: 0;
  /* popup的宽度是95%，所以这里要相应调整 */
  width: 95%; 
  padding: 10px 16px;
  background-color: #fff;
  border-top: 1px solid #ebedf0;
  box-shadow: 0 -2px 4px rgba(0, 0, 0, 0.04);
  box-sizing: border-box;
}
</style>