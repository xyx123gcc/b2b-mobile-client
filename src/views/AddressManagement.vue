<!-- src/views/AddressManagement.vue -->
<template>
  <div class="address-management">
    <van-nav-bar title="地址管理" left-arrow @click-left="goBack" />
    <van-button type="primary" block @click="showAddAddressDialog = true">新增地址</van-button>
    <van-list v-model:loading="loading" v-model:finished="finished" @load="onLoad">
      <van-cell v-for="address in addresses" :key="address.id" :title="address.name + ' ' + address.phone" :label="address.detail">
        <template #right-icon>
          <van-button size="small" style="margin-right: 8px" @click="editAddress(address)">编辑</van-button>
          <van-button size="small" type="danger" @click="deleteAddress(address.id)">删除</van-button>
        </template>
      </van-cell>
    </van-list>

    <van-dialog 
      v-model:show="showAddAddressDialog"
      title="新增地址"
      :showConfirmButton="false"
      closeable
      close-icon="cross"
    >
      <van-form @submit="addAddress">
        <van-cell-group inset>
          <van-field
            v-model="newAddress.name"
            name="name"
            label="收货人"
            placeholder="请输入收货人姓名"
            :rules="[{ required: true, message: '请填写收货人姓名' }]"
          />
          <van-field
            v-model="newAddress.phone"
            name="phone"
            label="联系电话"
            placeholder="请输入联系电话"
            type="tel"
            :rules="[{ required: true, message: '请填写联系电话' }]"
          />
          <van-field
            v-model="newAddress.detail"
            name="detail"
            label="详细地址"
            placeholder="请输入详细地址"
            :rules="[{ required: true, message: '请填写详细地址' }]"
          />
        </van-cell-group>
        <div style="margin: 16px;">
          <van-button round block type="primary" native-type="submit">提交</van-button>
        </div>
      </van-form>
    </van-dialog>

    <van-dialog 
      v-model:show="showEditAddressDialog"
      title="编辑地址"
      :showConfirmButton="false"
      closeable
      close-icon="cross"
    >
      <van-form @submit="updateAddress">
        <van-cell-group inset>
          <van-field
            v-model="editingAddress.name"
            name="name"
            label="收货人"
            placeholder="请输入收货人姓名"
            :rules="[{ required: true, message: '请填写收货人姓名' }]"
          />
          <van-field
            v-model="editingAddress.phone"
            name="phone"
            label="联系电话"
            placeholder="请输入联系电话"
            type="tel"
            :rules="[{ required: true, message: '请填写联系电话' }]"
          />
          <van-field
            v-model="editingAddress.detail"
            name="detail"
            label="详细地址"
            placeholder="请输入详细地址"
            :rules="[{ required: true, message: '请填写详细地址' }]"
          />
        </van-cell-group>
        <div style="margin: 16px;">
          <van-button round block type="primary" native-type="submit">保存</van-button>
        </div>
      </van-form>
    </van-dialog>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import request from '@/utils/request';
import { showFailToast, showSuccessToast, showConfirmDialog } from 'vant';

const router = useRouter();
const addresses = ref([]);
const loading = ref(false);
const finished = ref(false);
const showAddAddressDialog = ref(false);
const showEditAddressDialog = ref(false);
const newAddress = ref({ name: '', phone: '', detail: '' });
const editingAddress = ref({ id: null, name: '', phone: '', detail: '' });

const goBack = () => {
  router.back();
};

const onLoad = async () => {
  loading.value = true;
  try {

    const res = await request.get('/client/addresses');
    addresses.value = res.data;
  } catch (error) {
    showFailToast('加载地址列表失败');
    console.error('加载地址列表失败:', error);
  }
  loading.value = false;
  finished.value = true;
};

const addAddress = async () => {
  try {
    await request.post('/client/addresses', newAddress.value);
    showSuccessToast('地址添加成功');
    showAddAddressDialog.value = false;
    newAddress.value = { name: '', phone: '', detail: '' };
    onLoad();
  } catch (error) {
    showFailToast(error.response?.data?.message || '地址添加失败');
  }
};

const editAddress = (address) => {
  editingAddress.value = { ...address };
  showEditAddressDialog.value = true;
};

const updateAddress = async () => {
  try {
    await request.put(`/client/addresses/${editingAddress.value.id}`, editingAddress.value);
    showSuccessToast('地址更新成功');
    showEditAddressDialog.value = false;
    onLoad();
  } catch (error) {
    showFailToast(error.response?.data?.message || '地址更新失败');
  }
};

const deleteAddress = async (id) => {
  try {
    await showConfirmDialog({
      title: '确认删除',
      message: '确定要删除这个地址吗？',
    });
    await request.delete(`/client/addresses/${id}`);
    showSuccessToast('地址删除成功');
    onLoad();
  } catch (error) {
    if (error === 'cancel') return;
    showFailToast('地址删除失败');
    console.error('地址删除失败:', error);
  }
};

onLoad();
</script>

<style scoped>
.address-management {
  padding: 15px;
}
</style>