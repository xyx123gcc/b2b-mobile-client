<!-- src/views/MobileHome.vue -->
<template>
  <div class="home-page">
    <!-- 1. 分类筛选条 -->
    <div class="category-tabs-container">
      <van-tabs v-model:active="activeCategoryId" @click-tab="onCategoryChange" sticky>
        <van-tab title="全部" :name="null"></van-tab>
        <van-tab
          v-for="category in categories"
          :key="category.id"
          :title="category.name"
          :name="category.id"
        ></van-tab>
      </van-tabs>
    </div>

    <!-- 2. 下拉刷新与商品列表 -->
    <van-pull-refresh
      v-model="isRefreshing"
      @refresh="onRefresh"
      success-text="刷新成功"
      :disabled="!isAtTop"
    >
      <van-list
        v-model:loading="isLoading"
        :finished="isFinished"
        finished-text="没有更多了"
        @load="onLoad"
        :immediate-check="false"
        :offset="300"
      >
        <van-grid :border="false" :column-num="2" :gutter="8" class="product-grid">
          <van-grid-item
            v-for="product in productList"
            :key="product.id"
            @click="goToDetail(product.id)"
          >
            <div class="image-container">
              <van-image
                lazy-load
                :src="product.main_image_url"
                :placeholder="placeholderImage"
              >
                <template #loading><div class="image-loading"></div></template>
                <template #error><div class="image-error"><van-icon name="photo-fail" size="24" /><span>加载失败</span></div></template>
              </van-image>
              <div v-if="product.total_stock <= 0" class="sold-out-overlay">
                <span>缺货</span>
              </div>
            </div>
            <div class="product-info">
              <div class="product-title">{{ product.name }}</div>
              <div v-if="isLoggedIn" class="product-price">¥ {{ product.min_price }}</div>
            </div>
          </van-grid-item>
        </van-grid>
      </van-list>

      <van-empty
        v-if="!isLoading && !isRefreshing && productList.length === 0"
        description="暂无该分类下的商品"
      />
    </van-pull-refresh>
  </div>
</template>

<script setup>
import { ref, onMounted, onActivated, onDeactivated, computed } from 'vue';
import { useRouter, onBeforeRouteLeave } from 'vue-router';
import request from '@/utils/request';
import { useUserStore } from '@/stores/useUserStore';
import { scrollPositions } from '@/utils/scrollCache.js';

const router = useRouter();
const userStore = useUserStore();

// --- 组件内状态管理 ---
const productList = ref([]);
const isLoading = ref(false);
const isFinished = ref(false);
const currentPage = ref(1);
const isRefreshing = ref(false);
const isAtTop = ref(true); // 控制下拉刷新是否可用
const isLoggedIn = computed(() => userStore.isLoggedIn);
const placeholderImage = 'data:image/svg+xml;charset=utf-8,%3Csvg xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22 width%3D%221%22 height%3D%221%22%2F%3E';

const categories = ref([]);
const activeCategoryId = ref(null); // null 代表 "全部"

// --- 数据获取方法 ---

const fetchCategories = async () => {
  try {
    // 路径已按要求修改
    const res = await request.get('/client/categories');
    if (res.data && Array.isArray(res.data)) {
      // 仅使用一级分类
      categories.value = res.data.filter(cat => !cat.parent_id);
    }
  } catch (error) {
    console.error('获取分类列表失败', error);
  }
};

const onLoad = async () => {
  if (isFinished.value) return;

  try {
    const response = await request.get('/client/products', {
      params: {
        page: currentPage.value,
        pageSize: 10,
        categoryId: activeCategoryId.value,
      }
    });
    console.log("9988",response);
    if (response && response.data && response.data.products) {
      const newProducts = response.data.products;
      if (newProducts.length > 0) {
        productList.value.push(...newProducts);
        currentPage.value++;
      }

      if (newProducts.length < 10) {
        isFinished.value = true;
      }
    } else {
      isFinished.value = true;
    }
  } catch (error) {
    console.error('商品加载失败:', error);
    isFinished.value = true;
  } finally {
    isLoading.value = false;
  }
};

// --- 事件处理方法 ---

const resetListAndLoad = () => {
  isFinished.value = false;
  isLoading.value = true;
  currentPage.value = 1;
  productList.value = [];
  window.scrollTo(0, 0);
  onLoad();
};

const onCategoryChange = () => {
  resetListAndLoad();
};

const onRefresh = () => {
  isRefreshing.value = true;
  // onRefresh 本质上就是加载当前分类的第一页数据
  // 所以直接调用 resetListAndLoad 即可
  resetListAndLoad();
  // 在 onLoad 的 finally 中 isLoading会变成false，pull-refresh 也会自动结束
  // 为了保险，也可以在这里手动结束
  isRefreshing.value = false;
};

const goToDetail = (productId) => {
  router.push(`/product/${productId}`);
};

// --- 生命周期与滚动逻辑 ---

const handleScroll = () => {
  isAtTop.value = window.scrollY === 0;
};

onMounted(() => {
  fetchCategories();
  if (productList.value.length === 0) {
    isLoading.value = true;
    onLoad();
  }
  window.addEventListener('scroll', handleScroll);
});

onActivated(() => {
  window.addEventListener('scroll', handleScroll);
  isAtTop.value = window.scrollY === 0;
  const routeName = router.currentRoute.value.name;
  if (scrollPositions[routeName]) {
    setTimeout(() => { window.scrollTo(0, scrollPositions[routeName]); }, 0);
  }
});

onDeactivated(() => {
  window.removeEventListener('scroll', handleScroll);
});

onBeforeRouteLeave((to, from) => {
  scrollPositions[from.name] = document.documentElement.scrollTop;
});
</script>

<style scoped>
.home-page {
  background-color: #f7f8fa;
  min-height: 100vh;
}

.product-grid {
  padding: 8px;
}

:deep(.van-grid-item__content) {
  padding: 0;
  border-radius: 8px;
  overflow: hidden;
  background-color: #fff;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.product-info {
  padding: 8px;
  width: 100%;
}

.product-title {
  font-size: 15px;
  color: #333;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.4;
  margin-bottom: 4px;
}

.product-price {
  font-size: 16px;
  color: #ee0a24;
  font-weight: bold;
}

.image-container {
  position: relative;
  width: 100%;
  aspect-ratio: 1/1;
  background-color: #f8f8f8;
}

.sold-out-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.4);
  color: white;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 16px;
  font-weight: bold;
}

.image-loading,
.image-error {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  background-color: #f5f5f5;
  color: #999;
}

:deep(.van-image),
:deep(.van-image__img) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>