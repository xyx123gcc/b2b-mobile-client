// src/stores/useCartStore.js

import { ref, computed, watch } from 'vue';
import { defineStore } from 'pinia';
import request from '@/utils/request';
import { useUserStore } from './useUserStore'; // 引入 userStore 来判断登录状态

export const useCartStore = defineStore('cart', () => {
  const userStore = useUserStore();

  // ===================================
  //  State
  // ===================================
  
  // 核心状态：购物车商品列表
  const cart = ref([]);
  
  // 核心状态：已勾选的商品SKU ID列表
  const selectedSkuIds = ref([]);
  
  // 辅助状态：标记购物车数据是否已从权威来源（后端或本地存储）同步加载完毕
  const isSyncedWithBackend = ref(false);


  // ===================================
  //  Watchers (监听器)
  // ===================================

  // 监听 cart 数组的变化
  watch(cart, (newCart) => {
    // 关键逻辑：只有在【未登录状态】下，才将购物车数据实时写入 localStorage
    // 这样可以持久化匿名用户的购物车
    if (!userStore.isLoggedIn && Array.isArray(newCart)) {
      localStorage.setItem('anonymousCart', JSON.stringify(newCart));
    }

    // 登录后，购物车数据由后端驱动，前端不再主动写入 localStorage，
    // 避免用可能过时的数据覆盖本地存储。

    // 自动清理 selectedSkuIds 中无效的ID（例如商品被删除后）
    if (Array.isArray(newCart)) {
        const validSkuIdsInCart = new Set(newCart.map(item => item.skuId));
        selectedSkuIds.value = selectedSkuIds.value.filter(id => validSkuIdsInCart.has(id));
    }
  }, { deep: true });


  // ===================================
  //  Actions (核心方法)
  // ===================================

  /**
   * [私有] 从后端同步购物车数据（登录用户专用）
   */
  async function _syncWithBackend() {
    if (!userStore.isLoggedIn) {
      isSyncedWithBackend.value = true;
      return;
    }
    try {
      const response = await request.get('/client/cart');
      cart.value = response.data;
      isSyncedWithBackend.value = true;
    } catch (error) {
      console.error('从后端同步购物车失败:', error);
      // 同步失败时也标记为完成，避免页面一直处于加载状态
      isSyncedWithBackend.value = true; 
    }
  }

  /**
   * [私有] 合并本地匿名购物车到后端（登录时触发）
   */
  async function _mergeLocalCartToBackend() {
    const localCartRaw = localStorage.getItem('anonymousCart');
    if (!localCartRaw) return; // 没有本地购物车，无需合并

    const localCartItems = JSON.parse(localCartRaw);
    if (!Array.isArray(localCartItems) || localCartItems.length === 0) return;

    try {
        // 调用后端的批量添加接口
        await request.post('/client/cart/batch-add', { items: localCartItems });
        // 合并成功后，必须清除本地匿名购物车，防止下次重复合并
        localStorage.removeItem('anonymousCart');
    } catch (error) {
        console.error('合并本地购物车到后端失败:', error);
        // 即便合并失败，后续的 _syncWithBackend 也会确保数据以后端为准
    }
  }

  /**
   * [公开] 初始化购物车（应用加载或登录后调用）
   */
  async function initializeCart() {
    isSyncedWithBackend.value = false;
    if (userStore.isLoggedIn) {
      // 登录用户：先尝试合并本地购物车，然后从后端同步最新数据
      await _mergeLocalCartToBackend();
      await _syncWithBackend();
    } else {
      // 匿名用户：直接从 localStorage 加载数据
      const localCartRaw = localStorage.getItem('anonymousCart');
      cart.value = localCartRaw ? JSON.parse(localCartRaw) : [];
      isSyncedWithBackend.value = true;
    }
  }

  /**
   * [公开] 添加商品到购物车
   * @param {object} item - 要添加的商品对象
   */
  async function addToCart(item) {
    if (userStore.isLoggedIn) {
      try {
        await request.post('/client/cart', item);
        await _syncWithBackend(); // 操作成功后，刷新整个购物车以保证数据一致性
      } catch (error) {
        console.error('添加到购物车失败 (登录状态):', error);
        throw error; // 将错误向上抛出，以便UI层可以捕获并给出提示
      }
    } else {
      // 匿名状态：直接操作本地的 cart ref
      const existingItem = cart.value.find(i => i.skuId === item.skuId);
      if (existingItem) {
        // 如果商品已存在，增加数量
        existingItem.quantity += item.quantity;
      } else {
        // 如果是新商品，添加到数组
        cart.value.push(item);
      }
    }
  }

  /**
   * [公开] 从购物车移除商品
   * @param {number|number[]} skuIds - 单个SKU ID或ID数组
   */
  async function removeFromCart(skuIds) {
    const idsToRemove = Array.isArray(skuIds) ? skuIds : [skuIds];
    if (idsToRemove.length === 0) return;

    if (userStore.isLoggedIn) {
        try {
            await request.delete('/client/cart', { data: { skuIds: idsToRemove } });
            await _syncWithBackend();
        } catch (error) {
            console.error('移除购物车商品失败 (登录状态):', error);
        }
    } else {
        // 匿名状态：过滤本地数组
        cart.value = cart.value.filter(item => !idsToRemove.includes(item.skuId));
    }
  }
  
  /**
   * [公开] 更新购物车中商品的数量
   * @param {number} skuId 
   * @param {number} quantity 
   */
  async function updateQuantity(skuId, quantity) {
    if (userStore.isLoggedIn) {
        try {
            await request.patch('/client/cart', { items: [{ skuId, quantity }] });
            await _syncWithBackend();
        } catch (error) {
            console.error('更新数量失败 (登录状态):', error);
        }
    } else {
        // 匿名状态：操作本地数组
        const item = cart.value.find(i => i.skuId === skuId);
        if (item) {
            if (quantity > 0) {
                item.quantity = quantity;
            } else {
                // 如果数量小于等于0，则视为删除
                removeFromCart(skuId);
            }
        }
    }
  }

  /**
   * [公开] 用户登出时，清空购物车状态
   */
  function clearCartOnLogout() {
      cart.value = [];
      selectedSkuIds.value = [];
      isSyncedWithBackend.value = false;
      // 登出时不需要清除 anonymousCart，因为那是属于“未登录”状态的
  }
  
  // ===================================
  //  Getters (计算属性)
  // ===================================
  
  // 购物车商品种类总数
  const cartItemCount = computed(() => cart.value?.length || 0);
  
  // 已勾选的商品项数组
  const selectedItems = computed(() => {
    return cart.value?.filter(item => selectedSkuIds.value.includes(item.skuId)) || [];
  });

  // 已勾选商品的总金额
  const cartTotalAmount = computed(() => {
      return selectedItems.value.reduce((total, item) => {
          const price = Number(item.price) || 0;
          const quantity = Number(item.quantity) || 0;
          return total + price * quantity;
      }, 0).toFixed(2);
  });
  
  // 全选状态
  const isAllSelected = computed({
      get: () => cart.value && cart.value.length > 0 && selectedSkuIds.value.length === cart.value.length,
      set: (value) => {
          if (cart.value) {
              selectedSkuIds.value = value ? cart.value.map(item => item.skuId) : [];
          }
      }
  });

  // 获取指定SKU在购物车中的数量
  function getQuantityInCart(skuId) {
    const item = cart.value?.find(item => item.skuId === skuId);
    return item ? item.quantity : 0;
  }
  
  // ===================================
  //  返回公开的API
  // ===================================
  return {
    // State
    cart,
    selectedSkuIds,
    isSyncedWithBackend,
    
    // Actions
    initializeCart,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCartOnLogout,
    refreshCart: _syncWithBackend, // 对外暴露一个刷新方法

    // Getters
    selectedItems,
    isAllSelected,
    cartTotalAmount,
    cartItemCount,
    getQuantityInCart,
  };
});