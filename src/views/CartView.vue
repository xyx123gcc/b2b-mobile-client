<!-- src/views/CartView.vue -->
<template>
  <div class="cart-page">

    <!-- 1. 顶部导航栏 -->
    <van-nav-bar
      title="购物车"
      fixed
    >
      <template #right>
        <span @click="toggleManagement" v-if="cart.length > 0">
          {{ isManaging ? '完成' : '管理' }}
        </span>
      </template>
    </van-nav-bar>

    <!-- 占位空间 -->
    <div style="height: 46px;"></div>

    <!-- 2. 购物车商品列表 (已按SPU分组) -->
    <div v-if="cart.length > 0" class="cart-list">
      <van-checkbox-group v-model="selectedSkuIds">
        <!-- 新增: SPU分组容器 -->
        <div class="spu-group" v-for="group in groupedCart" :key="group.productId">
          <!-- SPU 标题 -->
          <div class="spu-header">
            <h3 class="spu-title">{{ group.productName }}</h3>
          </div>

          <!-- SPU 内的 SKU 列表 -->
          <van-swipe-cell v-for="item in group.skus" :key="item.skuId">
            <div class="cart-item">
              <!-- 复选框 -->
              <van-checkbox :name="item.skuId" class="item-checkbox" @click.stop />

              <!-- 商品卡片 (移除了 :title 属性) -->
              <van-card
                :price="isLoggedIn ? parseFloat(item.price).toFixed(2) : ''"
                :desc="item.specText"
                :thumb="item.image || 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'"
                class="item-card"
                @click="goToDetail(item.productId)"
              >
                <template #footer>
                  <!-- 数量步进器 -->
                  <van-stepper
                    v-model="item.quantity"
                    theme="round"
                    button-size="22"
                    @change="(quantity) => handleQuantityChange(item.skuId, quantity)"
                    :max="item.stock"
                    @click.stop
                    :disabled="!isLoggedIn"
                  />
                </template>
                
                <template #price>
                  <div v-if="isLoggedIn" class="van-card__price">
                    ¥{{ parseFloat(item.price).toFixed(2) }}
                  </div>
                  <div v-else class="van-card__price login-prompt">
                    请登录查看价格
                  </div>
                </template>
              </van-card>
            </div>
            <!-- 滑动删除按钮 -->
            <template #right>
              <van-button
                square
                text="删除"
                type="danger"
                class="delete-button"
                @click="handleRemoveItem(item.skuId, item.productName)"
              />
            </template>
          </van-swipe-cell>
        </div>
      </van-checkbox-group>
    </div>

    <!-- 3. 购物车为空时的状态 -->
    <van-empty v-else description="购物车还是空的，快去逛逛吧！">
        <van-button round type="primary" class="go-shopping-btn" to="/home">去逛逛</van-button>
    </van-empty>

    <!-- 4. 底部提交栏 -->
    <van-submit-bar
      v-if="cart.length > 0 && isLoggedIn"
      :price="totalAmountInCents"
      :button-text="submitBarText"
      @submit="handleSubmit"
      :disabled="selectedSkuIds.length === 0"
      button-type="danger"
    >
      <van-checkbox v-model="isAllSelected" checked-color="#ee0a24">全选</van-checkbox>
    </van-submit-bar>
  </div>
</template>

<script>
export default {
  name: 'CartView'
}
</script>

<script setup>
import { ref, computed, onActivated} from 'vue';
import { useRouter } from 'vue-router';
import { useCartStore } from '@/stores/useCartStore';
import { useCheckoutStore } from '@/stores/useCheckoutStore';
import { showToast, showSuccessToast, showConfirmDialog } from 'vant';
import { storeToRefs } from 'pinia';
import { useUserStore } from '@/stores/useUserStore';

const router = useRouter();
const cartStore = useCartStore();
const checkoutStore = useCheckoutStore();
const userStore = useUserStore();

const { cart, selectedSkuIds, isAllSelected, cartTotalAmount } = storeToRefs(cartStore);
const isManaging = ref(false);
const isLoggedIn = userStore.isLoggedIn;

// --- 计算属性 ---

// 新增: 将购物车商品按 SPU(productId) 分组
const groupedCart = computed(() => {
  if (!cart.value || cart.value.length === 0) {
    return [];
  }

  // 使用 Map 来保证分组效率和顺序
  const spuMap = new Map();

  cart.value.forEach(item => {
    // 使用 productId 作为 SPU 的唯一标识
    const spuId = item.productId;

    if (!spuMap.has(spuId)) {
      // 如果是这个 SPU 的第一个 SKU，创建一个新的分组
      spuMap.set(spuId, {
        productId: item.productId,
        productName: item.productName, // 主商品名称
        skus: [] // 该 SPU 下的所有 SKU
      });
    }
    // 将当前 SKU 添加到对应的分组中
    spuMap.get(spuId).skus.push(item);
  });

  // 将 Map 的值转换为数组返回
  return Array.from(spuMap.values());
});


