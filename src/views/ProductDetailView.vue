<!-- src/views/ProductDetailView.vue -->
<template>
  <div class="product-detail-page">
    <!-- 顶部导航栏 -->
    <van-nav-bar
      :title="pageTitle"
      left-arrow
      @click-left="goBack"
      fixed
      placeholder
    />

    <!-- 加载状态：显示骨架屏 -->
    <div v-if="loading" class="skeleton-container">
      <van-skeleton title :row="3" />
      <van-skeleton title :row="5" style="margin-top: 20px;" />
    </div>

    <!-- 商品内容 -->
    <div v-if="!loading && product">
      <!-- 商品主图轮播 -->
      <van-swipe class="product-swipe" :autoplay="3000" indicator-color="white">
        <van-swipe-item v-for="image in productImages" :key="image" >
          <van-image fit="cover" width="100%" height="100%" :src="image || 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'" />
        </van-swipe-item>
      </van-swipe>

      <!-- 价格与标题区 -->
      <div class="price-header">
        <div v-if="isLoggedIn" class="price">
          <span class="symbol">¥</span>
          <span class="value">{{ currentPrice }}</span>
        </div>
        <div v-else class="price login-prompt">
          请登录查看价格
        </div>
        
        <h1 class="title">{{ product.name }}</h1>
      </div>

      <!-- 规格选择触发器 -->
      <van-cell-group inset>
        <van-cell is-link @click="showSkuPopup = true">
          <template #title>
            <span class="cell-label">选择</span>
            <span class="cell-value">{{ selectedSpecText }}</span>
          </template>
        </van-cell>
      </van-cell-group>

      <!-- 快速选择区域 -->
      <div v-if="product && product.skus && product.skus.length > 1" class="quick-select-panel">
        <div class="panel-title">快速选择</div>
        <div class="sku-cards-container">
          <div 
            v-for="sku in product.skus" 
            :key="sku.id" 
            class="sku-card" 
            :class="{ 'disabled': sku.stock <= 0 }"
            @click="handleQuickAddToCart(sku)"
          >
            <van-image :src="sku.image_url || product.main_image_url" width="60" height="60" fit="cover" radius="4" />
            <div class="sku-info">
              <div class="sku-spec">{{ formatSkuSpec(sku.specifications) }}</div>
              <div v-if="isLoggedIn" class="sku-price">¥{{ parseFloat(sku.price).toFixed(2) }}</div>
              <div v-else class="sku-price login-prompt">请登录查看价格</div>
              <div class="sku-stock">库存: {{ sku.stock }}</div>
            </div>
            <div class="add-to-cart-btn" v-if="sku.stock > 0 && isLoggedIn">加入购物车</div>
            <div class="add-to-cart-btn disabled" v-else-if="sku.stock <= 0">已售罄</div>
            <div class="add-to-cart-btn disabled" v-else>请登录</div>
            <div v-if="cartStore.getQuantityInCart(sku.id) > 0" class="sku-badge">{{ cartStore.getQuantityInCart(sku.id) }}</div>
          </div>
        </div>
      </div>

      <!-- 商品详情内容 -->
      <div v-if="formattedDescription" class="detail-content" v-html="formattedDescription"></div>
    </div>

    <!-- 商品不存在的空状态 -->
    <van-empty v-if="!loading && !product" description="商品不存在或已下架" />

    <!-- 底部固定操作栏 -->
    <van-action-bar v-if="!loading && product" fixed placeholder>
      <van-action-bar-icon icon="cart-o" text="购物车" :badge="cartStore.cartItemCount || ''" to="/cart" />
      <van-action-bar-button
        type="warning" 
        :text="isProductSoldOut ? '已售罄' : '加入购物车'" 
        @click="openSkuPopup('add-cart')"
        :disabled="isProductSoldOut"
      />
      <van-action-bar-button
        type="danger" 
        :text="isProductSoldOut ? '已售罄' : '立即购买'" 
        @click="openSkuPopup('buy-now')"
        :disabled="isProductSoldOut"
      />
    </van-action-bar>

    <!-- SKU 选择弹出层 -->
    <van-popup v-if="product" v-model:show="showSkuPopup" round position="bottom" :style="{ height: '70%' }">
      <div class="sku-container">
        <div class="sku-header">
          <van-image 
            :src="selectedSku?.image_url || product.main_image_url" 
            width="90" 
            height="90" 
            radius="8" 
            @click="handleImagePreview"
          />
          <div class="info">
            <div v-if="isLoggedIn" class="price">¥ {{ selectedSku ? parseFloat(selectedSku.price).toFixed(2) : currentPrice }}</div>
            <div v-else class="price login-prompt">请登录查看价格</div>
            <div class="stock">库存: {{ selectedSku ? selectedSku.stock : '---' }} 件</div>
            <div class="selected-spec">已选: {{ computedSelectedText }}</div>
          </div>
          <van-icon name="cross" size="20" class="close-icon" @click="showSkuPopup = false" />
        </div>

        <div class="spec-panel">
          <div v-for="(specValues, specName) in specOptions" :key="specName" class="spec-group">
            <div class="spec-title">{{ specName }}</div>
            <div class="spec-options">
              <van-tag 
                v-for="value in specValues" 
                :key="value" 
                :plain="userSelection[specName] !== value"
                :type="userSelection[specName] === value ? 'danger' : 'default'"
                :class="{ disabled: isOptionDisabled(specName, value) }"
                size="large"
                @click="selectSpec(specName, value)"
              >
                {{ value }}
              </van-tag>
            </div>
          </div>
        </div>

        <div class="quantity-panel">
          <div class="spec-title">购买数量</div>
          <van-stepper v-model="quantity" :min="1" :max="selectedSku ? selectedSku.stock : 1" :disabled="!isSkuSelected" @change="onQuantityChange" />
        </div>

        <div class="sku-actions">
          <van-button type="danger" block round @click="handleConfirmSku" :disabled="!isSkuSelected || !selectedSku || selectedSku.stock <= 0">
            {{ isSkuSelected && selectedSku && selectedSku.stock > 0 ? '确定' : '请选择/库存不足' }}
          </van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup>
