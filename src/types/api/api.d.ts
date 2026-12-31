/**
 * API 接口类型定义模块
 *
 * 提供所有后端接口的类型定义
 *
 * ## 主要功能
 *
 * - 通用类型（分页参数、响应结构等）
 * - 认证类型（登录、用户信息等）
 * - 系统管理类型（用户、角色等）
 * - 全局命名空间声明
 *
 * ## 使用场景
 *
 * - API 请求参数类型约束
 * - API 响应数据类型定义
 * - 接口文档类型同步
 *
 * ## 注意事项
 *
 * - 在 .vue 文件使用需要在 eslint.config.mjs 中配置 globals: { Api: 'readonly' }
 * - 使用全局命名空间，无需导入即可使用
 *
 * ## 使用方式
 *
 * ```typescript
 * const params: Api.Auth.LoginParams = { userName: 'admin', password: '123456', rememberMe: false }
 * const response: Api.Auth.UserInfo = await fetchUserInfo()
 * ```
 *
 * @module types/api/api
 * @author Art Design Pro Team
 */

declare namespace Api {
  /** 通用类型 */
  namespace Common {
    /** 分页参数 */
    interface PaginationParams {
      /** 当前页码 */
      current: number
      /** 每页条数 */
      size: number
      /** 总条数 */
      total: number
    }

    /** 通用搜索参数 */
    type CommonSearchParams = Pick<PaginationParams, 'current' | 'size'>

    /** 分页响应基础结构 */
    interface PaginatedResponse<T = any> {
      records: T[]
      current: number
      size: number
      total: number
    }

    /** 启用状态 */
    type EnableStatus = '1' | '2'
  }

  /** 认证类型 */
  namespace Auth {
    /** 登录参数 */
    interface LoginParams {
      userName: string
      password: string
      rememberMe: boolean
    }

    /** 登录响应 */
    interface LoginResponse {
      sessionId: string
      token: string
      expiresInSeconds: number
    }

    /** 用户信息 */
    interface UserInfo {
      buttons: string[]
      roles: string[]
      userId: number
      userName: string
      email: string
      avatar?: string
    }
  }

  /** 系统管理类型 */
  namespace SystemManage {
    interface UserProfileFields {
      nickName: string
      email: string
      phone: string
      gender: string
      avatar: string
      cardBackground: string
    }

    interface UserProfile {
      username: string
      avatar: string | null
      cardBackground: string | null
      nickName: string | null
      email: string | null
      phone: string | null
      gender: string | null
      qqNumber: string | null
    }

    /** 用户列表 */
    type UserList = Api.Common.PaginatedResponse<UserListItem>

    /** 用户列表项 */
    interface UserListItem {
      id: number
      status: string
      userName: string
      userGender: string
      nickName: string
      userPhone: string
      userEmail: string
      qqNumber: string | null
      userRoles: string[]
      manageable: boolean
      createBy: string
      createTime: string
      updateBy: string
      updateTime: string
    }

    /** 用户新增或修改参数 */
    interface UserSaveRequest {
      userName: string
      password?: string
      nickName?: string
      userPhone?: string
      userEmail?: string
      userGender?: string
      qqNumber?: string
      enabled: boolean
      roleCodes: string[]
    }

    /** 用户搜索参数 */
    type UserSearchParams = Partial<
      Pick<UserListItem, 'userName' | 'userGender' | 'userPhone' | 'userEmail' | 'status'> &
        Api.Common.CommonSearchParams
    >

    /** 角色列表 */
    type RoleList = Api.Common.PaginatedResponse<RoleListItem>

    /** 角色列表项 */
    interface RoleListItem {
      roleId: number
      roleName: string
      roleCode: string
      description: string
      matchType: 'EXACT' | 'PREFIX' | null
      enabled: boolean
      dataScope: 'ALL' | 'SELF'
      authorityLevel: number
      manageable: boolean
      assignable: boolean
      createTime: string
    }

    /** 角色新增或修改参数 */
    interface RoleSaveRequest {
      roleName: string
      roleCode: string
      description?: string
      enabled: boolean
      dataScope: 'ALL' | 'SELF'
      authorityLevel?: number
    }

    /** 角色搜索参数 */
    type RoleSearchParams = Partial<
      Pick<RoleListItem, 'roleName' | 'roleCode'> & Api.Common.CommonSearchParams
    >

    interface AuthItem {
      id: number
      title: string
      authMark: string
      enabled: boolean
    }

    interface MenuItem {
      id: number
      parentId?: number
      path: string
      name: string
      component?: string
      meta: {
        title: string
        icon?: string
        keepAlive?: boolean
        sort?: number
        isEnable?: boolean
        isHide?: boolean
        authList?: AuthItem[]
      }
      children?: MenuItem[]
    }

