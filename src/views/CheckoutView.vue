<!-- src/views/CheckoutView.vue -->
<template>
  <div class="checkout-page">
    <van-nav-bar
      title="确认订单"
      left-arrow
      @click-left="goBack"
      fixed
      placeholder
    />

    <!-- 页面加载时的骨架屏 -->
    <div v-if="pageLoading" class="loading-container">
      <van-skeleton title :row="5" />
      <van-skeleton title :row="3" style="margin-top: 20px;" />
    </div>

    <!-- 主内容区域 -->
    <div v-else-if="checkoutItems.length > 0">
      <!-- 收货信息 -->
      <van-cell-group inset title="收货信息">
        <van-cell is-link @click="showAddressPopup = true">
          <template #title>
            <span class="cell-label">当前地址</span>
          </template>
          <template #value>
            <span v-if="selectedAddress">{{ selectedAddress.name }}</span>
            <span v-else class="placeholder-text">请选择或新增收货地址</span>
          </template>
        </van-cell>
        <!-- 地址详情展示 -->
        <div v-if="selectedAddress" class="address-details">
            <div class="contact-info">{{ selectedAddress.name }} {{ selectedAddress.phone }}</div>
            <div class="address-text">{{ selectedAddress.detail }}</div>
        </div>
      </van-cell-group>

      <!-- 商品清单 -->
      <van-cell-group inset title="商品清单" class="product-list">
        <van-card
          v-for="item in checkoutItems"
          :key="item.skuId"
          :num="item.quantity"
          :price="parseFloat(item.price).toFixed(2)"
          :desc="item.specText"
          :title="item.productName"
          :thumb="item.image || 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'"
        >
        </van-card>
        <van-cell title="商品总额">
          <template #value>
            <span class="total-price">¥ {{ totalAmount.toFixed(2) }}</span>
          </template>
        </van-cell>
      </van-cell-group>

      <!-- 订单备注 -->
      <van-cell-group inset title="订单备注">
        <van-field
          v-model="remark"
          type="textarea"
          rows="1"
          autosize
          placeholder="选填，给商家留言"
        />
      </van-cell-group>
    </div>

    <!-- 订单为空的空状态 -->
    <van-empty v-else description="没有需要结算的商品">
      <van-button round type="primary" to="/home">去逛逛</van-button>
    </van-empty>

    <!-- 地址选择弹出层 -->
    <van-popup v-model:show="showAddressPopup" position="bottom" round closeable>
        <div class="address-popup-container">
            <h3 class="popup-title">选择收货地址</h3>
            <div class="address-list-wrapper">
                <van-list
                    v-model:loading="addressLoading"
                    :finished="addressFinished"
                    finished-text="没有更多地址了"
                    @load="fetchAddresses"
                >
                    <van-cell
                        v-for="addr in addresses"
                        :key="addr.id"
                        clickable
                        @click="selectAddress(addr)"
                    >
                        <template #title>
                            <span>{{ addr.name }}</span>
                            <span style="margin-left: 10px;">{{ addr.phone }}</span>
                        </template>
                        <template #label>{{ addr.detail }}</template>
                        <template #right-icon>
                            <van-icon v-if="selectedAddress && selectedAddress.id === addr.id" name="success" color="#ee0a24" />
                        </template>
                    </van-cell>
                </van-list>
            </div>
            <div class="popup-footer">
                <van-button type="primary" block @click="gotoAddressManagement">管理收货地址</van-button>
            </div>
        </div>
    </van-popup>

    <!-- 底部提交栏 -->
    <van-submit-bar
      v-if="checkoutItems.length > 0"
      :price="totalAmount * 100"
      button-text="提交订单"
      @submit="triggerSubmitConfirmation"
      :loading="isSubmitting"
      :disabled="!selectedAddress || isOverCredit || pageLoading"
    >
      <template #tip>
        可用额度: <span class="credit-value">¥{{ availableCredit }}</span>
        <span v-if="isOverCredit" class="credit-error">(额度不足)</span>
      </template>
    </van-submit-bar>
  </div>
</template>

<script setup>
import { ref, onMounted, computed, watch, reactive } from 'vue';
import { useRouter, onBeforeRouteLeave } from 'vue-router';
import { useCheckoutStore } from '@/stores/useCheckoutStore';
import { useCartStore } from '@/stores/useCartStore'; // 需要用它来移除已下单的商品
import request from '@/utils/request';
import { showToast, showSuccessToast, showConfirmDialog } from 'vant';

const router = useRouter();
const checkoutStore = useCheckoutStore();
const cartStore = useCartStore();

// --- 页面状态 ---
const pageLoading = ref(true);
const isSubmitting = ref(false);

// --- 订单数据 ---
const checkoutItems = ref([]);
const totalAmount = computed(() => {
    return checkoutItems.value.reduce((sum, item) => sum + parseFloat(item.price || 0) * item.quantity, 0);
});
const remark = ref('');
const financeSummary = ref({ available_credit: 0 });

// --- 地址相关状态 ---
const showAddressPopup = ref(false);
const addresses = ref([]);
const addressLoading = ref(false);
const addressFinished = ref(false);
const selectedAddress = ref(null);

// --- 计算属性 ---
const availableCredit = computed(() => parseFloat(financeSummary.value.available_credit).toFixed(2));
const isOverCredit = computed(() => totalAmount.value > financeSummary.value.available_credit);