const totalAmountInCents = computed(() => {
  return parseFloat(cartTotalAmount.value) * 100;
});

const submitBarText = computed(() => {
    const count = selectedSkuIds.value.length;
    if (isManaging.value) {
        return `删除(${count})`;
    }
    return `结算(${count})`;
});

onActivated(() => {
  if(isLoggedIn){
    cartStore.refreshCart();
  }
});

const goBack = () => router.back();

const toggleManagement = () => {
  isManaging.value = !isManaging.value;
};

const goToDetail = (productId) => {
    router.push(`/product/${productId}`);
}

const debounce = (fn, delay = 500) => {
  let timer = null;
  return (...args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      fn.apply(this, args);
    }, delay);
  };
};

const handleQuantityChange = debounce((skuId, quantity) => {
    cartStore.updateQuantity(skuId, quantity);
}, 500);

const handleRemoveItem = (skuId, productName) => {
    showConfirmDialog({
      title: '确认删除',
      message: `确定要从购物车中删除“${productName}”吗？`,
    }).then(() => {
        cartStore.removeFromCart(skuId);
        showSuccessToast('删除成功');
    }).catch(() => {});
};

const handleSubmit = () => {
    if (selectedSkuIds.value.length === 0) {
        showToast('您还没有选择任何商品哦');
        return;
    }

    if (isManaging.value) {
        handleBulkRemove();
    } else {
        handleCheckout();
    }
};

const handleBulkRemove = () => {
    showConfirmDialog({
        title: '确认删除',
        message: `确定要删除选中的 ${selectedSkuIds.value.length} 种商品吗？`
    }).then(() => {
        const idsToRemove = [...selectedSkuIds.value];
        cartStore.removeFromCart(idsToRemove);
        showSuccessToast('已删除所选商品');
    }).catch(() => {});
};

const handleCheckout = async () => {
    const itemsToCheckout = cartStore.selectedItems;
    if (itemsToCheckout.length === 0) {
      showToast('无法获取结算商品信息');
      return;
    }
    checkoutStore.setupCartCheckout(itemsToCheckout);
    router.push('/checkout');
};

</script>

<style scoped>
.cart-page {
  padding-bottom: 110px;
  background-color: #f7f8fa;
  min-height: 100vh;
  box-sizing: border-box;
}

.van-nav-bar span {
  color: var(--van-nav-bar-icon-color);
  font-size: 14px;
  cursor: pointer;
}

.cart-list {
  /* 移除内边距，因为 SPU 分组自带外边距 */
  padding-top: 10px;
}

/* 新增: SPU 分组容器样式 */
.spu-group {
  margin: 0 10px 10px;
  border-radius: 12px;
  overflow: hidden;
  background: #fff;
}

/* 新增: SPU 头部/标题样式 */
.spu-header {
  padding: 12px 16px 8px;
  display: flex;
  align-items: center;
}

.spu-title {
  font-size: 14px;
  font-weight: 500;
  margin: 0;
  flex-grow: 1;
}

/* 修改: van-swipe-cell 不再需要独立的外边距和圆角 */
.van-swipe-cell {
  position: relative;
}

.cart-item {
  display: flex;
  align-items: center;
  background: #fff;
  padding: 10px 0;
  /* 新增: 用边框分隔同一SPU下的不同SKU */
  border-top: 1px solid #ebedf0;
}

/* 第一个商品项不需要顶部边框 */
.spu-group .van-swipe-cell:first-of-type .cart-item {
  border-top: none;
}

.item-checkbox {
  flex-shrink: 0;
  padding: 0 16px;
}

.item-card {
  flex-grow: 1;
  background: #fff;
  border: none;
  padding-left: 0;
  /* 保证右侧与标题对齐 */
  padding-right: 16px;

}

/* 覆盖 van-card 内部样式 */
:deep(.van-card__title) {
    /* 标题已移至SPU分组头部，此处可隐藏或留空 */
    display: none;
    
}

:deep(.van-card__desc) {
  font-size: 14px;
  color: #999;
}

.go-shopping-btn {
  width: 120px;
}

.delete-button {
  height: 100%;
}

.van-submit-bar {
  bottom: 50px;
}

.login-prompt {
  color: #999;
  font-size: 16px;
}

:deep(.van-card__price) {
  font-size: 15px;
  font-weight: 500;
}

</style>