    interface RoleGrantRequest {
      menuIds: number[]
      permissionIds: number[]
    }

    interface RoleGrantResponse extends RoleGrantRequest {
      menuTree: MenuItem[]
    }

    interface MenuSaveRequest {
      parentId?: number
      name: string
      path: string
      component?: string
      title: string
      icon?: string
      sortOrder: number
      keepAlive: boolean
      visible: boolean
      enabled: boolean
    }

    interface PermissionSaveRequest {
      menuId: number
      code: string
      name: string
      type: 'BUTTON'
      enabled: boolean
    }

    type OperationLogList = Api.Common.PaginatedResponse<OperationLogItem>

    interface OperationLogItem {
      id: number
      operatorId?: number
      operatorName: string
      action: string
      targetType: string
      targetId: string
      detail: string
      ipAddress: string
      createdAt: string
    }

    type OperationLogSearchParams = Partial<
      Pick<OperationLogItem, 'operatorName'> & Api.Common.CommonSearchParams
    >

    interface SessionItem {
      token: string
      userId: number
      userName: string
      deviceType: string
      loginTime: string
      timeout: number
    }
  }

  /** 机器人管理类型 */
  namespace BotManage {
    type BotPlatform = 'ONEBOT' | 'QQ_OFFICIAL'

    type RuntimeStatus =
      | 'DISABLED'
      | 'STOPPED'
      | 'START_FAILED'
      | 'STOPPING'
      | 'DISCONNECTED'
      | 'CONNECTING'
      | 'CONNECTED'
      | 'ERROR'

    interface BotInstance {
      id: number
      platform: BotPlatform
      instanceId: string
      displayName: string
      botAccountId: string
      enabled: boolean
      connectionUrl?: string
      accessTokenConfigured: boolean
      reconnectIntervalSeconds?: number
      appId?: string
      clientSecretConfigured: boolean
      tokenUrl?: string
      apiBaseUrl?: string
      gatewayUrl?: string
      intents?: number
      gatewayConnectTimeoutSeconds?: number
      reconnectDelaySeconds?: number
      runtimeStatus: RuntimeStatus
      statusChangedAt?: string
      lastError?: string
      createdAt: string
      updatedAt: string
    }

    interface OneBotSaveRequest {
      instanceId: string
      displayName: string
      botAccountId: string
      enabled: boolean
      connectionUrl: string
      accessToken?: string
      reconnectIntervalSeconds: number
    }

    interface QqOfficialSaveRequest {
      instanceId: string
      displayName: string
      enabled: boolean
      appId: string
      clientSecret?: string
      tokenUrl: string
      apiBaseUrl: string
      gatewayUrl?: string
      intents: number
      gatewayConnectTimeoutSeconds: number
      reconnectDelaySeconds: number
    }

    interface OneBotProbeRequest {
      instanceId?: number
      connectionUrl?: string
      accessToken?: string
    }

    interface OneBotProbeResponse {
      botAccountId: string
    }

    type InteractionPolicy = 'PREFER_NATIVE' | 'COMMAND_TEXT' | 'DISABLED'

    interface PresentationOverride {
      platform: BotPlatform
      scope: 'GROUP' | 'PRIVATE' | 'CHANNEL' | null
      interaction: InteractionPolicy
    }
    interface PresentationPolicy {
      interaction: InteractionPolicy
      overrides: PresentationOverride[]
    }
    type BotCommandGroupRole = 'OWNER' | 'ADMIN' | 'MEMBER'
    type CommandBoundaryPolicy = 'WHITESPACE_REQUIRED' | 'CJK_OR_WHITESPACE' | 'NONE'

    interface BotCommandTrigger {
      name: string
      boundaryPolicy: CommandBoundaryPolicy
    }

    interface BotCommand {
      id?: number
      isNew: boolean
      code: string
      name: string
      gameCode: string
      description: string
      matchType: 'EXACT' | 'PREFIX'
      enabled: boolean
      triggers: BotCommandTrigger[]
      preferredTrigger: string | null
      cooldownSeconds: number
      mentionInvoker: boolean
      leadingArgumentsEnabled: boolean
      permissionOverride: string
      systemRoles: { id: number; name: string | null; enabled: boolean }[]
      groupRoleRequired?: BotCommandGroupRole
      memberRecordRequired: boolean
      templateScenes: { code: string; label: string }[]
      createdAt?: string
      updatedAt?: string
    }

    interface BotCommandSaveRequest {
      name?: string
      gameCode?: string
      description?: string
      enabled: boolean
      triggers: BotCommandTrigger[]
      preferredTrigger: string | null
      cooldownSeconds: number
      mentionInvoker: boolean
      leadingArgumentsEnabled: boolean
      permissionOverride?: string
      groupRoleRequired?: BotCommandGroupRole
      memberRecordRequired: boolean
    }

