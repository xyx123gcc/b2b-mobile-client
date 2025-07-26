<!-- src/views/EditProfileView.vue -->
<template>
  <div class="edit-profile-page">
    <van-nav-bar
      title="修改个人信息"
      left-arrow
      @click-left="onClickLeft"
    />

    <van-form @submit="onSubmit">
      <van-cell-group inset>
        <van-field
          v-model="userProfile.customer_name"
          name="customer_name"
          label="单位名称"
          placeholder="请输入单位名称"
          :rules="[{ required: true, message: '单位名称不能为空' }]"
        />
        <van-field
          v-model="userProfile.contact_phone"
          name="contact_phone"
          label="手机号"
          placeholder="请输入手机号"
          :rules="[
            { required: true, message: '手机号不能为空' },
            { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确' }
          ]"
        />
        <!-- <van-field
          v-model="userProfile.email"
          name="email"
          label="邮箱"
          placeholder="请输入邮箱"
          :rules="[
            { pattern: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, message: '邮箱格式不正确' }
          ]"
        /> -->
      </van-cell-group>
      <div style="margin: 16px;">
        <van-button round block type="primary" native-type="submit">
          保存
        </van-button>
      </div>
    </van-form>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { showToast, showSuccessToast, showFailToast } from 'vant';
import request from '@/utils/request';
import { useUserStore } from '@/stores/useUserStore';

const userStore = useUserStore();
const router = useRouter();

const userProfile = ref({
  customer_name: '',
  contact_phone: '',
});

onMounted(() => {
  // 假设用户信息存储在 localStorage 中
  const storedUser = localStorage.getItem('user');
  if (storedUser) {
    
    const user = JSON.parse(storedUser);
    userProfile.value.customer_name = user.customer_name || '';
    userProfile.value.customer_name = user.customer_name || '';
  }
});

const onClickLeft = () => {
  router.back();
};

const onSubmit = async (values) => {
  try {
   // console.log("EditProfileView.onSubmit",values );
    const res = await request.put('/client/profile', values); // 假设后端更新用户信息的接口是 /client/profile
    
    // 根据后端返回的 message 判断是否成功
    if (res.message && res.message.includes('成功')) {
      showSuccessToast('个人信息更新成功');
      // 更新 localStorage 中的用户信息

      const updatedUser = { ...JSON.parse(localStorage.getItem('user')), ...values };
     // console.log("updatedUser", updatedUser);
      //localStorage.setItem('user', JSON.stringify(updatedUser));
      userStore.setUser(updatedUser);
      // const storedUser = localStorage.getItem('user');
      // const user = JSON.parse(storedUser);
      // console.log("333333333333333", user);
      router.push('/user-center');
    } else {
      showFailToast(res.message || '个人信息更新失败');
    }
  } catch (error) {
    showFailToast('个人信息更新失败');
    console.error('Update profile error:', error);
  }
};
</script>

<style scoped>
.edit-profile-page {
  background-color: #f7f8fa;
  min-height: 100vh;
}
.van-cell-group {
  margin-top: 10px;
}
</style>