import { ref, onMounted, computed, reactive, watch } from 'vue';
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router';
import { useCartStore } from '@/stores/useCartStore';
import { useCheckoutStore } from '@/stores/useCheckoutStore';
import { useUserStore } from '@/stores/useUserStore';
import request from '@/utils/request';
import { showToast, showSuccessToast, showFailToast, showImagePreview } from 'vant';

const route = useRoute();
const router = useRouter();
const cartStore = useCartStore();
const checkoutStore = useCheckoutStore();
const userStore = useUserStore();

// --- 组件状态 ---
const product = ref(null);
const loading = ref(true);
const showSkuPopup = ref(false);
const quantity = ref(1);
const userSelection = reactive({});
const specOptions = ref({});
const selectedSpecText = ref('选择 规格/数量');
const actionType = ref('add-cart');

// --- 计算属性 ---
const isLoggedIn = computed(() => userStore.isLoggedIn);

const pageTitle = computed(() => product.value ? '商品详情' : '加载中...');

const productImages = computed(() => {
  if (!product.value) return [];
  const images = new Set();
  if (product.value.main_image_url) images.add(product.value.main_image_url);
  product.value.skus.forEach(sku => { if (sku.image_url) images.add(sku.image_url); });
  return Array.from(images);
});

const currentPrice = computed(() => {
  if (!isLoggedIn.value || !product.value || !product.value.skus || product.value.skus.length === 0) {
    return '0.00';
  }

  if (selectedSku.value) {
    return parseFloat(selectedSku.value.price).toFixed(2);
  }
  
  const prices = product.value.skus.map(sku => parseFloat(sku.price));
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  return minPrice === maxPrice ? minPrice.toFixed(2) : `${minPrice.toFixed(2)} - ${maxPrice.toFixed(2)}`;
});

const selectedSku = computed(() => {
  if (!product.value || !product.value.skus) return null;
  const specKeys = Object.keys(specOptions.value);
  if (specKeys.length === 0 && product.value.skus.length === 1) return product.value.skus[0];
  if (specKeys.length !== Object.keys(userSelection).length) return null;
  
  return product.value.skus.find(sku => 
    specKeys.every(key => sku.specifications[key] === userSelection[key])
  );
});

const isSkuSelected = computed(() => !!selectedSku.value);

const computedSelectedText = computed(() => {
    if (Object.keys(userSelection).length === 0) return '请选择完整规格';
    return Object.values(userSelection).join(' ');
});

const formattedDescription = computed(() => {
  if (!product.value || !product.value.description) return '';
  const imageUrlRegex = /(https?:\/\/[^\s]+\.(jpg|jpeg|png|gif|svg|webp))/gi;
  return product.value.description.replace(imageUrlRegex, (match) => {
    return `<img src="${match}" class="detail-image" alt="商品图片">`;
  });
});

const isProductSoldOut = computed(() => {
  if (!product.value || !product.value.skus || product.value.skus.length === 0) return true;
  return product.value.skus.every(sku => sku.stock <= 0);
});

// --- 方法 ---
const goBack = () => router.back();