    interface BotCommandCost {
      commandCode: string
      costPoints: number
      enabled: boolean
      rewardPoints: number
      rewardEnabled: boolean
    }

    interface BotCommandCostSaveRequest {
      costPoints: number
      enabled: boolean
      rewardPoints: number
      rewardEnabled: boolean
    }

    interface BotCommandRole {
      roleId: number
      roleName: string
      enabled: boolean
      assigned: boolean
    }

    interface BotCommandRoleSaveRequest {
      roleIds: number[]
    }

    interface BotCommandSystemRoleSaveRequest {
      roleIds: number[]
    }

    interface BotRobotRole {
      id: number
      name: string
      description?: string
      enabled: boolean
      instances: Array<{
        botInstanceId: number
        instanceId: string
        displayName: string
      }>
      commands: Array<{
        code: string
        name: string
        gameCode: string
      }>
      createdAt: string
      updatedAt: string
    }

    interface BotRobotRoleSaveRequest {
      name: string
      description?: string
      enabled: boolean
      botInstanceIds?: number[]
      commandCodes: string[]
    }

    interface BotInstanceRobotRoleSaveRequest {
      roleIds: number[]
    }

    interface BotTemplateThemeSaveRequest {
      name: string
      description: string
    }

    interface BotTemplateTheme extends BotTemplateThemeSaveRequest {
      id: number
      defaultTheme: boolean
      groupCount: number
    }

    interface BotTemplateThemeTemplates {
      theme: BotTemplateTheme
      templates: BotTemplate[]
    }

    interface BotTemplateAsset {
      id: string
      uri: string
      size: number
    }

    interface BotTemplateSaveRequest {
      themeId: number
      templateCode: string
      name: string
      commandId?: number | null
      scene?: string | null
      htmlContent: string
      enabled: boolean
    }

    interface BotTemplate extends BotTemplateSaveRequest {
      id: number
      createdAt: string
      updatedAt: string
    }

    interface BotGroup {
      id: number
      oneBotGroupId?: string
      qqOfficialGroupOpenid?: string
      name: string
      description?: string
      templateThemeId: number
      enabled: boolean
      memberCount: number
      bots: BotGroupBot[]
      createdAt: string
      updatedAt: string
    }

    interface BotGroupBot {
      id: number
      botInstanceId: number
      instanceId: string
      displayName: string
      platform: BotPlatform
      enabled: boolean
      canMentionAll: boolean
      replyPriority: number
      runtimeStatus?: RuntimeStatus
      runtimeStatusChangedAt?: string
      lastError?: string
    }

    interface BotGroupBotUpdateRequest {
      enabled: boolean
      replyPriority: number
      confirmationToken?: string
    }

    interface BotGroupBindingPreview {
      requiresConfirmation: boolean
      confirmationToken?: string
      moves: { instanceId: string; fromNode: string; toNode: string }[]
    }

    interface BotNotificationBlock {
      type: 'TEXT' | 'MARKDOWN' | 'IMAGE'
      text: string | null
      resourceId: string | null
      plainText: string | null
    }

    interface BotNotificationAction {
      type: 'COMMAND' | 'LINK'
      label: string
      value: string
      required: boolean
    }

    interface BotNotificationMessage {
      blocks: BotNotificationBlock[]
      actions: BotNotificationAction[]
      composition: 'PREFER_SINGLE' | 'REQUIRE_SINGLE' | 'ALLOW_SPLIT' | null
    }

    interface BotNotificationContent {
      messages: BotNotificationMessage[]
      composition: 'PREFER_SINGLE' | 'REQUIRE_SINGLE' | 'ALLOW_SPLIT'
      interaction: 'PREFER_NATIVE' | 'COMMAND_TEXT' | 'DISABLED'
    }

    interface BotGroupNotificationRequest {
      mentionAll: boolean
      submissionId: string
      scheduledAt: string | null
      groupIds: number[]
      content: BotNotificationContent
    }

    type BotNotificationJobStatus =
      | 'SCHEDULED'
      | 'SUBMITTING'
      | 'RUNNING'
      | 'CANCEL_REQUESTED'
      | 'COMPLETED'
      | 'CANCELLED'
      | 'FAILED'
      | 'UNKNOWN'
    type GroupDeliveryStatus =
      | 'IN_PROGRESS'
      | 'SUCCEEDED'
      | 'PARTIAL'
      | 'FAILED'
      | 'SKIPPED'
      | 'CANCELLED'
      | 'UNKNOWN'
    interface BotNotificationJob {
      id: string
      status: BotNotificationJobStatus
      scheduledAt: string
      taskId: string | null
      groupIds: number[]
      report: BotGroupNotificationReport | null
      error: string | null
    }
    interface BotNotificationResource {
      id: string
      contentType: string
      size: number
      width: number
      height: number
      expiresAt: string
    }

