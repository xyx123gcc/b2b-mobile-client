// src/utils/scrollCache.js

/**
 * 一个简单的、基于内存的缓存对象
 * 用来存储每个页面的滚动位置。
 * 键 (key) 是页面的路由名称 (route.name)，值 (value) 是 scrollTop。
 */
export const scrollPositions = {};