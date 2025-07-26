<!-- src/views/FinanceCenter.vue -->
<template>
  <div class="finance-center-page">
    <van-nav-bar title="财务中心" left-arrow @click-left="goBack" fixed placeholder />

    <!-- 财务看板 -->
    <div class="finance-board">
        <div class="board-header">
            <h3>我的财务看板</h3>
            <van-button icon="gold-coin-o" type="primary" size="small" round @click="openDeclareDialog">付款通知</van-button>
        </div>

        <!-- 使用 flex 布局实现两行两栏 -->
        <div class="statistic-container">
          <!-- 第一行：额度信息 -->
          <div class="statistic-row">
            <div class="statistic-item">
              <div class="statistic-value text-primary">{{ parseFloat(financeSummary?.credit_limit || 0).toFixed(2) }}</div>
              <div class="statistic-label">总信用额度 (元)</div>
            </div>
            <div class="statistic-item">
              <div class="statistic-value text-success">{{ parseFloat(financeSummary?.available_credit || 0).toFixed(2) }}</div>
              <div class="statistic-label">可用信用额度 (元)</div>
            </div>
          </div>
          <!-- 第二行：交易信息 -->
          <div class="statistic-row">
            <div class="statistic-item">
              <div class="statistic-value text-danger">{{ parseFloat(financeSummary?.outstanding_balance || 0).toFixed(2) }}</div>
              <div class="statistic-label">待付款总额 (元)</div>
            </div>
            <div class="statistic-item">
              <div class="statistic-value text-warning">{{ parseFloat(financeSummary?.frozen_amount || 0).toFixed(2) }}</div>
              <div class="statistic-label">未完成订单 (元)</div>
            </div>
          </div>
        </div>
    </div>

    <!-- 记录列表 -->
    <van-tabs v-model:active="activeTab" sticky offset-top="46px">
      <van-tab title="历史消费记录" name="orders">
        <van-list v-model:loading="orderLoading" :finished="true" finished-text="已加载所有已完成订单">
          <van-cell v-for="order in completedOrders" :key="order.id" :title="`订单号: ${order.order_sn}`" :value="`¥${parseFloat(order.total_amount).toFixed(2)}`" :label="`完成于: ${formatDateTime(order.received_at)}`" />
        </van-list>
        <van-empty v-if="!orderLoading && completedOrders.length === 0" description="暂无已完成的订单" />
      </van-tab>
      <van-tab title="历史付款记录" name="payments">
        <van-list v-model:loading="paymentLoading" :finished="true" finished-text="已加载所有付款记录">
            <van-cell v-for="payment in paymentHistory" :key="payment.id">
                <template #title>
                    <div class="payment-title">
                        <span>{{ payment.payment_method || '付款' }}</span>
                        <van-tag :type="getPaymentStatusType(payment.status)">{{ payment.status }}</van-tag>
                    </div>
                </template>
                <template #value>
                    <span class="payment-amount">- ¥{{ parseFloat(payment.amount).toFixed(2) }}</span>
                </template>
                <template #label>
                    <span>{{ new Date(payment.payment_date).toLocaleDateString() }}</span>
                    <span v-if="payment.remark" class="remark-text">备注: {{ payment.remark }}</span>
                </template>
            </van-cell>
        </van-list>
        <van-empty v-if="!paymentLoading && paymentHistory.length === 0" description="暂无付款记录" />
      </van-tab>
    </van-tabs>

    <!-- 申报付款对话框 -->
    <van-popup v-model:show="declareDialogVisible" round position="bottom" :style="{ height: '85%' }">
        <van-nav-bar title="付款通知" left-text="返回" @click-left="declareDialogVisible = false" />
        <van-form @submit="onDeclarePayment" style="margin-top: 10px;">
            <van-cell-group inset>
                <van-cell title="当前待付款金额">
                    <template #value>
                        <span style="color: #ee0a24; font-weight: bold;">
                            ¥ {{ parseFloat(financeSummary?.outstanding_balance || 0).toFixed(2) }}
                        </span>
                    </template>
                </van-cell>
                <van-field
                  v-model="paymentForm.amount"
                  type="number"
                  label="付款金额"
                  placeholder="请输入实际付款金额"
                  :rules="[
                      { required: true, message: '金额不能为空' },
                      { validator: amountValidator, message: `付款金额不能超过 ${parseFloat(financeSummary?.outstanding_balance || 0).toFixed(2)}` }
                  ]"
                />
                <van-field
                    v-model="paymentDateText"
                    is-link
                    readonly
                    name="datePicker"
                    label="付款日期"
                    placeholder="点击选择日期"
                    @click="showCalendar = true"
                    :rules="[{ required: true, message: '请选择付款日期' }]"
                />
                <van-field v-model="paymentForm.payment_method" label="付款方式" placeholder="如: 银行转账" />
                <van-field v-model="paymentForm.remark" type="textarea" rows="2" autosize label="备注" placeholder="选填，可填写对应订单号或事由" />
            </van-cell-group>
            <div style="margin: 16px;">
                <van-button round block type="primary" native-type="submit" :loading="submitting">提交</van-button>
            </div>
        </van-form>
        
        <van-calendar
            v-model:show="showCalendar"
            @confirm="onDateConfirm"
            :max-date="maxDate"
        />
    </van-popup>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onActivated } from 'vue';