    interface BotNotificationPreview {
      groupId: number
      groupName: string
      platform: string
      botAccountId: string
      conversationId: string
      feasible: boolean
      reason: string
      messages: {
        logicalMessage: number
        part: number
        blocks: string[]
        text: string
        markdown: string | null
        actions: {
          label: string
          value: string
          presentation:
            | 'NATIVE'
            | 'COMMAND_TEXT'
            | 'TEXT_FALLBACK'
            | 'OMITTED_DISABLED'
            | 'OMITTED_INFEASIBLE'
        }[]
      }[]
    }

    interface ReplyDeliveryReport {
      items: {
        logicalMessage: number
        part: number
        instance: string
        platformMessageId: string | null
        status: 'ACCEPTED' | 'REJECTED' | 'NOT_SENT' | 'UNKNOWN'
        reason: string | null
      }[]
      actions: {
        logicalMessage: number
        part: number
        label: string
        presentation:
          | 'NATIVE'
          | 'COMMAND_TEXT'
          | 'TEXT_FALLBACK'
          | 'OMITTED_DISABLED'
          | 'OMITTED_INFEASIBLE'
        status: 'ACCEPTED' | 'REJECTED' | 'NOT_SENT' | 'UNKNOWN'
        reason: string | null
      }[]
      cleanupFailures: string[]
    }

    interface BotGroupNotificationReport {
      succeeded: number
      failed: number
      skipped: number
      deliveries: {
        groupId: number
        groupName: string
        platform: string
        conversationId: string
        status: GroupDeliveryStatus
        message: string
        report: ReplyDeliveryReport | null
      }[]
    }

    interface BotGroupCreateRequest {
      oneBotGroupId?: string
      templateThemeId: number
      name: string
      description?: string
      enabled: boolean
    }

    interface BotGroupUpdateRequest extends BotGroupCreateRequest {
      confirmationToken?: string
    }

    interface BotGroupBotSaveRequest {
      botInstanceId: number
      enabled: boolean
      confirmationToken?: string
    }

    interface BotGroupMember {
      id: number
      qqId?: string
      memberOpenid?: string
      qqBoundAt?: string
      enabled: boolean
      points: number
      totalEarned: number
      totalSpent: number
    }

    interface BotGroupMemberUpdateRequest {
      enabled: boolean
    }

    interface BotGroupMemberPointsUpdateRequest {
      points: number
    }

    interface BotScope {
      id: number
      platform: BotPlatform
      scopeType: string
      scopeKey: string
      botInstanceId: number
      instanceId: string
      displayName?: string
      enabled: boolean
      memberCount: number
    }

    interface BotScopeUpdateRequest {
      displayName?: string
      enabled: boolean
    }

    interface BotScopeCreateRequest {
      platform: BotPlatform
      scopeType: string
      scopeKey: string
      botInstanceId: number
      displayName?: string
      enabled: boolean
      syncMembers?: boolean
    }

    interface BotScopeDiscoveryMember {
      platformUserId: string
      displayName?: string
      memberRole?: BotScopeMemberRole
    }

    interface BotScopeDiscoveryScope {
      scopeType: string
      scopeKey: string
      displayName?: string
      memberCount?: number
      added: boolean
      scopeId?: number
      members: BotScopeDiscoveryMember[]
      membersComplete: boolean
    }

    interface BotScopeDiscovery {
      botInstanceId: number
      instanceId: string
      displayName: string
      platform: BotPlatform
      runtimeStatus?: RuntimeStatus
      supported: boolean
      message?: string
      scopes: BotScopeDiscoveryScope[]
    }

    type BotScopeMemberRole = 'OWNER' | 'ADMIN' | 'MEMBER'

    interface BotScopeMember {
      id: number
      userId: number
      platformUserId: string
      memberRole: BotScopeMemberRole
      enabled: boolean
    }

    interface BotScopeMemberUpdateRequest {
      memberRole: BotScopeMemberRole
      enabled: boolean
    }
  }

