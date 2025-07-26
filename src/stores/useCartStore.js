// src/stores/useCartStore.js

import { ref, computed, watch } from 'vue';
import { defineStore } from 'pinia';
import request from '@/utils/request';

export const useCartStore = defineStore('cart', () => {

  // --- State ---
  const cartItem = localStorage.getItem('cart');
  const cart = ref(JSON.parse(cartItem === 'undefined' || cartItem === null ? '[]' : cartItem));
  const selectedSkuIds = ref([]);

  // --- Watchers ---
  watch(cart, (newCart) => {
    if (Array.isArray(newCart)) {
      localStorage.setItem('cart', JSON.stringify(newCart));
      const validSkuIdsInCart = new Set(newCart.map(item => item.skuId));
      selectedSkuIds.value = selectedSkuIds.value.filter(id => validSkuIdsInCart.has(id));
    }
  }, { deep: true });

  // --- Actions ---
  async function fetchCartFromBackend() {
    if (!localStorage.getItem('token')) {
      cart.value = [];
      return;
    }
    try {
      const updatedCart = await request.get('/client/cart');
      cart.value = updatedCart.data;
    } catch (error) {
      console.error('从后端获取购物车数据失败:', error);
      cart.value = [];
    }
  }

  if (localStorage.getItem('token')) {
    fetchCartFromBackend();
  }
  
  async function addToCart(item) {
    try {
        await request.post('/client/cart', item);
        await fetchCartFromBackend();
        if (!selectedSkuIds.value.includes(item.skuId)) {
            selectedSkuIds.value.push(item.skuId);
        }
    } catch (error) {
        console.error('添加到购物车失败:', error);
    }
  }

  const removeFromCart = async (skuIds) => {
    const idsToRemove = Array.isArray(skuIds) ? skuIds : [skuIds];
    if (idsToRemove.length === 0) return;
    try {
        await request.delete('/client/cart', { data: { skuIds: idsToRemove } });
        await fetchCartFromBackend();
    } catch (error) {
        console.error('从购物车移除商品失败:', error);
    }
  };
  
  async function updateQuantity(skuId, quantity) {
    try {
        await request.patch('/client/cart', { items: [{ skuId, quantity }] });
        await fetchCartFromBackend();
    } catch (error) {
        console.error('更新购物车数量失败:', error);
    }
  }

  function clearCart() {
    cart.value = [];
    selectedSkuIds.value = [];
    localStorage.removeItem('cart');
  }

  // --- Getters (Computed) ---
  const cartItemCount = computed(() => (cart.value || []).length);
  
  const selectedItems = computed(() => {
    if (!cart.value) return []; // 增加一个防御性编程，虽然 filter 已经能处理
    return cart.value.filter(item => selectedSkuIds.value.includes(item.skuId));
  });

  const cartTotalAmount = computed(() => {
      return selectedItems.value.reduce((total, item) => {
          const price = Number(item.price) || 0;
          const quantity = Number(item.quantity) || 0;
          return total + price * quantity;
      }, 0).toFixed(2);
  });
  
  const isAllSelected = computed({
      get: () => cart.value.length > 0 && selectedSkuIds.value.length === cart.value.length,
      set: (value) => {
          selectedSkuIds.value = value ? cart.value.map(item => item.skuId) : [];
      }
  });
  
  // --- Return Public API ---
  function getQuantityInCart(skuId) {
    const item = cart.value.find(item => item.skuId === skuId);
    return item ? item.quantity : 0;
  }

  return {
    // State
    cart,
    selectedSkuIds,
    
    // Actions
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    refreshCart: fetchCartFromBackend,

    // Getters
    selectedItems,
    isAllSelected,
    cartTotalAmount,
    cartItemCount,
    getQuantityInCart,
  };
});