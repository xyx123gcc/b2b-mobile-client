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
      <!-- 配送方式选择 -->
      <van-cell-group inset title="配送方式">
        <van-radio-group v-model="deliveryType" direction="horizontal" class="delivery-radio-group">
          <van-radio name="delivery">商家配送</van-radio>
          <van-radio name="pickup">上门自提</van-radio>
        </van-radio-group>
      </van-cell-group>
      
      <!-- 收货信息 (商家配送时显示) -->
      <van-cell-group v-if="deliveryType === 'delivery'" inset title="收货信息">
        <van-cell is-link @click="showAddressPopup = true">
          <template #title>
            <span class="cell-label">当前地址</span>
          </template>
          <template #value>
            <span v-if="selectedAddress">{{ selectedAddress.name }}</span>
            <span v-else class="placeholder-text">请选择或新增收货地址</span>
          </template>
        </van-cell>
        <div v-if="selectedAddress" class="address-details">
            <div class="contact-info">{{ selectedAddress.name }} {{ selectedAddress.phone }}</div>
            <div class="address-text">{{ selectedAddress.detail }}</div>
        </div>
      </van-cell-group>

      <!-- 自提信息 (上门自提时显示) -->
      <van-cell-group v-if="deliveryType === 'pickup'" inset title="自提信息">
        <van-cell title="自提地址" :label="pickupAddress" />
        <van-cell title="提货提示" label="下单成功后，请凭订单信息在营业时间到店自提。" />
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
      :disabled="isSubmitDisabled || isOverCredit || pageLoading"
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
import { useCartStore } from '@/stores/useCartStore';
import request from '@/utils/request';
import { showToast, showSuccessToast, showConfirmDialog } from 'vant';

const router = useRouter();
const checkoutStore = useCheckoutStore();
const cartStore = useCartStore();

// --- 页面状态 ---
const pageLoading = ref(true);
const isSubmitting = ref(false);
const deliveryType = ref('delivery'); // 新增：配送方式状态
const pickupAddress = "康乐新村22号门面"; // 新增：自提地址常量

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

// 新增：计算提交按钮是否应该被禁用
const isSubmitDisabled = computed(() => {
  if (deliveryType.value === 'delivery') {
    // 配送模式下，必须选择一个地址
    return !selectedAddress.value;
  }
  // 自提模式下，没有地址限制，不禁用
  return false;
});

// --- 生命周期钩子 ---
onMounted(async () => {
    pageLoading.value = true;
    
    const itemsFromStore = checkoutStore.itemsToCheckout;
    if (!itemsFromStore || itemsFromStore.length === 0) {
        showToast('没有需要结算的商品');
        router.replace('/cart');
        return;
    }
    checkoutItems.value = itemsFromStore;

    await Promise.all([
        fetchFinanceSummary(),
        fetchAddresses(true)
    ]);

    pageLoading.value = false;
});

onBeforeRouteLeave((to, from) => {
    const safeRoutes = ['my-orders', 'address-management'];
    if (!safeRoutes.includes(to.name)) {
        checkoutStore.clearCheckout();
    }
});

// --- 方法 ---
const goBack = () => {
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
        if (isInitialLoad && addresses.value.length > 0) {
            selectedAddress.value = addresses.value[0];
        }
    } catch (error) {
        showToast('加载地址失败');
    } finally {
        addressLoading.value = false;
        addressFinished.value = true;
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

    if (deliveryType.value === 'delivery' && !selectedAddress.value) {
        showToast('请选择一个收货地址');
        return;
    }

    showConfirmDialog({
        title: '确认订单',
        message: `本次结算总金额为 ¥${totalAmount.value.toFixed(2)}。`,
        confirmButtonText: '确定提交',
    }).then(() => {
        submitOrder();
    }).catch(() => {});
};

const submitOrder = async () => {
    isSubmitting.value = true;
    let payload;
    let url;

    const commonItems = checkoutItems.value.map(item => ({
        skuId: item.skuId,
        quantity: item.quantity,
        productId: item.productId,
        productName: item.productName,
        specText: item.specText,
    }));

    if (deliveryType.value === 'delivery') {
        url = '/client/orders';
        payload = {
            receiver_name: selectedAddress.value.name,
            receiver_phone: selectedAddress.value.phone,
            receiver_address: selectedAddress.value.detail,
            remark: remark.value,
            items: commonItems,
        };
    } else { // pickup
        url = '/client/orders/pickup';
        payload = {
            remark: remark.value,
            items: commonItems,
        };
    }

    try {
        await request.post(url, payload);
        showSuccessToast('订单提交成功！');

        const checkoutSkuIds = checkoutItems.value.map(item => item.skuId);
        cartStore.removeFromCart(checkoutSkuIds);
        checkoutStore.clearCheckout();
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
    height: 70vh;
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
.delivery-radio-group {
  padding: 10px 16px;
  display: flex;
  gap: 10px;
}
/* 使用深度选择器 :deep() 来穿透 scoped 限制，修改 Vant 组件的内部样式 */
:deep(.delivery-radio-group .van-radio__label) {
  font-size: 14px; /* 将字体大小强制设置为 14px，这是Vant的通用标准字号 */
  color: #323233; /* 确保字体颜色是标准的黑色 */
}

/* 您也可以稍微调整一下图标和文字之间的间距（可选） */
:deep(.delivery-radio-group .van-radio__icon) {
  margin-right: 6px; /* 默认是 8px，可以稍微调小一点 */
}
</style>