  /** Warframe 本地数据管理类型 */
  namespace Warframe {
    type ItemSourceType = 'OFFICIAL_DATASET' | 'COMMUNITY_SNAPSHOT' | 'MANUAL'
    type AliasSourceType = 'OFFICIAL' | 'COMMUNITY' | 'MANUAL'
    type OfficialDataDomain =
      | 'RECIPE'
      | 'DOJO_RECIPE'
      | 'ABILITY'
      | 'ARCHWING'
      | 'ANIMAL'
      | 'SENTINELS'
      | 'GEAR'
      | 'RAILJACK_WEAPON'
      | 'DRONES'
      | 'SHIP'
      | 'WARFRAME'
      | 'WEAPON'
      | 'AYATAN'
      | 'BOOSTER'
      | 'BUNDLE'
      | 'CAPTURA'
      | 'COMPONENT'
      | 'CREDIT_BUNDLE'
      | 'CUSTOMS'
      | 'DECORATION'
      | 'FUSION_BUNDLES'
      | 'INTERNAL_DEFINITION'
      | 'MISC'
      | 'RESOURCES'
      | 'REWARD_PACK'
      | 'SKIN'
      | 'SONG'
      | 'SUPPLY_DROP'
      | 'MARKET_ITEM'
      | 'ACHIEVEMENT'
      | 'CHALLENGE'
      | 'INTRINSIC'
      | 'NIGHTWAVE'
      | 'IMAGE'
      | 'ITEM_LOCALIZATION'
      | 'ABILITY_OWNER_LOCALIZATION'
      | 'UPGRADE_LOCALIZATION'
      | 'LANGUAGE_STRING'
      | 'TEXT_ICON'
      | 'BOUNTY'
      | 'DROP_TABLE'
      | 'RELIC'
      | 'REWARD_POOL'
      | 'ARCANE'
      | 'AVIONIC'
      | 'FOCUS'
      | 'MOD_SET'
      | 'UPGRADE'
      | 'RIVEN_ATTRIBUTE'
      | 'RIVEN_DEFINITION'
      | 'RIVEN_WEAPON'
      | 'CODEX'
      | 'ENEMY'
      | 'INBOX'
      | 'KEYS'
      | 'REGION'
      | 'TILESET'
      | 'VENDOR'
      | 'ACTIVITY'
      | 'BOSS'
      | 'FACTION'
      | 'FISSURE_MODIFIER'
      | 'MISSION_TYPE'
      | 'SYNDICATE'
      | 'UPGRADE_TYPE'
      | 'USAGE_2020'
      | 'USAGE_2021'
      | 'USAGE_2022'
      | 'USAGE_2023'
      | 'USAGE_2024'
      | 'USAGE_2025'

    interface Item {
      id: number
      sourceKey: string
      domainCode?: string
      recordType?: string
      officialName: string
      localizedName: string
      parentName?: string
      productCategory?: string
      description?: string
      longDescription?: string
      wikiSlug?: string
      marketSlug?: string
      sourceType: ItemSourceType
      sourceVersion?: string
      enabled: boolean
      aliasCount: number
      excludeFromCodex?: boolean
      health?: number
      shield?: number
      armor?: number
      stamina?: number
      power?: number
      masteryReq?: number
      sprintSpeed?: number
      codexSecret?: boolean
      criticalChance?: number
      criticalMultiplier?: number
      totalDamage?: number
      damagePerShotJson?: string
      fireRate?: number
      accuracy?: number
      procChance?: number
      magazineSize?: number
      reloadTime?: number
      multishot?: number
      slot?: number
      noise?: string
      trigger?: string
      buildPrice?: number
      buildTime?: number
      consumeOnUse?: boolean
      skipBuildTimePrice?: number
      resultType?: string
      factionIndex?: number
      maxEnemyLevel?: number
      minEnemyLevel?: number
      missionIndex?: number
      nodeType?: number
      systemIndex?: number
      systemName?: string
      baseDrain?: number
      compatName?: string
      fusionLimit?: number
      numUpgradesInSet?: number
      polarity?: string
      rarity?: string
      type?: string
      num?: number
      ingredientsJson?: string
      secretIngredientsJson?: string
      levelStatsJson?: string
      statsJson?: string
      tagsJson?: string
      abilitiesJson?: string
      translationId?: string
      communityChineseName?: string
      communityEnglishName?: string
      prime?: boolean
      set?: boolean
      normalizedName?: string
      remark?: string
      attributes?: Record<string, unknown>
      rawJson?: string
      localizedRawJson?: string
      createdAt: string
      updatedAt: string
    }

    type ItemList = Api.Common.PaginatedResponse<Item>

    interface ItemSearchParams extends Api.Common.CommonSearchParams {
      keyword?: string
      sourceType?: string
    }

    interface ItemSaveRequest {
      sourceKey: string
      officialName: string
      localizedName: string
      wikiSlug?: string
      marketSlug?: string
      sourceType: ItemSourceType
      sourceVersion?: string
      enabled: boolean
    }

    interface OfficialDatasetOverviewVO {
      domain: OfficialDataDomain
      productPath: string
      sourceRef?: string
      buildId?: string
      adoptedSha256?: string
      adoptedAt?: string
      officialCount: number
      selfMaintainedCount: number
      metadata: Record<string, unknown>
    }