const resetState = () => {
  product.value = null;
  Object.keys(userSelection).forEach(key => delete userSelection[key]);
  specOptions.value = {};
  quantity.value = 1;
  selectedSpecText.value = '选择 规格/数量';
  loading.value = true;
};

const fetchProductDetail = async () => {
  resetState();
  const productId = route.params.id;
  try {
    const response = await request.get(`/client/products/${productId}`);
    if (response && response.data) {
      product.value = response.data;
      initializeSpecOptions();
      setDefaultSelection();
    } else {
      product.value = null;
    }
  } catch (error) {
    product.value = null;
    showFailToast('商品加载失败');
  } finally {
    loading.value = false;
  }
};

const initializeSpecOptions = () => {
  if (!product.value || !product.value.skus) return;
  const options = {};
  product.value.skus.forEach(sku => {
    const specs = sku.specifications;
    for (const specName in specs) {
      if (!options[specName]) options[specName] = new Set();
      options[specName].add(specs[specName]);
    }
  });
  const finalOptions = {};
  for (const key in options) {
    finalOptions[key] = Array.from(options[key]);
  }
  specOptions.value = finalOptions;
};

const setDefaultSelection = () => {
    if (!product.value || !product.value.skus || product.value.skus.length === 0) return;
    const firstAvailableSku = product.value.skus.find(sku => sku.stock > 0);
    const targetSku = firstAvailableSku || product.value.skus[0];
    
    if (targetSku) {
        const newSelection = targetSku.specifications;
        for (const key in specOptions.value) {
            if(newSelection[key]) {
                userSelection[key] = newSelection[key];
            }
        }
    }
};

const updateSelectedText = () => {
    if (isSkuSelected.value) {
        selectedSpecText.value = `已选: ${computedSelectedText.value} x${quantity.value}`;
    } else {
        selectedSpecText.value = '选择 规格/数量';
    }
};

const openSkuPopup = (type) => {
    actionType.value = type;
    showSkuPopup.value = true;
};

const handleConfirmSku = () => {
    if (!isSkuSelected.value || !selectedSku.value) {
        showToast('请选择完整规格');
        return;
    }
    
    const cartItem = {
        productId: product.value.id,
        productName: product.value.name,
        skuId: selectedSku.value.id,
        specText: computedSelectedText.value,
        price: parseFloat(selectedSku.value.price),
        quantity: quantity.value,
        image: selectedSku.value.image_url || product.value.main_image_url,
        stock: selectedSku.value.stock,
    };
    
    if (actionType.value === 'add-cart') {
        addToCart(cartItem);
    } else if (actionType.value === 'buy-now') {
        buyNow(cartItem);
    }
    
    showSkuPopup.value = false;
};

const addToCart = async (item) => {
    await cartStore.addToCart(item);
    showSuccessToast('添加成功');
    updateSelectedText();
};

const buyNow = (item) => {
    checkoutStore.setupBuyNow(item);
    router.push('/checkout');
};

const formatSkuSpec = (specifications) => {
  if (!specifications || typeof specifications !== 'object') return '';
  return Object.values(specifications).join(' ');
};

const handleQuickAddToCart = async (sku) => {
  if (!isLoggedIn.value) {
      showFailToast('请先登录再操作');
      router.push('/login');
      return;
  }
  if (sku.stock <= 0) {
    showFailToast('该商品已售罄');
    return;
  }

  const currentQuantityInCart = cartStore.getQuantityInCart(sku.id);
  const quantityToAdd = 1;

  if (currentQuantityInCart + quantityToAdd > sku.stock) {
    showFailToast(`库存不足`);
    return;
  }

  const cartItem = {
    productId: product.value.id,
    productName: product.value.name,
    skuId: sku.id,
    specText: formatSkuSpec(sku.specifications),
    imageUrl: sku.image_url || product.value.main_image_url,
    price: parseFloat(sku.price),
    quantity: quantityToAdd,
    stock: sku.stock
  };

  await cartStore.addToCart(cartItem);
  showSuccessToast('添加成功');
};

const selectSpec = (specName, value) => {
    if (isOptionDisabled(specName, value)) return;
    userSelection[specName] = value;
};

const isOptionDisabled = (specName, value) => {
    if (!product.value || !product.value.skus) return false;

    for (const sku of product.value.skus) {
        if (sku.specifications[specName] !== value) continue;
        let isMatch = true;
        for (const key in userSelection) {
            if (key === specName) continue;
            if (userSelection[key] && sku.specifications[key] !== userSelection[key]) {
                isMatch = false;
                break;
            }
        }
        if (isMatch && sku.stock > 0) return false;
    }
    return true;
};

