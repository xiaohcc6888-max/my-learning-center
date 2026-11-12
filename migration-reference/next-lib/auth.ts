import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";
import { cloneGuideTemplates } from "@/lib/onboard";
import { bearer, username } from "better-auth/plugins";

const LEGACY_PERSONAL_USER_ID = "personal-owner";

/** 首次注册时接管之前单人版的数据，避免恢复登录后旧课表/计划消失。 */
async function migrateLegacyPersonalData(newUserId: string) {
  const legacy = await prisma.user.findUnique({ where: { id: LEGACY_PERSONAL_USER_ID } });
  if (!legacy || legacy.id === newUserId) return;
  const nonLegacyUsers = await prisma.user.count({ where: { id: { not: LEGACY_PERSONAL_USER_ID } } });
  if (nonLegacyUsers !== 1) return;

  await prisma.$transaction(async (tx) => {
    const userIdTables = [
      "plan", "checkin", "studyrecord", "aihistory", "usermemory", "conversation",
      "plantask", "agentrun", "agentdecision", "notification", "agentschedule", "todo",
      "document", "documentchunk", "knowledgedoc", "courseschedule", "chatmessage", "tokenusage",
    ];
    for (const table of userIdTables) {
      await tx.$executeRawUnsafe(`UPDATE "${table}" SET "userId" = $1 WHERE "userId" = $2`, newUserId, LEGACY_PERSONAL_USER_ID);
    }
    await tx.user.delete({ where: { id: LEGACY_PERSONAL_USER_ID } });
  });
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  plugins: [
    username({
      minUsernameLength: 2,
      maxUsernameLength: 30,
      usernameNormalization: false,
      usernameValidator: (value) => /^[\p{L}\p{N}_.-]+$/u.test(value),
    }),
    bearer(),
  ],
  // 新用户注册瞬间，把引导模板（通关计划 + 引导文档）克隆到该用户名下
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            await migrateLegacyPersonalData(user.id);
            await cloneGuideTemplates(user.id);
          } catch (e) {
            // 克隆失败不抛错，保证注册流程不被影响
            console.error("[onboard] 克隆引导模板失败:", e);
          }
        },
      },
    },
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5分钟，避免跨标签页缓存不一致
    },
  },
  trustedOrigins: [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    "http://localhost:3100",
    "http://localhost:3800",
    // 生产环境: 通过环境变量动态注入
    process.env.BETTER_AUTH_URL ?? "",
  ].filter(Boolean),
});