    interface OfficialRecordVO {
      maintenanceType: 'OFFICIAL' | 'SELF_MAINTAINED'
      id: number
      domain: OfficialDataDomain
      bkey: string
      productPath: string
      domainCode: string
      officialName?: string
      localizedName?: string
      parentName?: string
      productCategory?: string
      excludeFromCodex?: boolean
      description?: string
      longDescription?: string
      wikiSlug?: string
      marketSlug?: string
      enabled: boolean
      attributes: Record<string, unknown>
      createdAt: string
      updatedAt: string
    }

    interface OfficialFormFieldVO {
      key: string
      label: string
      kind: 'text' | 'number' | 'boolean' | 'object' | 'array' | 'map' | 'stage' | 'null'
      fields: OfficialFormFieldVO[]
      item?: OfficialFormFieldVO
    }

    type OfficialRecordPageVO = Api.Common.PaginatedResponse<OfficialRecordVO>

    interface OfficialRecordSaveDTO {
      domain: OfficialDataDomain
      group?: string
      data: unknown
      confirmed: boolean
      replaceExisting: boolean
    }

    interface OfficialRecordQuery extends Api.Common.CommonSearchParams {
      domain: OfficialDataDomain
      maintenanceType?: string
      keyword?: string
      group?: string
    }

    interface Alias {
      id: number
      itemId: number
      officialName?: string
      localizedName?: string
      aliasName: string
      normalizedAlias: string
      sourceType: AliasSourceType
      createdAt: string
      targetSourceKey?: string
      targetTranslationId?: string
      targetUniqueName?: string
      resolutionStatus?: 'RESOLVED' | 'UNRESOLVED' | 'AMBIGUOUS'
      resolutionReason?: string
      resolutionCandidates?: string
    }

    type AliasList = Api.Common.PaginatedResponse<Alias>

    interface AliasSearchParams extends Api.Common.CommonSearchParams {
      keyword?: string
      itemId?: number
      sourceType?: AliasSourceType
    }

    interface AliasSaveRequest {
      itemId: number
      aliasName: string
      sourceType: AliasSourceType
    }

    interface CommunityDatasetInfo {
      code: string
      fileName: string
      label: string
      recordCount: number
      enabledCount: number
      tableName: string
      sourceType: 'COMMUNITY' | 'SELF_MAINTAINED'
      sourceCode: string
      lastImportedAt?: string
      sourceDescription: string
      description: string
      consumerCommands: string
      refreshable: boolean
      manageable: boolean
      readOnly: boolean
    }

    type CommunityRecordSource = 'COMMUNITY' | 'SELF_MAINTAINED'
    type CommunityRecordChangeType =
      | 'ADDED'
      | 'CHANGED'
      | 'REMOVED'
      | 'UNCHANGED'
      | 'SELF_MAINTAINED'

    interface CommunityTranslationDetails {
      sourceId?: number
      locale: 'zh' | 'en'
      displayName: string
      primeItem?: boolean
      setItem?: boolean
    }

    interface CommunityAliasDetails {
      sourceId?: number
      aliasName?: string
      targetName?: string
    }

    interface CommunityNodeDetails {
      uniqueName?: string
      displayName?: string
      systemIndex?: number
      systemName?: string
      nodeType?: number
      masteryReq?: number
      missionIndex?: number
      factionIndex?: number
      minEnemyLevel?: number
      maxEnemyLevel?: number
    }

    interface CommunityRewardPoolDetails {
      poolKey: string
      rewards: CommunityRewardItem[]
    }

    interface CommunityRewardItem {
      stage: number
      itemKey: string
      displayName: string
      count: number
      probability: number | null
      rarity: string | null
    }

    interface CommunityStateTranslationDetails {
      uniqueName?: string
      displayName?: string
      description?: string
    }

    interface CommunityMarketElementDetails {
      sourceId?: number
      elementCode?: string
      displayName?: string
    }

    interface CommunityMarketComponentDetails {
      inputAlias?: string
      marketSuffix?: string
    }

    interface CommunityMarketRivenTionDetails {
      sourceId?: number
      effect?: string
      attributeGroup?: string
      negativeOnly?: boolean
      positiveIsNegative?: boolean
      prefix?: string
      searchOnly?: boolean
      suffix?: string
      units?: string
      urlName?: string
      exclusiveToJson?: string
    }

    interface CommunityMarketRivenTionAliasDetails {
      sourceId?: number
      attributeCode?: string
      aliasName?: string
    }

    interface CommunityRivenAnalyseTrendDetails {
      sourceId?: number
      displayName?: string
      prefix?: string
      suffix?: string
      archwing?: number
      meleeValue?: number
      pistol?: number
      rifle?: number
      shotgun?: number
    }

    interface CommunityRivenTrendDetails {
      sourceId?: number
      trendTime?: string
      newDot?: string
      newNum?: number
      oldDot?: string
      oldNum?: number
      trendName?: string
      weaponType?: string
    }

