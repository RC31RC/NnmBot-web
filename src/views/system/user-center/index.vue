<!-- 个人中心页面 -->
<template>
  <div class="w-full min-h-full p-0 bg-transparent border-none shadow-none">
    <div class="profile-grid">
      <div class="art-card-sm relative p-9 pb-6 overflow-hidden text-center">
        <div
          class="absolute top-0 left-0 w-full h-50 bg-cover bg-center"
          :style="cardBackgroundStyle"
          aria-hidden="true"
        />
        <ElAvatar
          class="relative z-10 mt-30 mx-auto border-2 border-white"
          :size="80"
          :src="media.avatar || undefined"
          >{{ displayName.slice(0, 1) }}</ElAvatar
        >
        <h2 class="mt-5 text-xl font-normal break-words">{{ displayName }}</h2>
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
        <div v-if="userStore.info.roles?.length" class="mt-7.5 flex flex-wrap justify-center gap-2">
          <ElTag v-for="role in userStore.info.roles" :key="role" type="info" effect="plain">
            {{ role }}
          </ElTag>
        </div>
      </div>
      <section class="art-card-sm" v-loading="loading">
        <h1 class="p-4 text-xl font-normal border-b border-g-300">基本设置</h1>
        <ElForm ref="profileFormRef" :model="form" :rules="rules" class="p-5" label-position="top">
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
            <ElButton
              type="primary"
              :loading="saving"
              :disabled="!profile || savingMedia || loading"
              @click="edit"
            >
              {{ isEdit ? '保存' : '编辑' }}
            </ElButton>
          </div>
        </ElForm>
      </section>

      <section class="art-card-sm">
        <h2 class="p-4 text-xl font-normal border-b border-g-300">个人形象</h2>
        <div class="p-5">
          <div v-for="item in imageFields" :key="item.field" class="media-row">
            <ElAvatar v-if="item.field === 'avatar'" :size="58" :src="media.avatar || undefined">
              {{ displayName.slice(0, 1) }}
            </ElAvatar>
            <img
              v-else
              class="cover-thumb"
              :src="media.cardBackground || cardBackgroundFallback"
              alt="主页背景预览"
            />
            <div>
              <p
                >{{ item.name }} <small class="text-g-600">不超过 {{ item.limit }} MB</small></p
              >
              <input
                type="file"
                class="hidden"
                :id="item.field"
                :aria-label="item.name"
                accept="image/png,image/jpeg,image/webp,image/gif"
                :disabled="mediaBusy"
                @change="handleMediaChange($event, item)"
              />
              <ElButton link type="primary" :disabled="mediaBusy" @click="selectImage(item.field)">
                <ArtSvgIcon icon="ri:upload-2-line" class="mr-1" />上传{{ item.name }}
              </ElButton>
              <ElButton
                v-if="media[item.field]"
                link
                :disabled="mediaBusy"
                @click="media[item.field] = ''"
                >恢复默认</ElButton
              >
            </div>
          </div>
          <p class="text-sm text-g-600 mt-3">支持 PNG、JPEG、WebP 和 GIF，可在上方预览。</p>
          <div class="flex justify-end mt-5">
            <ElButton :disabled="mediaBusy || !mediaDirty" @click="resetMedia">撤销</ElButton>
            <ElButton
              type="primary"
              :loading="savingMedia"
              :disabled="mediaBusy || !mediaDirty"
              @click="saveMedia"
              >保存图片</ElButton
            >
          </div>
        </div>
      </section>
      <section class="art-card-sm">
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
  const imageFields = [
    { field: 'avatar', name: '头像', limit: 2 },
    { field: 'cardBackground', name: '主页背景', limit: 4 }
  ] as const
  type ImageField = (typeof imageFields)[number]
  const media = reactive({ avatar: '', cardBackground: '' })
  const savingMedia = ref(false)
  const readingMedia = ref(false)
  const loading = ref(false)
  const isEdit = ref(false)
  const saving = ref(false)
  const isEditPwd = ref(false)
  const savingPassword = ref(false)
  const pwdForm = reactive({ current: '', next: '', confirm: '' })
  const genderOptions = ['男', '女', '未知']
  const form = reactive({ nickName: '', email: '', phone: '', gender: '' })
  const mediaBusy = computed(
    () => !profile.value || loading.value || readingMedia.value || savingMedia.value || saving.value
  )
  const mediaDirty = computed(() =>
    imageFields.some(({ field }) => media[field] !== (profile.value?.[field] ?? ''))
  )
  const rules: FormRules = {
    email: [{ type: 'email', message: '请输入正确的邮箱地址', trigger: 'blur' }]
  }
  const cardBackgroundStyle = computed(() => ({
    backgroundImage: `url("${media.cardBackground || cardBackgroundFallback}")`
  }))

  const details = (data: Api.SystemManage.UserProfile) => ({
    nickName: data.nickName ?? '',
    email: data.email ?? '',
    phone: data.phone ?? '',
    gender: data.gender ?? ''
  })
  const images = (data: Api.SystemManage.UserProfile) => ({
    avatar: data.avatar ?? '',
    cardBackground: data.cardBackground ?? ''
  })
  const resetMedia = () => {
    if (profile.value) Object.assign(media, images(profile.value))
  }
  const selectImage = (field: ImageField['field']) => document.getElementById(field)?.click()
  const handleMediaChange = (event: Event, { field, name, limit }: ImageField) => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file || mediaBusy.value) return
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      ElMessage.warning('仅支持 PNG、JPEG、WebP 或 GIF 图片')
      return
    }
    if (file.size > limit * 1024 * 1024) {
      ElMessage.warning(name + '不能超过 ' + limit + ' MB')
      return
    }
    readingMedia.value = true
    const reader = new FileReader()
    reader.onloadend = async () => {
      try {
        const image = new Image()
        image.src = typeof reader.result === 'string' ? reader.result : ''
        await image.decode()
        media[field] = image.src
      } catch {
        ElMessage.error('图片读取失败，请重新选择')
      } finally {
        readingMedia.value = false
      }
    }
    reader.readAsDataURL(file)
  }

  // 更新接口接收完整资料。另一张卡片只取已保存的值，避免相互提交草稿。
  const saveProfile = async (fields: Api.SystemManage.UserProfileFields) => {
    const data = await updateUserProfile(fields)
    profile.value = data
    Object.assign(userStore.info, {
      userName: data.nickName || data.username,
      email: data.email || '',
      avatar: data.avatar || undefined
    })
    return data
  }
  const saveMedia = async () => {
    if (!profile.value || mediaBusy.value || !mediaDirty.value) return
    savingMedia.value = true
    try {
      await saveProfile({ ...details(profile.value), ...media })
      resetMedia()
      ElMessage.success('图片已保存')
    } catch {
      // 保留预览，允许重试。
    } finally {
      savingMedia.value = false
    }
  }

  const loadProfile = async () => {
    if (
      loading.value ||
      saving.value ||
      savingMedia.value ||
      readingMedia.value ||
      mediaDirty.value
    )
      return
    loading.value = true
    try {
      const data = await fetchUserProfile()
      profile.value = data
      if (!isEdit.value) Object.assign(form, details(data))
      resetMedia()
    } catch {
      // 请求层已经显示错误，可通过刷新状态重试。
    } finally {
      loading.value = false
    }
  }
  useRouteDataLoader(loadProfile)

  const cancelEditing = () => {
    if (profile.value) Object.assign(form, details(profile.value))
    profileFormRef.value?.clearValidate()
    isEdit.value = false
  }

  const edit = async () => {
    if (!isEdit.value) {
      isEdit.value = true
      return
    }
    if (!(await profileFormRef.value?.validate().catch(() => false))) return
    if (!profile.value || saving.value || savingMedia.value || loading.value) return
    saving.value = true
    try {
      const data = await saveProfile({ ...form, ...images(profile.value) })
      Object.assign(form, details(data))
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

<style scoped lang="scss">
  .profile-grid {
    display: grid;
    grid-template-columns: minmax(310px, 26%) minmax(0, 1fr);
    gap: 20px;
    margin-block: 10px 20px;

    > * {
      min-width: 0;
    }
  }

  .media-row {
    display: grid;
    grid-template-columns: 66px 1fr;
    gap: 12px;
    align-items: center;
    padding: 12px 0;

    + .media-row {
      border-top: 1px solid var(--el-border-color-lighter);
    }

    p {
      margin-bottom: 6px;
    }

    small {
      margin-left: 4px;
    }
  }

  .cover-thumb {
    width: 66px;
    height: 46px;
    object-fit: cover;
    border-radius: 8px;
  }

  @media (width <= 900px) {
    .profile-grid {
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
    }
  }
</style>
