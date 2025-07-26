// src/stores/useCheckoutStore.js

import { defineStore } from 'pinia';

/**
 * 管理结算流程的 Pinia Store
 *
 * 职责:
 * 1. 临时存储将要结算的商品列表 (itemsToCheckout)。
 * 2. 区分是“立即购买”流程还是“从购物车结算”流程 (isBuyNow)。
 * 3. 通过 pinia-plugin-persistedstate 将状态持久化到 sessionStorage，
 *    以防止用户在结算页刷新导致数据丢失。
 * 4. 提供清晰的 actions 来设置和清理状态。
 */
export const useCheckoutStore = defineStore('checkout', {
  /**
   * 定义 Store 的 state
   * @returns {object} 包含状态的对象
   */
  state: () => ({
    /**
     * @type {Array<object>}
     * 用于存储当前结算会话中的商品列表。
     * 每个商品对象应包含 skuId, quantity, price, productName 等信息。
     */
    itemsToCheckout: [],

    /**
     * @type {boolean}
     * 一个标志位，用于明确标识当前是否为“立即购买”流程。
     * - true: 表示商品来自商品详情页的“立即购买”。
     * - false: 表示商品来自购物车的结算。
     */
    isBuyNow: false,
  }),

  /**
   * 定义可用于修改 state 的同步或异步方法
   */
  actions: {
    /**
     * 设置“立即购买”流程的状态。
     * @param {object} item - 从商品详情页传来、要立即购买的单个商品对象。
     */
    setupBuyNow(item) {
      this.itemsToCheckout = [item];
      this.isBuyNow = true;
      console.log('[CheckoutStore] 已设置为立即购买模式:', this.itemsToCheckout);
    },

    /**
     * 设置“从购物车结算”流程的状态。
     * @param {Array<object>} items - 从购物车传来、被选中的多个商品对象数组。
     */
    setupCartCheckout(items) {
      this.itemsToCheckout = items;
      this.isBuyNow = false;
      console.log('[CheckoutStore] 已设置为从购物车结算模式:', this.itemsToCheckout);
    },

    /**
     * 清理结算状态。
     * 在订单提交成功、或用户放弃结算时调用此方法，将 state 重置为初始值。
     */
    clearCheckout() {
      this.itemsToCheckout = [];
      this.isBuyNow = false;
      console.log('[CheckoutStore] 结算状态已清理。');
    },
  },

  /**
   * 配置 pinia-plugin-persistedstate 插件
   * 使得这个 Store 的状态能够被持久化。
   */
  persist: {
    /**
     * 指定存储方式为 sessionStorage。
     * sessionStorage 的特性是“会话级别”的存储：
     * - 页面刷新时数据会保留。
     * - 关闭浏览器标签页或窗口后数据会自动清除。
     * 这完美符合结算流程“临时但需跨刷新”的需求。
     */
    storage: sessionStorage,
  },
});