    type CommunityDatasetDetails =
      | CommunityTranslationDetails
      | CommunityAliasDetails
      | CommunityNodeDetails
      | CommunityRewardPoolDetails
      | CommunityStateTranslationDetails
      | CommunityMarketElementDetails
      | CommunityMarketComponentDetails
      | CommunityMarketRivenTionDetails
      | CommunityMarketRivenTionAliasDetails
      | CommunityRivenAnalyseTrendDetails
      | CommunityRivenTrendDetails

    interface CommunityDatasetItem {
      id?: string
      operationId?: string
      dataset: string
      recordKey: string
      identityKey: string
      locale?: string
      recordSource: CommunityRecordSource
      details: CommunityDatasetDetails
      currentJson: string
      upstreamJson: string
      originalJson: string
      manualFieldsJson: string
      manualModified: boolean
      enabled: boolean
      upstreamPresent: boolean
      changeType?: CommunityRecordChangeType
      createdAt?: string
      updatedAt?: string
    }

    type CommunityDatasetList = Api.Common.PaginatedResponse<CommunityDatasetItem>

    interface CommunityFieldDiff {
      dataset: string
      recordKey: string
      identityKey: string
      field: string
      currentValue: unknown
      upstreamValue: unknown
      manualValue: unknown
      conflict: boolean
      defaultDecision: 'KEEP_MANUAL' | 'USE_UPSTREAM'
    }

    interface CommunityDatasetPreview {
      previewId: string
      createdAt: string
      expiresAt: string
      dataset: string
      source: string
      recordCount: number
      addedCount: number
      changedCount: number
      conflictCount: number
      diffs: CommunityFieldDiff[]
      records: CommunityDatasetItem[]
      sources: CommunitySourceSummary[]
    }

    interface CommunitySourceSummary {
      sourceCode: string
      status: 'SUCCESS' | 'FAILED'
      endpoint?: string
      elapsedMs: number
      recordCount: number
      errorMessage?: string
      operationCount: number
      firstOperationIndex?: number | null
    }

    interface CommunityDatasetRefreshSummary {
      previewId: string
      dataset: string
      label: string
      recordCount: number
      addedCount: number
      changedCount: number
      conflictCount: number
    }

    interface CommunityDatasetPreviewChangeGroup {
      changeType: CommunityRecordChangeType
      operationIds: string[]
    }

    interface CommunityDatasetPreviewGroup {
      sourceCode: string
      changeGroups: CommunityDatasetPreviewChangeGroup[]
    }

    interface CommunityDatasetPreviewPage {
      previewId: string
      createdAt: string
      expiresAt: string
      dataset: string
      source: string
      recordCount: number
      addedCount: number
      changedCount: number
      removedCount: number
      operations: Api.Common.PaginatedResponse<CommunityDatasetItem>
      groups: CommunityDatasetPreviewGroup[]
      sources: CommunitySourceSummary[]
    }

    interface CommunityDatasetBatchRefreshResult {
      total: number
      completed: number
      datasets: CommunityDatasetRefreshSummary[]
    }

    interface CommunityDatasetMergeRequest {
      previewId: string
      selectedOperationIds: string[]
    }

    type ArbitrationChangeType = 'ADDED' | 'CHANGED' | 'REMOVED' | 'UNCHANGED'

    interface ArbitrationScheduleEntry {
      id: string
      activation: string
      expiry: string
      node: string
      missionType: string
      enemy: string
      planet: string
      boundsJson: string
    }

    interface ArbitrationPreviewRecord {
      operationId: string
      activation: string
      current?: ArbitrationScheduleEntry
      upstream?: ArbitrationScheduleEntry
      upstreamPresent: boolean
      changeType: ArbitrationChangeType
    }

    interface ArbitrationPreview {
      previewId: string
      createdAt: string
      expiresAt: string
      source: string
      recordCount: number
      addedCount: number
      changedCount: number
      removedCount: number
      records: ArbitrationPreviewRecord[]
    }

    interface ArbitrationMergeRequest {
      previewId: string
      selectedOperationIds: string[]
    }

    interface CommunityDatasetQueryRequest {
      keyword?: string
      current: number
      size: number
    }

    interface ForumArticleVO {
      id: string
      slug: string
      title: string
      summary?: string
      tags?: string
      category?: string
      coverUrl?: string
      contentHtml: string
      contentMarkdown?: string
      pageUrl: string
      enabled: boolean
      sortOrder: number
      createdByUserId: number
      editable: boolean
      deletable: boolean
      createdAt: string
      updatedAt: string
    }

    type ForumArticlePageVO = Api.Common.PaginatedResponse<ForumArticleVO>

