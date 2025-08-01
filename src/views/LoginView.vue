<!-- src/views/LoginView.vue -->
<template>
  <div class="form-page">
    <van-nav-bar title="客户登录"  left-arrow @click-left="$router.back()"/>
    <van-form @submit="onSubmit" class="form-content">
      <van-cell-group inset>
        <van-field
          v-model="username"
          name="用户名"
          label="用户名"
          placeholder="请输入用户名"
          autocomplete="username"
          :rules="[{ required: true, message: '请填写用户名' }]"
        />
        <van-field
          v-model="password"
          type="password"
          name="密码"
          label="密码"
          placeholder="请输入密码"
          autocomplete="current-password"
          :rules="[{ required: true, message: '请填写密码' }]"
        />
      </van-cell-group>
      <div class="form-actions">
        <van-button round block type="primary" native-type="submit" :loading="loading">
          登 录
        </van-button>
        <van-button round block plain type="default" to="/register" style="margin-top: 10px;">
          没有账户? 去注册
        </van-button>
      </div>
    </van-form>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import request from '@/utils/request';
import { showToast } from 'vant';
import { useChatStore } from '@/stores/chatStore'; // 引入 chat store
import { useUserStore } from '@/stores/useUserStore'; // 引入 user store
import { useCartStore } from '@/stores/useCartStore';

const cartStore = useCartStore();
const route = useRoute();
const router = useRouter();
const chatStore = useChatStore(); // 初始化 chat store
const userStore = useUserStore(); // 初始化 user store
const username = ref('');
const password = ref('');
const loading = ref(false);

const onSubmit = async () => {
  loading.value = true;
  try {
    // 登录前清除可能存在的过期token和用户信息
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    const response = await request.post('/client/auth/login', {
      username: username.value,
      password: password.value,
    });
    
    // 假设 request 拦截器处理后，成功的 response 就是 { code: 0, data: {...}, message: '...' }
    // 如果 code 不为 0，拦截器会 reject，代码会进入 catch 块
    
    // 存储 token 和 user 信息
    localStorage.setItem('token', response.data.token);
    localStorage.setItem('user', JSON.stringify(response.data.user));
    userStore.setUser(response.data.user);
    showToast({ type: 'success', message: '登录成功！' });
    

    // **优化点**：登录成功后，立即获取一次未读消息数
    await chatStore.fetchUnreadCount();

      // 【新增】初始化购物车，触发合并
  await cartStore.initializeCart();

    // 跳转到目标页面
    const redirectPath = route.query.redirect || '/';
    router.replace(redirectPath); // 使用 replace 避免用户可以返回到登录页

  } catch (error) {
    // **优化点**：使用从 request 拦截器传递过来的具体错误信息
    //const errorMessage = error.message || '用户名或密码错误';
    showToast('用户名或密码错误');
    console.error("登录失败:", error);
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
.form-page { background-color: #f7f8fa; min-height: 100vh; }
.form-content { margin-top: 20px; }
.form-actions { margin: 16px; }
</style>