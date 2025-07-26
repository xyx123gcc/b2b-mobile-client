// src/stores/useProductStore.js

import { defineStore } from 'pinia';

export const useProductStore = defineStore('product', {
  state: () => ({
    productList: [],
    currentPage: 1,
    pageSize: 10,
    isFinished: false
  }),
  actions: {
    setProducts(products) {
      this.productList = products;
    },
    addProducts(newProducts) {
      // 过滤掉已存在的商品，防止重复
      const existingIds = new Set(this.productList.map(p => p.id));
      const uniqueProducts = newProducts.filter(p => !existingIds.has(p.id));
      this.productList.push(...uniqueProducts);
    },
    reset() {
      this.productList = [];
      this.currentPage = 1;
      this.isFinished = false;
    },
    setCurrentPage(page) {
      this.currentPage = page;
    },
    setIsFinished(status) {
      this.isFinished = status;
    }
  }
});