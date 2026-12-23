import type { Component } from 'vue'
import type { RouteRecordRaw } from 'vue-router'

import AdminLayout from '@/layouts/AdminLayout.vue'
import AuthLayout from '@/layouts/AuthLayout.vue'
import UserCenterLayout from '@/layouts/UserCenterLayout.vue'
import UserLayout from '@/layouts/UserLayout.vue'
import ForbiddenView from '@/views/auth/ForbiddenView.vue'
import LoginView from '@/views/auth/LoginView.vue'
import RegisterView from '@/views/auth/RegisterView.vue'
import CouponCreateView from '@/views/admin/coupons/CouponCreateView.vue'
import CouponListAdminView from '@/views/admin/coupons/CouponListAdminView.vue'
import CourseListAdminView from '@/views/admin/courses/CourseListAdminView.vue'
import CourseWorkspaceView from '@/views/admin/courses/CourseWorkspaceView.vue'
import GroupBuyAdminView from '@/views/admin/promotions/GroupBuyAdminView.vue'
import PromotionFormView from '@/views/admin/promotions/PromotionFormView.vue'
import SeckillAdminView from '@/views/admin/promotions/SeckillAdminView.vue'
import ExamCreateView from '@/views/admin/exams/ExamCreateView.vue'
import ExamDetailAdminView from '@/views/admin/exams/ExamDetailAdminView.vue'
import ExamListAdminView from '@/views/admin/exams/ExamListAdminView.vue'
import QuestionCreateView from '@/views/admin/exams/QuestionCreateView.vue'
import QuestionListView from '@/views/admin/exams/QuestionListView.vue'
import BlockedWordsAdminView from '@/views/admin/community/BlockedWordsAdminView.vue'
import AdminDashboardView from '@/views/admin/AdminDashboardView.vue'
import CouponsView from '@/views/user-center/CouponsView.vue'
import FavoritesView from '@/views/user-center/FavoritesView.vue'
import OrdersView from '@/views/user-center/OrdersView.vue'
import PasswordView from '@/views/user-center/PasswordView.vue'
import ProfileView from '@/views/user-center/ProfileView.vue'
import StudyRecordsView from '@/views/user-center/StudyRecordsView.vue'
import ExamRecordsView from '@/views/user-center/ExamRecordsView.vue'
import UserCenterHomeView from '@/views/user-center/UserCenterHomeView.vue'
import MyPostsView from '@/views/user-center/MyPostsView.vue'
import CheckoutView from '@/views/user/CheckoutView.vue'
import CourseDetailView from '@/views/user/CourseDetailView.vue'
import CourseListView from '@/views/user/CourseListView.vue'
import CourseLearningView from '@/views/user/CourseLearningView.vue'
import GroupBuyDetailView from '@/views/user/GroupBuyDetailView.vue'
import GroupBuyListView from '@/views/user/GroupBuyListView.vue'
import HomeView from '@/views/user/HomeView.vue'
import PaymentSuccessView from '@/views/user/PaymentSuccessView.vue'
import SeckillDetailView from '@/views/user/SeckillDetailView.vue'
import SeckillListView from '@/views/user/SeckillListView.vue'
import ExamDetailView from '@/views/user/ExamDetailView.vue'
import ExamListView from '@/views/user/ExamListView.vue'
import ExamTakingView from '@/views/user/ExamTakingView.vue'
import CommunityCreateView from '@/views/user/CommunityCreateView.vue'
import CommunityDetailView from '@/views/user/CommunityDetailView.vue'
import CommunityListView from '@/views/user/CommunityListView.vue'

const userRoutes: RouteRecordRaw[] = [
  { path: '', name: 'home', component: HomeView, meta: { title: '知序课堂' } },
  { path: 'courses', name: 'courses', component: CourseListView, meta: { title: '课程列表' } },
  {
    path: 'courses/:id',
    name: 'course-detail',
    component: CourseDetailView,
    meta: { title: '课程详情' },
  },
  {
    path: 'courses/:id/learn',
    name: 'course-learn',
    component: CourseLearningView,
    meta: { title: '课程学习', requiresAuth: true, roles: ['user'] },
  },
  { path: 'group-buys', name: 'group-buys', component: GroupBuyListView, meta: { title: '拼团课程' } },
  { path: 'group-buys/:id', name: 'group-buy-detail', component: GroupBuyDetailView, meta: { title: '拼团详情' } },
  { path: 'seckills', name: 'seckills', component: SeckillListView, meta: { title: '秒杀课程' } },
  { path: 'seckills/:id', name: 'seckill-detail', component: SeckillDetailView, meta: { title: '秒杀详情' } },
  { path: 'exams', name: 'exams', component: ExamListView, meta: { title: '考试列表' } },
  { path: 'exams/:id', name: 'exam-detail', component: ExamDetailView, meta: { title: '考试详情' } },
  { path: 'exams/:id/take', name: 'exam-take', component: ExamTakingView, meta: { title: '在线答题', requiresAuth: true, roles: ['user'] } },
  { path: 'community', name: 'community', component: CommunityListView, meta: { title: '学习社区' } },
  { path: 'community/create', name: 'community-create', component: CommunityCreateView, meta: { title: '发布帖子', requiresAuth: true, roles: ['user'] } },
  { path: 'community/:id', name: 'community-detail', component: CommunityDetailView, meta: { title: '帖子详情' } },
  {
    path: 'checkout/:courseId',
    name: 'checkout',
    component: CheckoutView,
    meta: { title: '确认订单', requiresAuth: true, roles: ['user'] },
  },
  {
    path: 'payment/success',
    name: 'payment-success',
    component: PaymentSuccessView,
    meta: { title: '支付结果', requiresAuth: true, roles: ['user'] },
  },
]

