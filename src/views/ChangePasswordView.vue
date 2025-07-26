<!-- src/views/ChangePasswordView.vue -->
<template>
  <div class="change-password-page">
    <van-nav-bar
      title="修改密码"
      left-arrow
      @click-left="onClickLeft"
    />

    <van-form @submit="onSubmit">
      <van-cell-group inset>
        <van-field
          v-model="passwordForm.oldPassword"
          type="password"
          name="oldPassword"
          label="原密码"
          placeholder="请输入原密码"
          :rules="[{ required: true, message: '原密码不能为空' }]"
        />
        <van-field
          v-model="passwordForm.newPassword"
          type="password"
          name="newPassword"
          label="新密码"
          placeholder="请输入新密码"
          :rules="[
            { required: true, message: '新密码不能为空' },
            { pattern: /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/, message: '密码至少包含8位，且至少包含一个字母和一个数字' }
          ]"
        />
        <van-field
          v-model="passwordForm.confirmPassword"
          type="password"
          name="confirmPassword"
          label="确认密码"
          placeholder="请再次输入新密码"
          :rules="[
            { required: true, message: '请再次输入新密码' },
            { validator: validateConfirmPassword, message: '两次输入的密码不一致' }
          ]"
        />
      </van-cell-group>
      <div style="margin: 16px;">
        <van-button round block type="primary" native-type="submit">
          确认修改
        </van-button>
      </div>
    </van-form>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { showToast, showSuccessToast, showFailToast } from 'vant';
import request from '@/utils/request';

const router = useRouter();

const passwordForm = ref({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
});

const onClickLeft = () => {
  router.back();
};

const validateConfirmPassword = (value) => {
  return value === passwordForm.value.newPassword;
};

const onSubmit = async () => {
  if (passwordForm.value.newPassword !== passwordForm.value.confirmPassword) {
    showFailToast('两次输入的密码不一致');
    return;
  }

  try {
    // 假设后端修改密码的接口是 /client/change-password
    const res = await request.post('/client/change-password', {
      old_password: passwordForm.value.oldPassword,
      new_password: passwordForm.value.newPassword,
    });
    if (res.code === 200) {

      showSuccessToast('密码修改成功，请重新登录');
      // 密码修改成功后，强制用户重新登录
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      router.push('/login');
    } else {
      showFailToast(res.message || '密码修改失败');
    }
  } catch (error) {
    showFailToast('密码修改失败');
    console.error('Change password error:', error);
  }
};
</script>

<style scoped>
.change-password-page {
  background-color: #f7f8fa;
  min-height: 100vh;
}
.van-cell-group {
  margin-top: 10px;
}
</style>