<!-- 个人中心页面 -->
<template>
  <div class="w-full min-h-full p-0 bg-transparent border-none shadow-none">
    <div class="relative flex-b items-start mt-2.5 max-md:block max-md:mt-1">
      <div class="w-96 shrink-0 mr-5 max-md:w-full max-md:mr-0">
        <div class="art-card-sm relative p-9 pb-6 overflow-hidden text-center">
          <div
            class="absolute top-0 left-0 w-full h-50 bg-cover bg-center"
            :style="cardBackgroundStyle"
            aria-hidden="true"
          />
          <ElAvatar
            class="relative z-10 mt-30 mx-auto border-2 border-white"
            :size="80"
            :src="form.avatar || undefined"
            >{{ displayName.slice(0, 1) }}</ElAvatar
          >
          <h2 class="mt-5 text-xl font-normal break-words">{{ displayName }}</h2>
          <div v-if="isEdit" class="relative z-10 mt-3 flex justify-center gap-2">
            <ElButton size="small" @click="avatarInput?.click()">更换头像</ElButton>
            <ElButton size="small" @click="cardBackgroundInput?.click()">更换背景</ElButton>
            <input
              ref="avatarInput"
              class="hidden"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              @change="handleMediaChange($event, 'avatar')"
            />
            <input
              ref="cardBackgroundInput"
              class="hidden"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              @change="handleMediaChange($event, 'cardBackground')"
            />
          </div>
          <div class="mt-7.5 text-left space-y-2 break-words">
            <div v-if="profile?.email">
              <ArtSvgIcon icon="ri:mail-line" class="text-g-700" />
              <span class="ml-2 text-sm">{{ profile.email }}</span>
            </div>
            <div v-if="profile?.phone">
              <ArtSvgIcon icon="ri:phone-line" class="text-g-700" />
              <span class="ml-2 text-sm">{{ profile.phone }}</span>
            </div>
          </div>
          <div
            v-if="userStore.info.roles?.length"
            class="mt-7.5 flex flex-wrap justify-center gap-2"
          >
            <ElTag v-for="role in userStore.info.roles" :key="role" type="info" effect="plain">
              {{ role }}
            </ElTag>
          </div>
        </div>
      </div>

      <div class="flex-1 min-w-0 max-md:w-full max-md:mt-3.5">
        <section class="art-card-sm" v-loading="loading">
          <h1 class="p-4 text-xl font-normal border-b border-g-300">基本设置</h1>
          <ElForm
            ref="profileFormRef"
            :model="form"
            :rules="rules"
            class="p-5"
            label-position="top"
          >
            <div class="grid grid-cols-2 gap-x-5 max-sm:grid-cols-1">
              <ElFormItem label="登录账号">
                <ElInput :model-value="profile?.username" disabled />
              </ElFormItem>
              <ElFormItem label="QQ 号">
                <ElInput :model-value="profile?.qqNumber" placeholder="由用户管理配置" disabled />
              </ElFormItem>
              <ElFormItem label="昵称" prop="nickName">
                <ElInput v-model="form.nickName" maxlength="100" :disabled="!isEdit" />
              </ElFormItem>
              <ElFormItem label="性别" prop="gender">
                <ElSelect v-model="form.gender" clearable :disabled="!isEdit" placeholder="未填写">
                  <ElOption
                    v-for="option in genderOptions"
                    :key="option"
                    :label="option"
                    :value="option"
                  />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="邮箱" prop="email">
                <ElInput v-model="form.email" maxlength="120" :disabled="!isEdit" />
              </ElFormItem>
              <ElFormItem label="手机" prop="phone">
                <ElInput v-model="form.phone" maxlength="30" :disabled="!isEdit" />
              </ElFormItem>
            </div>
            <div class="flex justify-end gap-2">
              <ElButton v-if="isEdit" :disabled="saving" @click="cancelEditing">取消</ElButton>
              <ElButton type="primary" :loading="saving" :disabled="!profile" @click="edit">
                {{ isEdit ? '保存' : '编辑' }}
              </ElButton>
            </div>
          </ElForm>
        </section>

        <section class="art-card-sm my-5">
          <h2 class="p-4 text-xl font-normal border-b border-g-300">更改密码</h2>
          <ElForm :model="pwdForm" class="p-5" label-position="top">
            <ElFormItem label="当前密码">
              <ElInput
                v-model="pwdForm.current"
                type="password"
                autocomplete="current-password"
                :disabled="!isEditPwd"
                show-password
              />
            </ElFormItem>
            <ElFormItem label="新密码">
              <ElInput
                v-model="pwdForm.next"
                type="password"
                autocomplete="new-password"
                :disabled="!isEditPwd"
                show-password
              />
            </ElFormItem>
            <ElFormItem label="确认新密码">
              <ElInput
                v-model="pwdForm.confirm"
                type="password"
                autocomplete="new-password"
                :disabled="!isEditPwd"
                show-password
              />
            </ElFormItem>
            <div class="flex justify-end gap-2">
              <ElButton v-if="isEditPwd" :disabled="savingPassword" @click="resetPassword"
                >取消</ElButton
              >
              <ElButton
                type="primary"
                :loading="savingPassword"
                :disabled="!profile"
                @click="editPassword"
              >
                {{ isEditPwd ? '保存并重新登录' : '编辑' }}
              </ElButton>
            </div>
          </ElForm>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { useUserStore } from '@/store/modules/user'
  import { fetchUserProfile, updateOwnPassword, updateUserProfile } from '@/api/user-profile'
  import { useRouteDataLoader } from '@/hooks/core/useRouteDataLoader'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import cardBackgroundFallback from '@imgs/user/bg.webp'

  defineOptions({ name: 'UserCenter' })

  const userStore = useUserStore()
  const profile = ref<Api.SystemManage.UserProfile>()
  const displayName = computed(() => profile.value?.nickName || userStore.info.userName || '')
  const profileFormRef = ref<FormInstance>()
  const avatarInput = ref<HTMLInputElement>()
  const cardBackgroundInput = ref<HTMLInputElement>()
  const loading = ref(false)
  const isEdit = ref(false)
  const saving = ref(false)
  const isEditPwd = ref(false)
  const savingPassword = ref(false)
  const pwdForm = reactive({ current: '', next: '', confirm: '' })
  const genderOptions = ['男', '女', '未知']
  const form = reactive<Api.SystemManage.UserProfileFields>({
    nickName: '',
    email: '',
    phone: '',
    gender: '',
    avatar: '',
    cardBackground: ''
  })
  const rules: FormRules = {
    email: [{ type: 'email', message: '请输入正确的邮箱地址', trigger: 'blur' }]
  }
  const cardBackgroundStyle = computed(() => ({
    backgroundImage: `url("${form.cardBackground || profile.value?.cardBackground || cardBackgroundFallback}")`
  }))

  const fillForm = (data: Api.SystemManage.UserProfile) => {
    form.nickName = data.nickName ?? ''
    form.email = data.email ?? ''
    form.phone = data.phone ?? ''
    form.gender = data.gender ?? ''
    form.avatar = data.avatar ?? ''
    form.cardBackground = data.cardBackground ?? ''
  }

  const handleMediaChange = (event: Event, field: 'avatar' | 'cardBackground') => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    const maxBytes = field === 'avatar' ? 2 * 1024 * 1024 : 4 * 1024 * 1024
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
    if (!allowed.includes(file.type)) {
      ElMessage.warning('仅支持 PNG、JPEG、WebP 或 GIF 图片')
      return
    }
    if (file.size > maxBytes) {
      ElMessage.warning(field === 'avatar' ? '头像不能超过 2MB' : '名片背景不能超过 4MB')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const value = typeof reader.result === 'string' ? reader.result : ''
      if (field === 'avatar') form.avatar = value
      else form.cardBackground = value
    }
    reader.onerror = () => ElMessage.error('图片读取失败，请重新选择')
    reader.readAsDataURL(file)
  }

  const loadProfile = async () => {
    if (loading.value) return
    loading.value = true
    try {
      const data = await fetchUserProfile()
      profile.value = data
      if (!isEdit.value) fillForm(data)
    } catch {
      // 请求层已经显示错误，可通过刷新状态重试。
    } finally {
      loading.value = false
    }
  }
  useRouteDataLoader(loadProfile)

  const cancelEditing = () => {
    if (profile.value) fillForm(profile.value)
    profileFormRef.value?.clearValidate()
    isEdit.value = false
  }

  const edit = async () => {
    if (!isEdit.value) {
      isEdit.value = true
      return
    }
    if (saving.value || !(await profileFormRef.value?.validate().catch(() => false))) return
    saving.value = true
    try {
      const data = await updateUserProfile(form)
      profile.value = data
      fillForm(data)
      Object.assign(userStore.info, {
        userName: data.nickName || data.username,
        email: data.email || '',
        avatar: data.avatar || undefined
      })
      isEdit.value = false
      ElMessage.success('资料已保存')
    } catch {
      // 保留尚未保存的输入。
    } finally {
      saving.value = false
    }
  }

  const resetPassword = () => {
    Object.assign(pwdForm, { current: '', next: '', confirm: '' })
    isEditPwd.value = false
  }

  const editPassword = async () => {
    if (!isEditPwd.value) {
      isEditPwd.value = true
      return
    }
    if (savingPassword.value) return
    if (
      !pwdForm.current ||
      pwdForm.next.length < 6 ||
      new TextEncoder().encode(pwdForm.next).length > 72
    ) {
      ElMessage.warning('请输入当前密码，新密码至少 6 位且不超过 72 个 UTF-8 字节')
      return
    }
    if (pwdForm.confirm !== pwdForm.next) {
      ElMessage.warning('两次输入的新密码不一致')
      return
    }
    savingPassword.value = true
    try {
      await updateOwnPassword(pwdForm.current, pwdForm.next)
      resetPassword()
      ElMessage.success('密码已更新，请重新登录')
      userStore.logOut()
    } catch {
      // 请求层已经显示错误。
    } finally {
      savingPassword.value = false
    }
  }
</script>