const userCenterRoutes: RouteRecordRaw[] = [
  { path: '', name: 'user-overview', component: UserCenterHomeView, meta: { title: '用户中心' } },
  { path: 'study-records', name: 'user-study-records', component: StudyRecordsView, meta: { title: '学习记录' } },
  { path: 'orders', name: 'user-orders', component: OrdersView, meta: { title: '购买记录' } },
  { path: 'exams', name: 'user-exams', component: ExamRecordsView, meta: { title: '我的考试' } },
  { path: 'posts', name: 'user-posts', component: MyPostsView, meta: { title: '我的帖子' } },
  { path: 'coupons', name: 'user-coupons', component: CouponsView, meta: { title: '我的优惠券' } },
  { path: 'favorites', name: 'user-favorites', component: FavoritesView, meta: { title: '我的收藏' } },
  { path: 'profile', name: 'user-profile', component: ProfileView, meta: { title: '修改资料' } },
  { path: 'password', name: 'user-password', component: PasswordView, meta: { title: '修改密码' } },
]

const adminRoutes: RouteRecordRaw[] = [
  { path: '', name: 'admin-overview', component: AdminDashboardView, meta: { title: '管理首页' } },
  {
    path: 'courses',
    name: 'admin-courses',
    component: CourseListAdminView,
    meta: { title: '课程列表' },
  },
  {
    path: 'courses/create',
    name: 'admin-course-create',
    component: CourseWorkspaceView,
    meta: { title: '创建课程' },
  },
  {
    path: 'courses/:id',
    name: 'admin-course-detail',
    component: CourseWorkspaceView,
    meta: { title: '课程详情' },
  },
  { path: 'group-buys', name: 'admin-group-buys', component: GroupBuyAdminView, meta: { title: '拼团列表' } },
  { path: 'group-buys/create', name: 'admin-group-buy-create', component: PromotionFormView, props: { type: 'group-buy' }, meta: { title: '创建拼团活动' } },
  { path: 'group-buys/:id/edit', name: 'admin-group-buy-edit', component: PromotionFormView, props: { type: 'group-buy' }, meta: { title: '编辑拼团活动' } },
  { path: 'seckills', name: 'admin-seckills', component: SeckillAdminView, meta: { title: '秒杀列表' } },
  { path: 'seckills/create', name: 'admin-seckill-create', component: PromotionFormView, props: { type: 'seckill' }, meta: { title: '创建秒杀活动' } },
  { path: 'seckills/:id/edit', name: 'admin-seckill-edit', component: PromotionFormView, props: { type: 'seckill' }, meta: { title: '编辑秒杀活动' } },
  { path: 'questions', name: 'admin-questions', component: QuestionListView, meta: { title: '题库' } },
  { path: 'questions/create', name: 'admin-question-create', component: QuestionCreateView, meta: { title: '创建题目' } },
  { path: 'questions/:id/edit', name: 'admin-question-edit', component: QuestionCreateView, meta: { title: '编辑题目' } },
  { path: 'exams', name: 'admin-exams', component: ExamListAdminView, meta: { title: '考试列表' } },
  { path: 'exams/create', name: 'admin-exam-create', component: ExamCreateView, meta: { title: '创建考试' } },
  { path: 'exams/:id/edit', name: 'admin-exam-edit', component: ExamCreateView, meta: { title: '编辑考试' } },
  { path: 'exams/:id', name: 'admin-exam-detail', component: ExamDetailAdminView, meta: { title: '考试详情' } },
  { path: 'blocked-words', name: 'admin-blocked-words', component: BlockedWordsAdminView, meta: { title: '屏蔽词' } },
  { path: 'coupons', name: 'admin-coupons', component: CouponListAdminView, meta: { title: '优惠券' } },
  { path: 'coupons/create', name: 'admin-coupon-create', component: CouponCreateView, meta: { title: '创建优惠券' } },
  { path: 'coupons/:id/edit', name: 'admin-coupon-edit', component: CouponCreateView, meta: { title: '编辑优惠券' } },
]

const authRoute = (
  path: string,
  name: string,
  title: string,
  component: Component,
): RouteRecordRaw => ({
  path,
  component: AuthLayout,
  children: [{ path: '', name, component, meta: { title } }],
})

export const routes: RouteRecordRaw[] = [
  authRoute('/login', 'login', '登录', LoginView),
  authRoute('/register', 'register', '注册', RegisterView),
  authRoute('/admin/login', 'admin-login', '管理员登录', LoginView),
  authRoute('/403', 'forbidden', '无权访问', ForbiddenView),
  {
    path: '/user',
    component: UserCenterLayout,
    meta: { requiresAuth: true, roles: ['user'] },
    children: userCenterRoutes,
  },
  {
    path: '/admin',
    component: AdminLayout,
    meta: { requiresAuth: true, roles: ['admin'] },
    children: adminRoutes,
  },
  {
    path: '/',
    component: UserLayout,
    children: userRoutes,
  },
]
