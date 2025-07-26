<template>
  <div class="search-page">
    <form action="/">
      <van-search
        v-model="keyword"
        show-action
        placeholder="搜索商品名称、型号、规格"
        @search="onSearch"
        @cancel="onCancel"
        autofocus
      />
    </form>

    <div class="search-result">
      <div v-if="isLoading" class="loading-container">
        <van-loading />
      </div>
      <van-empty v-else-if="searched && resultList.products.length === 0" description="未找到相关商品" />
      <van-list v-else>
        <!-- 循环的主体现在是 SKU -->
        <van-grid :border="false" :column-num="2" :gutter="8">
          <van-grid-item v-for="sku in resultList.products" :key="sku.sku_id" @click="goToDetail(sku.spu_id, sku.sku_id)">
            <!-- 优先用 SKU 图，否则用 SPU 主图 -->
            <van-image lazy-load :src="sku.sku_image_url || sku.spu_main_image_url" />
            <div class="product-info">
              <div class="product-title">{{ sku.spu_name }}</div>
              <div class="product-spec">{{ formatSpecifications(sku.specifications) }}</div>
              <div class="product-price-stock">
                <div v-if="userStore.isLoggedIn" class="product-price">¥ {{ sku.price }}</div>
                <div class="product-stock">库存: {{ sku.stock }}</div>
              </div>
            </div>
          </van-grid-item>
        </van-grid>
      </van-list>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import request from '@/utils/request';
import { showToast } from 'vant';
import { useUserStore } from '@/stores/useUserStore';

const router = useRouter();
const keyword = ref('');
const resultList = ref({ products: [] }); // 初始化为空数组防止模板渲染出错
const isLoading = ref(false);
const searched = ref(false);
const userStore = useUserStore();

// 辅助函数：格式化规格 JSON 为可读字符串
const formatSpecifications = (specs) => {
  if (!specs || typeof specs !== 'object') return '';
  return Object.entries(specs)
    .map(([key, value]) => `${key}: ${value}`)
    .join(', ');
};

const onSearch = async () => {
  if (!keyword.value) {
    showToast('请输入关键词');
    return;
  }
  
  isLoading.value = true;
  searched.value = true;
  try {
    const response = await request.get('/client/search/skus', {
      params: { keyword: keyword.value } // 每次可以多加载一些
    });
    resultList.value = response.data;
  } catch (error) {
    showToast('搜索失败');
  } finally {
    isLoading.value = false;
  }
};

const onCancel = () => router.back();

// 点击后跳转到 SPU 详情页，并可携带 SKU ID 以便高亮或默认选中
const goToDetail = (spuId, skuId) => {
  router.push(`/product/${spuId}?selected_sku=${skuId}`);
};
</script>

<style scoped>
.search-result { padding: 10px 8px; }
.loading-container { text-align: center; padding: 20px; }
:deep(.van-grid-item__content) { padding: 0; border-radius: 8px; overflow: hidden; background: #fff; display: flex; flex-direction: column; }
.product-info { padding: 8px; width: 100%; text-align: left; }
.product-title { 
  font-size: 14px; 
  margin-bottom: 4px; 
  color: #333;
  /* 多行省略 */
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  text-overflow: ellipsis;
  min-height: 36px; /* 保证两行的高度 */
}
.product-spec {
  font-size: 12px;
  color: #999;
  margin-bottom: 6px;
  /* 单行省略 */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.product-price-stock {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.product-price { font-size: 16px; color: #ee0a24; font-weight: bold; }
.product-stock { font-size: 12px; color: #999; }
</style>