<template>
    <div class="form-page">
      <van-nav-bar title="用户注册" left-arrow @click-left="$router.back()" />
      <van-form @submit="onSubmit" class="form-content">
        <van-cell-group inset>
          <van-field v-model="form.username" label="用户名" placeholder="用于登录" :rules="[{ required: true, message: '请输入用户名' }]" />
          <van-field v-model="form.password" type="password" label="密码" placeholder="至少6位" :rules="[{ required: true, message: '密码不能为空' }]" />
          <van-field v-model="form.confirmPassword" type="password" label="确认密码" placeholder="请再次输入密码" :rules="[{ validator: passwordValidator, message: '两次输入的密码不一致' }]" />
<van-field  v-model="form.customer_name"   label="单位名称"  placeholder="选填，注册成功后可修改"  :rules="[]"   />
          
          <van-field 
            v-model="form.contact_phone" 
            type="tel" 
            label="联系电话" 
            placeholder="选填，注册成功后可修改" 
            :rules="[{ validator: phoneValidator, message: '请输入有效的手机号' }]"
          />        </van-cell-group>
        <div class="form-actions">
          <van-button round block type="primary" native-type="submit" :loading="loading">
            立即注册
          </van-button>
        </div>
      </van-form>
    </div>
  </template>
  
  <script setup>
  import { ref, reactive } from 'vue';
  import { useRouter } from 'vue-router';
  import request from '@/utils/request';
  import { showToast } from 'vant';
  
  const router = useRouter();
  const loading = ref(false);
  const form = reactive({
    username: '',
    password: '',
    confirmPassword: '',
    customer_name: '',
    contact_phone: '',
  });
  
  const passwordValidator = (val) => val === form.password;

const phoneValidator = (val) => {
    // 如果用户没有输入任何内容，则不进行验证，返回 true
  if (!val) {
    return true; 
  }
  // 中国手机号正则表达式：以1开头，11位数字，第二位为3-9
  const phoneReg = /^1[3-9]\d{9}$/;
  return phoneReg.test(val);
};
  
  const onSubmit = async () => {
    loading.value = true;
    try {
      const payload = {
        username: form.username, password: form.password,
            customer_name: form.customer_name || null, 
            contact_phone: form.contact_phone || null,
      };
      await request.post('/client/auth/register', payload);
      showToast({ type: 'success', message: '注册成功！' });
      //showToast({ type: 'success', message: '注册成功，请等待管理员审核后登录！' });
      router.push('/login');
    } catch (error) {
      console.error("Register failed:", error);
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