<!-- 登录页面 -->
<template>
  <div class="flex w-full h-screen">
    <LoginLeftView />

    <div class="relative flex-1">
      <AuthTopBar />

      <div class="auth-right-wrap">
        <div class="form">
          <h3 class="title">{{ $t('login.title') }}</h3>
          <p class="sub-title">{{ $t('login.subTitle') }}</p>
          <ElForm
            ref="formRef"
            :model="formData"
            :rules="rules"
            :key="formKey"
            @keyup.enter="handleSubmit"
            style="margin-top: 25px"
          >
            <ElFormItem prop="username">
              <ElInput
                class="custom-height"
                :placeholder="$t('login.placeholder.username')"
                v-model.trim="formData.username"
                autocomplete="username"
              />
            </ElFormItem>
            <ElFormItem prop="password">
              <ElInput
                class="custom-height"
                :placeholder="$t('login.placeholder.password')"
                v-model.trim="formData.password"
                type="password"
                autocomplete="current-password"
                show-password
              />
            </ElFormItem>

            <!-- 推拽验证 -->
            <div class="relative pb-5 mt-6">
              <div
                class="relative z-[2] overflow-hidden select-none rounded-lg border border-transparent tad-300"
                :class="{ '!border-[#FF4E4F]': !isPassing && isClickPass }"
              >
                <ArtDragVerify
                  ref="dragVerify"
                  v-model:value="isPassing"
                  :text="$t('login.sliderText')"
                  textColor="var(--art-gray-700)"
                  :successText="$t('login.sliderSuccessText')"
                  progressBarBg="var(--main-color)"
                  :background="isDark ? '#26272F' : '#F1F1F4'"
                  handlerBg="var(--default-box-color)"
                />
              </div>
              <p
                class="absolute top-0 z-[1] px-px mt-2 text-xs text-[#f56c6c] tad-300"
                :class="{ 'translate-y-10': !isPassing && isClickPass }"
              >
                {{ $t('login.placeholder.slider') }}
              </p>
            </div>

            <div class="flex-cb mt-2 text-sm">
              <ElCheckbox v-model="formData.rememberPassword">{{
                $t('login.rememberPwd')
              }}</ElCheckbox>
              <RouterLink class="text-theme" :to="{ name: 'ForgetPassword' }">{{
                $t('login.forgetPwd')
              }}</RouterLink>
            </div>

            <div style="margin-top: 30px">
              <ElButton
                class="w-full custom-height"
                type="primary"
                @click="handleSubmit"
                :loading="loading"
                v-ripple
              >
                {{ $t('login.btnText') }}
              </ElButton>
            </div>

            <div class="mt-5 text-sm text-gray-600">
              <span>{{ $t('login.noAccount') }}</span>
              <RouterLink class="text-theme" :to="{ name: 'Register' }">{{
                $t('login.register')
              }}</RouterLink>
            </div>
          </ElForm>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import AppConfig from '@/config'
  import { useUserStore } from '@/store/modules/user'
  import { useI18n } from 'vue-i18n'
  import { HttpError } from '@/utils/http/error'
  import { fetchLogin } from '@/api/auth'
  import { ElNotification, type FormInstance, type FormRules } from 'element-plus'
  import { useSettingStore } from '@/store/modules/setting'
  import { prepareRouteInitialization } from '@/router/guards/beforeEach'

  defineOptions({ name: 'Login' })

  const settingStore = useSettingStore()
  const { isDark } = storeToRefs(settingStore)
  const { t, locale } = useI18n()
  const formKey = ref(0)

  // 监听语言切换，重置表单
  watch(locale, () => {
    formKey.value++
  })

  const dragVerify = ref()

  const userStore = useUserStore()
  const router = useRouter()
  const route = useRoute()
  const isPassing = ref(false)
  const isClickPass = ref(false)

  const systemName = AppConfig.systemInfo.name
  const formRef = ref<FormInstance>()

  const formData = reactive({
    username: '',
    password: '',
    rememberPassword: true
  })

  const rules = computed<FormRules>(() => ({
    username: [{ required: true, message: t('login.placeholder.username'), trigger: 'blur' }],
    password: [{ required: true, message: t('login.placeholder.password'), trigger: 'blur' }]
  }))

  const loading = ref(false)

  // 登录
  const handleSubmit = async () => {
    if (!formRef.value) return

    try {
      // 表单验证
      const valid = await formRef.value.validate()
      if (!valid) return

      // 拖拽验证
      if (!isPassing.value) {
        isClickPass.value = true
        return
      }

      // 每次认证都从干净的动态路由状态开始，避免上一次初始化失败影响重试。
      prepareRouteInitialization()
      loading.value = true

      // 登录请求
      const { username, password } = formData

      const session = await fetchLogin({
        userName: username,
        password
      })

      // 验证token
      if (
        !session.token ||
        !Number.isInteger(session.expiresInSeconds) ||
        session.expiresInSeconds < -1
      ) {
        throw new Error('登录响应缺少有效的令牌信息')
      }

      // 存储 token 和登录状态
      userStore.setToken(session.token, session.expiresInSeconds)
      userStore.setLoginStatus(true)

      // 等待权限菜单和动态路由初始化完成后再提示成功。
      const navigationFailure = await router.push(resolveLoginRedirect(route.query.redirect))

      const currentRoute = router.currentRoute.value
      const isAuthRoute = currentRoute.path.startsWith('/auth/')
      const isExceptionRoute = ['Exception403', 'Exception404', 'Exception500'].includes(
        String(currentRoute.name)
      )

      if (navigationFailure || isAuthRoute || isExceptionRoute) {
        throw new Error('登录成功，但管理页面初始化失败，请检查浏览器控制台和后端服务')
      }

      showLoginSuccessNotice()
    } catch (error) {
      // 处理 HttpError
      if (error instanceof HttpError) {
        ElNotification({
          title: t('login.failed.title'),
          type: 'error',
          duration: 3500,
          zIndex: 10000,
          message: error.message
        })
      } else {
        console.error('[Login] Unexpected error:', error)
        ElNotification({
          title: t('login.failed.title'),
          type: 'error',
          duration: 3500,
          zIndex: 10000,
          message: error instanceof Error ? error.message : t('login.failed.message')
        })
      }
    } finally {
      loading.value = false
      resetDragVerify()
    }
  }

  // 重置拖拽验证
  const resetDragVerify = () => {
    dragVerify.value.reset()
  }

  /**
   * 异常页和认证页不能作为登录后的落点，否则会被误判为页面初始化失败。
   */
  const resolveLoginRedirect = (value: unknown): string => {
    if (typeof value !== 'string') {
      return '/'
    }

    const redirect = value.trim()
    const isInternalPath = redirect.startsWith('/') && !redirect.startsWith('//')
    const isInvalidTarget = /^\/(?:auth(?:\/|$)|403(?:\/|$)|404(?:\/|$)|500(?:\/|$))/.test(redirect)

    return isInternalPath && !isInvalidTarget ? redirect : '/'
  }

  // 登录成功提示
  const showLoginSuccessNotice = () => {
    setTimeout(() => {
      ElNotification({
        title: t('login.success.title'),
        type: 'success',
        duration: 2500,
        zIndex: 10000,
        message: `${t('login.success.message')}, ${systemName}!`
      })
    }, 1000)
  }
</script>

<style scoped>
  @import './style.css';
</style>
