<!-- src/views/SettingsView.vue -->
<template>
  <div class="settings-page">
    <van-nav-bar
      title="设置"
      left-arrow
      @click-left="onClickLeft"
    />

    <van-cell-group title="个人信息">
      <van-cell title="修改个人信息" is-link to="/settings/profile" />
    </van-cell-group>

    <van-cell-group title="账户安全">
      <van-cell title="修改密码" is-link to="/settings/password" />
    </van-cell-group>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router';

const router = useRouter();

const onClickLeft = () => {
  router.back();
};
</script>

<style scoped>
.settings-page {
  background-color: #f7f8fa;
  min-height: 100vh;
}
.van-cell-group {
  margin-top: 10px;
}
</style>