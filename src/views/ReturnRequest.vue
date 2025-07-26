<!-- /src/views/ReturnRequest.vue -->
<template>
  <div class="return-request-page">
    <van-nav-bar
      title="申请退货"
      left-arrow
      @click-left="$router.back()"
      fixed
      placeholder
    />

    <!-- 加载状态 -->
    <div v-if="loading" class="loading-container">
      <van-skeleton title :row="5" />
    </div>

    <!-- 主内容 -->
    <div v-if="!loading && order">
      <van-cell-group inset title="选择退货商品">
        <van-checkbox-group v-model="selectedItems">
          <div v-for="item in order.items" :key="item.id" class="return-item-card">
            <van-checkbox :name="item.id" class="item-checkbox" />
            <van-card
              class="goods-card"
              :num="item.quantity"
              :price="parseFloat(item.price).toFixed(2)"
              :desc="item.specifications_text"
              :title="item.product_name"
              :thumb="item.image || 'default_image.png'"
            >
              <template #footer>
                <div v-if="isItemSelected(item.id)" class="stepper-container">
                  <span>退货数量:</span>
                  <van-stepper
                    v-model="returnQuantities[item.id]"
                    :max="item.quantity"
                    min="1"
                    integer
                    button-size="22"
                    @click.stop
                  />
                </div>
              </template>
            </van-card>
          </div>
        </van-checkbox-group>
      </van-cell-group>

      <van-cell-group inset title="退货原因">
        <van-field
          v-model="reason"
          rows="2"
          autosize
          type="textarea"
          maxlength="100"
          placeholder="请输入退货原因"
          show-word-limit
        />
      </van-cell-group>
    </div>
    
    <van-empty v-if="!loading && !order" description="无法加载订单信息" />


    <!-- 底部提交栏 (已修正) -->
    <van-submit-bar
      :price="totalReturnAmount * 100"
      button-text="提交申请"
      @submit="onSubmit"
      :disabled="selectedItems.length === 0 || submitting"
      :loading="submitting"
    >
      <template #tip>
        已选 {{ selectedItems.length }} 种商品
      </template>
    </van-submit-bar>
  </div>
</template>

<script setup>
import { ref, onMounted, reactive, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import request from '@/utils/request';
import { showFailToast, showSuccessToast } from 'vant';

const route = useRoute();
const router = useRouter();

const loading = ref(true);
const submitting = ref(false);
const order = ref(null);
const reason = ref('');

// 使用 reactive 对象来存储每个商品的退货数量
// key 是 order_item 的 id, value 是退货数量
const returnQuantities = reactive({});
// 存储用户勾选的 order_item 的 id
const selectedItems = ref([]);

// 计算属性，判断一个商品是否被勾选
const isItemSelected = computed(() => (itemId) => selectedItems.value.includes(itemId));

// 【新增】计算预计退款总额
const totalReturnAmount = computed(() => {
    if (!order.value || selectedItems.value.length === 0) {
        return 0;
    }
    
    return selectedItems.value.reduce((total, itemId) => {
        // 从原始订单数据中找到对应的商品
        const item = order.value.items.find(i => i.id === itemId);
        if (item) {
            const quantity = returnQuantities[itemId] || 0;
            const price = parseFloat(item.price);
            return total + (quantity * price);
        }
        return total;
    }, 0);
});


// 获取订单详情
onMounted(async () => {
  const orderId = route.query.orderId;
  if (!orderId) {
    showFailToast('无效的订单ID');
    router.back();
    return;
  }
  
  try {
    const res = await request.get(`/client/orders/${orderId}`);
    order.value = res.data;
    // 初始化每个可退货商品的数量
    order.value.items.forEach(item => {
      returnQuantities[item.id] = 1; // 默认退货数量为1
    });
  } catch (error) {
    // 错误已由拦截器处理
    console.error('获取订单信息失败:', error);
  } finally {
    loading.value = false;
  }
});

// 提交申请
const onSubmit = async () => {
  if (selectedItems.value.length === 0) {
    showFailToast('请至少选择一件退货商品');
    return;
  }
  if (!reason.value.trim()) {
    showFailToast('请输入退货原因');
    return;
  }

  submitting.value = true;
  
  const payload = {
    orderId: order.value.id,
    reason: reason.value,
    items: selectedItems.value.map(itemId => ({
      orderItemId: itemId,
      quantity: returnQuantities[itemId]
    }))
  };

  try {
    await request.post('/client/returns', payload);
    showSuccessToast('退货申请提交成功');
    // 提交成功后，跳转到新的退货列表页
    router.replace({ name: 'return-list' }); // 假设退货列表页的路由名称是 'return-list'
  } catch (error) {
    // 错误信息已由 request 拦截器统一处理
    // 在这里可以不做任何事，或者只在控制台记录
    console.error("提交退货申请失败:", error);
  } finally {
    submitting.value = false;
  }
};
</script>

<style scoped>
.return-request-page {
  background-color: #f7f8fa;
  min-height: 100vh;
  padding-bottom: 100px; /* 为 van-submit-bar 预留空间 */
}
.loading-container {
  padding: 16px;
}
.van-cell-group {
  margin-top: 12px;
}
.return-item-card {
  display: flex;
  align-items: center;
  padding: 10px 16px;
  background-color: #fff;
  /* 增加一个底边框来分隔商品 */
  border-bottom: 1px solid #f7f8fa;
}
.return-item-card:last-child {
  border-bottom: none;
}
.item-checkbox {
  margin-right: 15px;
  flex-shrink: 0;
}
.goods-card {
  flex: 1;
  background-color: #fff;
  padding: 0;
  border: none; /* van-card 默认有边框，去掉 */
}
.stepper-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
  font-size: 14px;
  color: #323233;
}
.van-submit-bar {
  /* 确保 van-submit-bar 在底部 */
  position: fixed;
  bottom: 0;
  left: 0;
  width: 100%;
}
</style>