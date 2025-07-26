<!-- /src/views/ReturnListView.vue (新增文件) -->
<template>
  <div class="return-list-page">
    <van-nav-bar
      title="退货/售后"
      left-arrow
      @click-left="$router.back()"
      fixed
      placeholder
    />

    <van-tabs v-model:active="activeStatus" @change="onTabChange" sticky>
      <van-tab title="全部" name=""></van-tab>
      <van-tab title="待审核" name="待审核"></van-tab>
      <van-tab title="已同意" name="已同意"></van-tab>
      <van-tab title="已驳回" name="已驳回"></van-tab>
    </van-tabs>

    <van-pull-refresh v-model="isRefreshing" @refresh="onRefresh">
        <van-list
            v-model:loading="loading"
            :finished="finished"
            finished-text="没有更多了"
            @load="onLoad"
            :immediate-check="false"
        >
            <div v-for="item in list" :key="item.id" class="return-card">
                <div class="card-header">
                    <span>申请时间: {{ formatDateTime(item.created_at) }}</span>
                    <van-tag :type="getStatusTagType(item.status)">{{ item.status }}</van-tag>
                </div>
                <div class="card-content">
                    <van-cell title="关联订单" :value="item.order_sn" />
                    <van-cell title="退款总额">
                        <template #value>
                            <span class="amount">¥{{ parseFloat(item.total_return_amount).toFixed(2) }}</span>
                        </template>
                    </van-cell>
                    <van-cell title="退货原因" :label="item.reason || '无'" />
                    <van-cell v-if="item.status === '已驳回'" title="驳回原因" :label="item.rejection_reason" class="rejection-reason" />
                </div>
                <!-- 可以在这里添加一个查看详情的按钮，如果详情页有更多信息的话 -->
                <!-- <div class="card-footer">
                    <van-button size="small" round @click="viewDetail(item.id)">查看详情</van-button>
                </div> -->
            </div>
        </van-list>
        <van-empty v-if="!loading && !isRefreshing && list.length === 0" description="暂无相关退货记录" />
    </van-pull-refresh>

  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import request from '@/utils/request';
import { showFailToast } from 'vant';

const router = useRouter();

const activeStatus = ref('');
const list = ref([]);
const loading = ref(false);
const finished = ref(false);
const isRefreshing = ref(false);

const onLoad = async () => {
  if (isRefreshing.value) {
    list.value = [];
    isRefreshing.value = false;
  }
  
  try {
    const params = {
      status: activeStatus.value || undefined,
    };
    const res = await request.get('/client/returns', { params });
    list.value = res.data; // 假设后端一次性返回所有数据，不分页
    finished.value = true; // 标记为加载完成
  } catch (error) {
    showFailToast('加载退货记录失败');
    finished.value = true;
  } finally {
    loading.value = false;
  }
};

const onRefresh = () => {
    finished.value = false;
    loading.value = true;
    isRefreshing.value = true;
    onLoad();
};

const onTabChange = () => {
    // 切换 Tab 时，重置列表状态并重新加载
    finished.value = false;
    loading.value = true;
    list.value = [];
    onLoad();
};

// 工具函数
const formatDateTime = (isoString) => {
  if (!isoString) return '';
  const date = new Date(isoString);
  return date.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
};

const getStatusTagType = (status) => {
  const map = {
    '待审核': 'primary',
    '已同意': 'success',
    '已驳回': 'danger',
  };
  return map[status] || 'default';
};

// 页面首次加载时触发
onMounted(() => {
    onLoad();
});

</script>

<style scoped>
.return-list-page {
  background-color: #f7f8fa;
  min-height: 100vh;
}

.return-card {
  margin: 12px;
  background-color: #fff;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 4px rgba(0,0,0,0.05);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 15px;
  font-size: 12px;
  color: #969799;
  border-bottom: 1px solid #ebedf0;
}

.card-content {
  padding-top: 5px;
  padding-bottom: 5px;
}

.card-content .van-cell {
  padding-top: 8px;
  padding-bottom: 8px;
}

.amount {
  color: #ee0a24;
  font-weight: bold;
}

.rejection-reason :deep(.van-cell__label) {
  color: #ee0a24;
}

.card-footer {
  padding: 10px 15px;
  text-align: right;
  border-top: 1px solid #ebedf0;
}
</style>