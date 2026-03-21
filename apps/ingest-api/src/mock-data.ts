import type {
  FormSummary,
  IssueSummary,
  OverviewMetrics,
  ProjectSummary,
  ReplaySummary,
} from '@monitor/shared';

export const projects: ProjectSummary[] = [
  {
    id: 'project_web_store',
    name: 'web-store',
    envs: ['staging', 'prod'],
    sampleRate: 1,
    replaySampleRate: 0.1,
  },
];

export const overview: OverviewMetrics = {
  errors24h: 1284,
  affectedUsers: 276,
  replaySessions: 94,
  formSuccessRate: 0.934,
  lcpP75: '2.1s',
  apiFailureRate: '1.8%',
  stabilityTrend: [
    { date: '03-15', errorCount: 12, performanceCount: 4, timeoutCount: 2 },
    { date: '03-16', errorCount: 15, performanceCount: 5, timeoutCount: 3 },
    { date: '03-17', errorCount: 10, performanceCount: 3, timeoutCount: 1 },
    { date: '03-18', errorCount: 20, performanceCount: 6, timeoutCount: 4 },
    { date: '03-19', errorCount: 16, performanceCount: 5, timeoutCount: 2 },
    { date: '03-20', errorCount: 11, performanceCount: 4, timeoutCount: 2 },
    { date: '03-21', errorCount: 18, performanceCount: 6, timeoutCount: 3 },
  ],
};

export const issues: IssueSummary[] = [
  {
    id: 'issue_checkout_chunk',
    title: 'ChunkLoadError: Loading chunk 512 failed',
    page: '支付页',
    count: 209,
    level: 'P1',
    fingerprint: '4b4c-cde1-0a12',
    environment: 'prod',
    browser: 'Chrome 134',
    lastSeenAt: '2026-03-21 14:38',
    status: 'open',
    assignee: 'lang',
    isRegression: false,
    similarCount: 2,
  },
  {
    id: 'issue_cart_type_error',
    title: 'TypeError: Cannot read properties of undefined',
    page: '购物车',
    count: 348,
    level: 'P1',
    fingerprint: '9a17-e0b4-3ca1',
    environment: 'prod',
    browser: 'Safari 18',
    lastSeenAt: '2026-03-21 14:26',
    status: 'open',
    assignee: null,
    isRegression: false,
    similarCount: 1,
  },
  {
    id: 'issue_login_timeout',
    title: 'NetworkTimeout: login request exceeded 10s',
    page: '登录页',
    count: 164,
    level: 'P2',
    fingerprint: '1c95-bda3-89fd',
    environment: 'prod',
    browser: 'Edge 133',
    lastSeenAt: '2026-03-21 13:58',
    status: 'resolved',
    assignee: 'ops',
    isRegression: true,
    similarCount: 3,
  },
];

export const replays: ReplaySummary[] = [
  {
    id: 'replay_001',
    sessionId: 'session_98d2a4',
    userLabel: 'user_1024',
    page: '支付页',
    duration: '01:26',
    occurredAt: '2026-03-21 14:14',
    highlight: '支付请求超时后触发 CheckoutError',
  },
  {
    id: 'replay_002',
    sessionId: 'session_a1bc7d',
    userLabel: 'guest_784',
    page: '地址页',
    duration: '00:48',
    occurredAt: '2026-03-21 12:42',
    highlight: '地址表单多次校验失败后放弃提交',
  },
];

export const forms: FormSummary[] = [
  {
    formId: 'checkout-form',
    submits: 2340,
    successRate: '93.4%',
    abandonRate: '4.7%',
    topErrorField: 'cardNumber',
  },
  {
    formId: 'login-form',
    submits: 4821,
    successRate: '98.1%',
    abandonRate: '1.2%',
    topErrorField: 'captcha',
  },
  {
    formId: 'address-form',
    submits: 1402,
    successRate: '88.2%',
    abandonRate: '8.6%',
    topErrorField: 'postalCode',
  },
];