    interface ForumArticleOptionsVO {
      categories: string[]
      tags: string[]
      metadataInitializationAllowed: boolean
    }

    interface ForumArticlePublicVO {
      id: string
      slug: string
      title: string
      summary?: string
      tags?: string
      category?: string
      coverUrl?: string
      contentHtml: string
      pageUrl: string
      createdAt: string
      updatedAt: string
    }

    interface ForumArticleQuery extends Api.Common.CommonSearchParams {
      keyword?: string
      category?: string
      tags?: string[]
      enabled?: boolean
    }

    interface ForumArticleSaveDTO {
      id?: string
      slug: string
      title: string
      summary?: string
      tags?: string
      category?: string
      coverUrl?: string
      contentHtml: string
      contentMarkdown?: string
      enabled: boolean
      sortOrder: number
    }

    interface ForumFileVO {
      url: string
      alt: string
      href: string
      name: string
      contentType: string
      size: number
    }

    interface WorldPriceVO {
      currencyKey: string
      /** 材料数量仅有区间或尚待确认时，保留 displayText，不填单一金额。 */
      amount?: number
      iconUrl?: string
      displayText: string
    }

    interface WorldStateManagementVO {
      available: boolean
      source?: string
      fetchedAt?: string
      providerTimestamp?: string
      stale: boolean
      updatedAt?: string
      servedAt?: string
      sections: WorldStateSectionVO[]
    }

    interface WorldStateResolutionVO {
      fieldPath: string
      reference: string
      status: string
      resolvedValue?: string
      candidates: string[]
    }

    interface WorldStateSectionVO {
      key: string
      title: string
      available: boolean
      itemCount: number
      items: Record<string, unknown>[]
      pendingResolutions?: WorldStateResolutionVO[]
    }

    interface WorldStateFieldInspectionVO {
      available: boolean
      protocolModelAvailable: boolean
      source?: string
      fetchedAt?: string
      contentHash?: string
      sections: WorldStateFieldSectionVO[]
    }

    interface WorldStateFieldSectionVO {
      key: string
      title: string
      available: boolean
      itemCount: number
      protocolModel: Record<string, unknown>
      parsedModel: Record<string, unknown>
      projectionModel: Record<string, unknown>
      pendingResolutions: WorldStateResolutionVO[]
    }

    interface MemberSubscriptionTopicVO {
      type: string
      label: string
      filterable: boolean
      conditionRequired: boolean
      bounty: boolean
      defaultBonus?: string | null
    }

    interface MemberSubscriptionVO {
      id: number
      watchType: string
      watchKey: string
      watchValue: string
      enabled: boolean
      notifyEnabled: boolean
      createdAt: string
      updatedAt: string
    }

    interface DatasetVersionVO {
      ref: string
      commit: string
    }

    interface DatasetPreviewVO {
      id: string
      version: DatasetVersionVO
      buildId: string
      baselineId?: string
      status: 'PENDING' | 'APPLYING' | 'PARTIAL_FAILED' | 'APPLIED' | 'EXPIRED'
      applyError?: string | null
      retryExpiresAt?: string | null
      expiresAt: string
      totalBytes: number
      addedRecords: number
      changedRecords: number
      removedRecords: number
      unmappedPaths: string[]
      files: {
        path: string
        sha256: string
        bytes: number
        recordCount?: number
        changeType: string
        addedRecords: number
        changedRecords: number
        removedRecords: number
      }[]
    }

    interface DatasetRecordChangeVO {
      path: string
      recordKey: string
      displayName?: string
      fieldChanges: Array<{ pointer: string; previousJson?: string; incomingJson?: string }>
    }

    interface DatasetRawRecordVO {
      incomingJson?: string
      incomingLocalizedJson?: string
    }

    interface CommunityDiff {
      addedItems: string[]
      changedItems: string[]
      removedItems: string[]
      addedAliases: string[]
      changedAliases: string[]
      removedAliases: string[]
      unresolvedAliases: string[]
      ambiguousAliases: string[]
    }

    interface CommunitySnapshot {
      id: number
      sourceUrl: string
      contentHash: string
      status: 'PENDING' | 'APPLIED' | 'REJECTED'
      diff: CommunityDiff
      createdAt: string
      processedAt?: string
    }

    interface CommunitySyncResult {
      snapshot?: CommunitySnapshot
      skipped: boolean
    }
  }

  namespace AdminTask {
    type Status = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED'

    interface Event<T = unknown> {
      taskId: string
      taskType: string
      status: Status
      stage: string
      message: string
      current: number
      total: number
      percent: number
      result?: T
      error?: string
      errorCode?: number
      errorType?: 'BUSINESS' | 'SYSTEM'
      sequence: number
      updatedAt: string
    }

    interface Submission {
      taskId: string
      taskType: string
    }
  }
}