const onQuantityChange = (value) => {
  if (selectedSku.value && value > selectedSku.value.stock) {
    showToast(`库存不足，最多可购买 ${selectedSku.value.stock} 件`);
    quantity.value = selectedSku.value.stock;
  }
};

const handleImagePreview = () => {
  const imageUrl = selectedSku.value?.image_url || product.value.main_image_url;
  if (imageUrl) {
    showImagePreview([imageUrl]);
  }
};

// --- 生命周期与路由守卫 ---
onMounted(() => {
  fetchProductDetail();
});

watch(() => route.params.id, (newId, oldId) => {
  if (newId && oldId !== undefined && newId !== oldId) {
    fetchProductDetail();
  }
});

watch(quantity, updateSelectedText);
watch(userSelection, updateSelectedText, { deep: true });

onBeforeRouteLeave(() => {
    // 离开页面时，如果SKU弹窗是打开的，则关闭它而不是离开页面
    if (showSkuPopup.value) {
        showSkuPopup.value = false;
        return false; // 取消导航
    }
    return true; // 正常导航
});

</script>

<style scoped>
.product-detail-page { background-color: #f7f8fa; padding-bottom: 50px; min-height: 100vh; }
.skeleton-container { padding: 15px; }
.product-swipe { height: 375px; background-color: #fff; }
.price-header { padding: 12px; background-color: #fff; margin-bottom: 10px; }
.price { color: #ee0a24; margin-bottom: 8px; }
.price .symbol { font-size: 14px; }
.price .value { font-size: 24px; font-weight: bold; }
.title { font-size: 16px; font-weight: bold; margin: 0; line-height: 1.4; }
.login-prompt { color: #999; font-size: 16px; }
.cell-label { color: #999; margin-right: 10px; }
.cell-value { color: #333; }
.detail-content { margin-top: 10px; padding: 12px; background-color: #fff; min-height: 200px; font-size: 14px; line-height: 1.6; }
:deep(.detail-image) { max-width: 100%; height: auto; display: block; margin: 10px 0; }

/* Quick Select Panel */
.quick-select-panel { background-color: #fff; margin-top: 10px; padding: 12px; }
.panel-title { font-size: 15px; font-weight: bold; margin-bottom: 10px; }
.sku-cards-container { display: flex; flex-wrap: wrap; gap: 10px; }
.sku-card { width: calc(50% - 5px); border: 1px solid #ebedf0; border-radius: 8px; padding: 10px; display: flex; align-items: center; box-sizing: border-box; position: relative; cursor: pointer; }
.sku-card.disabled { opacity: 0.6; cursor: not-allowed; }
.sku-card .van-image { flex-shrink: 0; margin-right: 10px; }
.sku-info { flex-grow: 1; display: flex; flex-direction: column; justify-content: center; overflow: hidden; }
.sku-spec { font-size: 14px; font-weight: 500; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sku-price { color: #ee0a24; font-size: 14px; margin-bottom: 4px; }
.sku-stock { font-size: 12px; color: #999; }
.add-to-cart-btn { display: none; /* Can be enabled with hover for desktop */ }
.sku-badge { position: absolute; top: -5px; right: -5px; background-color: var(--van-danger-color); color: white; border-radius: 50%; padding: 0 5px; font-size: 10px; min-width: 16px; height: 16px; text-align: center; line-height: 16px; border: 1px solid #fff; }

/* SKU Popup */
.sku-container { display: flex; flex-direction: column; height: 100%; }
.sku-header { display: flex; padding: 12px; position: relative; border-bottom: 1px solid #ebedf0; }
.sku-header .info { margin-left: 12px; }
.sku-header .price { color: #ee0a24; font-size: 18px; font-weight: bold; }
.sku-header .stock, .sku-header .selected-spec { font-size: 12px; color: #999; margin: 4px 0; }
.close-icon { position: absolute; top: 12px; right: 12px; color: #999; }
.spec-panel { flex-grow: 1; overflow-y: auto; padding: 12px; }
.spec-group { margin-bottom: 12px; }
.spec-title { font-size: 14px; margin-bottom: 8px; }
.spec-options { display: flex; flex-wrap: wrap; gap: 8px; }
.spec-options .van-tag { border: 1px solid #ebedf0; }
.spec-options .van-tag--danger.van-tag--plain { color: #ee0a24; background-color: #fdebeb; border-color: #ee0a24; }
.spec-options .van-tag.disabled { color: #c8c9cc; background-color: #f7f8fa; border-color: #ebedf0; cursor: not-allowed; }
.quantity-panel { display: flex; justify-content: space-between; align-items: center; padding: 12px; border-top: 1px solid #ebedf0; }
.sku-actions { padding: 8px 12px; background-color: #fff; }
</style>