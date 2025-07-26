// src/router/index.js

import { createRouter, createWebHistory } from 'vue-router'
import MobileLayout from '../views/MobileLayout.vue'
import { scrollPositions } from '@/utils/scrollCache.js';

const isAuthenticated = () => {
    // 检查本地存储中是否存在 token
    return !!localStorage.getItem('token');
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }

    const position = scrollPositions[to.name];
    if (position) {
      return { top: position, left: 0 };
    }
    
    return { top: 0 };
  },

  routes: [
    // --- 1. 定义所有共享底部 Tabbar 的页面 ---
    //    这些页面都作为 MobileLayout 的子路由
    {
      path: '/',
      component: MobileLayout,
      redirect: '/home',
      children: [
        {
          path: 'home', // 默认页 (首页), 路径是 /home
          name: 'home',
          component: () => import('../views/MobileHome.vue'),
        },
        {
          path: 'cart', // 路径是 /cart
          name: 'cart',
          component: () => import('../views/CartView.vue'),
          meta: { 
            hideHeader: true,
          }
        },
        {
          path: 'user-center', // 路径是 /user-center
          name: 'user-center',
          component: () => import('../views/UserCenterView.vue'),
          meta: { 
            hideHeader: true,
          }
        },
        {
          path: 'orders', // 路径是 /orders
          name: 'my-orders',
          component: () => import('../views/OrderListView.vue'),
          meta: { requiresAuth: true, hideSearch: true }
        },
        {
          path: 'finance', // 路径是 /finance
          name: 'finance-center',
          component: () => import('../views/FinanceCenter.vue'),
          meta: { requiresAuth: true, title: '财务中心', hideHeader: true}
        },
        {
          path: '/product/:id',
          name: 'product-detail',
          component: () => import('../views/ProductDetailView.vue'),
          meta: { 
            hideHeader: true,
            hideFooter: true
          }
        },
        {
          path: '/checkout',
          name: 'checkout',
          component: () => import('../views/CheckoutView.vue'),
          meta: { 
            requiresAuth: true,
            hideHeader: true,
            hideFooter: true
          }
        },
      ]
    },

    // --- 2. 定义所有不带底部 Tabbar 的独立页面 ---
    //    这些页面会覆盖整个屏幕
    { 
        path: '/address-management', 
        name: 'address-management', 
        component: () => import('../views/AddressManagement.vue'),
        meta: { requiresAuth: true }
    },
    {
        path: '/search',
        name: 'search',
        component: () => import('../views/SearchView.vue'),
    },
    {
        path: '/login',
        name: 'login',
        component: () => import('../views/LoginView.vue'),
    },
    {
        path: '/register',
        name: 'register',
        component: () => import('../views/RegisterView.vue'),
    },
    {
        path: '/chat',
        name: 'chat',
        component: () => import('../views/ChatView.vue'),
        meta: { requiresAuth: true, hideFooter: true, hideHeader: true }
    },
    {
        path: '/settings',
        name: 'settings',
        component: () => import('../views/SettingsView.vue'),
        meta: { requiresAuth: true, title: '设置', hideHeader: true }
    },
    {
        path: '/settings/profile',
        name: 'edit-profile',
        component: () => import('../views/EditProfileView.vue'),
        meta: { requiresAuth: true, title: '修改个人信息', hideHeader: true }
    },
    {
        path: '/settings/password',
        name: 'change-password',
        component: () => import('../views/ChangePasswordView.vue'),
        meta: { requiresAuth: true, title: '修改密码', hideHeader: true }
    },
    {
        path: '/return-request',
        name: 'return-request',
        component: () => import('../views/ReturnRequest.vue'),
        meta: { 
            requiresAuth: true,
            title: '申请退货',
            hideFooter: true 
        }
    },
    // 这是您修正后要求的新路径
    {
        path: '/return-list', 
        name: 'return-list',
        // 假设您会创建一个 ReturnListView.vue 文件
        component: () => import('../views/ReturnListView.vue'),
        meta: { 
            requiresAuth: true,
            title: '退货/售后',
            hideFooter: true 
        }
    }
  ]
})

// 全局导航守卫：检查需要认证的路由
router.beforeEach((to, from, next) => {
    if (to.meta.requiresAuth && !isAuthenticated()) {
        // 如果路由需要认证但用户未登录，则重定向到登录页
        // 将目标路径作为查询参数传递，以便登录后可以跳回
        next({ name: 'login', query: { redirect: to.fullPath } });
    } else {
        // 否则，正常进入下一个路由
        next();
    }
});

export default router;