// --- 生命周期钩子 ---
onMounted(async () => {
    pageLoading.value = true;
    
    // 从 checkoutStore 获取商品数据
    const itemsFromStore = checkoutStore.itemsToCheckout;

    if (!itemsFromStore || itemsFromStore.length === 0) {
        showToast('没有需要结算的商品');
        router.replace('/cart'); // 使用 replace 避免用户可以返回到空的结算页
        return;
    }
    checkoutItems.value = itemsFromStore;

    // 并行获取财务信息和地址列表，加快加载速度
    await Promise.all([
        fetchFinanceSummary(),
        fetchAddresses(true) // 传入 true 表示是初始加载
    ]);

    pageLoading.value = false;
});

onBeforeRouteLeave((to, from) => {
    // 定义一个白名单，包含所有从结算页出发的“正常”业务流程路由
    const safeRoutes = [
        'my-orders',           // 提交订单成功后跳转的页面
        'address-management',  // 去管理/新增地址
    ];

    // 如果目标路由不在白名单内，我们才认为用户是放弃了结算
    if (!safeRoutes.includes(to.name)) {

        checkoutStore.clearCheckout();
    }
});


// --- 方法 ---

const goBack = () => {
  // 手动点击返回，也视为放弃结算
  checkoutStore.clearCheckout();
  router.back();
};

const fetchFinanceSummary = async () => {
    try {
        const response = await request.get('/client/finance/summary');
        financeSummary.value = response.data;
    } catch (error) {
        showToast("获取财务信息失败");
    }
};

const fetchAddresses = async (isInitialLoad = false) => {
    addressLoading.value = true;
    try {
        const res = await request.get('/client/addresses');
        addresses.value = res.data;
        // 如果是首次加载，自动选择第一个地址作为默认地址
        if (isInitialLoad && addresses.value.length > 0) {
            selectedAddress.value = addresses.value[0];
        }
    } catch (error) {
        showToast('加载地址失败');
    } finally {
        addressLoading.value = false;
        addressFinished.value = true; // 地址列表通常一次性加载完
    }
};

const selectAddress = (addr) => {
    selectedAddress.value = addr;
    showAddressPopup.value = false;
};

const gotoAddressManagement = () => {
    router.push({ name: 'address-management' });
};

const triggerSubmitConfirmation = () => {
    if (isSubmitting.value) return;

    if (!selectedAddress.value) {
        showToast('请选择一个收货地址');
        return;
    }

    showConfirmDialog({
        title: '确认订单',
        message: `本次结算总金额为 ¥${totalAmount.value.toFixed(2)}，将占用您的信用额度。`,
        confirmButtonText: '确定提交',
    }).then(() => {
        submitOrder();
    }).catch(() => {});
};

const submitOrder = async () => {
    isSubmitting.value = true;
    try {
        const payload = {
            receiver_name: selectedAddress.value.name,
            receiver_phone: selectedAddress.value.phone,
            receiver_address: selectedAddress.value.detail,
            remark: remark.value,
            items: checkoutItems.value.map(item => ({
                skuId: item.skuId,
                quantity: item.quantity,
                        // 确保这些字段存在于 checkoutItems 的数据中！
        // 如果不存在，您需要修改 checkoutStore 的逻辑，
        // 在商品添加到 checkoutStore 时就带上这些信息。
        productId: item.productId || item.spuId, // 假设前端使用 productId 或 spuId
        productName: item.productName,
        specText: item.specText,
            })),
        };

        await request.post('/client/orders', payload);
        showSuccessToast('订单提交成功！');

        // 从购物车中移除已下单的商品
        const checkoutSkuIds = checkoutItems.value.map(item => item.skuId);
        cartStore.removeFromCart(checkoutSkuIds);

        // 清理 checkoutStore
        checkoutStore.clearCheckout();

        // 跳转到订单列表页
        router.replace({ name: 'my-orders' });

    } catch (error) {
        const msg = error.response?.data?.message || '订单提交失败';
        showToast(msg);
    } finally {
        isSubmitting.value = false;
    }
};

</script>

<style scoped>
.checkout-page {
  background-color: #f7f8fa;
  min-height: 100vh;
  padding-bottom: 100px;
}
.loading-container {
  padding: 16px;
}
.product-list {
  margin-top: 12px;
}
.van-card {
  background-color: #fff;
}
.total-price {
    font-size: 16px;
    color: #ee0a24;
    font-weight: bold;
}
.credit-value {
  color: #ee0a24;
  font-weight: bold;
}
.credit-error {
  color: #ee0a24;
  margin-left: 10px;
}
.cell-label {
    color: #646566;
}
.placeholder-text {
    color: #969799;
}
.address-details {
    padding: 10px 16px;
    background-color: #fff;
    font-size: 14px;
    line-height: 1.5;
}
.contact-info {
    font-weight: bold;
    margin-bottom: 4px;
}
.address-text {
    color: #646566;
}
.address-popup-container {
    display: flex;
    flex-direction: column;
    height: 70vh; /* 弹出层高度 */
}
.popup-title {
    text-align: center;
    padding: 16px 0;
    font-size: 16px;
    font-weight: 500;
}
.address-list-wrapper {
    flex-grow: 1;
    overflow-y: auto;
}
.popup-footer {
    padding: 8px 16px;
    border-top: 1px solid #ebedf0;
}
</style>