import { useRouter } from 'vue-router';
import request from '@/utils/request';
import { showFailToast, showSuccessToast } from 'vant';

const router = useRouter();

const financeSummary = ref({});
const completedOrders = ref([]);
const paymentHistory = ref([]);
const activeTab = ref('orders');
const orderLoading = ref(true);
const paymentLoading = ref(true);
const declareDialogVisible = ref(false);
const submitting = ref(false);
const showCalendar = ref(false);
const paymentDateText = ref('');
const maxDate = new Date();

const paymentForm = reactive({
  amount: null,
  payment_date: '',
  payment_method: '银行转账',
  remark: '',
  proof_url: '',
});

const openDeclareDialog = () => {
    const hasPendingPayment = paymentHistory.value.some(p => p.status === '待审核');
    if (hasPendingPayment) {
        showFailToast('您已有一笔待确认的付款，请勿重复提交');
        return;
    }
    const outstanding = parseFloat(financeSummary.value?.outstanding_balance || 0);
    if (outstanding <= 0) {
        showFailToast('当前没有待付款金额');
        return;
    }
    paymentForm.amount = outstanding.toFixed(2);
    setDefaultDate();
    declareDialogVisible.value = true;
};

const amountValidator = (val) => {
    if (!val) return true;
    const outstanding = parseFloat(financeSummary.value?.outstanding_balance || 0);
    return parseFloat(val) <= outstanding;
};

const setDefaultDate = () => {
    const today = new Date();
    onDateConfirm(today);
};

const goBack = () => router.back();

const fetchAllData = async () => {
    orderLoading.value = true;
    paymentLoading.value = true;
    try {
        await Promise.all([fetchFinanceSummary(), fetchCompletedOrders(), fetchPaymentHistory()]);
    } catch (e) {
        console.error("Failed to fetch all finance data:", e);
    }
};

const fetchFinanceSummary = async () => {
  try {
    const res = await request.get('/client/finance/summary');
    financeSummary.value = res.data;
  } catch (error) {
    console.error("Failed to fetch finance summary:", error);
  }
};

const fetchCompletedOrders = async () => {
  orderLoading.value = true;
  try {
    const res = await request.get('/client/orders', { params: { status: '已完成' } });
    completedOrders.value = res.data;
  } catch (error) {
    console.error("Failed to fetch completed orders:", error);
  } finally {
    orderLoading.value = false;
  }
};

const fetchPaymentHistory = async () => {
  paymentLoading.value = true;
  try {
    const res = await request.get('/client/payments');
    paymentHistory.value = res.data;
  } catch(error) {
    console.error("Failed to fetch payment history:", error);
  } finally {
    paymentLoading.value = false;
  }
};

const onDateConfirm = (date) => {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  
  paymentForm.payment_date = `${year}-${month}-${day}`;
  paymentDateText.value = `${year}年${month}月${day}日`;
  showCalendar.value = false;
};

const onDeclarePayment = async () => {
    submitting.value = true;
    try {
        const res = await request.post('/client/payments/declare', paymentForm);
        showSuccessToast(res.message || '申报成功，等待商户确认');
        declareDialogVisible.value = false;
        await fetchAllData(); 
    } catch (error) {
        console.error("申报付款失败:", error);
    } finally {
        submitting.value = false;
    }
};

onMounted(() => {
    fetchAllData();
});

onActivated(() => {
    fetchAllData();
});

const formatDateTime = (isoString) => {
  if (!isoString) return '';
  return new Date(isoString).toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-');
}

const getPaymentStatusType = (statusText) => {
    const map = {
        '待审核': 'primary',
        '已确认': 'success',
        '已驳回': 'danger'
    };
    return map[statusText] || 'default';
}
</script>

<style scoped>
.finance-center-page {
  padding-bottom: 70px;
  background-color: #f7f8fa;
  min-height: 100vh;
}
.finance-board {
  background-color: #fff;
  margin: 10px;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05);
}
.board-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.board-header h3 {
  margin: 0;
  font-size: 16px;
  color: #323233;
}
.statistic-container {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.statistic-row {
  display: flex;
  justify-content: space-around;
  align-items: center;
}
.statistic-item {
  flex: 1;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.statistic-value {
  font-size: 20px;
  font-weight: 500;
  line-height: 1.2;
}
.statistic-label {
  font-size: 12px;
  color: #969799;
}
.text-primary { color: #1989fa; }
.text-success { color: #07c160; }
.text-danger { color: #ee0a24; }
.text-warning { color: #ff976a; }
.payment-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
}
.payment-amount {
    color: #323233;
    font-size: 16px;
    font-weight: 500;
}
.remark-text {
    margin-left: 10px;
    color: #969799;
}
.form-tip {
    font-size: 12px;
    color: #969799;
    margin-left: 8px;
}
</style>