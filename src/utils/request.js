// src/utils/request.js (客户端)

import axios from 'axios';
import { showFailToast, showSuccessToast } from 'vant'; // 引入 showSuccessToast
import 'vant/es/toast/style';
import router from '@/router';

const service = axios.create({
  baseURL: '/api',
  timeout: 10000,
});

service.interceptors.request.use(
  function (config) {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = 'Bearer ' + token;
    }
    return config;
  },
  function (error) {
    return Promise.reject(error);
  }
);

// 响应拦截器 (最终修复版 v2)
service.interceptors.response.use(
  function (response) {
    const res = response.data;
    console.log("1212121212", res)
    // 检查业务是否成功
    // 成功条件：
    // 1. res.code 是 0
    // 2. 或者，res.code 未定义。对于这种情况，我们信任 HTTP 2xx 状态码本身就代表成功。
    // 3. 或者，res.code 是 200。兼容后端返回的 200 作为成功状态码。
    if (res.code === 0 || res.code === undefined || res.code === 200) {
      // 检查是否有成功的消息需要提示，例如删除、更新成功
      if (response.config.method !== 'get' && res.message) {
          // 对于非 GET 请求（如 post, delete, patch），如果后端返回了 message，可以考虑显示一个成功提示
          // showSuccessToast(res.message); // 如果你希望所有操作成功都提示，可以取消这行注释
      }
      return res; // 返回整个 res，让调用方决定如何处理
    } else {
      // 业务失败 (例如，code 是非0值)
      showFailToast(res.message || '操作失败');
      return Promise.reject(new Error(res.message || '操作失败'));
    }
  },
  function (error) {
    console.error('API Error:', error);

    let message = '网络错误，请稍后重试';
    if (error.response) {
        if (error.response.status === 401) {
            message = '请登录';
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            router.push('/login');
        } else {
            message = error.response.data.message || `请求错误 (${error.response.status})`;
        }
    } else if (error.message) {
        // 来自业务失败的 reject (上面 Promise.reject 传递过来的)
        message = error.message;
    }
    
    showFailToast(message);
    return Promise.reject(error);
  }
);

export default service;